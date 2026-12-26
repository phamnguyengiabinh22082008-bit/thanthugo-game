// Thần Thú GO – Kho lưu trữ đa người chơi (cục bộ data/ + đồng bộ tự động nhiều file lên 1 GitHub Gist miễn phí)
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.TTG_DATA_DIR || path.join(__dirname, 'data');
const SAVES_DIR = path.join(DATA_DIR, 'saves');
fs.mkdirSync(SAVES_DIR, { recursive: true });

const dirtyFiles = new Map(); // gistFilename -> rawString
let syncTimer = null;
let syncInFlight = null;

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
    scheduleSync();
  }
  return raw;
}

function scheduleSync() {
  if (!isGistEnabled()) return;
  if (syncTimer) return;
  syncTimer = setTimeout(() => {
    syncTimer = null;
    flushCloud();
  }, 15000);
  if (syncTimer.unref) syncTimer.unref();
}

async function flushCloud() {
  if (!isGistEnabled() || !dirtyFiles.size) return true;
  const batch = new Map(dirtyFiles);
  dirtyFiles.clear();
  const files = {};
  for (const [name, content] of batch.entries()) {
    if (content && content.length) files[name] = { content };
  }
  if (!Object.keys(files).length) return true;
  const run = (async () => {
    try {
      const r = await fetchTimeout(`https://api.github.com/gists/${process.env.TTG_GIST_ID}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'ThanThuGo-Server',
        },
        body: JSON.stringify({ files }),
      }, 15000);
      if (!r.ok) {
        const txt = await r.text().catch(() => '');
        console.log('[WorldStore] Gist PATCH lỗi', r.status, txt.slice(0, 120));
        for (const [k, v] of batch.entries()) if (!dirtyFiles.has(k)) dirtyFiles.set(k, v);
        return false;
      }
      return true;
    } catch (e) {
      console.log('[WorldStore] Gist sync thất bại:', e.message);
      for (const [k, v] of batch.entries()) if (!dirtyFiles.has(k)) dirtyFiles.set(k, v);
      return false;
    }
  })();
  syncInFlight = run;
  return run;
}

async function pullAllFromCloud() {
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
    const files = j.files || {};
    let restored = 0;
    for (const [name, info] of Object.entries(files)) {
      if (name !== 'accounts.json' && name !== 'world.json' && !/^u_\d+\.json$/.test(name)) continue;
      let raw = info.content || '';
      if (info.truncated && info.raw_url) {
        const r2 = await fetchTimeout(info.raw_url, {
          headers: { Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}`, 'User-Agent': 'ThanThuGo-Server' },
        }, 15000);
        if (r2.ok) raw = await r2.text();
      }
      if (!raw || !raw.trim().startsWith('{')) continue;
      try {
        JSON.parse(raw);
        const fp = localPathFor(name);
        if (!fs.existsSync(fp) || process.env.TTG_CLOUD_FORCE_PULL === '1') {
          fs.mkdirSync(path.dirname(fp), { recursive: true });
          fs.writeFileSync(fp, raw);
          restored++;
        }
      } catch {}
    }
    if (restored > 0) console.log('[WorldStore] Đã khôi phục', restored, 'file dữ liệu nhiều người chơi từ GitHub Gist');
    return { ok: true, restored };
  } catch (e) {
    console.log('[WorldStore] Không kéo được dữ liệu Gist:', e.message);
    return { ok: false, error: e.message };
  }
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

function waitPending() {
  return syncInFlight || Promise.resolve(true);
}

module.exports = {
  DATA_DIR, SAVES_DIR, isGistEnabled, readJson, writeJson,
  pullAllFromCloud, flushCloud, waitPending, makePlayerSaveAdapter, localPathFor,
};
