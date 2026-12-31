import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as invites from '../services/invite.service';
import { idParam, pageParam } from '../utils/http';

const ip = (req: AuthRequest) => req.ip || 'unknown';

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
