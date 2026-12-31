import assert from 'node:assert/strict';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { Client } from 'pg';
import { io as connect, Socket } from 'socket.io-client';

// Runs against a throwaway database: set TEST_DATABASE_URL to a server where the
// user may create databases.
const serverUrl = new URL(process.env.TEST_DATABASE_URL || 'postgresql://postgres@localhost:5432/postgres');
const dbName = `gozar_test_${Date.now()}`;
const dbUrl = new URL(serverUrl);
dbUrl.pathname = `/${dbName}`;

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = dbUrl.toString();
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), 'gozar-'));

type Json = Record<string, any>;
let base = '';
let stop: () => Promise<void>;
let prisma: typeof import('../src/db').prisma;
const sockets: Socket[] = [];

const admin = async (sql: string) => {
  const db = new Client({ connectionString: serverUrl.toString() });
  await db.connect();
  await db.query(sql).finally(() => db.end());
};

const call = async (method: string, url: string, token?: string, body?: unknown) => {
  const form = body instanceof FormData;
  const res = await fetch(base + url, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form ? body : body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as Json };
};

const register = async (username: string, inviteCode = 'TESTCODE') => {
  const res = await call('POST', '/auth/register', undefined, { username, password: 'secret123', inviteCode });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { token: res.body.token as string, id: res.body.user.id as number, username };
};

const open = async (token: string) => {
  const socket = connect(base, { auth: { token }, path: '/socket.io/', reconnection: false, forceNew: true });
  sockets.push(socket);
  const events: Array<{ event: string; data: Json }> = [];
  socket.onAny((event, data) => events.push({ event, data }));
  await new Promise<void>((resolve, reject) => {
    socket.once('ready', () => resolve());
    socket.once('connect_error', reject);
  });
  const wait = async (event: string, match: (d: Json) => boolean = () => true) => {
    for (let i = 0; i < 100; i++) {
      const hit = events.find((e) => e.event === event && match(e.data));
      if (hit) return hit.data;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`No "${event}" event arrived`);
  };
  return { socket, events, wait, send: (data: Json) => socket.emitWithAck('message:send', data) as Promise<Json> };
};

before(async () => {
  await admin(`CREATE DATABASE ${dbName}`);
  const { migrate } = await import('../src/utils/migrate');
  await migrate(process.env.DATABASE_URL);
  ({ prisma } = await import('../src/db'));
  const bcrypt = (await import('bcrypt')).default;
  const root = await prisma.user.create({
    data: { username: 'root', role: 'ADMIN', passwordHash: await bcrypt.hash('rootpass', 4) },
  });
  await prisma.inviteCode.create({ data: { code: 'TESTCODE', maxUses: 100, createdBy: root.id } });

  const { createApp } = await import('../src/app');
  const { httpServer, io } = createApp();
  await new Promise<void>((r) => httpServer.listen(0, r));
  base = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  stop = async () => {
    await new Promise<void>((r) => io.close(() => r()));
    await prisma.$disconnect();
  };
});

after(async () => {
  sockets.forEach((s) => s.disconnect());
  await stop?.();
  await admin(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
});

const login = async (username: string, password: string) => call('POST', '/auth/login', undefined, { username, password });

test('an invite code never admits more people than its limit', async () => {
  const root = (await login('root', 'rootpass')).body;
  const { invite } = (await call('POST', '/admin/invites', root.token, { maxUses: 2 })).body;
  const results = await Promise.all(
    ['race1', 'race2', 'race3', 'race4', 'race5'].map((username) =>
      call('POST', '/auth/register', undefined, { username, password: 'secret123', inviteCode: invite.code })
    )
  );
  assert.equal(results.filter((r) => r.status === 201).length, 2);
  assert.equal((await prisma.inviteCode.findUniqueOrThrow({ where: { id: invite.id } })).usedCount, 2);
});

test('usernames are unique regardless of letter case', async () => {
  await register('casey');
  const res = await call('POST', '/auth/register', undefined, { username: 'CASEY', password: 'secret123', inviteCode: 'TESTCODE' });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /قبلاً ثبت شده/);
});

test('messages reach members in real time and never outsiders', async () => {
  const [a, b, eve] = [await register('alice'), await register('bob'), await register('eve')];
  const [sa, sb, se] = [await open(a.token), await open(b.token), await open(eve.token)];
  const { conversation } = (await call('POST', `/conversations/direct/${b.id}`, a.token)).body;
  const again = (await call('POST', `/conversations/direct/${a.id}`, b.token)).body;
  assert.equal(again.conversation.id, conversation.id);

  // Version 1 let any signed-in client join any room by its number.
  se.socket.emit('conversation:join', conversation.id);
  const reply = await sa.send({ conversationId: conversation.id, clientId: 'c1', content: 'سلام' });
  assert.equal(reply.message.content, 'سلام');
  await sb.wait('message:new', (m) => m.id === reply.message.id);

  const blocked = await se.send({ conversationId: conversation.id, clientId: 'x', content: 'hi' });
  assert.ok(blocked.error);
  assert.equal((await call('GET', `/conversations/${conversation.id}/messages`, eve.token)).status, 403);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(se.events.filter((e) => e.event === 'message:new').length, 0);
});

test('resending with the same clientId stores one message', async () => {
  const [a, b] = [await register('dup1'), await register('dup2')];
  const sa = await open(a.token);
  const { conversation } = (await call('POST', `/conversations/direct/${b.id}`, a.token)).body;
  const input = { conversationId: conversation.id, clientId: 'same', content: 'once' };
  const replies = await Promise.all([sa.send(input), sa.send(input), sa.send(input)]);
  assert.equal(new Set(replies.map((r) => r.message.id)).size, 1);
  assert.equal(await prisma.message.count({ where: { conversationId: conversation.id } }), 1);
});

test('unread counts, read receipts, replies, reactions, edits and deletes', async () => {
  const [a, b] = [await register('carl'), await register('dana')];
  const [sa, sb] = [await open(a.token), await open(b.token)];
  const { conversation } = (await call('POST', `/conversations/direct/${b.id}`, a.token)).body;
  const cid = conversation.id;
  const first = (await sa.send({ conversationId: cid, clientId: '1', content: 'one' })).message;
  await sa.send({ conversationId: cid, clientId: '2', content: 'two' });

  const unread = async (token: string) => (await call('GET', `/conversations/${cid}`, token)).body.conversation.unread;
  assert.equal(await unread(b.token), 2);
  assert.equal(await unread(a.token), 0);

  sb.socket.emit('message:read', { conversationId: cid, messageId: first.id });
  await sa.wait('read', (d) => d.userId === b.id && d.lastReadId === first.id);
  assert.equal(await unread(b.token), 1);

  const reply = (await sb.send({ conversationId: cid, clientId: 'r', content: 'answer', replyToId: first.id })).message;
  assert.equal(reply.replyTo.content, 'one');

  const react = (emoji: string) => call('PUT', `/messages/${first.id}/reactions`, b.token, { emoji });
  assert.deepEqual((await react('🔥')).body.message.reactions, [{ emoji: '🔥', userIds: [b.id] }]);
  assert.deepEqual((await react('🔥')).body.message.reactions, []);
  assert.equal((await react('<b>')).status, 400);

  assert.equal((await call('PATCH', `/messages/${first.id}`, b.token, { content: 'hacked' })).status, 403);
  const edited = await call('PATCH', `/messages/${first.id}`, a.token, { content: 'one!' });
  assert.ok(edited.body.message.editedAt);
  await sb.wait('message:update', (m) => m.content === 'one!');

  assert.equal((await call('PUT', `/conversations/${cid}/pin`, b.token, { messageId: first.id })).body.conversation.pinned.id, first.id);
  assert.equal((await call('GET', `/messages/search?q=answ`, a.token)).body.messages.length, 1);
  assert.equal((await call('DELETE', `/messages/${first.id}`, b.token)).status, 403);
  const removed = await call('DELETE', `/messages/${first.id}`, a.token);
  assert.equal(removed.body.message.content, '');
  assert.equal((await call('GET', `/conversations/${cid}`, a.token)).body.conversation.pinned, null);
});

test('groups: preview, join, roles, invite rotation and removal', async () => {
  const [owner, guest, third] = [await register('owner'), await register('guest'), await register('third')];
  const so = await open(owner.token);
  const sg = await open(guest.token);
  const { conversation: g } = (await call('POST', '/conversations/group', owner.token, { name: 'کوهنوردی', memberIds: [] })).body;

  const preview = await call('GET', `/conversations/invite/${g.inviteLink}`, guest.token);
  assert.equal(preview.body.group.memberCount, 1);
  assert.equal(preview.body.group.conversationId, null);
  assert.equal((await call('GET', `/conversations/${g.id}`, guest.token)).status, 403);

  await call('POST', `/conversations/join/${g.inviteLink}`, guest.token);
  await so.send({ conversationId: g.id, clientId: 'hi', content: 'welcome' });
  await sg.wait('message:new', (m) => m.content === 'welcome');

  assert.equal((await call('PATCH', `/conversations/${g.id}`, guest.token, { name: 'mine' })).status, 403);
  assert.equal((await call('DELETE', `/conversations/${g.id}/members/${owner.id}`, guest.token)).status, 403);

  const rotated = await call('POST', `/conversations/${g.id}/invite`, owner.token);
  assert.notEqual(rotated.body.conversation.inviteLink, g.inviteLink);
  assert.equal((await call('POST', `/conversations/join/${g.inviteLink}`, third.token)).status, 404);

  await call('DELETE', `/conversations/${g.id}/members/${guest.id}`, owner.token);
  await sg.wait('conversation:removed', (d) => d.id === g.id);
  await so.send({ conversationId: g.id, clientId: 'secret', content: 'after removal' });
  await new Promise((r) => setTimeout(r, 100));
  assert.ok(!sg.events.some((e) => e.event === 'message:new' && e.data.content === 'after removal'));
});

test('uploads are typed by content and tied to their sender', async () => {
  const [a, b] = [await register('upa'), await register('upb')];
  const sa = await open(a.token);
  const sb = await open(b.token);
  const { conversation } = (await call('POST', `/conversations/direct/${b.id}`, a.token)).body;
  const upload = async (token: string, kind: string, bytes: BlobPart, name: string) => {
    const form = new FormData();
    form.set('kind', kind);
    form.set('file', new Blob([bytes]), name);
    return call('POST', '/uploads', token, form);
  };
  assert.equal((await upload(a.token, 'image', '<svg onload=alert(1)>', 'x.png')).status, 400);

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const image = (await upload(a.token, 'image', png, 'عکس.png')).body;
  assert.ok((await sb.send({ conversationId: conversation.id, clientId: 's', content: '', attachmentId: image.id })).error);
  const sent = (await sa.send({ conversationId: conversation.id, clientId: 'i', content: 'ببین', attachmentId: image.id })).message;
  assert.equal(sent.type, 'image');
  assert.equal(sent.attachment.name, 'عکس.png');

  const page = (await upload(a.token, 'file', '<script>alert(1)</script>', 'page.html')).body;
  const res = await fetch(`${base}/uploads/${page.id}`);
  assert.equal(res.headers.get('content-type'), 'application/octet-stream');
  assert.match(res.headers.get('content-disposition') ?? '', /^attachment/);

  const file = path.join(process.env.UPLOAD_DIR!, image.id);
  assert.ok(existsSync(file));
  await call('DELETE', `/messages/${sent.id}`, a.token);
  assert.ok(!existsSync(file));
  assert.equal((await fetch(`${base}/uploads/${image.id}`)).status, 404);
});

test('blocking and password reset end the session at once', async () => {
  const root = (await login('root', 'rootpass')).body;
  const u = await register('target');
  const su = await open(u.token);
  assert.equal((await call('GET', '/admin/stats', u.token)).status, 403);

  await call('PATCH', `/admin/users/${u.id}/toggle-active`, root.token);
  await su.wait('session:revoked');
  assert.equal((await call('GET', '/auth/me', u.token)).status, 401);
  assert.equal((await login('target', 'secret123')).status, 403);
  await call('PATCH', `/admin/users/${u.id}/toggle-active`, root.token);
  assert.equal((await call('GET', '/auth/me', u.token)).status, 200);

  await call('PATCH', `/admin/users/${u.id}/reset-password`, root.token, { password: 'brandnew1' });
  assert.equal((await call('GET', '/auth/me', u.token)).status, 401);
  assert.equal((await login('target', 'brandnew1')).status, 200);
});

test('presence stays online until the last tab closes', async () => {
  const [a, b] = [await register('tabs'), await register('watcher')];
  await call('POST', `/conversations/direct/${b.id}`, a.token);
  const sb = await open(b.token);
  const [t1, t2] = [await open(a.token), await open(a.token)];
  await sb.wait('presence', (d) => d.userId === a.id && d.online);
  t1.socket.disconnect();
  await new Promise((r) => setTimeout(r, 100));
  assert.ok(!sb.events.some((e) => e.event === 'presence' && e.data.online === false));
  t2.socket.disconnect();
  await sb.wait('presence', (d) => d.userId === a.id && !d.online);
});

test('admin dashboard, logs and user deletion', async () => {
  const root = (await login('root', 'rootpass')).body;
  const stats = (await call('GET', '/admin/stats', root.token)).body;
  assert.equal(stats.messages.days.length, 14);
  assert.ok(stats.messages.twoWeeks > 0);
  assert.equal(stats.messages.days.at(-1).count, stats.messages.twoWeeks);
  const services = (await call('GET', '/admin/services', root.token)).body.services as Json[];
  assert.equal(services.find((s) => s.name === 'postgres')?.state, 'up');
  assert.equal(services.find((s) => s.name === 'nginx')?.state, 'unknown');

  const [gone, peer] = [await register('gone'), await register('peer')];
  const sg = await open(gone.token);
  const { conversation } = (await call('POST', `/conversations/direct/${peer.id}`, gone.token)).body;
  await sg.send({ conversationId: conversation.id, clientId: 'z', content: 'bye' });
  assert.equal((await call('DELETE', `/admin/users/${gone.id}`, root.token)).status, 200);
  assert.equal((await call('GET', '/conversations', peer.token)).body.conversations.length, 0);
  const logs = (await call('GET', '/admin/logs?group=account', root.token)).body.logs as Json[];
  assert.equal(logs[0].targetName, 'gone');
});

test('changing a password keeps this device and signs out the others', async () => {
  const u = await register('pass');
  assert.equal((await call('POST', '/auth/password', u.token, { current: 'wrong', next: 'another1' })).status, 400);
  const [here, elsewhere] = [await open(u.token), await open(u.token)];
  const change = { current: 'secret123', next: 'another1', socketId: here.socket.id };
  const res = await call('POST', '/auth/password', u.token, change);
  await elsewhere.wait('session:revoked');
  assert.ok(here.socket.connected);
  assert.ok(!here.events.some((e) => e.event === 'session:revoked'));
  assert.equal((await call('GET', '/auth/me', u.token)).status, 401);
  assert.equal((await call('GET', '/auth/me', res.body.token)).status, 200);
});

test('metrics are exposed for Prometheus', async () => {
  const body = await (await fetch(`${base}/metrics`)).text();
  assert.match(body, /gozar_messages_total\{type="text"\} \d+/);
  assert.match(body, /gozar_http_request_duration_seconds_bucket/);
});
