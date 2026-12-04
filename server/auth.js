import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { siteName } from '../shared/options.js';
import { InputError } from './store.js';

const loginLifetime = 10 * 60_000;
const sessionLifetime = 14 * 86_400_000;
const sessionCookie = 'mcm_session';
const hash = (value) => createHash('sha256').update(value).digest('hex');

export function createAuth(store, config) {
  const secret = randomBytes(32);
  const sendLimit = new Map();
  const domains = new Set((config.emailDomains ?? '').toLowerCase().split(',').map((text) => text.trim()).filter(Boolean));
  const mail = config.smtpUrl && config.smtpFrom ? nodemailer.createTransport(config.smtpUrl) : null;
  const cookieOptions = { path: '/', httpOnly: true, sameSite: 'lax', secure: config.secureCookies };

  function emailAddress(value) {
    const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) {
      throw new InputError('请输入有效的邮箱地址。');
    }
    if (domains.size && !domains.has(email.split('@')[1])) throw new InputError('请使用社团指定的邮箱。', 403);
    return email;
  }

  function tokenFrom(req) {
    const cookie = req.headers.cookie?.split(/;\s*/).find((part) => part.startsWith(`${sessionCookie}=`));
    const token = cookie?.slice(sessionCookie.length + 1) ?? '';
    return /^[a-f0-9]{64}$/.test(token) ? hash(token) : null;
  }

  function digest(email, code) {
    return createHmac('sha256', secret).update(`${email}:${code}`).digest('hex');
  }

  function signIn(req, res, email) {
    const token = randomBytes(32).toString('hex');
    store.transaction(() => {
      store.run('INSERT INTO users (email) VALUES (?) ON CONFLICT(email) DO NOTHING', email);
      const { id } = store.get('SELECT id FROM users WHERE email = ?', email);
      const previous = tokenFrom(req);
      if (previous) store.run('DELETE FROM sessions WHERE tokenHash = ?', previous);
      store.run('DELETE FROM sessions WHERE expires <= ?', Date.now());
      store.run('INSERT INTO sessions VALUES (?, ?, ?)', hash(token), id, Date.now() + sessionLifetime);
    });
    res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: sessionLifetime });
  }

  return {
    enabled: !!mail,
    viewer(req) {
      const tokenHash = tokenFrom(req);
      if (!tokenHash) return null;
      return store.get(`SELECT u.id, u.email FROM users u JOIN sessions s ON s.userId = u.id
                        WHERE s.tokenHash = ? AND s.expires > ?`, tokenHash, Date.now()) ?? null;
    },
    signIn,
    signOut(req, res) {
      const tokenHash = tokenFrom(req);
      if (tokenHash) store.run('DELETE FROM sessions WHERE tokenHash = ?', tokenHash);
      res.clearCookie(sessionCookie, cookieOptions);
    },
    async requestCode(rawEmail, ip) {
      if (!mail) throw new InputError('此实例尚未配置邮件服务。', 503);
      const email = emailAddress(rawEmail);
      const now = Date.now();
      for (const [key, value] of sendLimit) if (value.until <= now) sendLimit.delete(key);
      const limit = sendLimit.get(ip) ?? { until: now + loginLifetime, count: 0 };
      if (limit.count >= 8) throw new InputError('请求过于频繁，请稍后重试。', 429);

      const code = randomInt(100_000, 1_000_000).toString();
      const codeHash = digest(email, code);
      store.transaction(() => {
        const existing = store.get('SELECT issued FROM auth_codes WHERE email = ?', email);
        if (existing && now - existing.issued < 60_000) throw new InputError('请在 60 秒后重新获取验证码。', 429);
        store.run('DELETE FROM auth_codes WHERE expires <= ?', now);
        store.run(`INSERT INTO auth_codes VALUES (?, ?, ?, 0, ?)
          ON CONFLICT(email) DO UPDATE SET digest = excluded.digest,
          expires = excluded.expires, attempts = 0, issued = excluded.issued`,
        email, codeHash, now + loginLifetime, now);
      });
      sendLimit.set(ip, { ...limit, count: limit.count + 1 });
      try {
        await mail.sendMail({
          from: config.smtpFrom, to: email, subject: `${siteName}登录验证码`,
          text: `你的验证码是 ${code}，10 分钟内有效。`,
        });
      } catch (error) {
        store.run('DELETE FROM auth_codes WHERE email = ? AND digest = ?', email, codeHash);
        console.error('验证码邮件发送失败', error.code ?? error.name);
        throw new InputError('暂时无法发送验证码，请稍后重试。', 503);
      }
    },
    verifyCode(req, res, rawEmail, code) {
      const email = emailAddress(rawEmail);
      if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw new InputError('请输入 6 位验证码。');
      const valid = store.transaction(() => {
        const row = store.get('SELECT * FROM auth_codes WHERE email = ?', email);
        if (!row || row.attempts >= 5 || row.expires <= Date.now()) return false;
        const match = timingSafeEqual(Buffer.from(row.digest), Buffer.from(digest(email, code)));
        if (match) store.run('DELETE FROM auth_codes WHERE email = ?', email);
        else store.run('UPDATE auth_codes SET attempts = attempts + 1 WHERE email = ?', email);
        return match;
      });
      if (!valid) throw new InputError('验证码无效或已过期，请重新获取。');
      signIn(req, res, email);
    },
  };
}
