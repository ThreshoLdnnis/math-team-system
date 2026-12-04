import express from 'express';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteName } from '../shared/options.js';
import { createAuth } from './auth.js';
import { demoAccounts } from './demo.js';
import { InputError, openStore } from './store.js';
import { registrationWorkbook } from './registration-export.js';

const localPath = (path) => fileURLToPath(new URL(path, import.meta.url));
const pdfHeader = Buffer.from('%PDF-');

function resumeFilename(header = '') {
  try {
    const name = decodeURIComponent(header).split(/[\\/]/).at(-1)
      .replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (/\.pdf$/i.test(name) && [...name].length <= 150) return name;
  } catch {
    // Use a safe default for a malformed filename header.
  }
  return 'resume.pdf';
}

export function createApp({
  demo = false, database, secureCookies = false, publicOrigin, adminEmails = '', advisorPath,
  contestYear = 2027, ...mailConfig
} = {}) {
  const store = openStore(database ?? localPath(demo ? '../data/demo.sqlite' : '../data/club.sqlite'), demo, advisorPath);
  const auth = createAuth(store, { ...mailConfig, secureCookies });
  const admins = new Set(adminEmails.split(',').map((email) => email.trim().toLowerCase()).filter(Boolean));
  const isAdmin = (viewer) => !!viewer && admins.has(viewer.email.toLowerCase());
  const year = Number(contestYear);
  if (!Number.isInteger(year) || year < 2000 || year > 2099) throw new Error('CONTEST_YEAR 必须是四位参赛年份。');
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
    });
    next();
  });

  const api = express.Router();
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (['GET', 'HEAD'].includes(req.method)) return next();
    const origin = req.get('origin');
    const expected = publicOrigin ?? `${secureCookies ? 'https' : 'http'}://${req.get('host')}`;
    if (req.get('sec-fetch-site') === 'cross-site' || (origin && origin !== expected)) {
      throw new InputError('请从组队站页面执行此操作。', 403);
    }
    next();
  });
  api.use(express.json({ limit: '12kb' }));
  const body = (req) => req.body && typeof req.body === 'object' ? req.body : {};
  const id = (value) => {
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 1) throw new InputError('目标不存在。', 404);
    return number;
  };

  api.get('/state', (req, res) => {
    const viewer = auth.viewer(req);
    const state = store.getState(viewer, demo || !!viewer);
    if (state.viewer) state.viewer.isAdmin = isAdmin(viewer);
    res.json({ ...state, demo, emailLogin: auth.enabled && !demo,
      demoAdminLogin: demo && admins.has(demoAccounts.admin) });
  });
  function requireAdmin(req) {
    const viewer = auth.viewer(req);
    if (!viewer) throw new InputError('请先登录。', 401);
    if (!isAdmin(viewer)) throw new InputError('仅管理员可以查看报名管理数据。', 403);
    return viewer;
  }
  function checkAdminLogin(data) {
    if (data.purpose === 'admin' && !admins.has(typeof data.email === 'string' ? data.email.trim().toLowerCase() : '')) {
      throw new InputError('请使用已授权的管理员邮箱。', 403);
    }
  }
  api.get('/admin/students', (req, res) => {
    requireAdmin(req);
    res.json({ students: store.listStudentIds() });
  });
  api.get('/admin/teams', (req, res) => {
    requireAdmin(req);
    const { stats, teams, unassigned } = store.registrationOverview();
    const person = ({ userId, name, nickname, role, major, grade }) => ({ userId, name, nickname, role, major, grade });
    res.json({ contestYear: year, stats, teams: teams.map(({ members, advisor, ...team }) => ({
      ...team, members: members.map(person), advisorName: advisor?.name ?? '',
    })), unassigned: unassigned.map(person) });
  });
  api.put('/admin/teams/:id/registration', (req, res) => {
    requireAdmin(req);
    store.saveTeamRegistration(id(req.params.id), body(req));
    res.json({ ok: true });
  });
  api.get('/admin/teams/export.xlsx', (req, res) => {
    requireAdmin(req);
    const roster = store.registrationOverview();
    res.attachment(`${year}美赛参赛报名统计表.xlsx`).send(registrationWorkbook(roster, year));
  });
  api.get('/admin/unassigned/export.xlsx', (req, res) => {
    requireAdmin(req);
    const { unassigned } = store.registrationOverview();
    res.attachment(`${year}美赛未入队同学.xlsx`).send(registrationWorkbook({ unassigned }, year));
  });
  api.post('/auth/code', async (req, res) => {
    if (demo) throw new InputError('演示模式请使用演示账号。', 403);
    checkAdminLogin(body(req));
    await auth.requestCode(body(req).email, req.ip);
    res.json({ ok: true });
  });
  api.post('/auth/verify', (req, res) => {
    if (demo) throw new InputError('演示模式请使用演示账号。', 403);
    checkAdminLogin(body(req));
    auth.verifyCode(req, res, body(req).email, body(req).code);
    res.json({ ok: true });
  });
  api.post('/auth/demo', (req, res) => {
    const { account } = body(req);
    if (!demo || !Object.hasOwn(demoAccounts, account)) throw new InputError('该演示入口不可用。', 404);
    if (account === 'admin' && !admins.has(demoAccounts.admin)) throw new InputError('演示管理员尚未配置。', 403);
    auth.signIn(req, res, demoAccounts[account]);
    res.json({ ok: true });
  });
  api.post('/auth/logout', (req, res) => {
    auth.signOut(req, res);
    res.json({ ok: true });
  });

  function requireViewer(req) {
    const viewer = auth.viewer(req);
    if (!viewer) throw new InputError('请先登录。', 401);
    return viewer;
  }
  function signedIn(handler) {
    return (req, res) => {
      const viewer = requireViewer(req);
      res.json({ ok: true, ...handler(viewer.id, req) });
    };
  }

  api.get('/advisors', signedIn(() => ({ advisors: store.listAdvisors() })));
  api.put('/profile', signedIn((userId, req) => store.saveProfile(userId, body(req))));
  api.put('/profile/resume', (req, res, next) => {
    res.locals.resumeOwner = requireViewer(req).id;
    next();
  }, express.raw({ type: 'application/pdf', limit: '10mb' }), (req, res) => {
    const pdf = req.body;
    if (!Buffer.isBuffer(pdf) || !pdf.subarray(0, pdfHeader.length).equals(pdfHeader) ||
      !pdf.subarray(-1024).includes('%%EOF')) {
      throw new InputError('请选择有效的 PDF 文件。');
    }
    const filename = resumeFilename(req.get('x-resume-name'));
    store.saveResume(res.locals.resumeOwner, filename, pdf);
    res.json({ ok: true, resume: { filename } });
  });
  api.delete('/profile/resume', signedIn((userId) => store.removeResume(userId)));
  api.get('/resumes/:id', (req, res) => {
    requireViewer(req);
    const resume = store.getResume(id(req.params.id));
    if (!resume) throw new InputError('该同学尚未上传简历。', 404);
    const filename = encodeURIComponent(resume.filename)
      .replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
    res.type('application/pdf').set('Content-Disposition', `inline; filename="resume.pdf"; filename*=UTF-8''${filename}`)
      .send(Buffer.from(resume.pdf));
  });
  api.post('/teams', signedIn((userId, req) => ({ teamId: store.createTeam(userId, body(req)) })));
  api.post('/teams/join', signedIn((userId, req) => store.joinByCode(userId, body(req))));
  api.put('/teams/:id', signedIn((userId, req) => store.editTeam(userId, id(req.params.id), body(req))));
  api.put('/teams/:id/advisor', signedIn((userId, req) => store.selectAdvisor(userId, id(req.params.id), body(req).id)));
  api.post('/teams/:id/code', signedIn((userId, req) => store.regenerateCode(userId, id(req.params.id))));
  api.post('/teams/:id/leave', signedIn((userId, req) => store.leaveTeam(userId, id(req.params.id))));
  api.delete('/teams/:id/members/:memberId', signedIn((userId, req) =>
    store.removeMember(userId, id(req.params.id), id(req.params.memberId))));
  api.put('/teams/:id/members/:memberId/role', signedIn((userId, req) =>
    store.changeMemberRole(userId, id(req.params.id), id(req.params.memberId), body(req))));
  api.post('/teams/:id/disband', signedIn((userId, req) => store.disbandTeam(userId, id(req.params.id))));
  api.post('/requests', signedIn((userId, req) => store.makeRequest(userId, body(req))));
  api.post('/requests/:id', signedIn((userId, req) => store.resolveRequest(userId, id(req.params.id), body(req).action)));
  api.post('/people/:id/connect', signedIn((userId, req) => store.connect(userId, id(req.params.id), body(req))));
  api.post('/connections/:id', signedIn((userId, req) => store.resolveConnection(userId, id(req.params.id), body(req).action)));
  api.use((_req, res) => res.status(404).json({ error: '接口不存在。' }));
  api.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof InputError) return res.status(error.status).json({ error: error.message });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: '提交内容过长。' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: '提交格式无效。' });
    console.error(error);
    res.status(500).json({ error: '服务暂时不可用，请稍后重试。' });
  });
  app.use('/api', api);
  app.use(express.static(localPath('../dist'), {
    setHeaders(res, path) {
      if (path.endsWith('.html')) res.set('Cache-Control', 'no-cache');
    },
  }));
  return { app, store };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const demo = process.argv.includes('--demo');
  const host = demo ? '127.0.0.1' : process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? '4180');
  const publicOrigin = !demo && process.env.PUBLIC_ORIGIN
    ? new URL(process.env.PUBLIC_ORIGIN).origin : undefined;
  const { app } = createApp({
    demo, publicOrigin,
    adminEmails: process.env.ADMIN_EMAILS,
    contestYear: process.env.CONTEST_YEAR,
    advisorPath: process.env.ADVISORS_PATH,
    database: demo ? process.env.DEMO_DB_PATH : process.env.DB_PATH,
    secureCookies: publicOrigin?.startsWith('https:') ?? false,
    smtpUrl: demo ? undefined : process.env.SMTP_URL,
    smtpFrom: demo ? undefined : process.env.SMTP_FROM,
    emailDomains: process.env.ALLOWED_EMAIL_DOMAINS,
  });
  app.listen(port, host, () => {
    console.log(`${siteName}${demo ? '（演示）' : ''} http://${host}:${port}`);
    if (!demo && (!process.env.SMTP_URL || !process.env.SMTP_FROM)) {
      console.log('配置 SMTP_URL 和 SMTP_FROM 后即可通过真实邮箱登录。');
    }
  });
}
