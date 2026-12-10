// Umiko sunucusu: hesaplar, aileler ve kayıt eşitleme.
// Veri: DATA_DIR/umiko.db (SQLite). Railway'de DATA_DIR=/data bir Volume'dur.
import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';

const scryptAsync = promisify(scrypt);
const DAY = 864e5;
const SESSION_IDLE_DAYS = 365;
const COLS = new Set(['events', 'meds', 'tasks', 'labs', 'settings']);
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_MEMBERS = 10;
const PAGE = 1000;

class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const fail = (status, code, message) => { throw new HttpError(status, code, message); };

const randCode = (n) => { const b = randomBytes(n); let s = ''; for (let i = 0; i < n; i++) s += CODE_ABC[b[i] % 32]; return s; };
const sha = (s) => createHash('sha256').update(s).digest('hex');
const normEmail = (e) => String(e ?? '').trim().toLowerCase();
const normKey = (k) => String(k ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function hashSecret(secret) {
  const salt = randomBytes(16);
  const h = await scryptAsync(String(secret).normalize('NFC'), salt, 64);
  return `${salt.toString('hex')}:${h.toString('hex')}`;
}
async function checkSecret(secret, stored) {
  const [saltHex, hashHex] = String(stored).split(':');
  const h = await scryptAsync(String(secret).normalize('NFC'), Buffer.from(saltHex, 'hex'), 64);
  return timingSafeEqual(h, Buffer.from(hashHex, 'hex'));
}
const DUMMY = 'aa'.repeat(16) + ':' + 'bb'.repeat(64);

function checkEmail(e) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 254) fail(400, 'bad_email', 'Geçerli bir e-posta adresi girin.');
}
function checkPassword(p) {
  if (typeof p !== 'string' || p.length < 8) fail(400, 'weak_password', 'Şifre en az 8 karakter olmalı.');
  if (p.length > 200) fail(400, 'weak_password', 'Şifre çok uzun.');
}

export function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'umiko.db'));
  db.exec(`
    pragma journal_mode = wal;
    pragma foreign_keys = on;
    pragma busy_timeout = 5000;
    create table if not exists users (
      id text primary key, email text not null unique, pw text not null, rk text not null, created_at integer not null);
    create table if not exists sessions (
      token text primary key, user_id text not null references users(id) on delete cascade,
      created_at integer not null, used_at integer not null);
    create index if not exists sessions_user on sessions(user_id);
    create table if not exists families (id text primary key, code text not null unique, created_at integer not null);
    create table if not exists members (
      user_id text primary key references users(id) on delete cascade,
      family_id text not null references families(id) on delete cascade, joined_at integer not null);
    create index if not exists members_family on members(family_id);
    create table if not exists records (
      family_id text not null references families(id) on delete cascade,
      col text not null, id text not null, data text, deleted integer not null default 0, seq integer not null,
      primary key (family_id, col, id));
    create index if not exists records_seq on records(family_id, seq);
    create table if not exists meta (k text primary key, v integer not null);
    insert or ignore into meta values ('seq', 0);
  `);
  return db;
}

export function buildApp({ dataDir = process.env.DATA_DIR || './data', logger = false, rateMax = 10 } = {}) {
  const db = openDb(dataDir);
  const q = (sql) => db.prepare(sql);

  const tx = (fn) => {
    db.exec('begin immediate');
    try { const r = fn(); db.exec('commit'); return r; } catch (e) { db.exec('rollback'); throw e; }
  };
  const nextSeq = q(`update meta set v = v + 1 where k = 'seq' returning v`);
  const seq = () => nextSeq.get().v;

  const S = {
    userByEmail: q('select * from users where email = ?'),
    userById: q('select * from users where id = ?'),
    insUser: q('insert into users (id, email, pw, rk, created_at) values (?, ?, ?, ?, ?)'),
    setPw: q('update users set pw = ? where id = ?'),
    setRk: q('update users set rk = ? where id = ?'),
    delUser: q('delete from users where id = ?'),
    insSession: q('insert into sessions (token, user_id, created_at, used_at) values (?, ?, ?, ?)'),
    session: q('select * from sessions where token = ?'),
    touchSession: q('update sessions set used_at = ? where token = ?'),
    delSession: q('delete from sessions where token = ?'),
    delSessionsExcept: q('delete from sessions where user_id = ? and token <> ?'),
    delSessions: q('delete from sessions where user_id = ?'),
    famOf: q('select family_id from members where user_id = ?'),
    famByCode: q('select id from families where code = ?'),
    insFam: q('insert into families (id, code, created_at) values (?, ?, ?)'),
    setCode: q('update families set code = ? where id = ?'),
    delFam: q('delete from families where id = ?'),
    famInfo: q('select f.id, f.code, (select count(*) from members m where m.family_id = f.id) as members from families f where f.id = ?'),
    insMember: q('insert into members (user_id, family_id, joined_at) values (?, ?, ?)'),
    delMember: q('delete from members where user_id = ?'),
    memberCount: q('select count(*) as n from members where family_id = ?'),
    upsert: q(`insert into records (family_id, col, id, data, deleted, seq) values (?, ?, ?, ?, ?, ?)
               on conflict (family_id, col, id) do update set data = excluded.data, deleted = excluded.deleted, seq = excluded.seq`),
    insIgnore: q('insert or ignore into records (family_id, col, id, data, deleted, seq) values (?, ?, ?, ?, 0, ?)'),
    liveRecords: q('select col, id, data from records where family_id = ? and deleted = 0'),
    since: q('select col, id, data, deleted, seq from records where family_id = ? and seq > ? order by seq limit ?'),
  };

  const newFamilyCode = () => { for (;;) { const c = randCode(8); if (!S.famByCode.get(c)) return c; } };
  const recoveryKey = () => randCode(16).replace(/(.{4})(?=.)/g, '$1-');

  const createSession = (userId) => {
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    S.insSession.run(sha(token), userId, now, now);
    return token;
  };

  /** Kullanıcının ailesi; yoksa açar */
  const ensureFamily = (userId) => {
    let fam = S.famOf.get(userId)?.family_id;
    if (!fam) {
      fam = randomUUID();
      S.insFam.run(fam, newFamilyCode(), Date.now());
      S.insMember.run(userId, fam, Date.now());
    }
    const f = S.famInfo.get(fam);
    return { id: f.id, code: f.code, members: Number(f.members) };
  };

  /** Aileden çık; kimse kalmadıysa kayıtları hedefe taşı (varsa) ve aileyi sil */
  const leaveCurrent = (userId, target) => {
    const old = S.famOf.get(userId)?.family_id;
    if (!old) return;
    S.delMember.run(userId);
    if (Number(S.memberCount.get(old).n) === 0) {
      if (target) for (const r of S.liveRecords.all(old)) S.insIgnore.run(target, r.col, r.id, r.data, seq());
      S.delFam.run(old);
    }
  };

  const app = Fastify({ logger, trustProxy: true, bodyLimit: 4 * 1024 * 1024 });

  app.register(rateLimit, { global: true, max: 600, timeWindow: '1 minute' });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.code, message: err.message });
    if (err.statusCode === 429) return reply.code(429).send({ error: 'rate_limited', message: 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.' });
    if (err.validation || err.statusCode === 400) return reply.code(400).send({ error: 'bad_request', message: 'Geçersiz istek.' });
    if (err.statusCode === 413) return reply.code(413).send({ error: 'too_large', message: 'Gönderilen veri çok büyük.' });
    req.log.error(err);
    return reply.code(500).send({ error: 'server_error', message: 'Sunucuda bir sorun oluştu. Biraz sonra tekrar deneyin.' });
  });

  const authLimit = { config: { rateLimit: { max: rateMax, timeWindow: '15 minutes' } } };

  const auth = async (req) => {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    const s = token ? S.session.get(sha(token)) : null;
    if (!s || s.used_at < Date.now() - SESSION_IDLE_DAYS * DAY) fail(401, 'unauthorized', 'Oturum kapandı. Tekrar giriş yapın.');
    if (s.used_at < Date.now() - 3600e3) S.touchSession.run(Date.now(), s.token);
    req.userId = s.user_id;
    req.tokenHash = s.token;
  };
  const authed = { preHandler: auth };

  const needPassword = async (userId, password) => {
    const u = S.userById.get(userId);
    if (!u || !(await checkSecret(password ?? '', u.pw))) fail(403, 'wrong_password', 'Şifre yanlış.');
    return u;
  };

  app.get('/health', async () => ({ ok: true }));

  app.post('/api/signup', authLimit, async (req) => {
    const email = normEmail(req.body?.email);
    const password = req.body?.password;
    checkEmail(email); checkPassword(password);
    if (S.userByEmail.get(email)) fail(409, 'email_exists', 'Bu e-postayla zaten bir hesap var. Giriş yapın.');
    const rk = recoveryKey();
    const [pw, rkh] = await Promise.all([hashSecret(password), hashSecret(normKey(rk))]);
    const id = randomUUID();
    const token = tx(() => {
      if (S.userByEmail.get(email)) fail(409, 'email_exists', 'Bu e-postayla zaten bir hesap var. Giriş yapın.');
      S.insUser.run(id, email, pw, rkh, Date.now());
      ensureFamily(id);
      return createSession(id);
    });
    return { token, email, recoveryKey: rk };
  });

  app.post('/api/login', authLimit, async (req) => {
    const email = normEmail(req.body?.email);
    const u = S.userByEmail.get(email);
    const ok = await checkSecret(req.body?.password ?? '', u?.pw ?? DUMMY);
    if (!u || !ok) fail(401, 'invalid_credentials', 'E-posta veya şifre yanlış.');
    return { token: createSession(u.id), email: u.email };
  });

  app.post('/api/recover', authLimit, async (req) => {
    const email = normEmail(req.body?.email);
    const password = req.body?.password;
    checkPassword(password);
    const u = S.userByEmail.get(email);
    const ok = await checkSecret(normKey(req.body?.recoveryKey), u?.rk ?? DUMMY);
    if (!u || !ok) fail(401, 'invalid_recovery', 'E-posta veya kurtarma anahtarı yanlış.');
    const rk = recoveryKey();
    const [pw, rkh] = await Promise.all([hashSecret(password), hashSecret(normKey(rk))]);
    const token = tx(() => {
      S.setPw.run(pw, u.id); S.setRk.run(rkh, u.id); S.delSessions.run(u.id);
      return createSession(u.id);
    });
    return { token, email: u.email, recoveryKey: rk };
  });

  app.post('/api/logout', authed, async (req) => { S.delSession.run(req.tokenHash); return { ok: true }; });

  app.get('/api/me', authed, async (req) => {
    const u = S.userById.get(req.userId);
    return { email: u.email, family: tx(() => ensureFamily(req.userId)) };
  });

  app.post('/api/password', { ...authed, ...authLimit }, async (req) => {
    await needPassword(req.userId, req.body?.oldPassword);
    checkPassword(req.body?.password);
    const pw = await hashSecret(req.body.password);
    tx(() => { S.setPw.run(pw, req.userId); S.delSessionsExcept.run(req.userId, req.tokenHash); });
    return { ok: true };
  });

  app.post('/api/recovery-key', { ...authed, ...authLimit }, async (req) => {
    await needPassword(req.userId, req.body?.password);
    const rk = recoveryKey();
    S.setRk.run(await hashSecret(normKey(rk)), req.userId);
    return { recoveryKey: rk };
  });

  app.post('/api/family/join', { ...authed, ...authLimit }, async (req) => {
    const code = normKey(req.body?.code);
    return tx(() => {
      const target = S.famByCode.get(code)?.id;
      if (!target) fail(404, 'invalid_code', 'Bu davet kodu bulunamadı. Kodu kontrol edin.');
      if (S.famOf.get(req.userId)?.family_id !== target) {
        if (Number(S.memberCount.get(target).n) >= MAX_MEMBERS) fail(409, 'family_full', `Bir aile en fazla ${MAX_MEMBERS} kişi olabilir.`);
        leaveCurrent(req.userId, target);
        S.insMember.run(req.userId, target, Date.now());
      }
      return { family: ensureFamily(req.userId) };
    });
  });

  app.post('/api/family/leave', authed, async (req) => tx(() => {
    leaveCurrent(req.userId, null);
    return { family: ensureFamily(req.userId) };
  }));

  app.post('/api/family/code', authed, async (req) => tx(() => {
    const f = ensureFamily(req.userId);
    S.setCode.run(newFamilyCode(), f.id);
    return { family: ensureFamily(req.userId) };
  }));

  app.post('/api/account/delete', { ...authed, ...authLimit }, async (req) => {
    await needPassword(req.userId, req.body?.password);
    tx(() => { leaveCurrent(req.userId, null); S.delUser.run(req.userId); });
    return { ok: true };
  });

  /** Gönder + al: değişiklikleri yazar, `since`'ten sonraki kayıtları döner */
  app.post('/api/sync', authed, async (req) => {
    const since = Math.max(0, Number(req.body?.since) || 0);
    const changes = Array.isArray(req.body?.changes) ? req.body.changes : [];
    if (changes.length > 500) fail(400, 'too_many', 'Tek seferde en fazla 500 değişiklik gönderilebilir.');
    for (const c of changes) {
      if (!c || !COLS.has(c.col) || typeof c.id !== 'string' || !c.id || c.id.length > 64) fail(400, 'bad_change', 'Geçersiz kayıt.');
      if (c.data != null && (typeof c.data !== 'object' || JSON.stringify(c.data).length > 50000)) fail(400, 'bad_change', 'Kayıt çok büyük.');
    }
    return tx(() => {
      const fam = ensureFamily(req.userId).id;
      for (const c of changes) S.upsert.run(fam, c.col, c.id, c.data == null ? null : JSON.stringify(c.data), c.data == null ? 1 : 0, seq());
      const rows = S.since.all(fam, since, PAGE).map(r => ({
        col: r.col, id: r.id, data: r.data == null ? null : JSON.parse(r.data), deleted: !!r.deleted, seq: Number(r.seq),
      }));
      return { rows, seq: rows.length ? rows[rows.length - 1].seq : since, more: rows.length === PAGE };
    });
  });

  /** Günlük yedek: DATA_DIR/yedek/umiko-YYYY-MM-DD.db, son 14 gün */
  const backup = () => {
    try {
      const dir = path.join(dataDir, 'yedek');
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `umiko-${new Date().toISOString().slice(0, 10)}.db`);
      if (!fs.existsSync(file)) db.exec(`vacuum into '${file.replace(/'/g, "''")}'`);
      const old = fs.readdirSync(dir).filter(f => f.endsWith('.db')).sort().slice(0, -14);
      for (const f of old) fs.rmSync(path.join(dir, f));
    } catch (e) { app.log.error(e); }
  };
  app.decorate('backup', backup);
  app.decorate('db', db);
  app.addHook('onClose', async () => db.close());

  return app;
}
