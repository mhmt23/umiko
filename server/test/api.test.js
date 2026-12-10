import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildApp } from '../app.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'umiko-'));
const app = buildApp({ dataDir: dir, rateMax: 1000 });

const call = async (method, url, body, token) => {
  const r = await app.inject({ method, url, payload: body, headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: r.statusCode, ...JSON.parse(r.body || '{}') };
};
const sync = (token, since = 0, changes = []) => call('POST', '/api/sync', { since, changes }, token);

let anne, baba, yabanci;

test('kayıt ve giriş', async () => {
  const a = await call('POST', '/api/signup', { email: ' Anne@Ornek.com ', password: 'gizli1234' });
  assert.equal(a.status, 200);
  assert.equal(a.email, 'anne@ornek.com');
  assert.match(a.recoveryKey, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
  anne = a;
  assert.equal((await call('POST', '/api/signup', { email: 'anne@ornek.com', password: 'baskabir1' })).error, 'email_exists');
  assert.equal((await call('POST', '/api/signup', { email: 'x@y.co', password: 'kisa' })).error, 'weak_password');
  assert.equal((await call('POST', '/api/signup', { email: 'adres', password: 'uzunsifre1' })).error, 'bad_email');
  assert.equal((await call('POST', '/api/login', { email: 'anne@ornek.com', password: 'yanlis123' })).status, 401);
  assert.equal((await call('POST', '/api/login', { email: 'yok@ornek.com', password: 'yanlis123' })).status, 401);
  const l = await call('POST', '/api/login', { email: 'ANNE@ornek.com', password: 'gizli1234' });
  assert.equal(l.status, 200);
  assert.ok(l.token);
  baba = await call('POST', '/api/signup', { email: 'baba@ornek.com', password: 'gizli5678' });
  yabanci = await call('POST', '/api/signup', { email: 'yabanci@ornek.com', password: 'gizli9999' });
});

test('oturumsuz erişim yok', async () => {
  assert.equal((await call('GET', '/api/me')).status, 401);
  assert.equal((await call('GET', '/api/me', null, 'uydurma')).status, 401);
  assert.equal((await sync('uydurma')).status, 401);
});

test('eşitleme ve aile izolasyonu', async () => {
  const me = await call('GET', '/api/me', null, anne.token);
  assert.equal(me.family.members, 1);
  assert.match(me.family.code, /^[A-Z2-9]{8}$/);
  const r = await sync(anne.token, 0, [
    { col: 'events', id: 'e1', data: { type: 'mama', t: 1 } },
    { col: 'settings', id: 'settings', data: { name: 'Umay' } },
  ]);
  assert.equal(r.rows.length, 2);
  const r2 = await sync(anne.token, r.seq, [{ col: 'events', id: 'e1', data: null }]);
  assert.deepEqual(r2.rows.map(x => [x.id, x.deleted]), [['e1', true]]);
  await sync(anne.token, r2.seq, [{ col: 'events', id: 'e2', data: { type: 'bez', t: 2 } }]);
  // başka aile görmez
  const y = await sync(yabanci.token, 0);
  assert.equal(y.rows.length, 0);
  assert.equal((await sync(anne.token, 0, [{ col: 'hack', id: 'x', data: {} }])).status, 400);
  assert.equal((await sync(anne.token, 0, [{ col: 'events', id: 'x'.repeat(65), data: {} }])).status, 400);
});

test('davet koduyla katılma: tek kişilik ailenin kayıtları taşınır', async () => {
  await sync(baba.token, 0, [{ col: 'events', id: 'b1', data: { type: 'uyku', t: 3 } }, { col: 'settings', id: 'settings', data: { name: 'Baba ayarı' } }]);
  const code = (await call('GET', '/api/me', null, anne.token)).family.code;
  assert.equal((await call('POST', '/api/family/join', { code: 'YANLIS99' }, baba.token)).error, 'invalid_code');
  const j = await call('POST', '/api/family/join', { code: code.toLowerCase() }, baba.token);
  assert.equal(j.family.members, 2);
  const all = (await sync(baba.token, 0)).rows.filter(x => !x.deleted);
  assert.deepEqual(all.map(x => x.id).sort(), ['b1', 'e2', 'settings']);
  assert.equal(all.find(x => x.col === 'settings').data.name, 'Umay'); // hedef ailenin ayarı korunur
  assert.equal((await sync(anne.token, 0)).rows.filter(x => !x.deleted).length, 3);
  assert.equal((await sync(yabanci.token, 0)).rows.length, 0);
});

test('kod yenileme, aileden ayrılma', async () => {
  const old = (await call('GET', '/api/me', null, anne.token)).family.code;
  const n = await call('POST', '/api/family/code', {}, anne.token);
  assert.notEqual(n.family.code, old);
  assert.equal((await call('POST', '/api/family/join', { code: old }, yabanci.token)).error, 'invalid_code');
  const l = await call('POST', '/api/family/leave', {}, baba.token);
  assert.equal(l.family.members, 1);
  assert.equal((await sync(baba.token, 0)).rows.length, 0);
  assert.equal((await call('GET', '/api/me', null, anne.token)).family.members, 1);
});

test('şifre kurtarma ve değiştirme', async () => {
  assert.equal((await call('POST', '/api/recover', { email: 'anne@ornek.com', recoveryKey: 'AAAA-BBBB-CCCC-DDDD', password: 'yenisifre1' })).status, 401);
  const r = await call('POST', '/api/recover', { email: 'anne@ornek.com', recoveryKey: anne.recoveryKey.toLowerCase().replace(/-/g, ' '), password: 'yenisifre1' });
  assert.equal(r.status, 200);
  assert.notEqual(r.recoveryKey, anne.recoveryKey);
  assert.equal((await call('GET', '/api/me', null, anne.token)).status, 401); // eski oturumlar kapandı
  assert.equal((await call('POST', '/api/login', { email: 'anne@ornek.com', password: 'yenisifre1' })).status, 200);
  assert.equal((await call('POST', '/api/password', { oldPassword: 'yanlis', password: 'ucuncusifre' }, r.token)).error, 'wrong_password');
  assert.equal((await call('POST', '/api/password', { oldPassword: 'yenisifre1', password: 'ucuncusifre' }, r.token)).status, 200);
  const k = await call('POST', '/api/recovery-key', { password: 'ucuncusifre' }, r.token);
  assert.match(k.recoveryKey, /^[A-Z2-9]{4}-/);
  anne = { ...anne, token: r.token };
});

test('hesap silme', async () => {
  assert.equal((await call('POST', '/api/account/delete', { password: 'yanlis' }, anne.token)).error, 'wrong_password');
  assert.equal((await call('POST', '/api/account/delete', { password: 'ucuncusifre' }, anne.token)).status, 200);
  assert.equal((await call('GET', '/api/me', null, anne.token)).status, 401);
  assert.equal((await call('POST', '/api/login', { email: 'anne@ornek.com', password: 'ucuncusifre' })).status, 401);
  const db = app.db;
  // anne ailesinde tek kalmıştı (baba ayrıldı) → ailenin tüm kayıtları silindi; diğer aileler boş
  assert.equal(db.prepare('select count(*) n from records').get().n, 0);
  assert.equal(db.prepare('select count(*) n from users where email = ?').get('anne@ornek.com').n, 0);
});

test('çıkış ve yedek', async () => {
  assert.equal((await call('POST', '/api/logout', {}, yabanci.token)).status, 200);
  assert.equal((await call('GET', '/api/me', null, yabanci.token)).status, 401);
  app.backup();
  assert.equal(fs.readdirSync(path.join(dir, 'yedek')).length, 1);
  await app.close();
});
