import 'dotenv/config';
import { createHash, randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import { Client } from 'pg';

// Applies prisma/migrations with plain SQL and records them in Prisma's own
// _prisma_migrations table, so `prisma migrate` stays usable in development.
// The runtime image therefore needs no Prisma engine download, which matters on
// networks where binaries.prisma.sh is unreachable.

const MIGRATIONS_DIR = path.resolve(__dirname, '../../prisma/migrations');
const LOCK_ID = 72707369;

export const migrate = async (databaseUrl = process.env.DATABASE_URL): Promise<string[]> => {
  const db = new Client({ connectionString: databaseUrl });
  await db.connect();
  const applied: string[] = [];

  try {
    await db.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    const { rows: before } = await db.query(
      `SELECT to_regclass('"_prisma_migrations"') AS history, to_regclass('"User"') AS users`
    );
    await db.query(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" VARCHAR(36) PRIMARY KEY NOT NULL,
        "checksum" VARCHAR(64) NOT NULL,
        "finished_at" TIMESTAMPTZ,
        "migration_name" VARCHAR(255) NOT NULL,
        "logs" TEXT,
        "rolled_back_at" TIMESTAMPTZ,
        "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      )`);

    const names = fs
      .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    const record = (name: string, sql: string) =>
      db.query(
        `INSERT INTO "_prisma_migrations" ("id","checksum","migration_name","finished_at","applied_steps_count")
         VALUES ($1,$2,$3,now(),1)`,
        [randomUUID(), createHash('sha256').update(sql).digest('hex'), name]
      );

    // Version 1 created its tables with `prisma db push`, so it has no history yet.
    const createdByDbPush = !before[0].history && before[0].users;
    if (createdByDbPush) {
      const first = names[0];
      await record(first, fs.readFileSync(path.join(MIGRATIONS_DIR, first, 'migration.sql'), 'utf8'));
      console.log(`Existing database found, ${first} marked as applied`);
    }

    const { rows } = await db.query(
      `SELECT "migration_name" FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL`
    );
    const done = new Set(rows.map((r) => r.migration_name as string));

    for (const name of names) {
      if (done.has(name)) continue;
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, name, 'migration.sql'), 'utf8');
      await db.query('BEGIN');
      try {
        await db.query(sql);
        await record(name, sql);
        await db.query('COMMIT');
      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      }
      applied.push(name);
      console.log(`Applied ${name}`);
    }
    if (applied.length === 0) console.log('Database is up to date');
    return applied;
  } finally {
    await db.end();
  }
};

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
}
