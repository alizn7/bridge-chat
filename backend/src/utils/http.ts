import { NextFunction, Request, RequestHandler, Response } from 'express';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const badRequest = (message: string) => new HttpError(400, message);
export const forbidden = (message: string) => new HttpError(403, message);
export const notFound = (message: string) => new HttpError(404, message);

export const handle =
  <R extends Request>(fn: (req: R, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req as R, res).catch(next);
  };

export const idParam = (value: unknown): number => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw badRequest('شناسه نامعتبر است');
  return n;
};

export const optionalId = (value: unknown): number | undefined =>
  value === undefined || value === null || value === '' ? undefined : idParam(value);

export const pageParam = (value: unknown): number => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n < 100000 ? n : 1;
};

export const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';
