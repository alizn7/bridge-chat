import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as conversations from '../services/conversation.service';
import * as messages from '../services/message.service';
import { idParam, optionalId } from '../utils/http';

const ip = (req: AuthRequest) => req.ip || 'unknown';

export const listConversations = async (req: AuthRequest, res: Response) => {
  res.json({ conversations: await conversations.listConversations(req.user.id) });
};

export const getConversation = async (req: AuthRequest, res: Response) => {
  res.json({ conversation: await conversations.getConversation(idParam(req.params.id), req.user.id) });
};

export const startDirect = async (req: AuthRequest, res: Response) => {
  res.json({ conversation: await conversations.startDirect(req.user.id, idParam(req.params.userId)) });
};

export const listMessages = async (req: AuthRequest, res: Response) => {
  const { before, after, around } = req.query;
  const cursor = { before: optionalId(before), after: optionalId(after), around: optionalId(around) };
  res.json(await messages.getMessages(idParam(req.params.id), req.user.id, cursor));
};
