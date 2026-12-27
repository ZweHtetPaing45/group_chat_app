import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { TokenService, PasswordService } from '../../application/contracts.js';
import { AppError } from '../../domain/models.js';
export function hashPassword(password: string) { return bcrypt.hash(password,12); }
export class JwtTokens implements TokenService {
  constructor(private secretKey: string) {}
  issue(userId: string, sessionId: string) {
    return jwt.sign({ sid: sessionId }, this.secretKey, { subject:userId, issuer:'commons', audience:'commons-web', expiresIn:'10m', algorithm:'HS256' });
  }
  verify(token: string) {
    try {
      const p = jwt.verify(token, this.secretKey, { algorithms:['HS256'], issuer:'commons', audience:'commons-web' });
      if (typeof p === 'string' || !p.sub || typeof p.sid !== 'string' || !p.exp) throw new Error();
      return { userId:p.sub, sessionId:p.sid, expiresAt:p.exp * 1000 };
    } catch { throw new AppError(401, 'UNAUTHORIZED', 'Please sign in again.'); }
  }
  secret() { return randomBytes(48).toString('base64url'); }
  hash(value: string) { return createHash('sha256').update(value).digest('hex'); }
}
export async function passwordService(): Promise<PasswordService> {
  const dummyHash = await bcrypt.hash(randomBytes(32).toString('hex'), 12);
  return { dummyHash, verify: (password, hash) => bcrypt.compare(password, hash) };
}

