import { AppError } from '../domain/models.js';
import type { Accounts, Sessions } from '../domain/repositories.js';
import { publicUser, type PasswordService, type TokenService } from './contracts.js';
import { timingSafeEqual } from 'node:crypto';

const unauthorized = () => new AppError(401, 'UNAUTHORIZED', 'Please sign in again.');
function equal(a: string, b: string) {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export class AuthService {
  constructor(private accounts: Accounts, private sessions: Sessions, private tokens: TokenService, private passwords: PasswordService, private refreshDays: number) {}
  async login(login: string, password: string) {
    const user = await this.accounts.byLogin(login.toLowerCase());
    const valid = await this.passwords.verify(password, user?.passwordHash ?? this.passwords.dummyHash);
    if (!user || !user.isActive || !valid) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
    const secret = this.tokens.secret();
    const expiresAt = new Date(Date.now() + this.refreshDays * 86400000);
    const session = await this.sessions.create(user.id, this.tokens.hash(secret), expiresAt,user.passwordHash);
    return { user: publicUser(user), accessToken: this.tokens.issue(user.id, session.id), refresh: session.id + '.' + secret, expiresAt };
  }
  async refresh(cookie: string) {
    const [id, secret, extra] = cookie.split('.');
    if (!id || !secret || extra) throw unauthorized();
    const session = await this.sessions.find(id);
    const hash = this.tokens.hash(secret);
    if (!session || session.revokedAt || session.expiresAt <= new Date() || !equal(session.tokenHash, hash)) throw unauthorized();
    const user = await this.accounts.byId(session.userId);
    if (!user?.isActive) throw unauthorized();
    const next = this.tokens.secret();
    if (!await this.sessions.rotate(id, hash, this.tokens.hash(next))) throw unauthorized();
    return { user: publicUser(user), accessToken: this.tokens.issue(user.id, id), refresh: id + '.' + next, expiresAt: session.expiresAt };
  }
  async authenticate(token: string) {
    const claims = this.tokens.verify(token);
    const session = await this.sessions.find(claims.sessionId);
    if (!session || session.userId !== claims.userId || session.revokedAt || session.expiresAt <= new Date()) throw unauthorized();
    const user = await this.accounts.byId(claims.userId);
    if (!user?.isActive) throw unauthorized();
    return { ...claims, user: publicUser(user) };
  }
  async logout(cookie: string): Promise<string | null> {
    const [id, secret] = cookie.split('.');
    if (!id || !secret) return null;
    return await this.sessions.revoke(id, this.tokens.hash(secret)) ? id : null;
  }
}

