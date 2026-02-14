import type { Response } from 'express';
import { env } from '../config/env.js';

const maxAgeMs = 7 * 24 * 60 * 60 * 1000;

export function setAuthCookie(res: Response, token: string): void {
  res.cookie('qom_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: maxAgeMs,
    path: '/'
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie('qom_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/'
  });
}
