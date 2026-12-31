import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { Client } from 'pg';
import { migrate } from '../src/utils/migrate';

const serverUrl = new URL(process.env.TEST_DATABASE_URL || 'postgresql://postgres@localhost:5432/postgres');
const dbName = `gozar_upgrade_${Date.now()}`;
const dbUrl = new URL(serverUrl);
dbUrl.pathname = `/${dbName}`;

const query = async (url: URL, sql: string) => {
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  return db.query(sql).finally(() => db.end());
};

before(() => query(serverUrl, `CREATE DATABASE ${dbName}`));
after(() => query(serverUrl, `DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`));

test('a version 1 database created by `prisma db push` upgrades without losing chats', async () => {
  const v1 = path.join(__dirname, '../prisma/migrations/0001_init/migration.sql');
  await query(dbUrl, readFileSync(v1, 'utf8'));
  await query(
    dbUrl,
    `INSERT INTO "User" ("username","passwordHash") VALUES ('u1','x'),('u2','x'),('u3','x');
     INSERT INTO "Conversation" ("isGroup","name","inviteLink") VALUES (false,NULL,NULL),(true,'گروه','link-a'),(true,'قدیمی','link-b'),(false,NULL,NULL);
     INSERT INTO "_ConversationParticipants" VALUES (1,1),(1,2),(2,1),(2,2),(2,3),(3,2),(3,3),(4,1);
     INSERT INTO "Message" ("content","senderId","conversationId") VALUES ('a',1,1),('b',2,1),('c',3,2);
     INSERT INTO "Log" ("userId","action","ip","meta") VALUES (3,'GROUP_CREATED','::1','{"groupName":"گروه","inviteLink":"link-a"}');`
  );

  assert.deepEqual(await migrate(dbUrl.toString()), ['0002_gozar']);
  assert.deepEqual(await migrate(dbUrl.toString()), []);

  const members = (await query(dbUrl, 'SELECT * FROM "Membership" ORDER BY 1, 2')).rows;
  assert.equal(members.length, 8);
  assert.ok(members.filter((m) => m.conversationId === 1).every((m) => m.lastReadId === 2));
  const owners = members.filter((m) => m.role === 'OWNER').map((m) => [m.conversationId, m.userId]);
  assert.deepEqual(owners, [[2, 3], [3, 2]]);
  const keys = (await query(dbUrl, 'SELECT "directKey" FROM "Conversation" ORDER BY "id"')).rows.map((r) => r.directKey);
  assert.deepEqual(keys, ['1:2', null, null, null]);
  assert.equal((await query(dbUrl, 'SELECT COUNT(*)::int AS n FROM "Message"')).rows[0].n, 3);
});
