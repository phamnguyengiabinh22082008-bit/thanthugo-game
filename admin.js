// Thần Thú GO – E3: Trang quản lý/mod cục bộ trên http://localhost:<PORT>/admin (đọc/ghi giftcode, tặng đồ/tiền, đổi ải, xem trạng thái).
const fs = require('fs'), path = require('path');
const HTML = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Thần Thú GO – Quản lý Mod</title><style>
body{font-family:system-ui,sans-serif;max-width:720px;margin:24px auto;padding:0 16px;background:#0f172a;color:#e2e8f0}
h1{font-size:20px;color:#38bdf8}.card{background:#1e293b;border-radius:10px;padding:14px;margin:12px 0;border:1px solid #334155}
input,button{padding:8px 10px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#fff;margin:4px 2px}
button{background:#0284c7;border:none;cursor:pointer}button:hover{background:#0369a1}
pre{background:#020617;padding:10px;border-radius:6px;overflow:auto;max-height:240px;font-size:12px}
</style></head><body>
<h1>Thần Thú GO Offline – Công cụ Mod (E3)</h1>
<div class="card"><h3>Trạng thái</h3><button onclick="load()">Làm mới</button><pre id="st">...</pre></div>
<div class="card"><h3>Nhập Giftcode (giftcode.json)</h3>
<input id="gc" placeholder="VD: TANTHU" value="TANTHU"><button onclick="post('/admin/giftcode',{code:gc.value})">Nhận quà</button></div>
<div class="card"><h3>Tặng vật phẩm / tiền tệ</h3>
ID: <input id="iid" type="number" value="2" style="width:90px"> SL: <input id="inum" type="number" value="10000" style="width:110px">
<button onclick="post('/admin/give',{id:+iid.value,num:+inum.value})">Tặng</button>
<div style="font-size:12px;color:#94a3b8">1=xu, 2=kim cương, 27=kẹo EXP, 10006=vé cao, 10153=Hộp Phân Bón, 13001=Rương Ngọc</div></div>
<div class="card"><h3>Kết quả</h3><pre id="out">Sẵn sàng.</pre></div>
<script>
async function load(){const r=await fetch('/admin/state');st.textContent=JSON.stringify(await r.json(),null,2);}
async function post(u,b){const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});out.textContent=JSON.stringify(await r.json(),null,2);load();}
load();
</script></body></html>`;

function readBody(req) {
  return new Promise(res => {
    let d = ''; req.on('data', c => d += c);
    req.on('end', () => { try { res(JSON.parse(d || '{}')); } catch { res({}); } });
  });
}
function handle(q, r, H) {
  const url = q.url.split('?')[0];
  if (url !== '/admin' && !url.startsWith('/admin/')) return false;
  const json = (o, st = 200) => { r.writeHead(st, { 'content-type': 'application/json; charset=utf-8' }); r.end(JSON.stringify(o)); };
  if (url === '/admin') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(HTML); return true; }
  if (url === '/admin/state') {
    const api = H._api || {};
    json({ ok: true, time: new Date().toISOString(), state: api.summary ? api.summary() : {} });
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
      const api = H._api || {};
      const id = +b.id, num = Math.max(1, +b.num || 1);
      if (!id || !api.giveItems) return json({ ok: false, msg: 'Thiếu id hoặc giveItems' });
      api.giveItems([{ id, num }]);
      json({ ok: true, gave: { id, num } });
    });
    return true;
  }
  json({ ok: false, msg: 'Not found' }, 404);
  return true;
}
module.exports = { handle };
