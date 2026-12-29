// Thần Thú GO – Hệ thống Đăng Ký / Đăng Nhập tài khoản riêng cho chế độ Nhiều Người Chơi
// Đăng ký: Tên tài khoản, Mật khẩu, Xác nhận mật khẩu. Đăng nhập: Tên tài khoản, Mật khẩu.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const STORE = require('./world_store');

const FILE = 'accounts.json';
const ADMIN_ACCOUNTS = {
  'admin_binh22082008.': { role_id: 9999, username: 'admin_Binh22082008.', displayName: 'Admin Binh' },
  'admin_binh2.':        { role_id: 9998, username: 'admin_Binh2.',        displayName: 'Admin Binh 2' },
};
const isAdminKey = k => !!ADMIN_ACCOUNTS[k];
const ADMIN_PASS_FILE = path.join(STORE.DATA_DIR, 'admin_pass.txt');
let db = null;
let adminPass = '';

// Một mật khẩu dùng chung cho acc admin và trang /admin: biến môi trường ADMIN_PASS (server trên mạng),
// không có thì lấy trong data/admin_pass.txt (tự tạo ngẫu nhiên lần chạy đầu; muốn đổi thì sửa file rồi chạy lại server).
function adminPassword() {
  if (adminPass) return adminPass;
  adminPass = process.env.ADMIN_PASS || '';
  if (!adminPass) { try { adminPass = fs.readFileSync(ADMIN_PASS_FILE, 'utf8').trim(); } catch {} }
  if (!adminPass) {
    adminPass = crypto.randomBytes(9).toString('base64url');
    try { fs.writeFileSync(ADMIN_PASS_FILE, adminPass + '\n', { mode: 0o600 }); } catch (e) { console.log('[Admin] Không ghi được file mật khẩu:', e.message); }
  }
  if (!process.env.ADMIN_PASS) console.log('[Admin] Chưa đặt ADMIN_PASS, mật khẩu admin nằm trong', ADMIN_PASS_FILE);
  return adminPass;
}
function isAdminPassword(p) {
  const sha = s => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(sha(p), sha(adminPassword()));
}

function load() {
  if (db) return db;
  const raw = STORE.readJson(FILE, null);
  db = (raw && typeof raw === 'object' && raw.users)
    ? Object.assign({ nextRoleId: 10001, users: {}, tokens: {} }, raw)
    : { nextRoleId: 10001, users: {}, tokens: {} };
  // Phiên admin cấp từ hồi chưa cần mật khẩu, hoặc theo mật khẩu cũ: bỏ hết, phải đăng nhập lại
  for (const aKey of Object.keys(ADMIN_ACCOUNTS)) {
    const adm = db.users[aKey];
    if (adm && !verifyPass(adminPassword(), adm.salt, adm.hash)) {
      for (const [tk, info] of Object.entries(db.tokens)) if (info && info.key === aKey) delete db.tokens[tk];
    }
  }
  return db;
}

function persist(soon) {
  STORE.writeJson(FILE, load(), { soon });
}

function normUser(u) {
  return String(u || '').trim();
}
function userKey(u) {
  return normUser(u).toLowerCase();
}
function hashPass(password, salt) {
  return crypto.scryptSync(String(password), salt, 32).toString('hex');
}
function verifyPass(password, salt, expectedHex) {
  try {
    const a = Buffer.from(hashPass(password, salt), 'hex');
    const b = Buffer.from(String(expectedHex || ''), 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch { return false; }
}
function issueToken(acc) {
  const data = load();
  // Dọn bớt token quá cũ (>30 ngày) cho tài khoản này
  const cutoff = Date.now() - 30 * 86400 * 1000;
  for (const [tk, info] of Object.entries(data.tokens)) {
    if (!info || info.createdAt < cutoff) delete data.tokens[tk];
  }
  const token = crypto.randomBytes(24).toString('hex');
  data.tokens[token] = { key: userKey(acc.username), role_id: acc.role_id, createdAt: Date.now() };
  return token;
}

function ensureAdminAccount(aKey) {
  const cfg = ADMIN_ACCOUNTS[aKey];
  if (!cfg) return null;
  const data = load();
  const acc = data.users[aKey] || (data.users[aKey] = { role_id: cfg.role_id, username: cfg.username, displayName: cfg.displayName, createdAt: Date.now() });
  acc.isAdmin = true;
  acc.displayName = cfg.displayName;
  if (!verifyPass(adminPassword(), acc.salt, acc.hash)) {
    acc.salt = crypto.randomBytes(16).toString('hex');
    acc.hash = hashPass(adminPassword(), acc.salt);
  }
  return acc;
}

function register(usernameRaw, password, confirmPassword) {
  const data = load();
  const username = normUser(usernameRaw);
  const key = userKey(username);
  if (isAdminKey(key)) return { ok: false, msg: 'Tên tài khoản này đã có người đăng ký.' };
  if (!username || username.length < 3 || username.length > 20) {
    return { ok: false, msg: 'Tên tài khoản cần từ 3 đến 20 ký tự.' };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return { ok: false, msg: 'Tên tài khoản chỉ được dùng chữ không dấu, số và dấu gạch dưới (_).' };
  }
  const pw = String(password || '');
  if (pw.length < 4 || pw.length > 64) {
    return { ok: false, msg: 'Mật khẩu cần từ 4 đến 64 ký tự.' };
  }
  if (pw !== String(confirmPassword || '')) {
    return { ok: false, msg: 'Xác nhận mật khẩu không khớp.' };
  }
  if (data.users[key]) {
    return { ok: false, msg: 'Tên tài khoản này đã có người đăng ký.' };
  }
  if (STORE.cloudFull()) return { ok: false, msg: 'Server đã đủ người chơi, tạm thời chưa nhận thêm tài khoản mới.' };
  const salt = crypto.randomBytes(16).toString('hex');
  const role_id = data.nextRoleId++;
  const acc = {
    role_id,
    username,
    salt,
    hash: hashPass(pw, salt),
    createdAt: Date.now(),
    lastLogin: Date.now(),
  };
  data.users[key] = acc;
  const token = issueToken(acc);
  persist(true);
  return { ok: true, token, role_id, username };
}

function login(usernameRaw, password) {
  const data = load();
  const key = userKey(usernameRaw);
  if (isAdminKey(key)) {
    if (!isAdminPassword(password || '')) return { ok: false, msg: 'Sai tên tài khoản hoặc mật khẩu.' };
    const acc = ensureAdminAccount(key);
    acc.lastLogin = Date.now();
    const token = issueToken(acc);
    persist();
    return { ok: true, token, role_id: acc.role_id, username: acc.username, displayName: acc.displayName, isAdmin: true };
  }
  const acc = data.users[key];
  if (!acc || !verifyPass(password, acc.salt, acc.hash)) {
    return { ok: false, msg: 'Sai tên tài khoản hoặc mật khẩu.' };
  }
  acc.lastLogin = Date.now();
  const token = issueToken(acc);
  persist();
  return { ok: true, token, role_id: acc.role_id, username: acc.username, displayName: acc.displayName, isAdmin: !!acc.isAdmin };
}

function verifyToken(token) {
  if (!token) return null;
  const data = load();
  const info = data.tokens[String(token)];
  if (!info) return null;
  const acc = data.users[info.key];
  if (!acc) return null;
  const cfg = ADMIN_ACCOUNTS[info.key];
  return { role_id: acc.role_id, username: acc.username, displayName: (cfg && cfg.displayName) || acc.displayName, isAdmin: !!acc.isAdmin };
}

function logout(token) {
  if (!token) return;
  const data = load();
  if (data.tokens[token]) {
    delete data.tokens[token];
    persist();
  }
}

function listUsers() {
  const data = load();
  return Object.values(data.users).map(u => ({
    role_id: u.role_id,
    username: u.username,
    createdAt: u.createdAt,
    lastLogin: u.lastLogin,
  }));
}

function validRoleIds() {
  const data = load();
  return new Set(Object.values(data.users).map(u => +u.role_id).filter(Boolean));
}

// Nhận thêm tài khoản và phiên đăng nhập mà bản cũ vừa lưu (handover.js), không ghi đè thứ bản này đang có. Phiên admin thì không nhận: bản cũ có thể cấp không cần mật khẩu
function mergeAccounts(raw) {
  const other = JSON.parse(raw), data = load(), used = new Set(Object.values(data.users).map(u => u.role_id));
  let added = 0;
  for (const [k, u] of Object.entries(other.users || {})) {
    if (!isAdminKey(k) && !data.users[k] && !used.has(u.role_id)) { data.users[k] = u; added++; }
  }
  for (const [tk, info] of Object.entries(other.tokens || {})) {
    if (info && !isAdminKey(info.key) && data.users[info.key] && !data.tokens[tk]) { data.tokens[tk] = info; added++; }
  }
  data.nextRoleId = Math.max(data.nextRoleId, +other.nextRoleId || 0);
  if (added) persist();
}
function reserveIds(n) {
  load().nextRoleId += n;
}

function reloadFromDisk() {
  db = null;
  return load();
}

function readJsonBody(req) {
  return new Promise(res => {
    let d = '';
    req.on('data', c => { if (d.length < 32768) d += c; });
    req.on('end', () => {
      let o = {}; try { o = Object(JSON.parse(d || '{}')); } catch {}
      for (const k in o) if (typeof o[k] === 'object') delete o[k]; // {"username":{"toString":1}} từng làm yêu cầu lỗi giữa chừng, không có trả lời
      res(o);
    });
  });
}

// Khách chưa đăng nhập chỉ vào được phiên offline khi chơi ngay trên máy hoặc mạng nhà. Đi qua link công khai (có proxy đứng trước)
// hoặc từ địa chỉ Internet thì phải đăng nhập, nếu không người lạ chơi thẳng vào save.json của chủ server
const HOME_IP = /^(::1$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|f[cd][0-9a-f]{2}:|fe80:)/i;
function isStranger(q) {
  if (process.env.TTG_NOAUTH === '1') return false;
  return !!q.headers['x-forwarded-for'] || !HOME_IP.test(String(q.socket.remoteAddress || '').replace(/^::ffff:/i, ''));
}

function handleHttp(q, r) {
  const pathname = q.url.split('?')[0];
  if (!pathname.startsWith('/api/auth/')) return false;
  const json = (o, code = 200) => {
    r.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    r.end(JSON.stringify(o));
  };
  if (q.method === 'POST' && pathname === '/api/auth/register') {
    readJsonBody(q).then(b => {
      const res = register(b.username, b.password, b.confirmPassword);
      json(res, res.ok ? 200 : 400);
    });
    return true;
  }
  if (q.method === 'POST' && pathname === '/api/auth/login') {
    readJsonBody(q).then(b => {
      const res = login(b.username, b.password);
      json(res, res.ok ? 200 : 401);
    });
    return true;
  }
  if (q.method === 'GET' && pathname === '/api/auth/me') {
    const u = new URL(q.url, 'http://localhost');
    const tok = u.searchParams.get('token') || (q.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const acc = verifyToken(tok);
    json(acc ? { ok: true, user: acc } : { ok: false }, acc ? 200 : 401);
    return true;
  }
  if (q.method === 'POST' && pathname === '/api/auth/logout') {
    readJsonBody(q).then(b => {
      logout(b.token);
      json({ ok: true });
    });
    return true;
  }
  json({ ok: false, msg: 'Not found' }, 404);
  return true;
}

module.exports = { register, login, verifyToken, logout, listUsers, validRoleIds, reloadFromDisk, mergeAccounts, reserveIds, handleHttp, readJsonBody, isStranger, isAdminPassword, prepareAdmin: adminPassword, ADMIN_ACCOUNTS };
