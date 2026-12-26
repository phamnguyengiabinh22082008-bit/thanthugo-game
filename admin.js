// Thần Thú GO – E3 + Cloud Security: Trang quản lý/mod trên /admin (hỗ trợ khóa bằng biến môi trường ADMIN_PASS + tải/khôi phục save.json).
const fs = require('fs');
const SAVE = require('./save');

const HTML = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Thần Thú GO – Quản lý Mod</title><style>
body{font-family:system-ui,sans-serif;max-width:720px;margin:24px auto;padding:0 16px;background:#0f172a;color:#e2e8f0}
h1{font-size:20px;color:#38bdf8}.card{background:#1e293b;border-radius:10px;padding:14px;margin:12px 0;border:1px solid #334155}
input,button{padding:8px 10px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#fff;margin:4px 2px}
button{background:#0284c7;border:none;cursor:pointer}button:hover{background:#0369a1}
pre{background:#020617;padding:10px;border-radius:6px;overflow:auto;max-height:240px;font-size:12px}
</style></head><body>
<h1>Thần Thú GO – Công cụ Quản lý & Sao lưu</h1>
<div class="card"><h3>Trạng thái Server</h3><button onclick="load()">Làm mới</button><pre id="st">...</pre></div>
<div class="card"><h3>Sao lưu & Khôi phục save.json (Chống mất dữ liệu Cloud)</h3>
<a href="/admin/save-download" download="save.json"><button type="button">Tải xuống save.json</button></a>
<button onclick="post('/admin/save-cloud',{})">Đồng bộ lên Cloud ngay</button>
<div style="margin-top:8px"><input id="sf" type="file" accept=".json"><button onclick="uploadSave()">Khôi phục từ file</button></div>
<div style="font-size:12px;color:#94a3b8">Sau khi khôi phục file save, khởi động lại server (hoặc tải lại trang game nếu đang đồng bộ).</div></div>
<div class="card"><h3>Nhập Giftcode (giftcode.json)</h3>
<input id="gc" placeholder="VD: TANTHU" value="TANTHU"><button onclick="post('/admin/giftcode',{code:gc.value})">Nhận quà</button></div>
<div class="card"><h3>Tặng vật phẩm / tiền tệ</h3>
ID: <input id="iid" type="number" value="2" style="width:90px"> SL: <input id="inum" type="number" value="10000" style="width:110px">
<button onclick="post('/admin/give',{id:+iid.value,num:+inum.value})">Tặng</button>
<div style="font-size:12px;color:#94a3b8">1=xu, 2=kim cương, 27=kẹo EXP, 20601=Đá Đột Phá, 10006=vé cao, 10153=Hộp Phân Bón, 13001=Rương Ngọc</div></div>
<div class="card"><h3>Bộ phôi nâng sao & Đột phá cấp</h3>
<button onclick="post('/admin/star_pack',{})">Tặng thêm phôi 5★/6★/9★ + Đá Đột Phá + Mảnh hệ</button></div>
<div class="card"><h3>Kết quả</h3><pre id="out">Sẵn sàng.</pre></div>
<script>
async function load(){const r=await fetch('/admin/state');st.textContent=JSON.stringify(await r.json(),null,2);}
async function post(u,b){const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});out.textContent=JSON.stringify(await r.json(),null,2);load();}
async function uploadSave(){const f=sf.files&&sf.files[0];if(!f)return alert('Chọn file save.json trước');const txt=await f.text();const r=await fetch('/admin/save-upload',{method:'POST',headers:{'content-type':'application/json'},body:txt});out.textContent=JSON.stringify(await r.json(),null,2);}
load();
</script></body></html>`;

function readRaw(req, limit = 10 * 1024 * 1024) {
  return new Promise(res => {
    let d = '';
    req.on('data', c => { if (d.length < limit) d += c; });
    req.on('end', () => res(d));
  });
}
function readBody(req) {
  return readRaw(req).then(d => { try { return JSON.parse(d || '{}'); } catch { return {}; } });
}
function checkAuth(q, r) {
  const pass = process.env.ADMIN_PASS;
  if (!pass) return true;
  const auth = q.headers.authorization || '';
  if (auth.startsWith('Basic ')) {
    const dec = Buffer.from(auth.slice(6), 'base64').toString('utf8');
    const idx = dec.indexOf(':');
    const pwd = idx >= 0 ? dec.slice(idx + 1) : dec;
    if (pwd === pass) return true;
  }
  r.writeHead(401, { 'WWW-Authenticate': 'Basic realm="ThanThuGo Admin"', 'content-type': 'application/json; charset=utf-8' });
  r.end(JSON.stringify({ ok: false, msg: 'Yêu cầu mật khẩu quản trị (ADMIN_PASS)' }));
  return false;
}

function handle(q, r, H, pushAll, SESS, AUTH) {
  const url = q.url.split('?')[0];
  if (url !== '/admin' && !url.startsWith('/admin/')) return false;
  if (!checkAuth(q, r)) return true;
  const json = (o, st = 200) => { r.writeHead(st, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
  if (url === '/admin') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); r.end(HTML); return true; }
  if (url === '/admin/state') {
    const api = H._api || {};
    const users = AUTH ? AUTH.listUsers() : [];
    const online = SESS ? SESS.hub.onlineIds() : [];
    json({ ok: true, time: new Date().toISOString(), cloudSave: SAVE.isCloudEnabled(), onlineCount: online.length, onlineIds: online, registeredUsers: users, state: api.summary ? api.summary() : {} });
    return true;
  }
  if (url === '/admin/save-download') {
    if (!fs.existsSync(SAVE.FILE)) return json({ ok: false, msg: 'Chưa có file save.json' }, 404);
    const raw = fs.readFileSync(SAVE.FILE, 'utf8');
    r.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="save.json"', 'cache-control': 'no-store' });
    r.end(raw);
    return true;
  }
  if (q.method === 'POST' && url === '/admin/save-upload') {
    readRaw(q).then(async txt => {
      try {
        const parsed = JSON.parse(txt);
        if (!parsed || parsed.v !== 1) return json({ ok: false, msg: 'File save.json không hợp lệ (thiếu v=1)' }, 400);
        fs.writeFileSync(SAVE.FILE, txt);
        if (SAVE.isCloudEnabled()) await SAVE.pushToCloudNow(txt);
        json({ ok: true, msg: 'Đã ghi save.json thành công. Khởi động lại server để áp dụng toàn bộ dữ liệu.' });
      } catch (e) { json({ ok: false, msg: 'JSON lỗi: ' + e.message }, 400); }
    });
    return true;
  }
  if (q.method === 'POST' && url === '/admin/save-cloud') {
    if (!SAVE.isCloudEnabled()) return json({ ok: false, msg: 'Chưa cấu hình biến môi trường Cloud Save (TTG_GIST_ID + TTG_GITHUB_TOKEN hoặc UPSTASH_REDIS_REST_URL)' });
    if (!fs.existsSync(SAVE.FILE)) return json({ ok: false, msg: 'Chưa có file save.json để đồng bộ' });
    SAVE.pushToCloudNow(fs.readFileSync(SAVE.FILE, 'utf8')).then(ok => json({ ok: !!ok, mode: SAVE.isCloudEnabled() }));
    return true;
  }
  if (q.method === 'POST' && url === '/admin/giftcode') {
    readBody(q).then(b => {
      const api = H._api || {};
      json(api.redeemGiftcode ? api.redeemGiftcode(b.code) : { ok: false, msg: 'Chưa gắn redeemGiftcode' });
    });
    return true;
  }
  if (q.method === 'POST' && url === '/admin/give') {
    readBody(q).then(b => {
      let targetH = H, pushFn = pushAll;
      if (b.role_id && SESS && AUTH) {
        const u = AUTH.listUsers().find(x => x.role_id === +b.role_id);
        if (u) { targetH = SESS.getSession(u); pushFn = (op, obj) => SESS.hub.sendTo(u.role_id, op, obj); }
      }
      const api = targetH._api || {};
      const id = +b.id, num = Math.max(1, +b.num || 1);
      if (!id || !api.giveItems) return json({ ok: false, msg: 'Thiếu id hoặc giveItems' });
      api.giveItems([{ id, num }], pushFn);
      json({ ok: true, gave: { id, num, role_id: b.role_id || 1 } });
    });
    return true;
  }
  if (q.method === 'POST' && url === '/admin/star_pack') {
    const api = H._api || {};
    json(api.giveStarPack ? api.giveStarPack(pushAll) : { ok: false, msg: 'Chưa gắn giveStarPack' });
    return true;
  }
  json({ ok: false, msg: 'Not found' }, 404);
  return true;
}
module.exports = { handle };
