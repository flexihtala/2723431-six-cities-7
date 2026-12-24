import {Config} from './config.interface.js';

export function getDatabaseUri(config: Config): string {
  const host = config.get('dbHost');
  const address = host.includes(':') ? `[${host}]` : host;
  return `mongodb://${address}:${config.get('dbPort')}/${encodeURIComponent(config.get('dbName'))}`;
}
