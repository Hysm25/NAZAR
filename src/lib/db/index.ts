import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;

let cachedDb: Database | null = null;

/**
 * Returns a singleton Drizzle PostgreSQL client when DATABASE_URL is configured.
 * Returns null when DATABASE_URL is unset so local UI development can fall back to seed data.
 */
export function getDb(): Database | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;

  if (!cachedDb) {
    const client = postgres(url, {
      max: 5,
      idle_timeout: 20,
      connect_timeout: 5,
    });
    cachedDb = drizzle(client, { schema });
  }

  return cachedDb;
}
