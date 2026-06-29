import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";

import { getServerEnv } from "@config/env";
import * as schema from "./schema";

const { Pool } = pg;

let pool: pg.Pool | null = null;
let database: NodePgDatabase<typeof schema> | null = null;

export function getDb() {
  if (database) {
    return database;
  }

  const env = getServerEnv();
  pool = new Pool({ connectionString: env.DATABASE_URL });
  database = drizzle(pool, { schema });
  return database;
}

export async function closeDb() {
  await pool?.end();
  pool = null;
  database = null;
}

export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_target, property, receiver) {
    return Reflect.get(getDb(), property, receiver);
  },
});
