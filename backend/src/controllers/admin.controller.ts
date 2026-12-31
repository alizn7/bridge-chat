import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as admin from '../services/admin.service';
import * as invites from '../services/invite.service';
import { idParam, pageParam, text } from '../utils/http';

const ip = (req: AuthRequest) => req.ip || 'unknown';

export const stats = async (_req: AuthRequest, res: Response) => {
  res.json(await admin.getStats());
};

export const services = async (_req: AuthRequest, res: Response) => {
  res.json({ services: await admin.getServices() });
};

export const users = async (req: AuthRequest, res: Response) => {
  const filters = { search: text(req.query.search, 40), role: text(req.query.role, 10) };
  res.json(await admin.listUsers(pageParam(req.query.page), filters));
};

export const user = async (req: AuthRequest, res: Response) => {
  res.json(await admin.getUserDetails(idParam(req.params.id)));
};

export const toggleActive = async (req: AuthRequest, res: Response) => {
  res.json({ user: await admin.toggleActive(idParam(req.params.id), req.user.id, ip(req)) });
};

export const changeRole = async (req: AuthRequest, res: Response) => {
  res.json({ user: await admin.changeRole(idParam(req.params.id), text(req.body.role, 10), req.user.id, ip(req)) });
};

export const resetPassword = async (req: AuthRequest, res: Response) => {
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  res.json(await admin.resetPassword(idParam(req.params.id), password, req.user.id, ip(req)));
};

export const deleteUser = async (req: AuthRequest, res: Response) => {
  res.json(await admin.deleteUser(idParam(req.params.id), req.user.id, ip(req)));
};

export const listInvites = async (req: AuthRequest, res: Response) => {
  res.json(await invites.listInvites(pageParam(req.query.page)));
};

export const createInvite = async (req: AuthRequest, res: Response) => {
  res.status(201).json({ invite: await invites.createInvite(Number(req.body.maxUses ?? 5), req.user.id, ip(req)) });
};

export const toggleInvite = async (req: AuthRequest, res: Response) => {
  res.json({ invite: await invites.toggleInvite(idParam(req.params.id), req.user.id, ip(req)) });
};

export const deleteInvite = async (req: AuthRequest, res: Response) => {
  res.json(await invites.deleteInvite(idParam(req.params.id), req.user.id, ip(req)));
};

export const logs = async (req: AuthRequest, res: Response) => {
  res.json(await admin.listLogs(pageParam(req.query.page), text(req.query.group, 20) || undefined));
};
