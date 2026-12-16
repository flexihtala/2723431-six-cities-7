export interface AppConfig {
  port: number;
  dbHost: string;
  dbPort: number;
  dbName: string;
  salt: string;
}

export interface Config {
  get<T extends keyof AppConfig>(key: T): AppConfig[T];
}
