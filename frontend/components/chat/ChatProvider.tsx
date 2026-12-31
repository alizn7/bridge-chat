'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useSession } from '@/components/SessionProvider';
import { ApiError, api, uploadFile } from '@/lib/api';
import { randomId, readStore, writeStore } from '@/lib/browser';
import { conversationName, messageSummary, num, personName } from '@/lib/format';
import { prepareImage } from '@/lib/image';
import { notify } from '@/lib/notify';
import { closeSocket, getSocket } from '@/lib/socket';
import type { Conversation, Message, MessagePreview, OutboxItem, Person } from '@/lib/types';

export interface Thread {
  messages: Message[];
  hasMore: boolean;
  hasNewer: boolean;
}

export interface Upload {
  clientId: string;
  conversationId: number;
  kind: 'image' | 'voice' | 'file';
  name: string;
  size: number;
  preview: string | null;
  width?: number;
  height?: number;
  duration?: number;
  caption: string;
  replyTo: Message['replyTo'];
  blob: Blob;
  progress: number;
  createdAt: string;
  error?: string;
}

interface State {
  loaded: boolean;
  conversations: Record<number, Conversation>;
  threads: Record<number, Thread>;
  typing: Record<number, Record<number, string>>;
}

type Action =
  | { type: 'conversations'; list: Conversation[] }
  | { type: 'conversation'; item: Conversation }
  | { type: 'remove-conversation'; id: number }
  | { type: 'patch-conversation'; id: number; patch: (c: Conversation) => Conversation }
  | { type: 'thread'; id: number; thread: Thread }
  | { type: 'merge-latest'; id: number; thread: Thread }
  | { type: 'drop-threads'; keep: number | null }
  | { type: 'older'; id: number; messages: Message[]; hasMore: boolean }
  | { type: 'newer'; id: number; messages: Message[]; hasNewer: boolean }
  | { type: 'message'; message: Message; countUnread: boolean; mine: boolean }
  | { type: 'update'; message: Message }
  | { type: 'presence'; userId: number; online: boolean; lastSeenAt: string | null }
  | { type: 'online'; ids: number[] }
  | { type: 'person'; person: Person }
  | { type: 'typing'; conversationId: number; userId: number; name: string; active: boolean };

const mergeById = (a: Message[], b: Message[]) => {
  const map = new Map(a.map((m) => [m.id, m]));
  for (const m of b) map.set(m.id, m);
  return [...map.values()].sort((x, y) => x.id - y.id);
};

const toPreview = (m: Message): MessagePreview => ({
  id: m.id,
  type: m.type,
  content: m.content.slice(0, 160),
  deletedAt: m.deletedAt,
  createdAt: m.createdAt,
  sender: m.sender,
  attachment: m.attachment,
});

const mapConversations = (state: State, fn: (c: Conversation) => Conversation): State => ({
  ...state,
  conversations: Object.fromEntries(Object.values(state.conversations).map((c) => [c.id, fn(c)])),
});

const withThread = (state: State, id: number, fn: (t: Thread) => Thread): State => {
  const thread = state.threads[id];
  return thread ? { ...state, threads: { ...state.threads, [id]: fn(thread) } } : state;
};

const withConversation = (state: State, id: number, fn: (c: Conversation) => Conversation): State => {
  const c = state.conversations[id];
  return c ? { ...state, conversations: { ...state.conversations, [id]: fn(c) } } : state;
};

const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'conversations':
      return { ...state, loaded: true, conversations: Object.fromEntries(action.list.map((c) => [c.id, c])) };
    case 'conversation':
      return { ...state, conversations: { ...state.conversations, [action.item.id]: action.item } };
    case 'remove-conversation': {
      const { [action.id]: _c, ...conversations } = state.conversations;
      const { [action.id]: _t, ...threads } = state.threads;
      return { ...state, conversations, threads };
    }
    case 'patch-conversation':
      return withConversation(state, action.id, action.patch);
    case 'thread':
      return { ...state, threads: { ...state.threads, [action.id]: action.thread } };
    case 'merge-latest': {
      const current = state.threads[action.id];
      const last = current?.messages.at(-1);
      const contiguous = current && !current.hasNewer && last && action.thread.messages[0]?.id <= last.id;
      const thread = contiguous
        ? { ...current, messages: mergeById(current.messages, action.thread.messages) }
        : action.thread;
      return { ...state, threads: { ...state.threads, [action.id]: thread } };
    }
    case 'drop-threads':
      return {
        ...state,
        threads: Object.fromEntries(Object.entries(state.threads).filter(([id]) => Number(id) === action.keep)),
      };
    case 'older':
      return withThread(state, action.id, (t) => ({
        ...t,
        messages: mergeById(t.messages, action.messages),
        hasMore: action.hasMore,
      }));
    case 'newer':
      return withThread(state, action.id, (t) => ({
        ...t,
        messages: mergeById(t.messages, action.messages),
        hasNewer: action.hasNewer,
      }));
    case 'message': {
      const { message: m } = action;
      const seen = (state.conversations[m.conversationId]?.lastMessage?.id ?? 0) >= m.id;
      let next = withThread(state, m.conversationId, (t) =>
        t.hasNewer ? t : { ...t, messages: mergeById(t.messages, [m]) }
      );
      if (!seen) {
        next = withConversation(next, m.conversationId, (c) => ({
          ...c,
          lastMessage: toPreview(m),
          lastMessageAt: m.createdAt,
          lastReadId: action.mine ? m.id : c.lastReadId,
          unread: action.mine ? 0 : c.unread + (action.countUnread ? 1 : 0),
        }));
      }
      const typing = { ...next.typing[m.conversationId] };
      delete typing[m.sender.id];
      return { ...next, typing: { ...next.typing, [m.conversationId]: typing } };
    }
    case 'update': {
      const { message: m } = action;
      const next = withThread(state, m.conversationId, (t) => ({
        ...t,
        messages: t.messages.map((x) => {
          if (x.id === m.id) return m;
          if (x.replyTo?.id !== m.id) return x;
          return { ...x, replyTo: { ...x.replyTo, content: m.content.slice(0, 160), deleted: Boolean(m.deletedAt) } };
        }),
      }));
      return withConversation(next, m.conversationId, (c) => ({
        ...c,
        lastMessage: c.lastMessage?.id === m.id ? toPreview(m) : c.lastMessage,
        pinned: c.pinned?.id === m.id ? toPreview(m) : c.pinned,
      }));
    }
    case 'presence':
      return mapConversations(state, (c) =>
        c.members.some((m) => m.id === action.userId)
          ? {
              ...c,
              members: c.members.map((m) =>
                m.id === action.userId
                  ? { ...m, online: action.online, lastSeenAt: action.lastSeenAt ?? m.lastSeenAt }
                  : m
              ),
            }
          : c
      );
    case 'online': {
      const ids = new Set(action.ids);
      return mapConversations(state, (c) => ({ ...c, members: c.members.map((m) => ({ ...m, online: ids.has(m.id) })) }));
    }
    case 'person': {
      const { person } = action;
      const next = mapConversations(state, (c) => ({
        ...c,
        members: c.members.map((m) => (m.id === person.id ? { ...m, ...person, avatar: person.avatar ?? null } : m)),
      }));
      return {
        ...next,
        threads: Object.fromEntries(
          Object.entries(next.threads).map(([id, t]) => [
            id,
            { ...t, messages: t.messages.map((m) => (m.sender.id === person.id ? { ...m, sender: person } : m)) },
          ])
        ),
      };
    }
    case 'typing': {
      const current = { ...state.typing[action.conversationId] };
      if (action.active) current[action.userId] = action.name;
      else delete current[action.userId];
      return { ...state, typing: { ...state.typing, [action.conversationId]: current } };
    }
  }
};

interface Chat extends State {
  connected: boolean;
  sorted: Conversation[];
  totalUnread: number;
  outbox: OutboxItem[];
  uploads: Upload[];
  setActive: (id: number | null) => void;
  refresh: (id: number) => Promise<void>;
  put: (c: Conversation) => void;
  openThread: (id: number, around?: number) => Promise<void>;
  loadOlder: (id: number) => Promise<void>;
  loadNewer: (id: number) => Promise<void>;
  markRead: (id: number, messageId: number) => void;
  sendText: (id: number, content: string, replyTo: Message['replyTo']) => void;
  sendFile: (id: number, file: File, caption: string, replyTo: Message['replyTo']) => Promise<void>;
  sendVoice: (id: number, blob: Blob, seconds: number, replyTo: Message['replyTo']) => void;
  retry: (clientId: string) => void;
  discard: (clientId: string) => void;
  setTyping: (id: number, active: boolean) => void;
}

const Context = createContext<Chat | null>(null);

export const useChat = () => {
  const value = useContext(Context);
  if (!value) throw new Error('useChat must be used inside ChatProvider');
  return value;
};

const OUTBOX_KEY = 'gozar_outbox';

const readOutbox = (userId: number): OutboxItem[] => {
  try {
    const list = JSON.parse(readStore(OUTBOX_KEY) || '[]');
    return Array.isArray(list) ? list.filter((i: OutboxItem) => i.userId === userId) : [];
  } catch {
    return [];
  }
};

export default function ChatProvider({ children }: { children: React.ReactNode }) {
  const { me, logout } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [state, dispatch] = useReducer(reducer, { loaded: false, conversations: {}, threads: {}, typing: {} });
  const [connected, setConnected] = useState(true);
  const [outbox, setOutboxState] = useState<OutboxItem[]>([]);
  const [uploads, setUploads] = useState<Upload[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const uploadsRef = useRef(uploads);
  uploadsRef.current = uploads;
  const outboxRef = useRef<OutboxItem[]>([]);
  const activeRef = useRef<number | null>(null);
  const flushing = useRef(false);
  const typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const setOutbox = useCallback((fn: (list: OutboxItem[]) => OutboxItem[]) => {
    outboxRef.current = fn(outboxRef.current);
    writeStore(OUTBOX_KEY, outboxRef.current.length ? JSON.stringify(outboxRef.current) : null);
    setOutboxState(outboxRef.current);
  }, []);

  const receive = useCallback(
    (message: Message) => {
      const mine = message.sender.id === me.id;
      const watching = activeRef.current === message.conversationId && !document.hidden;
      dispatch({ type: 'message', message, mine, countUnread: message.type !== 'system' });
      if (mine && message.clientId) setOutbox((list) => list.filter((i) => i.clientId !== message.clientId));
      return { mine, watching };
    },
    [me.id, setOutbox]
  );

  const refresh = useCallback(async (id: number) => {
    try {
      const { conversation } = await api.conversation(id);
      dispatch({ type: 'conversation', item: conversation });
    } catch (e) {
      if ((e as ApiError).status === 403) dispatch({ type: 'remove-conversation', id });
    }
  }, []);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    const socket = getSocket();
    try {
      for (;;) {
        const item = outboxRef.current.find((i) => !i.error);
        if (!item || !socket.connected) break;
        const reply = await socket
          .timeout(12000)
          .emitWithAck('message:send', {
            conversationId: item.conversationId,
            clientId: item.clientId,
            content: item.content,
            replyToId: item.replyTo?.id,
          })
          .catch(() => ({ retry: true }) as { message?: Message; error?: string; retry?: boolean });
        if (reply.message) receive(reply.message);
        else if (reply.retry) await new Promise((r) => setTimeout(r, 2500));
        else setOutbox((list) => list.map((i) => (i.clientId === item.clientId ? { ...i, error: reply.error } : i)));
      }
    } finally {
      flushing.current = false;
    }
  }, [receive, setOutbox]);

  useEffect(() => {
    outboxRef.current = readOutbox(me.id);
    setOutboxState(outboxRef.current);
    const socket = getSocket();
    let offlineTimer: ReturnType<typeof setTimeout> | undefined;

    const sync = async () => {
      try {
        const { conversations } = await api.conversations();
        dispatch({ type: 'conversations', list: conversations });
        const active = activeRef.current;
        dispatch({ type: 'drop-threads', keep: active });
        if (active && stateRef.current.threads[active] && !stateRef.current.threads[active].hasNewer) {
          dispatch({ type: 'merge-latest', id: active, thread: await api.messages(active) });
        }
      } catch (e) {
        if ((e as ApiError).status === 401) logout();
      }
    };

    const stopTyping = (conversationId: number, userId: number) => {
      const key = `${conversationId}:${userId}`;
      clearTimeout(typingTimers.current.get(key));
      typingTimers.current.delete(key);
      dispatch({ type: 'typing', conversationId, userId, name: '', active: false });
    };

    socket.on('ready', () => {
      clearTimeout(offlineTimer);
      setConnected(true);
      void sync();
      void flush();
    });
    socket.on('disconnect', () => {
      // A short drop is not worth a banner.
      clearTimeout(offlineTimer);
      offlineTimer = setTimeout(() => setConnected(false), 1500);
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'unauthorized') return logout();
      clearTimeout(offlineTimer);
      setConnected(false);
      // Socket.IO stops retrying when the server refuses the handshake.
      if (!socket.active) setTimeout(() => socket.connect(), 5000);
    });
    socket.on('message:new', (message: Message) => {
      const { mine, watching } = receive(message);
      const conversation = stateRef.current.conversations[message.conversationId];
      if (!conversation) void refresh(message.conversationId);
      if (!mine && message.type !== 'system' && !watching && !conversation?.muted) {
        const sender = personName(message.sender);
        const title = conversation?.isGroup ? `${sender} در ${conversationName(conversation, me.id)}` : sender;
        void notify(title, messageSummary(message), message.conversationId);
      }
    });
    socket.on('message:update', (message: Message) => dispatch({ type: 'update', message }));
    socket.on('read', (d: { conversationId: number; userId: number; lastReadId: number }) => {
      dispatch({
        type: 'patch-conversation',
        id: d.conversationId,
        patch: (c) => ({
          ...c,
          lastReadId: d.userId === me.id ? Math.max(c.lastReadId, d.lastReadId) : c.lastReadId,
          unread: d.userId === me.id && d.lastReadId >= (c.lastMessage?.id ?? 0) ? 0 : c.unread,
          members: c.members.map((m) => (m.id === d.userId ? { ...m, lastReadId: d.lastReadId } : m)),
        }),
      });
    });
    socket.on('presence', (d: { userId: number; online: boolean; lastSeenAt: string | null }) =>
      dispatch({ type: 'presence', ...d })
    );
    socket.on('typing', (d: { conversationId: number; userId: number; name: string; active: boolean }) => {
      stopTyping(d.conversationId, d.userId);
      if (!d.active) return;
      dispatch({ type: 'typing', ...d });
      typingTimers.current.set(
        `${d.conversationId}:${d.userId}`,
        setTimeout(() => stopTyping(d.conversationId, d.userId), 6000)
      );
    });
    socket.on('user:updated', (person: Person) => dispatch({ type: 'person', person }));
    socket.on('conversation:changed', ({ id }: { id: number }) => void refresh(id));
    socket.on('conversation:removed', ({ id }: { id: number }) => {
      if (activeRef.current === id) router.replace('/chat');
      dispatch({ type: 'remove-conversation', id });
    });
    socket.on('session:revoked', logout);
    socket.connect();
    void sync();

    const wake = () => {
      if (!document.hidden && !socket.connected) socket.connect();
    };
    // After a network change the old connection can look open while it is dead.
    const online = () => {
      socket.disconnect();
      socket.connect();
    };
    const offline = () => setConnected(false);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', wake);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', wake);
      clearTimeout(offlineTimer);
      closeSocket();
    };
  }, [me.id, flush, receive, refresh, logout, router]);

  const openThread = useCallback(async (id: number, around?: number) => {
    const thread = await api.messages(id, { around });
    dispatch({ type: 'thread', id, thread });
  }, []);

  const loadOlder = useCallback(async (id: number) => {
    const first = stateRef.current.threads[id]?.messages[0];
    if (!first) return;
    const page = await api.messages(id, { before: first.id });
    dispatch({ type: 'older', id, messages: page.messages, hasMore: page.hasMore });
  }, []);

  const loadNewer = useCallback(async (id: number) => {
    const last = stateRef.current.threads[id]?.messages.at(-1);
    if (!last) return;
    const page = await api.messages(id, { after: last.id });
    dispatch({ type: 'newer', id, messages: page.messages, hasNewer: page.hasNewer });
  }, []);

  const markRead = useCallback((id: number, messageId: number) => {
    const conversation = stateRef.current.conversations[id];
    if (!conversation || (conversation.lastReadId >= messageId && conversation.unread === 0)) return;
    getSocket().emit('message:read', { conversationId: id, messageId });
    dispatch({
      type: 'patch-conversation',
      id,
      patch: (c) => ({ ...c, unread: 0, lastReadId: Math.max(c.lastReadId, messageId) }),
    });
  }, []);

  const sendText = useCallback(
    (conversationId: number, content: string, replyTo: Message['replyTo']) => {
      const item = { clientId: randomId(), userId: me.id, conversationId, content, replyTo, createdAt: new Date().toISOString() };
      setOutbox((list) => [...list, item]);
      void flush();
    },
    [me.id, setOutbox, flush]
  );

  const removeUpload = useCallback((clientId: string) => {
    setUploads((list) =>
      list.filter((u) => {
        if (u.clientId === clientId && u.preview) URL.revokeObjectURL(u.preview);
        return u.clientId !== clientId;
      })
    );
  }, []);

  const runUpload = useCallback(
    async (upload: Upload) => {
      const patch = (p: Partial<Upload>) =>
        setUploads((list) => list.map((u) => (u.clientId === upload.clientId ? { ...u, ...p } : u)));
      try {
        patch({ error: undefined, progress: 0 });
        const { id } = await uploadFile(
          upload.blob,
          upload.name,
          { kind: upload.kind, width: upload.width, height: upload.height, duration: upload.duration },
          (progress) => patch({ progress })
        );
        const reply: { message?: Message; error?: string } = await getSocket()
          .timeout(15000)
          .emitWithAck('message:send', {
            conversationId: upload.conversationId,
            clientId: upload.clientId,
            content: upload.caption,
            replyToId: upload.replyTo?.id,
            attachmentId: id,
          });
        if (!reply.message) throw new Error(reply.error || 'فرستاده نشد');
        receive(reply.message);
        removeUpload(upload.clientId);
      } catch (e) {
        const message = e instanceof ApiError ? e.message : 'فرستاده نشد. دوباره امتحان کنید';
        patch({ error: message });
      }
    },
    [receive, removeUpload]
  );

  const queueUpload = useCallback(
    (upload: Upload) => {
      setUploads((list) => [...list, upload]);
      void runUpload(upload);
    },
    [runUpload]
  );

  const sendFile = useCallback(
    async (conversationId: number, file: File, caption: string, replyTo: Message['replyTo']) => {
      const image = await prepareImage(file);
      queueUpload({
        clientId: randomId(),
        conversationId,
        kind: image ? 'image' : 'file',
        name: image?.name ?? file.name,
        size: image?.blob.size ?? file.size,
        preview: image ? URL.createObjectURL(image.blob) : null,
        width: image?.width,
        height: image?.height,
        caption,
        replyTo,
        blob: image?.blob ?? file,
        progress: 0,
        createdAt: new Date().toISOString(),
      });
    },
    [queueUpload]
  );

  const sendVoice = useCallback(
    (conversationId: number, blob: Blob, seconds: number, replyTo: Message['replyTo']) => {
      const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
      queueUpload({
        clientId: randomId(),
        conversationId,
        kind: 'voice',
        name: `voice.${extension}`,
        size: blob.size,
        preview: null,
        duration: Math.max(1, Math.round(seconds)),
        caption: '',
        replyTo,
        blob,
        progress: 0,
        createdAt: new Date().toISOString(),
      });
    },
    [queueUpload]
  );

  const retry = useCallback(
    (clientId: string) => {
      const upload = uploadsRef.current.find((u) => u.clientId === clientId);
      if (upload) return void runUpload(upload);
      setOutbox((list) => list.map((i) => (i.clientId === clientId ? { ...i, error: undefined } : i)));
      void flush();
    },
    [flush, runUpload, setOutbox]
  );

  const discard = useCallback(
    (clientId: string) => {
      removeUpload(clientId);
      setOutbox((list) => list.filter((i) => i.clientId !== clientId));
    },
    [removeUpload, setOutbox]
  );

  const sorted = useMemo(
    () => Object.values(state.conversations).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
    [state.conversations]
  );
  const totalUnread = useMemo(() => sorted.reduce((sum, c) => sum + (c.muted ? 0 : c.unread), 0), [sorted]);

  useEffect(() => {
    document.title = totalUnread > 0 ? `(${num(totalUnread)}) گذر` : 'گذر';
  }, [totalUnread, pathname]);

  const setActive = useCallback((id: number | null) => {
    activeRef.current = id;
  }, []);
  const put = useCallback((item: Conversation) => dispatch({ type: 'conversation', item }), []);
  const setTyping = useCallback((conversationId: number, active: boolean) => {
    const socket = getSocket();
    if (socket.connected) socket.emit('typing', { conversationId, active });
  }, []);

  const value = useMemo<Chat>(
    () => ({
      ...state,
      connected,
      sorted,
      totalUnread,
      outbox,
      uploads,
      setActive,
      refresh,
      put,
      openThread,
      loadOlder,
      loadNewer,
      markRead,
      sendText,
      sendFile,
      sendVoice,
      retry,
      discard,
      setTyping,
    }),
    [
      state, connected, sorted, totalUnread, outbox, uploads, setActive, put, setTyping, refresh, openThread, loadOlder, loadNewer, markRead,
      sendText, sendFile, sendVoice, retry, discard,
    ]
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const reportError = (e: unknown) => {
  toast.error(e instanceof Error ? e.message : 'انجام نشد');
};
