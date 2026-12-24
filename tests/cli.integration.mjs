import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import test from 'node:test';
import 'reflect-metadata';
import {parseOffer} from '../dist/offers/parse-offer.js';
import {serializeOffer} from '../dist/offers/serialize-offer.js';

function cli(args, options = {}) {
  return new Promise((resolveResult, reject) => {
    const child = spawn(process.execPath, [resolve('dist/cli-main.js'), ...args], options);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (data) => { stdout += data; });
    child.stderr.on('data', (data) => { stderr += data; });
    child.once('error', reject);
    child.once('close', (code) => resolveResult({code, stdout, stderr}));
  });
}

test('CLI provides help and the version from package.json without service configuration', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'six-cities-cli-help-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  const help = await cli([], {cwd: directory});
  assert.equal(help.code, 0, help.stderr);
  for (const command of ['--help', '--version', '--generate', '--import']) {
    assert.ok(help.stdout.includes(command));
  }
  const version = await cli(['--version'], {cwd: directory});
  assert.equal(version.code, 0, version.stderr);
  assert.equal(version.stdout.trim(), JSON.parse(readFileSync('package.json', 'utf8')).version);
});

test('TSV parsing rejects invalid data before import', () => {
  const row = readFileSync('mocks/offers.tsv', 'utf8').split('\n')[0];
  const sample = parseOffer(row);
  assert.deepEqual(parseOffer(serializeOffer(sample)), sample);
  assert.throws(() => parseOffer('invalid\trow'), /21/);
  for (const [index, value] of [[0, 'short'], [1, 'short'], [2, 'invalid'], [3, 'London'],
    [5, 'https://example.com/one.jpg'], [6, 'yes'], [7, '1'], [8, '5.1'], [8, '1.25'],
    [8, 'invalid'], [10, '9'], [12, '99'], [14, 'x'.repeat(16)], [15, 'bad-email'],
    [16, 'avatar.gif'], [17, '12345'], [18, 'admin'], [19, '91'], [19, '']]) {
    const fields = row.split('\t');
    fields[index] = value;
    assert.throws(() => parseOffer(fields.join('\t')), undefined, `field ${index}: ${value}`);
  }
});

test('CLI streams generated TSV and reports source and output errors', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'six-cities-cli-generate-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  const data = JSON.parse(readFileSync('mocks/mock-server-data.json', 'utf8')).data;
  const server = createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.end(request.url === '/invalid' ? 'invalid json' : JSON.stringify(data));
  });
  await new Promise((resolveReady, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveReady);
  });
  t.after(() => new Promise((resolveClosed) => server.close(resolveClosed)));
  const url = `http://127.0.0.1:${server.address().port}`;
  const output = join(directory, 'offers.tsv');
  const generated = await cli(['--generate', '1000', output, url]);
  assert.equal(generated.code, 0, generated.stderr);
  const rows = (await readFile(output, 'utf8')).trimEnd().split('\n');
  assert.equal(rows.length, 1000);
  rows.forEach((row) => parseOffer(row));
  assert.equal((await cli(['--generate', '1', output, `${url}/invalid`])).code, 1);
  assert.equal((await cli(['--generate', '1', join(directory, 'missing', 'offers.tsv'), url])).code, 1);
  assert.equal((await cli(['--generate', '-1', output, url])).code, 1);
});
