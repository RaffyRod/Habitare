import { readMigrationFiles } from "drizzle-orm/migrator";
import postgres from "postgres";

/**
 * Apply Drizzle SQL migrations one file per transaction.
 *
 * Drizzle's built-in `migrate()` wraps *all* pending files in a single TX.
 * PostgreSQL forbids using a newly added enum label until that TX commits
 * (55P04), so ADD VALUE in 0022 + use in 0030 fails on a fresh database.
 */
export async function migratePostgres(
  databaseUrl: string,
  migrationsFolder: string,
): Promise<void> {
  const sql = postgres(databaseUrl, { max: 1 });

  await sql`CREATE SCHEMA IF NOT EXISTS drizzle`;
  await sql`
    CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    )
  `;

  const applied = await sql<{ created_at: string | number | bigint }[]>`
    SELECT created_at
    FROM drizzle.__drizzle_migrations
    ORDER BY created_at DESC
    LIMIT 1
  `;
  const lastCreatedAt = applied[0] ? Number(applied[0].created_at) : null;

  const migrations = readMigrationFiles({ migrationsFolder });

  for (const migration of migrations) {
    if (lastCreatedAt != null && lastCreatedAt >= migration.folderMillis) {
      continue;
    }

    await sql.begin(async (tx) => {
      for (const stmt of migration.sql) {
        const trimmed = stmt.trim();
        if (!trimmed) continue;
        await tx.unsafe(trimmed);
      }
      await tx`
        INSERT INTO drizzle.__drizzle_migrations ("hash", "created_at")
        VALUES (${migration.hash}, ${migration.folderMillis})
      `;
    });
  }

  await sql.end();
}
