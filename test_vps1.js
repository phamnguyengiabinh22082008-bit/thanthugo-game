// Test VPS1: khóa acc admin, chặn lộ file, chặn treo/sập server, nén và nhớ file client.
// Chạy server thật trên dữ liệu tạm, không đụng save.json hay data/ của người chơi.
const { spawn } = require('child_process'), http = require('http'), net = require('net'), crypto = require('crypto'), zlib = require('zlib');
const fs = require('fs'), os = require('os'), path = require('path');
const P = require('./packets.json');
const D = __dirname, TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ttg_vps1_')), PASS = 'mat-khau-thu-28';
process.env.TTG_DATA_DIR = TMP; const AUTH = require('./auth');
const ADMIN = 'admin_Binh22082008.';
let bad = 0, n = 0;
const t = (name, ok, info) => { n++; if (!ok) bad++; console.log((ok ? 'ĐẠT ' : 'LỖI ') + name + (ok || info === undefined ? '' : ' | ' + JSON.stringify(info).slice(0, 200))); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const req = (port, p, o = {}) => new Promise((res, rej) => {
  const q = http.request({ host: '127.0.0.1', port, path: p, method: o.body !== undefined ? 'POST' : 'GET', headers: Object.assign(o.body !== undefined ? { 'content-type': 'application/json' } : {}, o.headers) }, r => {
    const c = []; r.on('data', d => c.push(d)); r.on('end', () => res({ st: r.statusCode, h: r.headers, buf: Buffer.concat(c), get json() { try { return JSON.parse(this.buf.toString()); } catch { return null; } } }));
  });
  q.setTimeout(8000, () => q.destroy(new Error('quá 8 giây không trả lời'))); q.on('error', rej); q.end(o.body);
});
const post = (port, p, o, headers) => req(port, p, { body: typeof o === 'string' ? o : JSON.stringify(o), headers });
// Gửi thẳng dòng yêu cầu thô (thư viện http không cho gửi các đường dẫn kiểu này)
const raw = (port, target) => new Promise(res => {
  let b = ''; const s = net.connect(port, '127.0.0.1', () => s.write('GET ' + target + ' HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'));
  s.on('data', d => b += d); s.on('close', () => res(b)); s.on('error', () => res(b)); setTimeout(() => s.destroy(), 4000);
});
const alive = async port => { try { return (await req(port, '/health')).st === 200; } catch { return false; } };

const frame = d => { const len = d.length, h = Buffer.alloc(len < 126 ? 2 : 4); h[0] = 0x82; if (len < 126) h[1] = 128 | len; else { h[1] = 254; h.writeUInt16BE(len, 2); } return Buffer.concat([h, Buffer.alloc(4), d]); };
const pkt = (op, body = Buffer.alloc(0)) => { const h = Buffer.alloc(7); h.writeUInt32BE(7 + body.length); h.writeUInt16BE(op, 4); return frame(Buffer.concat([h, body])); };
// Mở WebSocket; trả về { code } nếu bị từ chối, hoặc socket kèm danh sách mã gói đã nhận
const ws = (port, tok, headers) => new Promise((res, rej) => {
  const q = http.request({ host: '127.0.0.1', port, path: '/' + (tok ? '?token=' + tok : ''), headers: Object.assign({ Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') }, headers) });
  q.on('response', r => { r.resume(); res({ code: r.statusCode }); });
  q.on('upgrade', (_, s) => {
    const o = { code: 101, s, got: [], closed: false }; let b = Buffer.alloc(0), d = Buffer.alloc(0);
    s.on('error', () => {}); s.on('close', () => { o.closed = true; });
    s.on('data', x => {
      b = Buffer.concat([b, x]);
      for (;;) {
        if (b.length < 2) return; let len = b[1] & 127, i = 2;
        if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); i = 4; } else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); i = 10; }
        if (b.length < i + len) return;
        if ((b[0] & 15) === 2) d = Buffer.concat([d, b.subarray(i, i + len)]);
        b = b.subarray(i + len);
        while (d.length >= 7 && d.length >= d.readUInt32BE(0)) { o.got.push(d.readUInt16BE(4)); d = d.subarray(d.readUInt32BE(0)); }
      }
    });
    res(o);
  });
  q.on('error', rej); q.end();
});

// Chờ tới khi server thôi gửi gói (sau đăng nhập còn nhiều gói đến trễ)
const im = async o => { for (let last = -1, k = 0; k < 20 && last !== o.got.length; k++) { last = o.got.length; await sleep(700); } };

const servers = [];
async function start(port, env, seed) {
  const dir = path.join(TMP, String(port)), data = path.join(dir, 'data');
  fs.mkdirSync(data, { recursive: true });
  if (seed) fs.writeFileSync(path.join(data, 'accounts.json'), JSON.stringify(seed));
  const s = { port, data, dead: false };
  s.p = spawn(process.execPath, ['server.js'], { cwd: D, env: Object.assign({}, process.env, { PORT: port, HOST: '127.0.0.1', TTG_DATA_DIR: data, TTG_SAVE: path.join(dir, 'save.json') }, env), stdio: 'ignore' });
  s.p.on('exit', () => { s.dead = true; }); servers.push(s);
  for (let i = 0; i < 100; i++) { if (await alive(port)) return s; await sleep(150); }
  throw new Error('server không mở được cổng ' + port);
}
const basic = p => ({ authorization: 'Basic ' + Buffer.from('admin:' + p).toString('base64') });

// Dữ liệu y như bản cũ để lại: acc admin chưa có mật khẩu, phiên admin và phiên người chơi đang mở
const salt = crypto.randomBytes(16).toString('hex'), now = Date.now();
const OLD = {
  nextRoleId: 10002,
  users: {
    [ADMIN.toLowerCase()]: { role_id: 9999, username: ADMIN, isAdmin: true, salt: '', hash: '', createdAt: now, lastLogin: now },
    nguoi_cu: { role_id: 10001, username: 'nguoi_cu', salt, hash: crypto.scryptSync('matkhau1', salt, 32).toString('hex'), createdAt: now, lastLogin: now },
  },
  tokens: { phien_admin_cu: { key: ADMIN.toLowerCase(), role_id: 9999, createdAt: now }, phien_nguoi_cu: { key: 'nguoi_cu', role_id: 10001, createdAt: now } },
};

async function khoaAdmin() {
  const A = await start(31271, { ADMIN_PASS: PASS }, OLD), p = A.port, login = b => post(p, '/api/auth/login', b);
  const none = await login({ username: ADMIN, password: '' }), miss = await login({ username: ADMIN }), wrong = await login({ username: ADMIN, password: 'sai-roi' }), ok = (await login({ username: ADMIN, password: PASS })).json;
  t('Admin: bỏ trống, thiếu hoặc sai mật khẩu đều bị từ chối', [none, miss, wrong].every(x => x.st === 401 && !x.json.token), [none.json, miss.json, wrong.json]);
  t('Admin: đúng ADMIN_PASS thì vào được, giữ nguyên role 9999', ok && ok.ok && ok.isAdmin && ok.role_id === 9999, ok);
  t('Phiên admin cũ (cấp khi chưa cần mật khẩu) hết hiệu lực', (await req(p, '/api/auth/me?token=phien_admin_cu')).st === 401);
  t('Phiên và mật khẩu của người chơi cũ vẫn dùng được', (await req(p, '/api/auth/me?token=phien_nguoi_cu')).st === 200 && (await login({ username: 'nguoi_cu', password: 'matkhau1' })).json.role_id === 10001);
  const reg = (await post(p, '/api/auth/register', { username: ADMIN, password: 'abcd1234', confirmPassword: 'abcd1234' })).json;
  t('Đăng ký trùng tên admin bị từ chối, không lộ đó là acc admin', reg && !reg.ok && !/admin/i.test(reg.msg), reg);
  t('Mã nguồn trang game không còn tên acc admin', !(await req(p, '/')).buf.toString().toLowerCase().includes('admin_binh'));
  t('Trang /admin: không mật khẩu 401, đúng mật khẩu 200', (await req(p, '/admin/state')).st === 401 && (await req(p, '/admin/state', { headers: basic('sai') })).st === 401 && (await req(p, '/admin/state', { headers: basic(PASS) })).st === 200);
}

async function khongDatAdminPass() {
  const B = await start(31272, { ADMIN_PASS: '' }), f = path.join(B.data, 'admin_pass.txt');
  for (let i = 0; i < 20 && !fs.existsSync(f); i++) await sleep(100);
  const pw = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
  t('Không đặt ADMIN_PASS: tự tạo mật khẩu ngẫu nhiên trong data/admin_pass.txt', pw.length >= 12, pw.length);
  t('Không đặt ADMIN_PASS: /admin vẫn khóa, mật khẩu trong file mở được', (await req(B.port, '/admin')).st === 401 && (await req(B.port, '/admin', { headers: basic(pw) })).st === 200 && (await post(B.port, '/api/auth/login', { username: ADMIN, password: pw })).json.isAdmin === true);
}

async function loFileVaSap() {
  const C = await start(31273, { ADMIN_PASS: PASS }, OLD), p = C.port;
  const lo = [];
  for (const x of ['http://x/../../data/accounts.json', 'http://x/../../../data/accounts.json', '/../data/accounts.json', '/..%2f..%2fdata/accounts.json', '/..%5c..%5cdata%5caccounts.json', '/%2e%2e/%2e%2e/auth.js', 'http://x/../../auth.js', '/js/../../auth.js', '//../auth.js']) { const b = await raw(p, x); if (/^HTTP\/1\.1 200/.test(b)) lo.push(x); }
  t('Không đọc được file ngoài thư mục web/ (9 kiểu đường dẫn)', !lo.length, lo);
  for (const x of ['/%', '/%00', '/a%00.png', '/%E0%A4%A', '/js', '/resource/']) await raw(p, x);
  t('Đường dẫn hỏng không làm sập server', await alive(p) && !C.dead);
  for (const b of ['null', '1', '[]', '"x"', '{"username":{"toString":1},"password":{"toString":1}}', '{', '']) for (const u of ['/api/auth/login', '/api/auth/register', '/api/auth/logout', '/api/quick_level', '/api/skip_guide']) await post(p, u, b).catch(() => 0);
  t('Nội dung đăng nhập hỏng không làm sập server', await alive(p) && !C.dead);
  const a = await ws(p, 'phien_nguoi_cu'); a.s.write(frame(Buffer.alloc(7))); await sleep(300);
  t('Gói có độ dài 0 không làm treo server, kết nối đó bị ngắt', await alive(p) && a.closed, { closed: a.closed });
  const b = await ws(p, 'phien_nguoi_cu'); b.s.write(Buffer.concat([Buffer.from([0x82, 255]), Buffer.from('0000000040000000', 'hex'), Buffer.alloc(4)])); await sleep(300);
  t('Gói khai khống 1 GB bị ngắt kết nối', b.closed && await alive(p));
  const c = await ws(p, 'phien_nguoi_cu'); c.s.write(pkt(3004)); await sleep(500); c.got.length = 0;
  for (const op of Object.keys(P).filter(k => /^\d+$/.test(k) && P[k].c)) { c.s.write(pkt(+op)); if (+op % 40 === 0) await sleep(5); } // mọi mã gói, thân rỗng
  await sleep(1200);
  t('Gửi mọi mã gói với thân rỗng: server không sập, kết nối còn chạy', await alive(p) && !C.dead && !c.closed && c.got.length > 0, { dead: C.dead, closed: c.closed, got: c.got.length });
}

async function khachChuaDangNhap() {
  const E = await start(31274, { ADMIN_PASS: PASS, TTG_NOAUTH: '' }, OLD), p = E.port, quaProxy = { 'x-forwarded-for': '203.0.113.9' };
  t('Qua link công khai, chưa đăng nhập: không vào được phiên của chủ server', (await ws(p, '', quaProxy)).code === 401);
  const player = await ws(p, 'phien_nguoi_cu', quaProxy); player.s.write(pkt(3004)); await im(player); const seen = player.got.length; player.got.length = 0;
  const r = await post(p, '/api/quick_level', { hero_uid: 1 }, quaProxy); await sleep(300);
  t('Qua link công khai, người đã đăng nhập vẫn chơi bình thường', player.code === 101 && seen > 5, { code: player.code, seen });
  t('Khách gọi quick_level: bị từ chối, không đẩy gói tin tới người đang online', r.st === 401 && !player.got.length, { st: r.st, got: player.got });
  const local = await ws(p, ''); local.s.write(pkt(3004)); await sleep(400);
  t('Chơi offline ngay trên máy mình vẫn vào như cũ', local.code === 101 && local.got.length > 5, local.got.length);
  await im(local); local.got.length = 0; player.got.length = 0; const q2 = await post(p, '/api/quick_level', { hero_uid: 1 }); await sleep(300);
  t('Tăng nhanh ở phiên offline: người ở phiên đó thấy ngay, người đã đăng nhập không bị đẩy nhầm gói', q2.st === 200 && local.got.length > 0 && !player.got.length, { local: local.got, player: player.got });
  const la = (ip, h = {}) => AUTH.isStranger({ headers: h, socket: { remoteAddress: ip } });
  t('Phân biệt máy nhà và Internet', !['127.0.0.1', '::1', '::ffff:127.0.0.1', '192.168.1.5', '10.0.0.2', '172.20.1.1', 'fd12::1'].some(ip => la(ip)) && ['8.8.8.8', '::ffff:113.160.1.1', '172.15.0.1', '172.32.0.1', '2001:ee0::1', undefined].every(ip => la(ip)) && la('127.0.0.1', quaProxy), 0);
}

async function nenVaNhoFile() {
  const F = await start(31275, { ADMIN_PASS: PASS }), p = F.port, dir = path.join(D, 'web', 'js');
  const main = '/js/' + fs.readdirSync(dir).find(x => x.startsWith('main.min')), gz = { 'accept-encoding': 'gzip, br' };
  const plain = await req(p, main), zip = await req(p, main, { headers: gz });
  t('main.min: bản nén giải ra đúng bằng bản thường, nhỏ hơn 1/3', zip.h['content-encoding'] === 'gzip' && zlib.gunzipSync(zip.buf).equals(plain.buf) && zip.buf.length * 3 < plain.buf.length, { raw: plain.buf.length, gz: zip.buf.length });
  t('main.min vẫn được vá (bỏ màn đăng nhập gốc)', plain.buf.includes('e.GameCfg.setAccountId("offline")'));
  const again = await req(p, main, { headers: Object.assign({ 'if-none-match': zip.h.etag }, gz) }), weak = await req(p, main, { headers: { 'if-none-match': 'W/' + zip.h.etag } });
  t('Vào lại game: file chưa đổi chỉ trả 304, không tải lại', again.st === 304 && !again.buf.length && weak.st === 304, [again.st, weak.st]);
  t('main.min luôn được hỏi lại server nên bản vá mới tới ngay', /no-cache/.test(zip.h['cache-control']) && (await req(p, main, { headers: { 'if-none-match': '"cu"' } })).st === 200, zip.h['cache-control']);
  const t0 = Date.now(); await Promise.all(Array.from({ length: 30 }, () => req(p, main, { headers: gz }))); const ms = Date.now() - t0;
  t('30 người vào cùng lúc: phát main.min dưới 3 giây (trước đây vá lại từng lượt, khoảng 8 giây)', ms < 3000, ms);
  const cfg = '/resource/config/' + fs.readdirSync(path.join(D, 'web', 'resource', 'config')).find(x => /^cq_1_.*\.json$/.test(x)), c = await req(p, cfg, { headers: gz });
  t('Bảng dữ liệu JSON cũng được nén và đúng nội dung', zlib.gunzipSync(c.buf).equals(fs.readFileSync(path.join(D, 'web', cfg))), c.h['content-encoding']);
  const png = '/resource/assets/' + fs.readdirSync(path.join(D, 'web', 'resource', 'assets')).find(x => /\.png$/.test(x)), i = await req(p, png);
  t('Ảnh có ETag và trả 304 khi chưa đổi', i.st === 200 && !!i.h.etag && (await req(p, png, { headers: { 'if-none-match': i.h.etag } })).st === 304, png);
  t('Thiếu file: ảnh trả 404, mp3 trả 204 như cũ', (await req(p, '/khong/co.js')).st === 404 && (await req(p, '/khong/co.mp3')).st === 204);
}

(async () => {
  try { await Promise.all([khoaAdmin(), khongDatAdminPass(), loFileVaSap(), khachChuaDangNhap(), nenVaNhoFile()]); } catch (e) { bad++; console.log('LỖI ' + e.stack); }
  servers.forEach(s => s.p.kill('SIGKILL')); await sleep(200);
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {}
  console.log(bad ? 'CÓ LỖI: ' + bad + '/' + n : 'TẤT CẢ ĐẠT: ' + n + '/' + n); process.exit(bad ? 1 : 0);
})();
