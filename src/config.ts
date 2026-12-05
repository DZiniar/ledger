import { resolve } from "node:path";

export interface Config {
  port: number;
  databasePath: string;
  demoDbDir: string;
  sessionSecret: string;
  isProduction: boolean;
}

const DEV_SECRET = "ledger-development-secret-change-me";

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const isProduction = env.NODE_ENV === "production";
  const sessionSecret = env.SESSION_SECRET?.trim() || (isProduction ? "" : DEV_SECRET);

  if (!sessionSecret) {
    throw new Error("SESSION_SECRET is required in production");
  }

  return {
    port: Number(env.PORT ?? 3400),
    databasePath: resolve(env.DATABASE_PATH ?? "./data/ledger.db"),
    demoDbDir: resolve(env.DEMO_DB_DIR ?? "./data/demo"),
    sessionSecret,
    isProduction,
  };
}
