import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { AuthError, register, resendEmailVerification, verifyEmail } from '../src/auth.js';
import { closeDatabase, getUserByVerificationToken, openDatabase, setUserVerificationToken } from '../src/db.js';

describe('email verification tokens', () => {
  let dataDir: string;

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-email-verification-'));
  });

  afterEach(() => {
    closeDatabase();
  });

  it('creates an expiring token and returns an already-verified user', async () => {
    const db = openDatabase('/tmp/email-verification', { dataDir });
    const registration = await register({ email: 'verify@example.test', password: 'password123' }, db);
    const pendingUser = getUserByVerificationToken(db, registration.verificationToken);

    expect(pendingUser?.verificationTokenExpiresAt).toBeGreaterThan(Date.now());

    const result = verifyEmail(registration.verificationToken, db);
    expect(result.user.emailVerified).toBe(true);
  });

  it('rejects expired tokens and invalidates the replaced token after resend', async () => {
    const db = openDatabase('/tmp/email-verification', { dataDir });
    const registration = await register({ email: 'resend@example.test', password: 'password123' }, db);
    const originalUser = getUserByVerificationToken(db, registration.verificationToken)!;
    setUserVerificationToken(db, originalUser.id, registration.verificationToken, Date.now() - 1);

    expect(() => verifyEmail(registration.verificationToken, db)).toThrowError(AuthError);
    expect(() => verifyEmail(registration.verificationToken, db)).toThrow('验证链接已过期');

    const resent = resendEmailVerification(originalUser.id, db);
    expect(resent.verificationToken).not.toBe(registration.verificationToken);
    expect(resent.expiresAt).toBeGreaterThan(Date.now());
    expect(getUserByVerificationToken(db, registration.verificationToken)).toBeNull();
    expect(verifyEmail(resent.verificationToken, db).user.emailVerified).toBe(true);
  });
});
