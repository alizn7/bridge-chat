import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as conversations from '../services/conversation.service';
import * as invites from '../services/invite.service';
import * as messages from '../services/message.service';
import { AttachmentKind, saveUpload } from '../services/upload.service';
import { searchUsers, updateProfile } from '../services/user.service';
import { badRequest, idParam, optionalId, text } from '../utils/http';

const ip = (req: AuthRequest) => req.ip || 'unknown';

const avatar = (value: unknown, prefix: 'p' | 'g'): string | null => {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !new RegExp(`^${prefix}\\d{1,2}$`).test(value)) throw badRequest('تصویر نامعتبر است');
  return value;
};

export const findUsers = async (req: AuthRequest, res: Response) => {
  res.json({ users: await searchUsers(text(req.query.query, 40), req.user.id) });
};

export const patchMe = async (req: AuthRequest, res: Response) => {
  const { body } = req;
  const data: Parameters<typeof updateProfile>[1] = {};
  if (body.displayName !== undefined) data.displayName = text(body.displayName, 40) || null;
  if (body.avatar !== undefined) data.avatar = avatar(body.avatar, 'p');
  if (typeof body.allowSearch === 'boolean') data.allowSearch = body.allowSearch;
  res.json({ user: await updateProfile(req.user.id, data) });
};

export const listConversations = async (req: AuthRequest, res: Response) => {
  res.json({ conversations: await conversations.listConversations(req.user.id) });
};

export const getConversation = async (req: AuthRequest, res: Response) => {
  res.json({ conversation: await conversations.getConversation(idParam(req.params.id), req.user.id) });
};

export const startDirect = async (req: AuthRequest, res: Response) => {
  res.json({ conversation: await conversations.startDirect(req.user.id, idParam(req.params.userId)) });
};

export const createGroup = async (req: AuthRequest, res: Response) => {
  const memberIds = Array.isArray(req.body.memberIds) ? req.body.memberIds.map(idParam) : [];
  const input = { name: text(req.body.name, 60), avatar: avatar(req.body.avatar ?? null, 'g'), memberIds };
  res.status(201).json({ conversation: await conversations.createGroup(req.user.id, input, ip(req)) });
};

export const patchGroup = async (req: AuthRequest, res: Response) => {
  const data: { name?: string; avatar?: string | null } = {};
  if (req.body.name !== undefined) data.name = text(req.body.name, 60);
  if (req.body.avatar !== undefined) data.avatar = avatar(req.body.avatar, 'g');
  res.json({ conversation: await conversations.updateGroup(idParam(req.params.id), req.user.id, data) });
};

export const previewInvite = async (req: AuthRequest, res: Response) => {
  res.json({ group: await conversations.previewInvite(req.params.link, req.user.id) });
};

export const joinGroup = async (req: AuthRequest, res: Response) => {
  res.json({ conversation: await conversations.joinByInvite(req.params.link, req.user.id, ip(req)) });
};

export const rotateInvite = async (req: AuthRequest, res: Response) => {
  res.json({ conversation: await conversations.rotateInvite(idParam(req.params.id), req.user.id) });
};

export const muteConversation = async (req: AuthRequest, res: Response) => {
  res.json(await conversations.setMuted(idParam(req.params.id), req.user.id, Boolean(req.body.muted)));
};

export const pinMessage = async (req: AuthRequest, res: Response) => {
  const messageId = optionalId(req.body.messageId) ?? null;
  res.json({ conversation: await conversations.setPinned(idParam(req.params.id), req.user.id, messageId) });
};

export const removeMember = async (req: AuthRequest, res: Response) => {
  res.json(await conversations.removeMember(idParam(req.params.id), req.user.id, idParam(req.params.userId), ip(req)));
};

export const listMessages = async (req: AuthRequest, res: Response) => {
  const { before, after, around } = req.query;
  const cursor = { before: optionalId(before), after: optionalId(after), around: optionalId(around) };
  res.json(await messages.getMessages(idParam(req.params.id), req.user.id, cursor));
};

export const listMedia = async (req: AuthRequest, res: Response) => {
  res.json({ media: await messages.getMedia(idParam(req.params.id), req.user.id) });
};

export const searchMessages = async (req: AuthRequest, res: Response) => {
  const conversationId = optionalId(req.query.conversationId);
  res.json({ messages: await messages.searchMessages(req.user.id, text(req.query.q, 80), conversationId) });
};

export const patchMessage = async (req: AuthRequest, res: Response) => {
  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  res.json({ message: await messages.editMessage(idParam(req.params.id), req.user.id, content) });
};

export const deleteMessage = async (req: AuthRequest, res: Response) => {
  res.json({ message: await messages.deleteMessage(idParam(req.params.id), req.user.id) });
};

export const reactToMessage = async (req: AuthRequest, res: Response) => {
  res.json({ message: await messages.toggleReaction(idParam(req.params.id), req.user.id, text(req.body.emoji, 16)) });
};

export const uploadFile = async (req: AuthRequest, res: Response) => {
  if (!req.file) throw badRequest('فایلی فرستاده نشده است');
  const kind: AttachmentKind = ['image', 'voice'].includes(req.body.kind) ? req.body.kind : 'file';
  const { id } = await saveUpload(req.file, req.user.id, kind, req.body);
  res.status(201).json({ id });
};

export const myInvite = async (req: AuthRequest, res: Response) => {
  res.json({ invite: await invites.getMyInvite(req.user.id) });
};

export const createMyInvite = async (req: AuthRequest, res: Response) => {
  res.status(201).json({ invite: await invites.createMyInvite(req.user.id, ip(req)) });
};
