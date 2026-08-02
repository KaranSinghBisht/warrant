import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getEnv } from "@/lib/env";
import * as schema from "./schema";

/**
 * Single pooled postgres client, reused across hot reloads in dev.
 */
declare global {
  var __warrantSql: ReturnType<typeof postgres> | undefined;
}

const sql =
  global.__warrantSql ?? postgres(getEnv().DATABASE_URL, { max: 5 });

if (process.env.NODE_ENV !== "production") {
  global.__warrantSql = sql;
}

export const db = drizzle(sql, { schema });
export { schema };
