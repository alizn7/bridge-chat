import { NextFunction, Request, Response } from 'express';
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from '@prometheus-io/client';

export const registry = new Registry();
collectDefaultMetrics({ register: registry });

export const onlineGauge = new Gauge({
  name: 'gozar_users_online',
  help: 'Users with at least one open socket',
  registers: [registry],
});

export const messagesCounter = new Counter({
  name: 'gozar_messages_total',
  help: 'Messages stored since start',
  labelNames: ['type'],
  registers: [registry],
});

const httpDuration = new Histogram({
  name: 'gozar_http_request_duration_seconds',
  help: 'HTTP request duration',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

export const measureHttp = (req: Request, res: Response, next: NextFunction): void => {
  const stop = httpDuration.startTimer();
  res.on('finish', () => {
    const route = req.route ? `${req.baseUrl}${req.route.path}` : 'unmatched';
    stop({ method: req.method, route, status: String(res.statusCode) });
  });
  next();
};
