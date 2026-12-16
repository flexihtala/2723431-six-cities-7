import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import 'reflect-metadata';
import {createContainer} from '../dist/container.js';
import {OfferModel} from '../dist/offers/offer.model.js';
import {parseOffer} from '../dist/offers/parse-offer.js';
import {HttpMethod} from '../dist/rest/route.interface.js';
import {Component} from '../dist/types/component.enum.js';
import {UserModel} from '../dist/user/user.model.js';

// HTTP-слой проверяется с настоящими Mongoose-документами, но без внешней БД.
test('REST API handles resources, authorization, DTOs and exceptions', async (t) => {
  const container = createContainer();
  const users = new Map();
  const offers = new Map();
  const favorites = new Map();
  const logs = [];
  const connections = [];
  let failList = false;
  const config = {port: 0, dbHost: '127.0.0.1', dbPort: 37017, dbName: 'http-test', salt: 'http-test-secret'};

  container.rebind(Component.Config).toConstantValue({get: (key) => config[key]});
  container.rebind(Component.Logger).toConstantValue({info() {}, error: (message) => logs.push(message)});
  container.rebind(Component.DatabaseClient).toConstantValue({
    async connect(uri) { connections.push(uri); },
    async disconnect() { connections.push('disconnected'); }
  });
  container.rebind(Component.UserModel).toConstantValue({
    findById: (id) => ({exec: async () => users.get(id) ?? null}),
    findOne: ({email}) => ({exec: async () => [...users.values()].find((user) => user.email === email) ?? null}),
    async create(dto) {
      const user = new UserModel(dto);
      users.set(user.id, user);
      return user;
    }
  });
  container.rebind(Component.OfferService).toConstantValue({
    async findMany(limit) {
      if (failList) {
        throw new Error('Database connection password must stay private');
      }
      return [...offers.values()].slice(0, limit);
    },
    async findPremiumByCity(city) { return [...offers.values()].filter((offer) => offer.city === city && offer.isPremium).slice(0, 3); },
    async findById(id) { return offers.get(id) ?? null; },
    async create(dto) {
      const offer = new OfferModel({...dto, rating: 0, commentCount: 0});
      offers.set(offer.id, offer);
      return offer;
    },
    async updateById(id, authorId, dto) {
      const offer = offers.get(id);
      if (!offer || offer.author.toString() !== authorId) { return null; }
      offer.set(dto);
      return offer;
    },
    async deleteById(id, authorId) {
      const offer = offers.get(id);
      if (!offer || offer.author.toString() !== authorId) { return false; }
      offers.delete(id);
      for (const ids of favorites.values()) { ids.delete(id); }
      return true;
    }
  });
  container.rebind(Component.FavoriteService).toConstantValue({
    async findByUserId(id) { return [...(favorites.get(id) ?? [])].map((offer) => offers.get(offer)); },
    async exists(userId, offerId) { return favorites.get(userId)?.has(offerId) ?? false; },
    async add({user, offer}) {
      const ids = favorites.get(user.toString()) ?? new Set();
      ids.add(offer.toString());
      favorites.set(user.toString(), ids);
    },
    async remove(userId, offerId) { return favorites.get(userId)?.delete(offerId) ?? false; }
  });

  container.get(Component.OfferController).addRoute({
    path: '/sync-error', method: HttpMethod.Post,
    handler() { throw new Error('Synchronous failure'); }
  });
  const application = container.get(Component.Application);
  const server = await application.init();
  t.after(() => application.close());
  assert.deepEqual(connections, ['mongodb://127.0.0.1:37017/http-test']);
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  async function request(path, {method = 'GET', body, token, raw} = {}) {
    const headers = {};
    if (body !== undefined || raw !== undefined) { headers['Content-Type'] = 'application/json'; }
    if (token) { headers.Authorization = `Bearer ${token}`; }
    const response = await fetch(`${base}${path}`, {method, headers, body: raw ?? (body === undefined ? undefined : JSON.stringify(body))});
    const text = await response.text();
    return {status: response.status, headers: response.headers, body: text ? JSON.parse(text) : undefined};
  }

  const sample = parseOffer(readFileSync('mocks/offers.tsv', 'utf8').split('\n')[0]);
  const credentials = {email: sample.author.email, password: sample.author.password};
  let owner;
  let token;
  let otherToken;
  let offer;

  await t.test('registration and authentication never expose password hashes', async () => {
    const registered = await request('/users', {method: 'POST', body: {...sample.author, _id: 'forged'}});
    assert.equal(registered.status, 201);
    owner = registered.body;
    assert.deepEqual(Object.keys(owner).sort(), ['avatar', 'email', 'id', 'name', 'type']);
    assert.match(owner.id, /^[\da-f]{24}$/);
    assert.notEqual(users.get(owner.id).password, credentials.password);
    assert.equal((await request('/users', {method: 'POST', body: sample.author})).status, 409);
    assert.equal((await request('/auth/login', {method: 'POST', body: {...credentials, password: 'wrong-password'}})).status, 401);
    const login = await request('/auth/login', {method: 'POST', body: credentials});
    assert.equal(login.status, 200);
    assert.deepEqual(Object.keys(login.body), ['token']);
    token = login.body.token;
    assert.deepEqual((await request('/auth/status', {token})).body, owner);
    assert.equal((await request('/auth/status')).status, 401);
    assert.equal((await request('/auth/status', {token: `${token}tampered`})).status, 401);
    const expired = container.get(Component.AuthService).createToken(owner.id).replace(/\.\d+\./, '.1.');
    assert.equal((await request('/auth/status', {token: expired})).status, 401);
    assert.equal((await request('/users', {method: 'POST', token, body: sample.author})).status, 403);
    await request('/users', {method: 'POST', body: {...sample.author, email: 'other@example.com'}});
    otherToken = (await request('/auth/login', {method: 'POST', body: {...credentials, email: 'other@example.com'}})).body.token;
  });

  await t.test('offer creation uses the authenticated author and response schema', async () => {
    assert.equal((await request('/offers', {method: 'POST', body: sample})).status, 401);
    const created = await request('/offers', {
      method: 'POST', token,
      body: {...sample, author: '000000000000000000000000', rating: 5, commentCount: 99, isFavorite: true}
    });
    assert.equal(created.status, 201);
    offer = created.body;
    assert.equal(created.headers.get('Location'), `/api/v1/offers/${offer.id}`);
    assert.equal(offer.author.id, owner.id);
    assert.equal(offer.rating, 0);
    assert.equal(offer.commentCount, 0);
    assert.equal(offer.isFavorite, false);
    assert.equal('_id' in offer, false);
    assert.equal('ratingSum' in offer, false);
    assert.equal('password' in offer.author, false);
    assert.deepEqual((await request(`/offers/${offer.id}`)).body, offer);
    const list = await request('/offers?limit=1');
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);
    assert.equal('author' in list.body[0], false);
    assert.equal('description' in list.body[0], false);
    assert.equal((await request(`/offers/premium/${offer.city}`)).body.length, sample.isPremium ? 1 : 0);
  });

  await t.test('favorites are idempotent and belong to the current user', async () => {
    assert.equal((await request('/favorites')).status, 401);
    for (let index = 0; index < 2; index++) {
      const added = await request(`/favorites/${offer.id}`, {method: 'PUT', token});
      assert.equal(added.status, 200);
      assert.equal(added.body.isFavorite, true);
    }
    assert.equal((await request('/favorites', {token})).body.length, 1);
    assert.deepEqual((await request('/favorites', {token: otherToken})).body, []);
    assert.equal((await request(`/offers/${offer.id}`, {token})).body.isFavorite, true);
    assert.equal((await request('/offers', {token})).body[0].isFavorite, true);
    assert.equal((await request(`/offers/${offer.id}`)).body.isFavorite, false);
    for (let index = 0; index < 2; index++) {
      const removed = await request(`/favorites/${offer.id}`, {method: 'DELETE', token});
      assert.equal(removed.status, 204);
      assert.equal(removed.body, undefined);
    }
    assert.deepEqual((await request('/favorites', {token})).body, []);
  });

  await t.test('updates and deletes enforce ownership and ignore server-managed fields', async () => {
    assert.equal((await request(`/offers/${offer.id}`, {method: 'PATCH', token: otherToken, body: {price: 500}})).status, 403);
    assert.equal((await request(`/offers/${offer.id}`, {method: 'DELETE', token: otherToken})).status, 403);
    const updated = await request(`/offers/${offer.id}`, {
      method: 'PATCH', token, body: {price: 500, rating: 5, author: '000000000000000000000000', $set: {rating: 5}}
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.price, 500);
    assert.equal(updated.body.title, offer.title);
    assert.equal(updated.body.rating, 0);
    assert.equal(updated.body.author.id, owner.id);
    assert.equal((await request(`/offers/${offer.id}`, {method: 'DELETE', token})).status, 204);
    assert.equal((await request(`/offers/${offer.id}`)).status, 404);
    assert.equal((await request(`/favorites/${offer.id}`, {method: 'PUT', token})).status, 404);
  });

  await t.test('HTTP and server failures have JSON responses and separate logs', async () => {
    assert.equal((await request('/offers/not-an-id')).status, 400);
    assert.equal((await request('/offers?limit=-1')).status, 400);
    assert.equal((await request('/users', {method: 'POST', raw: '{invalid json'})).status, 400);
    assert.equal((await request('/missing')).status, 404);
    assert.equal((await request('/offers/000000000000000000000000/comments')).status, 404);
    const sync = await request('/offers/sync-error', {method: 'POST'});
    assert.equal(sync.status, 500);
    failList = true;
    const failure = await request('/offers');
    assert.equal(failure.status, 500);
    assert.deepEqual(failure.body, {code: 500, message: 'Внутренняя ошибка сервера'});
    assert.ok(logs.some((log) => log.startsWith('[HTTP 400]')));
    assert.ok(logs.some((log) => log.startsWith('[Server]') && log.includes('Database connection password must stay private')));
    failList = false;
    assert.equal((await request('/offers')).status, 200);
  });
});
