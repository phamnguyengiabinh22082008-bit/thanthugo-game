// Thần Thú GO – Kho lưu trữ đa người chơi (cục bộ data/ + đồng bộ tự động nhiều file lên 1 GitHub Gist miễn phí)
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.TTG_DATA_DIR || path.join(__dirname, 'data');
const SAVES_DIR = path.join(DATA_DIR, 'saves');
fs.mkdirSync(SAVES_DIR, { recursive: true });

const dirtyFiles = new Map(); // gistFilename -> rawString
let syncTimer = null;
let accTimer = null;
// GitHub yêu cầu ghi lần lượt, cách nhau ít nhất 1 giây, không quá 500 lần/giờ, nên mọi lần ghi lên Gist đi chung một hàng (cả save.js)
let queue = Promise.resolve(), sentAt = 0;
const cloud = { read: false, ok: 0, err: '' }; // đã đọc được Gist từ lúc bật chưa, lần ghi được gần nhất, lỗi gần nhất
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Render free chỉ cho gửi ra 5 GB/tháng, mà mỗi lần lưu là gửi lại cả file save. 15 giây một lần thì vài người chơi liên tục đã hết trong vài ngày.
// Bản cũ tắt thì vẫn lưu ngay lần cuối (SIGTERM), nên chỉ khi server chết đột ngột mới mất tối đa 2 phút.
const SYNC_MS = +process.env.TTG_GIST_SYNC_MS || 120000;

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
  const fp = localPathFor(gistName);
  const raw = JSON.stringify(obj);
  try {
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp + '.tmp', raw);
    fs.renameSync(fp + '.tmp', fp);
  } catch (e) {
    console.log('[WorldStore] Ghi lỗi', gistName + ':', e.message);
  }
  if (isGistEnabled() && !opts.skipCloud) {
    dirtyFiles.set(gistName, raw);
    scheduleSync(gistName);
  }
  return raw;
}

function scheduleSync(name) {
  if (!isGistEnabled()) return;
  // Danh sách tài khoản nhỏ và ít đổi: lưu sớm để không ai mất acc vừa đăng ký
  if (name === 'accounts.json' && !accTimer) {
    accTimer = setTimeout(() => { accTimer = null; flushCloud(name); }, Math.min(15000, SYNC_MS));
    if (accTimer.unref) accTimer.unref();
  }
  if (syncTimer) return;
  syncTimer = setTimeout(() => {
    syncTimer = null;
    flushCloud();
  }, SYNC_MS);
  if (syncTimer.unref) syncTimer.unref();
}

// Ghi vào Gist khi tới lượt. pick() lấy nội dung đúng lúc gửi nên bản cũ không đè được bản mới. Trả về true nếu xong hoặc không có gì để ghi
function patchGist(pick) {
  const run = queue.then(async () => {
    const files = pick();
    if (!Object.keys(files).length) return true;
    try {
      // Chưa đọc được Gist mà đã ghi thì có thể đè dữ liệu thật bằng dữ liệu trống
      if (!cloud.read && !(await readCloud()).ok) throw new Error('chưa đọc được Gist');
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
        body: JSON.stringify({ files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { content: v }])) }),
      }, 15000);
      sentAt = Date.now();
      if (r.body) r.body.cancel().catch(() => {}); // Gist trả lại toàn bộ dữ liệu, không cần tải về
      if (!r.ok) throw new Error('mã ' + r.status);
      cloud.ok = Date.now(); cloud.err = '';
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

async function flushCloud(only) {
  if (!isGistEnabled()) return true;
  let batch = [];
  const done = await patchGist(() => {
    batch = [...dirtyFiles].filter(([k, v]) => v && (!only || k === only));
    batch.forEach(([k]) => dirtyFiles.delete(k));
    return Object.fromEntries(batch);
  });
  if (!done) {
    for (const [k, v] of batch) if (!dirtyFiles.has(k)) dirtyFiles.set(k, v);
    scheduleSync();
  }
  return done;
}

// Lần lưu cuối khi tắt server: hụt thì thử lại ngay
async function finish() {
  for (let i = 0; i < 10 && !(await flushCloud()); i++) await sleep(1500);
}

// Đọc mọi file người chơi đang có trên Gist, chưa ghi gì xuống máy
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
    const files = {};
    for (const [name, info] of Object.entries(j.files || {})) {
      if (name !== 'accounts.json' && name !== 'world.json' && !/^u_\d+\.json$/.test(name)) continue;
      let raw = info.content || '';
      if (info.truncated && info.raw_url) {
        const r2 = await fetchTimeout(info.raw_url, {
          headers: { Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}`, 'User-Agent': 'ThanThuGo-Server' },
        }, 15000);
        if (!r2.ok) return { ok: false, status: r2.status };
        raw = await r2.text();
      }
      if (!raw || !raw.trim().startsWith('{')) continue;
      try { JSON.parse(raw); files[name] = raw; } catch {}
    }
    cloud.read = true;
    return { ok: true, files };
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
    const s = JSON.stringify(getState());
    if (s === last) return;
    last = s;
    writeJson(gistName, JSON.parse(s));
  };
  return {
    FILE: localPathFor(gistName),
    read,
    touch: getState => { clearTimeout(timer); timer = setTimeout(() => writeNow(getState), 600); },
    flush: getState => { clearTimeout(timer); writeNow(getState); },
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
  return isGistEnabled() ? { savedAgo: cloud.ok ? Math.round((Date.now() - cloud.ok) / 1000) : null, saveError: cloud.err } : {};
}

module.exports = {
  DATA_DIR, SAVES_DIR, isGistEnabled, readJson, writeJson,
  pullAllFromCloud, readCloud, writeLocal, flushCloud, patchGist, finish, hasLocal, cloudInfo, makePlayerSaveAdapter, localPathFor,
};
