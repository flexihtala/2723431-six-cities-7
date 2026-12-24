import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

test('configuration requires every service setting and validates values before startup', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'six-cities-config-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  const moduleUrl = pathToFileURL(resolve('dist/config/convict.config.js')).href;
  const script = `import 'reflect-metadata';
    const {ConvictConfig} = await import(${JSON.stringify(moduleUrl)});
    const config = new ConvictConfig();
    console.log(config.get('port'), config.get('dbPort'), config.get('dbName'));`;
  // Запускаем из временной директории: локальный .env не должен влиять на проверки.
  const metadataUrl = pathToFileURL(resolve('node_modules/reflect-metadata/Reflect.js')).href;
  const source = script.replace("'reflect-metadata'", JSON.stringify(metadataUrl));
  const settings = {PORT: '4000', DB_HOST: '127.0.0.1', DB_PORT: '27017', DB_NAME: 'six-cities-test',
    SALT: 'test-secret', UPLOAD_DIRECTORY: './uploads'};
  function run(changes = {}) {
    return spawnSync(process.execPath, ['--input-type=module', '-e', source], {
      cwd: directory, env: {...process.env, ...settings, ...changes}, encoding: 'utf8'
    });
  }
  const valid = run();
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /4000 27017 six-cities-test/);
  for (const key of Object.keys(settings)) {
    const missing = run({[key]: undefined});
    assert.notEqual(missing.status, 0, key);
    assert.match(missing.stderr, new RegExp(key.replaceAll('_', ''), 'i'));
    assert.notEqual(run({[key]: ''}).status, 0, `${key} must not be empty`);
  }
  for (const changes of [{PORT: '0'}, {PORT: '65536'}, {PORT: '1.5'}, {DB_PORT: '-1'},
    {DB_HOST: 'invalid host'}, {DB_NAME: ' '}, {UPLOAD_DIRECTORY: ' '}, {SALT: ' '}]) {
    assert.notEqual(run(changes).status, 0, JSON.stringify(changes));
  }
});
