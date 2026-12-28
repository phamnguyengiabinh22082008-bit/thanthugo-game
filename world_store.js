// Thần Thú GO – Kho lưu trữ đa người chơi (cục bộ data/ + đồng bộ tự động nhiều file lên 1 GitHub Gist miễn phí)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const PACK = require('./cloud_pack');

const DATA_DIR = process.env.TTG_DATA_DIR || path.join(__dirname, 'data');
const SAVES_DIR = path.join(DATA_DIR, 'saves');
fs.mkdirSync(SAVES_DIR, { recursive: true });

const dirtyFiles = new Map(); // gistFilename -> rawString
let syncTimer = null;
let accTimer = null;
// GitHub yêu cầu ghi lần lượt, cách nhau ít nhất 1 giây, không quá 500 lần/giờ, nên mọi lần ghi lên Gist đi chung một hàng (cả save.js)
let queue = Promise.resolve(), sentAt = 0;
const cloud = { read: false, ok: 0, err: '', sent: 0 }; // đã đọc được Gist từ lúc bật chưa, lần ghi được gần nhất, lỗi gần nhất, tổng byte đã gửi
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Render free chỉ cho gửi ra 5 GB/tháng, mà mỗi lần lưu là gửi lại cả file save. Vì vậy 2 phút gửi một lần, và lượt nào nặng thì lượt sau giãn ra (BPS byte mỗi giây), tối đa 10 phút.
// Bản cũ tắt thì vẫn lưu ngay lần cuối (SIGTERM), nên chỉ khi server chết đột ngột mới mất mấy phút đó.
const SYNC_MS = +process.env.TTG_GIST_SYNC_MS || 120000, BPS = +process.env.TTG_GIST_BPS || (process.env.RENDER ? 1024 : 20480);
// Trên host có Gist thì ổ đĩa chỉ là tạm, ghi file sau từng thao tác chỉ tốn CPU: 15 giây gom một lần. Người chơi thoát hay server tắt vẫn lưu ngay
const LAZY_MS = isGistEnabled() ? +process.env.TTG_SAVE_MS || 15000 : 0;
let nextAt = 0; // lúc sớm nhất nên gửi lượt gom kế tiếp
const slowAt = { 'world.json': 0, 'accounts.json': 0 }; // hai file chung của cả server: 5 nhịp mới gửi một lần
const known = new Set(); // tên file đang có trên Gist: GitHub chỉ trả về 300 file đầu, quá số đó là mất save

function isGistEnabled() {
  if (process.env.TTG_SAVE) return false; // không đồng bộ cloud khi chạy test save tạm
  return !!(process.env.TTG_GIST_ID && process.env.TTG_GITHUB_TOKEN);
}

async function fetchTimeout(url, opts = {}, ms = 12000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, Object.assign({}, opts, { signal: ctl.signal })); }
  finally { clearTimeout(t); }
}

function localPathFor(gistName) {
  if (gistName === 'accounts.json') return path.join(DATA_DIR, 'accounts.json');
  if (gistName === 'world.json') return path.join(DATA_DIR, 'world.json');
  if (/^u_\d+\.json$/.test(gistName)) return path.join(SAVES_DIR, gistName);
  return path.join(DATA_DIR, path.basename(gistName));
}

function readJson(gistName, fallback = null) {
  const fp = localPathFor(gistName);
  try {
    if (!fs.existsSync(fp)) return fallback;
    return JSON.parse(fs.readFileSync(fp, 'utf8'));
  } catch (e) {
    console.log('[WorldStore] Đọc lỗi', gistName + ':', e.message);
    return fallback;
  }
}

function writeJson(gistName, obj, opts = {}) {
  return writeRaw(gistName, JSON.stringify(obj), opts);
}

function writeRaw(gistName, raw, opts = {}) {
  const fp = localPathFor(gistName);
  try {
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp + '.tmp', raw);
    fs.renameSync(fp + '.tmp', fp);
  } catch (e) {
    console.log('[WorldStore] Ghi lỗi', gistName + ':', e.message);
  }
  if (isGistEnabled() && !opts.skipCloud) {
    dirtyFiles.set(gistName, raw);
    scheduleSync(opts.soon && gistName);
  }
  return raw;
}

function scheduleSync(name) {
  if (!isGistEnabled()) return;
  // Vừa có người đăng ký: lưu sớm để không ai mất acc. Đăng nhập thường thì đi theo nhịp chung
  if (name && !accTimer) {
    accTimer = setTimeout(() => { accTimer = null; flushCloud(name); }, Math.min(15000, SYNC_MS));
    if (accTimer.unref) accTimer.unref();
  }
  if (syncTimer) return;
  syncTimer = setTimeout(() => {
    syncTimer = null;
    flushCloud();
  }, Math.max(SYNC_MS, nextAt - Date.now()));
  if (syncTimer.unref) syncTimer.unref();
}

// Ghi vào Gist khi tới lượt. pick() lấy nội dung đúng lúc gửi nên bản cũ không đè được bản mới. Trả về true nếu xong hoặc không có gì để ghi
function patchGist(pick) {
  const run = queue.then(async () => {
    try {
      const files = await pick();
      if (!Object.keys(files).length) return true;
      // Chưa đọc được Gist mà đã ghi thì có thể đè dữ liệu thật bằng dữ liệu trống
      if (!cloud.read && !(await readCloud()).ok) throw new Error('chưa đọc được Gist');
      const body = JSON.stringify({ files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { content: v }])) });
      await sleep(Math.max(0, sentAt + 1000 - Date.now()));
      sentAt = Date.now();
      const r = await fetchTimeout(`https://api.github.com/gists/${process.env.TTG_GIST_ID}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'ThanThuGo-Server',
        },
        body,
      }, 15000);
      sentAt = Date.now();
      if (r.body) r.body.cancel().catch(() => {}); // Gist trả lại toàn bộ dữ liệu, không cần tải về
      if (!r.ok) throw new Error('mã ' + r.status);
      const n = Buffer.byteLength(body);
      cloud.ok = Date.now(); cloud.err = ''; cloud.sent += n;
      nextAt = Math.min(cloud.ok + 600000, Math.max(nextAt, cloud.ok) + n / BPS * 1000);
      Object.keys(files).forEach(k => known.add(k));
      return true;
    } catch (e) {
      cloud.err = e.name === 'AbortError' ? 'quá 15 giây' : e.message;
      console.log('[WorldStore] Không ghi được lên Gist, sẽ thử lại:', cloud.err);
      return false;
    }
  });
  queue = run.catch(() => {});
  return run;
}

// only: gửi ngay đúng file đó (acc vừa đăng ký, người vừa thoát). all: lần chót trước khi tắt, gửi hết không chừa file nào
async function flushCloud(only, all) {
  if (!isGistEnabled()) return true;
  let batch = [];
  const done = await patchGist(() => {
    const now = Date.now(), early = k => k in slowAt && now - slowAt[k] < 5 * SYNC_MS;
    batch = [...dirtyFiles].filter(([k, v]) => v && (only ? k === only : all || !early(k)));
    batch.forEach(([k]) => { dirtyFiles.delete(k); if (k in slowAt) slowAt[k] = now; });
    return PACK.packAll(Object.fromEntries(batch));
  });
  if (!done) for (const [k, v] of batch) { if (!dirtyFiles.has(k)) dirtyFiles.set(k, v); if (k in slowAt) slowAt[k] = 0; }
  if (dirtyFiles.size) scheduleSync();
  return done;
}

// Lần lưu cuối khi tắt server: hụt thì thử lại ngay
async function finish() {
  for (let i = 0; i < 10 && !(await flushCloud(null, true)); i++) await sleep(1500);
}

// Đọc các file người chơi trên Gist, chưa ghi gì xuống máy. Đọc lại thì chỉ trả về file đã đổi so với lần trước, khỏi giải nén cả server mỗi khi có người vào (handover.js)
const seen = new Map(); // tên file -> dấu của nội dung lần đọc trước
async function readCloud() {
  if (!isGistEnabled()) return { ok: false, reason: 'disabled' };
  try {
    const r = await fetchTimeout(`https://api.github.com/gists/${process.env.TTG_GIST_ID}`, {
      headers: {
        Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ThanThuGo-Server',
      },
    }, 15000);
    if (!r.ok) return { ok: false, status: r.status };
    const j = await r.json();
    const files = {}, sigs = new Map();
    if (j.truncated) console.log('[WorldStore] Gist có hơn 300 file, GitHub không trả về hết: có người chơi sẽ không thấy save');
    for (const [name, info] of Object.entries(j.files || {})) {
      known.add(name);
      if (!/^(accounts|world|u_\d+)\.json$/.test(PACK.downName(name))) continue;
      let raw = info.content || '';
      if (info.truncated && info.raw_url) {
        const r2 = await fetchTimeout(info.raw_url, {
          headers: { Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}`, 'User-Agent': 'ThanThuGo-Server' },
        }, 15000);
        if (!r2.ok) return { ok: false, status: r2.status };
        raw = await r2.text();
      }
      const sig = crypto.createHash('sha1').update(raw).digest('base64');
      if (seen.get(name) === sig) continue;
      sigs.set(name, sig);
      files[name] = raw;
    }
    sigs.forEach((sig, name) => seen.set(name, sig));
    cloud.read = true;
    return { ok: true, files: PACK.unpackAll(files) };
  } catch (e) {
    console.log('[WorldStore] Không kéo được dữ liệu Gist:', e.message);
    return { ok: false, error: e.message };
  }
}

function writeLocal(name, raw) {
  const fp = localPathFor(name);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, raw);
}

async function pullAllFromCloud() {
  const c = await readCloud();
  if (!c.ok) return c;
  let restored = 0;
  for (const [name, raw] of Object.entries(c.files)) {
    if (fs.existsSync(localPathFor(name)) && process.env.TTG_CLOUD_FORCE_PULL !== '1') continue;
    try { writeLocal(name, raw); restored++; } catch {}
  }
  if (restored > 0) console.log('[WorldStore] Đã khôi phục', restored, 'file dữ liệu nhiều người chơi từ GitHub Gist');
  return { ok: true, restored };
}

function makePlayerSaveAdapter(roleId) {
  const gistName = `u_${roleId}.json`;
  let last = '', timer = null;
  const read = () => readJson(gistName, null);
  const writeNow = getState => {
    clearTimeout(timer); timer = null;
    const s = JSON.stringify(getState());
    if (s !== last) writeRaw(gistName, last = s);
  };
  const touch = getState => {
    if (LAZY_MS && timer) return;
    clearTimeout(timer);
    timer = setTimeout(writeNow, LAZY_MS || 600, getState);
  };
  return {
    FILE: localPathFor(gistName),
    read,
    lazy: !!LAZY_MS,
    touch,
    flush: writeNow,
    remember: state => { last = JSON.stringify(state); },
    isCloudEnabled: () => isGistEnabled() ? 'gist' : null,
    flushCloud,
  };
}

function hasLocal() {
  return fs.existsSync(localPathFor('accounts.json'));
}
// Cho /health: bao nhiêu giây trước đã lưu được lên Gist, và lỗi nếu lần gần nhất bị hụt
function cloudInfo() {
  return isGistEnabled() ? { savedAgo: cloud.ok ? Math.round((Date.now() - cloud.ok) / 1000) : null, saveError: cloud.err, savedMB: +(cloud.sent / 1048576).toFixed(2) } : {};
}
const sentBytes = () => cloud.sent;
// Mỗi người chơi là một file, mà GitHub chỉ trả về 300 file đầu của một Gist: gần đầy thì thôi nhận acc mới, còn hơn làm mất save
const cloudFull = () => isGistEnabled() && known.size >= 290;

module.exports = {
  DATA_DIR, SAVES_DIR, LAZY_MS, isGistEnabled, sentBytes, cloudFull, readJson, writeJson,
  pullAllFromCloud, readCloud, writeLocal, flushCloud, patchGist, finish, hasLocal, cloudInfo, makePlayerSaveAdapter, localPathFor,
};
