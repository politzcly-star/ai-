import { randomUUID } from 'node:crypto';

import { hashToken } from '../../src/auth.js';
import { addPoints, createSession, createUser, getDb } from '../../src/db.js';

function compactId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function seedRouteTestUser(options: {
  displayName?: string;
  pointsBalance?: number;
} = {}): { authHeader: string; userId: string } {
  const db = getDb();
  const userId = compactId('usr_route');
  const token = compactId('tok_route');

  createUser(db, {
    id: userId,
    email: `${userId}@x.test`,
    passwordHash: 'h',
    displayName: options.displayName ?? 'Route test user',
  });
  createSession(db, {
    id: compactId('sess_route'),
    userId,
    tokenHash: hashToken(token),
    expiresAt: Date.now() + 3_600_000,
  });
  if (options.pointsBalance && options.pointsBalance > 0) {
    addPoints(db, userId, options.pointsBalance, 'route test balance');
  }

  return {
    authHeader: `Bearer ${token}`,
    userId,
  };
}
