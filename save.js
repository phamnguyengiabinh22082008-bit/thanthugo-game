// Thần Thú GO – E4 + Cloud 24/7: lưu/nạp save.json cục bộ (xoay vòng 5 bản) + tự động đồng bộ Cloud (GitHub Gist / Upstash Redis / HTTP Webhook) để không mất dữ liệu trên host free!
const fs = require('fs'), path = require('path');
const FILE = process.env.TTG_SAVE || path.join(__dirname, 'save.json');
const BAK_DIR = path.dirname(FILE), MAX_BAK = 5;
let last = '', timer = null, writes = 0, cloudTimer = null, lastCloud = '', cloudInFlight = null;

function cloudMode() {
  if (process.env.TTG_SAVE) return null; // không sync cloud khi chạy test với save tạm
  if (process.env.TTG_GIST_ID && process.env.TTG_GITHUB_TOKEN) return 'gist';
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) return 'upstash';
  if (process.env.TTG_CLOUD_SAVE_URL) return 'http';
  return null;
}

async function fetchTimeout(url, opts = {}, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, Object.assign({}, opts, { signal: ctl.signal })); }
  finally { clearTimeout(t); }
}

async function pullFromCloud() {
  const mode = cloudMode();
  if (!mode) return { ok: false, mode: null };
  // Nếu máy đã có save.json cục bộ rồi thì ưu tiên bản cục bộ (trừ khi bật TTG_CLOUD_FORCE_PULL=1)
  if (fs.existsSync(FILE) && process.env.TTG_CLOUD_FORCE_PULL !== '1') {
    return { ok: true, mode, skipped: 'local_exists' };
  }
  try {
    let raw = null;
    if (mode === 'gist') {
      const r = await fetchTimeout(`https://api.github.com/gists/${process.env.TTG_GIST_ID}`, {
        headers: { Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'ThanThuGo-Server' },
      });
      if (r.ok) {
        const j = await r.json();
        const f = j.files && (j.files['save.json'] || Object.values(j.files)[0]);
        if (f && f.truncated && f.raw_url) {
          const r2 = await fetchTimeout(f.raw_url, { headers: { Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}` } });
          if (r2.ok) raw = await r2.text();
        } else if (f && f.content) raw = f.content;
      }
    } else if (mode === 'upstash') {
      const key = encodeURIComponent(process.env.TTG_SAVE_KEY || 'thanthugo:save');
      const base = process.env.UPSTASH_REDIS_REST_URL.replace(/\/+$/, '');
      const r = await fetchTimeout(`${base}/get/${key}`, {
        headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` },
      });
      if (r.ok) {
        const j = await r.json();
        if (typeof j.result === 'string' && j.result.startsWith('{')) raw = j.result;
      }
    } else if (mode === 'http') {
      const headers = {};
      if (process.env.TTG_CLOUD_SAVE_TOKEN) headers.Authorization = `Bearer ${process.env.TTG_CLOUD_SAVE_TOKEN}`;
      const r = await fetchTimeout(process.env.TTG_CLOUD_SAVE_URL, { headers });
      if (r.ok) {
        const txt = await r.text();
        if (txt && txt.trim().startsWith('{')) raw = txt;
      }
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.v === 1) {
        fs.writeFileSync(FILE, raw);
        last = lastCloud = raw;
        console.log('[CloudSave] Đã khôi phục save.json từ', mode, '(' + Math.round(raw.length / 1024) + ' KB)');
        return { ok: true, mode, bytes: raw.length };
      }
    }
    return { ok: false, mode, reason: 'empty' };
  } catch (e) {
    console.log('[CloudSave] Không kéo được save từ', mode + ':', e.message);
    return { ok: false, mode, error: e.message };
  }
}

async function pushToCloudNow(raw) {
  const mode = cloudMode();
  if (!mode || !raw || raw === lastCloud) return false;
  lastCloud = raw;
  const run = (async () => {
    try {
      if (mode === 'gist') {
        await fetchTimeout(`https://api.github.com/gists/${process.env.TTG_GIST_ID}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${process.env.TTG_GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json',
            'User-Agent': 'ThanThuGo-Server',
          },
          body: JSON.stringify({ files: { 'save.json': { content: raw } } }),
        });
      } else if (mode === 'upstash') {
        const key = process.env.TTG_SAVE_KEY || 'thanthugo:save';
        const base = process.env.UPSTASH_REDIS_REST_URL.replace(/\/+$/, '');
        await fetchTimeout(base, {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(['SET', key, raw]),
        });
      } else if (mode === 'http') {
        const headers = { 'Content-Type': 'application/json' };
        if (process.env.TTG_CLOUD_SAVE_TOKEN) headers.Authorization = `Bearer ${process.env.TTG_CLOUD_SAVE_TOKEN}`;
        await fetchTimeout(process.env.TTG_CLOUD_SAVE_URL, { method: 'PUT', headers, body: raw });
      }
      return true;
    } catch (e) {
      lastCloud = '';
      console.log('[CloudSave] Đồng bộ lên', mode, 'thất bại:', e.message);
      return false;
    }
  })();
  cloudInFlight = run;
  return run;
}

function scheduleCloudPush(raw) {
  if (!cloudMode()) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => pushToCloudNow(raw), 15000);
  if (cloudTimer.unref) cloudTimer.unref();
}

function rotateBackup() {
  if (process.env.TTG_SAVE) return; // không tạo bak rác khi chạy test với save tạm
  if (!fs.existsSync(FILE)) return;
  try {
    for (let i = MAX_BAK; i >= 2; i--) {
      const prev = path.join(BAK_DIR, 'save.bak.' + (i - 1));
      const cur = path.join(BAK_DIR, 'save.bak.' + i);
      if (fs.existsSync(prev)) fs.renameSync(prev, cur);
    }
    fs.copyFileSync(FILE, path.join(BAK_DIR, 'save.bak.1'));
  } catch {}
}
function read() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') console.log('save.json bị lỗi, bỏ qua và chơi từ đầu:', e.message); return null; }
}
function write(getState) {
  const s = JSON.stringify(getState());
  if (s === last) return;
  last = s;
  try {
    if (writes++ % 5 === 0) rotateBackup();
    fs.writeFileSync(FILE + '.tmp', s);
    fs.renameSync(FILE + '.tmp', FILE);
    scheduleCloudPush(s);
  } catch (e) { console.log('Không ghi được save.json:', e.message); }
}
const touch = getState => { clearTimeout(timer); timer = setTimeout(() => write(getState), 400); };
const flush = getState => { clearTimeout(timer); write(getState); if (last && cloudMode()) pushToCloudNow(last); };
const remember = state => { last = JSON.stringify(state); };
const flushCloud = async () => { clearTimeout(cloudTimer); if (last && cloudMode()) await pushToCloudNow(last); if (cloudInFlight) await cloudInFlight; };
module.exports = { FILE, read, touch, flush, remember, rotateBackup, pullFromCloud, pushToCloudNow, flushCloud, isCloudEnabled: cloudMode };
