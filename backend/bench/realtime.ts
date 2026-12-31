import 'dotenv/config';
import { performance } from 'node:perf_hooks';
import { io, Socket } from 'socket.io-client';
import { prisma } from '../src/db';
import { signToken } from '../src/utils/jwt';

// Measures delivery through a running server: groups of members who each send one
// message per second. Needs the server's DATABASE_URL and JWT_SECRET. The accounts
// and messages it creates are removed at the end.

const url = process.env.BENCH_URL || 'http://localhost:4000';
const users = Number(process.env.BENCH_USERS || 200);
const groupSize = Number(process.env.BENCH_GROUP || 20);
const seconds = Number(process.env.BENCH_SECONDS || 20);

const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const report = (name: string, values: number[]) => {
  const sorted = values.sort((a, b) => a - b);
  const [p50, p95, p99] = [0.5, 0.95, 0.99].map((p) => percentile(sorted, p).toFixed(1));
  console.log(`${name.padEnd(28)} p50 ${p50} ms   p95 ${p95} ms   p99 ${p99} ms   (n=${sorted.length})`);
};

const run = async () => {
  const prefix = `bench_${Date.now()}_`;
  const sockets: Socket[] = [];
  await prisma.user.createMany({
    data: Array.from({ length: users }, (_, i) => ({ username: `${prefix}${i}`, passwordHash: '!', allowSearch: false })),
  });
  const people = await prisma.user.findMany({ where: { username: { startsWith: prefix } }, orderBy: { id: 'asc' } });
  const groups: number[] = [];

  try {
    for (let i = 0; i < people.length; i += groupSize) {
      const members = people.slice(i, i + groupSize).map((p) => ({ userId: p.id }));
      const group = await prisma.conversation.create({ data: { isGroup: true, name: prefix, members: { create: members } } });
      groups.push(group.id);
    }

    const sentAt = new Map<string, number>();
    const stored: number[] = [];
    const delivered: number[] = [];
    let failed = 0;

    const connecting = performance.now();
    await Promise.all(
      people.map(
        (p) =>
          new Promise<void>((resolve, reject) => {
            const token = signToken({ userId: p.id, username: p.username, role: p.role, tv: 0 });
            const socket = io(url, { auth: { token }, transports: ['websocket'], forceNew: true });
            sockets.push(socket);
            socket.once('ready', () => resolve());
            socket.once('connect_error', reject);
            socket.on('message:new', (m: { clientId: string; sender: { id: number } }) => {
              const start = sentAt.get(m.clientId);
              if (start && m.sender.id !== p.id) delivered.push(performance.now() - start);
            });
          })
      )
    );
    console.log(`${users} sockets ready in ${Math.round(performance.now() - connecting)} ms`);

    const send = async (index: number, round: number) => {
      const clientId = `${prefix}${index}_${round}`;
      const start = performance.now();
      sentAt.set(clientId, start);
      const reply = await sockets[index]
        .timeout(10000)
        .emitWithAck('message:send', {
          conversationId: groups[Math.floor(index / groupSize)],
          clientId,
          content: 'پیام آزمایشی برای سنجش تأخیر',
        })
        .catch(() => ({}));
      if (reply.message) stored.push(performance.now() - start);
      else failed += 1;
    };

    // Senders are spread over the second, like real people, not fired in one burst.
    await Promise.all(
      people.map(async (_, index) => {
        await new Promise((r) => setTimeout(r, (index / users) * 1000));
        for (let round = 0; round < seconds; round++) {
          void send(index, round);
          await new Promise((r) => setTimeout(r, 1000));
        }
      })
    );
    await new Promise((r) => setTimeout(r, 2000));

    const expected = stored.length * (groupSize - 1);
    console.log(`${stored.length} messages stored, ${failed} failed, ${delivered.length}/${expected} deliveries`);
    report('send -> stored (ack)', stored);
    report('send -> seen by a member', delivered);
  } finally {
    sockets.forEach((s) => s.disconnect());
    await prisma.conversation.deleteMany({ where: { id: { in: groups } } });
    await prisma.user.deleteMany({ where: { username: { startsWith: prefix } } });
    await prisma.$disconnect();
  }
};

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
