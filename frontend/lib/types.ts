export interface Person {
  id: number;
  username: string;
  displayName: string | null;
  avatar?: string | null;
}

export interface Me extends Person {
  role: 'ADMIN' | 'USER';
  avatar: string | null;
  allowSearch: boolean;
  createdAt: string;
}

export interface Member extends Person {
  avatar: string | null;
  lastSeenAt: string | null;
  online: boolean;
  role: 'OWNER' | 'MEMBER';
  lastReadId: number;
}

export interface MessagePreview {
  id: number;
  type: MessageType;
  content: string;
  deletedAt: string | null;
  createdAt: string;
  sender: Person;
  attachment: { name: string } | null;
}

export type MessageType = 'text' | 'image' | 'voice' | 'file' | 'system';

export interface Attachment {
  id: string;
  kind: 'image' | 'voice' | 'file';
  name: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  duration: number | null;
}

export interface Message {
  id: number;
  clientId: string | null;
  conversationId: number;
  type: MessageType;
  content: string;
  sender: Person;
  attachment: Attachment | null;
  reactions: Array<{ emoji: string; userIds: number[] }>;
  replyTo: { id: number; type: MessageType; content: string; deleted: boolean; sender: Person } | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export interface Conversation {
  id: number;
  isGroup: boolean;
  name: string | null;
  avatar: string | null;
  inviteLink: string | null;
  role: 'OWNER' | 'MEMBER';
  muted: boolean;
  lastReadId: number;
  unread: number;
  lastMessageAt: string;
  lastMessage: MessagePreview | null;
  pinned: MessagePreview | null;
  members: Member[];
}

export interface OutboxItem {
  clientId: string;
  userId: number;
  conversationId: number;
  content: string;
  replyTo: Message['replyTo'];
  createdAt: string;
  error?: string;
}

export interface InviteCode {
  id: number;
  code: string;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
  creator?: { username: string; displayName: string | null };
}

export interface AdminUser extends Me {
  isActive: boolean;
  online: boolean;
  lastSeenAt: string | null;
  _count: { sentMessages: number; memberships: number };
}

export interface LogEntry {
  id: number;
  action: string;
  ip: string;
  meta: Record<string, unknown>;
  targetName: string | null;
  createdAt: string;
  user: { id: number; username: string; displayName: string | null } | null;
}

export interface Stats {
  users: { total: number; active: number; online: number };
  messages: { days: Array<{ day: string; count: number }>; twoWeeks: number; week: number };
  conversations: { groups: number; directs: number };
  invites: { active: number; seats: number };
  logs: LogEntry[];
}

export interface Service {
  name: 'nginx' | 'frontend' | 'backend' | 'postgres';
  state: 'up' | 'down' | 'unknown';
  ms: number | null;
}
