// Test VPS5: main.min gửi thành nhiều phần (bản fix mới chỉ tải lại phần đã đổi) và gói tin được nén ngay trong game.
// Quan trọng nhất: code chạy trong máy người chơi và từng gói tin phải y như trước, và có trục trặc gì thì game tự về cách cũ chứ không đứng. Chạy server thật trên dữ liệu tạm.
const { spawn } = require('child_process'), http = require('http'), zlib = require('zlib'), crypto = require('crypto'), vm = require('vm'), fs = require('fs'), os = require('os'), path = require('path');
const PARTS = require('./code_parts'), ZIP = require('./packet_zip'), P = require('./packets.json'), D = __dirname, PORT = 30221, TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ttg_vps5_'));
let bad = 0, n = 0;
const t = (name, ok, info) => { n++; if (!ok) bad++; console.log((ok ? 'ĐẠT ' : 'LỖI ') + name + (ok || info === undefined ? '' : ' | ' + JSON.stringify(info).slice(0, 400))); };
const sleep = ms => new Promise(r => setTimeout(r, ms)), cho = async (fn, ms = 8000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(30); } return true; };
const tep = re => fs.readdirSync(path.join(D, 'web/js')).find(x => re.test(x)), MAIN = tep(/^main\.min/), SOCKET = tep(/^socket\.min/), goc = fs.readFileSync(path.join(D, 'web/js', MAIN), 'utf8');

// ---- Chia main.min ----
function chia() {
  const cu = PARTS.split(goc, goc), moi = PARTS.split(goc, goc.replace('kdyg.appnet.NetServiceCls', 'kdyg.appnet.NetServiceCls2222'));
  t('Các phần ghép lại đúng y file gốc, phần nào cũng tự chạy được', cu.length > 30 && cu.length < 80 && cu.join('') === goc && cu.every(x => { try { return !!new vm.Script(x); } catch { return false; } }), cu.length);
  t('Thêm một chỗ vá: đúng một phần đổi, các phần khác y nguyên', moi.length === cu.length && moi.filter((x, i) => x !== cu[i]).length === 1);
  const ds = '{"game":["js/a.js","js/' + MAIN + '"],"initial":["js/b.js"]}';
  t('Bản vá làm hỏng chỗ nối giữa hai khối: không chia, gửi cả file như cũ', PARTS.split(goc, goc.replace('var kdyg;!function', 'var  kdyg;!function')) === null && PARTS.manifest(ds, () => [goc, goc.replace('var kdyg;!function', 'var  kdyg;!function')]) === ds && !PARTS.ready());
}

// ---- Bộ tải trong trang: trang giả, tự cho từng file tải được hay hỏng ----
async function boTai() {
  const chay = async (list, hong, phut = 0) => {
    const log = [], kho = { ...(phut && { ttgTaiLai: Date.now() - phut * 60000 }) }; let taiLai = 0, xong = 0, now = Date.now();
    const node = () => ({ setAttribute() {} }), document = { head: { appendChild: l => log.push('tải trước ' + l.href) }, body: { removeChild() {}, appendChild: s => setImmediate(() => { const ten = s.src.split('?')[0]; if (hong[ten] > 0) { hong[ten]--; log.push('hỏng ' + ten); s.onerror(); } else { log.push('chạy ' + ten); s.onload(); } }) }, createElement: node };
    const g = { document, sessionStorage: kho, location: { reload: () => { taiLai++; } }, setTimeout: f => { now += 2000; setImmediate(f); }, Date: { now: () => now }, old: (l, f) => { log.push(...l.map(x => 'cũ ' + x)); f(); } };
    vm.createContext(g); g.list = list; g.done = () => { xong++; }; vm.runInContext('(' + PARTS.loader + ')(old)(list,done)', g); await cho(() => xong || taiLai, 3000); return { log: log.filter(x => !/^tải trước/.test(x)), truoc: log.filter(x => /^tải trước/.test(x)).length, taiLai, xong };
  };
  const A = ['js/thm.js', 'js/main/1.js', 'js/main/2.js', 'js/main/3.js'], dung = ['cũ js/thm.js', 'chạy js/main/1.js', 'chạy js/main/2.js', 'chạy js/main/3.js'], eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let k = await chay(A, {}); t('Tải bình thường: đúng thứ tự, xong mới vào game', eq(k.log, dung) && k.xong === 1 && k.truoc === 3, k);
  k = await chay(A, { 'js/main/2.js': 2 }); t('Mạng chập chờn: tải lại đúng phần đó, phần sau phải chờ', eq(k.log, [dung[0], dung[1], 'hỏng js/main/2.js', 'hỏng js/main/2.js', dung[2], dung[3]]) && !k.taiLai && k.xong === 1, k);
  k = await chay(A, { 'js/main/2.js': 3 }); t('Một phần hỏng 3 lần (server vừa đổi bản): tải lại trang để lấy danh sách mới', k.taiLai === 1 && !k.xong, k);
  k = await chay(A, { 'js/main/2.js': 4 }, 0.5); t('Vừa tải lại trang chưa đầy một phút: không tải lại nữa, thử tiếp tới khi được', !k.taiLai && k.xong === 1, k);
  k = await chay(['js/b.js', 'js/c.js'], {}); t('Danh sách không có phần nào: giữ nguyên cách tải của game', eq(k.log, ['cũ js/b.js', 'cũ js/c.js']) && k.xong === 1, k);
}

// ---- Giải nén và phần nối mạng của client: chạy đúng file socket.min đã vá ----
function giaiNen() {
  let sai = 0, dem = 0; const thu = (d, o) => { dem++; const z = zlib.deflateRawSync(d, o); try { if (!Buffer.from(ZIP.inflate(new Uint8Array(z), 0, d.length)).equals(d)) sai++; } catch { sai++; } };
  const S = zlib.constants, mau = Buffer.from(goc.slice(5000, 90000)); for (const o of [{ level: 0 }, { level: 1 }, { level: 4 }, { level: 9 }, { strategy: S.Z_FIXED }, { strategy: S.Z_HUFFMAN_ONLY }, { strategy: S.Z_RLE }, { windowBits: 9, memLevel: 1 }]) { for (const len of [0, 1, 3, 258, 5000, 65536, 70000]) { thu(crypto.randomBytes(len), o); thu(mau.subarray(0, len), o); thu(Buffer.alloc(len, 7), o); } }
  t('Giải nén khớp với zlib trên mọi kiểu nén', !sai, [sai, dem]);
  const z = zlib.deflateRawSync(mau), hu = (x, len = mau.length) => { try { ZIP.inflate(new Uint8Array(x), 0, len); return false; } catch { return true; } };
  t('Gói nén bị cụt, sai độ dài hay toàn rác: báo lỗi chứ không treo, không trả về dữ liệu sai', hu(z.subarray(0, 900)) && hu(z, mau.length - 1) && hu(z, mau.length + 1) && hu(crypto.randomBytes(50).fill(255, 0, 1)) && hu(Buffer.alloc(0)));
}
const clientGia = () => { // egret tối thiểu + WebSocket giả
  const mo = []; function WS(url) { this.url = url; this.readyState = 0; this.dong = 0; this.close = () => { this.dong++; this.readyState = 3; if (this.onclose) this.onclose({}); }; mo.push(this); }
  const g = { window: { WebSocket: WS }, Uint8Array, Uint16Array, ArrayBuffer, Error }; vm.createContext(g); vm.runInContext(String(ZIP.patchClient(fs.readFileSync(path.join(D, 'web/js', SOCKET), 'utf8'))).replace(/__reflect\(\w+\.prototype,"egret\.WebSocket"\)/, '0').replace(/__extends\(n,e\)/g, '0').replace('t.WebSocket=e', '0').replace(/\}\(t\.EventDispatcher\)/, '}(function(){})'), g);
  const S = vm.runInContext('egret.ISocket', g), noi = url => { const s = new S, nhan = [], sk = []; s.addCallBacks(() => sk.push('mở'), () => sk.push('đóng'), d => nhan.push(Buffer.from(d)), () => sk.push('lỗi'), {}); s.connectByUrl(url); return { ws: mo[mo.length - 1], nhan, sk }; }; return { noi, mo, ab: b => { const x = vm.runInContext('ArrayBuffer', g); const o = new x(b.length); new Uint8Array(o).set(b); return o; } };
};
function noiMang() {
  const goi = Buffer.alloc(9000, 'abc'); goi.writeUInt32BE(9000); const nho = Buffer.from([0, 0, 0, 7, 1, 2, 3]), c = clientGia(), a = c.noi('ws://may/');
  t('Client xin gói nén qua địa chỉ', a.ws.url === 'ws://may/?nen=1' && ZIP.patchClient('khong co gi') === 'khong co gi', a.ws.url);
  a.ws.readyState = 1; a.ws.onopen(); const nen = ZIP.pack(goi); for (const d of [nen, nho, goi]) a.ws.onmessage({ data: c.ab(d) });
  t('Gói nén tới tay game y như gói thường, xen kẽ vẫn đúng thứ tự', nen.length < 200 && nen[0] === ZIP.MARK && ZIP.pack(nho) === nho && a.nhan.length === 3 && a.nhan[0].equals(goi) && a.nhan[1].equals(nho) && a.nhan[2].equals(goi), a.nhan.map(x => x.length));
  const b = c.noi('ws://may/?a=1'); t('Mở kết nối mới thì đóng hẳn cái cũ, game không bị báo rớt mạng oan', a.ws.dong === 1 && !a.sk.includes('đóng') && !b.ws.dong && b.ws.url === 'ws://may/?a=1&nen=1', [a.ws.dong, a.sk, b.ws.url]);
  const hu = Buffer.from(nen); hu[2] ^= 255; b.ws.readyState = 1; b.ws.onmessage({ data: c.ab(hu) }); const d = c.noi('ws://may/');
  t('Giải nén hỏng: bỏ gói đó, đóng để game tự nối lại, từ đó nhận gói thường', !b.nhan.length && b.ws.dong === 1 && b.sk.includes('đóng') && d.ws.url === 'ws://may/', [b.nhan.length, b.sk, d.ws.url]);
}

// ---- Server thật ----
const servers = [];
async function start(env = {}) {
  const e = { ...process.env, PORT, HOST: '127.0.0.1', ADMIN_PASS: 'mat-khau-thu', TTG_DATA_DIR: path.join(TMP, 'data'), TTG_SAVE: path.join(TMP, 's.json'), ...env }; delete e.RENDER; delete e.NODE_ENV; delete e.TTG_NOAUTH;
  const p = spawn(process.execPath, ['server.js'], { cwd: D, env: e }); let log = ''; p.stdout.on('data', x => log += x); p.stderr.on('data', x => log += x); servers.push(p); p.log = () => log;
  for (let i = 0; i < 600; i++) { try { if ((await req('/health')).st === 200) return p; } catch {} await sleep(100); }
  throw new Error('server không lên: ' + log.slice(-400));
}
const req = (p, headers = {}, body) => new Promise((res, rej) => {
  const q = http.request({ host: '127.0.0.1', port: PORT, path: p, method: body ? 'POST' : 'GET', agent: false, headers: { ...(body && { 'content-type': 'application/json' }), ...headers } }, r => { const c = []; r.on('data', d => c.push(d)); r.on('end', () => { const w = Buffer.concat(c); res({ st: r.statusCode, h: r.headers, cc: r.headers['cache-control'] || '', mang: w.length, buf: r.headers['content-encoding'] === 'gzip' ? zlib.gunzipSync(w) : w }); }); });
  q.setTimeout(30000, () => q.destroy(new Error('quá 30 giây không trả lời'))); q.on('error', rej); q.end(body && JSON.stringify(body));
});
const json = r => JSON.parse(r.buf);
// Client nhỏ: giữ nguyên từng tin server gửi
const vao = (tok, them = '') => new Promise((res, rej) => {
  const q = http.request({ host: '127.0.0.1', port: PORT, path: '/?token=' + tok + them, agent: false, headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'), 'Sec-WebSocket-Extensions': 'permessage-deflate; client_max_window_bits', 'user-agent': 'Chrome/120' } });
  q.on('error', rej); q.on('response', r => rej(new Error('bị từ chối ' + r.statusCode)));
  q.on('upgrade', (r, s, dau) => {
    const w = { s, mang: 0, tin: [], la: 0, goi: {}, xin: r.headers['sec-websocket-extensions'] }; let buf = dau;
    const doc = d => { w.mang += d.length; buf = Buffer.concat([buf, d]); for (;;) {
      if (buf.length < 2) return; let len = buf[1] & 127, i = 2; if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); i = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); i = 10; } if (buf.length < i + len) return;
      const b0 = buf[0], m = buf.subarray(i, i + len); buf = buf.subarray(i + len); if (b0 === 0x89) continue; if (b0 !== 0x82) { w.la++; continue; }
      const g = m[0] === ZIP.MARK ? Buffer.from(ZIP.inflate(new Uint8Array(m), 4, m.readUIntBE(1, 3))) : Buffer.from(m); w.tin.push([m.length, g.length, m[0]]); const op = g.readUInt16BE(4); (w.goi[op] = w.goi[op] || []).push(g); if (g.readUInt32BE(0) !== g.length) w.la++; } };
    s.on('error', () => {}); s.on('data', doc); doc(Buffer.alloc(0)); const h = Buffer.alloc(7); h.writeUInt32BE(7); h.writeUInt16BE(3004, 4); s.write(Buffer.concat([Buffer.from([0x82, 0x87, 0, 0, 0, 0]), h])); res(w);
  }); q.end();
});

async function serverThat() {
  let p = await start(); const a = json(await req('/api/auth/register', {}, { username: 'nguoi_an', password: 'x1234', confirmPassword: 'x1234' })), F = path.join(TMP, 'data/saves/u_' + a.role_id + '.json');
  let w = await vao(a.token); await cho(() => w.goi[4021]); w.s.destroy(); await cho(() => fs.existsSync(F)); await sleep(600); p.kill('SIGKILL'); await sleep(300);
  const sv = JSON.parse(fs.readFileSync(F, 'utf8')), ids = require('./orb').IDS; sv.orb.list = []; for (let i = 0; i < 2500; i++) sv.orb.list.push({ uid: 9000000 + i, id: ids[i % ids.length], lev: 1 + i % 9, hero_uid: 0, pos: 0, eqm: 0, rnd: [[1, 100 + i], [2, 7 * i % 991]] }); sv.orb.next = 9100000; sv.orb.boxGift = true; fs.writeFileSync(F, JSON.stringify(sv)); // acc nhiều đồ
  p = await start();

  const gz = { 'accept-encoding': 'gzip, br' }, ds = json(await req('/manifest.2022111630.json', gz)), cu = JSON.parse(fs.readFileSync(path.join(D, 'web/manifest.2022111630.json'), 'utf8')), phan = ds.game.slice(1);
  t('Danh sách file code: main.min thành các phần, các file khác y như cũ', phan.length > 30 && phan.every(x => /^js\/main\/[0-9a-f]{12}\.js$/.test(x)) && ds.game[0] === cu.game[0] && JSON.stringify(ds.initial) === JSON.stringify(cu.initial), ds.game.slice(0, 3));
  const R = await Promise.all(phan.map(x => req('/' + x, gz))), ca = await req('/js/' + MAIN, gz), ghep = Buffer.concat(R.map(r => r.buf));
  t('Ghép các phần lại đúng y main.min đã vá mà server vẫn trả ở địa chỉ cũ', ghep.equals(ca.buf) && ghep.includes('e.GameCfg.setAccountId("offline")') && /no-cache/.test(ca.cc), [ghep.length, ca.buf.length]);
  t('Phần nào cũng nén, trình duyệt được giữ mãi, và tự chạy được', R.every(r => r.st === 200 && r.h['content-encoding'] === 'gzip' && /immutable/.test(r.cc) && /utf-8/.test(r.h['content-type']) && r.mang < 60000 && !!new vm.Script(String(r.buf))), R.map(r => r.mang));
  const lai = await req('/' + phan[5], { 'if-none-match': R[5].h.etag }), tho = await req('/' + phan[5]), la = await req('/js/main/0123456789ab.js'); t('Hỏi lại thì 304; máy không nhận file nén vẫn đọc được; phần của bản khác thì 404 và không bị nhớ', lai.st === 304 && !lai.mang && tho.buf.equals(R[5].buf) && la.st === 404 && /no-store/.test(la.cc), [lai.st, tho.st, la.st, la.cc]);
  const html = String((await req('/')).buf); t('Trang có bộ tải mới, đặt sau bộ tải gốc và trước lúc mở game', html.indexOf('window.loadScriptList=(') > html.indexOf('function loadScriptList(') && html.split('window.loadScriptList=(').length === 2 && html.indexOf('window.loadScriptList=(') < html.indexOf('</body>'));
  const sk = String((await req('/js/' + SOCKET)).buf); t('File nối mạng của client đã gắn phần giải nén', sk.includes('__ttgWs.open(t)') && sk.includes('__ttgWs.read(e.data') && !!new vm.Script(sk));

  const x = await vao(a.token, '&nen=1'), y = await vao(a.token); await cho(() => x.goi[4021] && y.goi[4021] && x.tin.length === y.tin.length); await sleep(400); await cho(() => x.tin.length === y.tin.length);
  const ops = Object.keys(y.goi), giong = ops.filter(o => x.goi[o] && x.goi[o].length === y.goi[o].length && x.goi[o].every((g, i) => g.length === y.goi[o][i].length));
  t('Trang xin nén: gói lớn được nén, gói nhỏ để nguyên; trang cũ không xin: gói nào cũng như trước', x.tin.some(m => m[2] === 1) && x.tin.every(m => (m[2] === 1) === (m[0] !== m[1])) && x.tin.filter(m => m[1] < 256).every(m => !m[2]) && y.tin.every(m => !m[2]), x.tin.slice(0, 5));
  t('Giải nén ra đủ mọi gói, gói danh sách pet và ngọc y từng byte', giong.length === ops.length && x.goi[4021][0].equals(y.goi[4021][0]) && Math.max(...y.tin.map(m => m[1])) > 50000, [giong.length, ops.length]);
  t('Mở game nhận ít hơn ít nhất 3 lần', x.mang * 3 < y.mang, [x.mang, y.mang]);
  t('Không dùng kiểu nén của trình duyệt nữa (proxy của Render bỏ mất), tin nào cũng là tin thường', !x.xin && !y.xin && !x.la && !y.la, [x.xin, x.la, y.la]);
  const h = json(await req('/health')); t('/health cho biết bao nhiêu kết nối được nén và đã gửi gì', h.wsOpen === 2 && h.wsZip === 1 && h.wsMB < h.wsRawMB && h.outBy.code > 0.9 && 'image' in h.outBy, h);
  x.s.destroy(); y.s.destroy();
}

(async () => {
  try { chia(); await boTai(); giaiNen(); noiMang(); await serverThat(); } catch (e) { bad++; console.log('LỖI ' + e.stack); }
  servers.forEach(s => s.kill('SIGKILL')); await sleep(200);
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {}
  console.log(bad ? `\nHỎNG ${bad}/${n}` : `\nĐẠT ${n}/${n}`); process.exit(bad ? 1 : 0);
})();
