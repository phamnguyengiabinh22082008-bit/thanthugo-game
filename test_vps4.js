// Test VPS4: ra bản mới thì người chơi chỉ tải lại file đã đổi. Quan trọng nhất: file đã đổi thì KHÔNG ai được giữ bản cũ.
// Chạy server thật trên dữ liệu tạm; phần thêm, thay, xóa file làm trên một thư mục nhỏ tạo riêng, không đụng file hình của game.
const { spawn } = require('child_process'), http = require('http'), vm = require('vm'), fs = require('fs'), os = require('os'), path = require('path');
const LABEL = require('./asset_label'), STATIC = require('./static_cache'), D = __dirname, TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ttg_vps4_'));
let bad = 0, n = 0;
const t = (name, ok, info) => { n++; if (!ok) bad++; console.log((ok ? 'ĐẠT ' : 'LỖI ') + name + (ok || info === undefined ? '' : ' | ' + JSON.stringify(info).slice(0, 400))); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const req = (port, p, headers = {}) => new Promise((res, rej) => {
  const q = http.request({ host: '127.0.0.1', port, path: p, headers }, r => { const c = []; r.on('data', d => c.push(d)); r.on('end', () => res({ st: r.statusCode, h: r.headers, cc: r.headers['cache-control'] || '', buf: Buffer.concat(c) })); });
  q.setTimeout(30000, () => q.destroy(new Error('quá 30 giây không trả lời'))); q.on('error', rej); q.end();
});
const LAU = /max-age=604800/, HOI = /no-cache/;

function nhomFile() {
  const g = LABEL.groupOf, xuong = ['/resource/assets/bones/hero/h30101.dbbin', '/resource/assets/bones/hero/h30101_ske_1a2b3c4d.dbbin', 'resource/assets/bones/hero/h30101_tex_99887766.json?v=2022', '/resource/assets_vi/bones/hero/h30101_tex.png?av=x', '/resource/assets/test/bones/hero/h30101_ske.json'];
  t('Bốn file của một hình xương luôn chung một nhóm', new Set(xuong.map(g)).size === 1 && g(xuong[0]) === 'bones/hero/h30101', xuong.map(g));
  t('Hai hình xương khác nhau thì khác nhóm, ảnh thường thì theo thư mục', g('/resource/assets/bones/hero/h30102_ske.dbbin') !== g(xuong[0]) && g('/resource/assets/gameui/2_home/a_12345678.png') === g('/resource/assets_vi/gameui/2_home/sau/b.png'), 0);
}

// Một bộ file nhỏ giống cách game xếp thư mục
function doiFile() {
  const B = path.join(TMP, 'game'), ghi = (p, d) => { p = path.join(B, p); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, d); };
  const E = 'studio_assets/resource/assets/bones/effect/', W = 'web/resource/assets/', nhan = (code = 'tim()', luon = () => false) => LABEL.compute(B, code, luon);
  ghi(E + 'b001_ske.dbbin', 'aaaa'); ghi(E + 'b001_tex.json', '{"w":10}\n{"h":5}'); ghi(E + 'b001_tex.png', 'anh'); ghi(E + 'b002_ske.dbbin', 'bbbb');
  ghi(W + 'gameui/2_home/nen_11223344.png', 'nen'); ghi(W + 'icon/item/101_11223344.png', 'icon'); ghi('web/resource/config/cq_1_aa.json', '{"a":1}');
  let cu = nhan();
  const doi = (ten, lam, dung) => { lam(); const moi = nhan(), k = [...new Set([...Object.keys(cu), ...Object.keys(moi)])].filter(x => cu[x] !== moi[x]).sort(); t(ten, JSON.stringify(k) === JSON.stringify(dung), k); cu = moi; };
  t('Không đổi gì thì mọi nhãn y như cũ', JSON.stringify(nhan()) === JSON.stringify(cu) && Object.keys(cu).length === 5, cu);
  doi('Đổi ngày giờ file (mỗi lần đẩy bản mới đều vậy): nhãn giữ nguyên', () => fs.utimesSync(path.join(B, E, 'b001_ske.dbbin'), 1, 1), []);
  doi('File chữ đổi kiểu xuống dòng (Windows và Render khác nhau): nhãn giữ nguyên', () => ghi(E + 'b001_tex.json', '{"w":10}\r\n{"h":5}'), []);
  doi('Sửa một con số, cỡ file không đổi: đúng hình đó đổi nhãn', () => ghi(E + 'b001_tex.json', '{"w":20}\n{"h":5}'), ['bones/effect/b001']);
  doi('.dbbin đổi nội dung mà cỡ vẫn thế: đúng hình đó đổi nhãn', () => ghi(E + 'b002_ske.dbbin', 'bbbc'), ['bones/effect/b002']);
  doi('Thêm hình mới: không ai phải tải lại hình cũ', () => ghi(E + 'b003_ske.dbbin', 'moi'), ['bones/effect/b003']);
  doi('Đặt file đè trong custom_assets: đúng hình bị đè đổi nhãn', () => ghi('custom_assets/bones/effect/b002_ske.json', '{}'), ['bones/effect/b002']);
  doi('Thay một ảnh giao diện: chỉ thư mục đó đổi nhãn', () => ghi(W + 'gameui/2_home/nen_11223344.png', 'nen moi'), ['gameui/2_home']);
  doi('Xóa file: nhóm đó đổi nhãn', () => fs.rmSync(path.join(B, E, 'b001_tex.png')), ['bones/effect/b001']);
  const k = Object.keys(cu), khac = m => k.filter(x => m[x] !== cu[x]);
  t('Đổi cách server chọn file: mọi nhãn cùng đổi', khac(nhan('tim(khac)')).length === k.length);
  t('Đổi cách xuống dòng của server.js thì không tính là đổi cách chọn', !khac(nhan('tim\r\n()')).filter(x => nhan('tim\n()')[x] !== nhan('tim\r\n()')[x]).length);
  t('Ảnh bắt đầu được thay bằng code: đúng thư mục đó đổi nhãn', JSON.stringify(khac(nhan('tim()', u => /icon\/item/.test(u)))) === '["icon/item"]');
}

// static_cache.js: mã ETag theo nội dung
async function etag() {
  const f = path.join(TMP, 'anh.png'), send = tag => new Promise(res => { let st = 0, h = {}; STATIC.send({ headers: tag ? { 'if-none-match': tag } : {} }, { writeHead: (c, x) => { st = c; h = x; }, end: d => res({ st, tag: h.etag, len: d ? d.length : 0 }) }, f, {}, d => d, () => res({ st: 404 })); });
  fs.writeFileSync(f, 'noi dung 1'); const a = await send(); fs.utimesSync(f, 1000, 1000); const b = await send(a.tag), c = await send(a.tag);
  t('Đẩy bản mới (ngày giờ file đổi) mà ảnh vẫn thế: chỉ trả 304', a.st === 200 && b.st === 304 && c.st === 304 && !b.len, [a, b, c]);
  fs.writeFileSync(f, 'noi dung 2'); const d = await send(a.tag);
  t('Ảnh đổi nội dung dù cùng cỡ: gửi ảnh mới', d.st === 200 && d.len === 10 && d.tag !== a.tag, d);
  fs.rmSync(f); t('Ảnh bị xóa: báo thiếu file', (await send(a.tag)).st === 404);
}

const servers = [];
async function start(port, env) {
  const e = { ...process.env, PORT: port, HOST: '127.0.0.1', ADMIN_PASS: 'mat-khau-thu', TTG_NOAUTH: '1', TTG_DATA_DIR: path.join(TMP, 'd' + port), TTG_SAVE: path.join(TMP, 's' + port + '.json'), ...env }; if (!env.NODE_ENV) delete e.NODE_ENV; delete e.RENDER;
  const p = spawn(process.execPath, ['server.js'], { cwd: D, env: e }); let log = ''; p.stdout.on('data', x => log += x); p.stderr.on('data', x => log += x); servers.push(p);
  for (let i = 0; i < 600; i++) { try { if ((await req(port, '/health')).st === 200) return { log: () => log }; } catch {} await sleep(100); }
  throw new Error('server không lên: ' + log.slice(-400));
}
// Chạy đoạn script trong trang như trình duyệt, lấy ra hàm gắn nhãn
const trang = async port => { const html = String((await req(port, '/')).buf), m = html.match(/window\.__ttgAssetVer=[\s\S]*?\}\)\(\);/), w = {}; vm.runInNewContext(m ? m[0] : '', { window: w }); return { html, w, av: w.__ttgAv }; };
const dau = (dir, re) => { const d = path.join(D, 'web', 'resource', dir); return '/resource/' + dir + '/' + fs.readdirSync(d).find(x => re.test(x)); };

async function serverThat() {
  const p = 30211, [s] = await Promise.all([start(p, { NODE_ENV: 'production' })]), T = await trang(p);
  const dong = (s.log().match(/Nhãn file:.*/) || ['không thấy dòng nhãn'])[0]; t('Bật như trên host: ' + dong, /Nhãn file: \d+ nhóm/.test(dong), s.log().slice(0, 300));
  t('Mốc vẫn là fix30, người đang có file cũ không phải tải lại', LABEL.BASE === 'fix30' && T.w.__ttgAssetVer === 'fix30' && T.html.includes('av=fix30'), T.w.__ttgAssetVer);
  const main = String((await req(p, '/js/' + fs.readdirSync(path.join(D, 'web/js')).find(x => /^main\.min/.test(x)))).buf);
  t('Client gắn nhãn theo từng nhóm file', main.includes('window.__ttgAv?window.__ttgAv(t):window.__ttgAssetVer'));
  const home = dau('assets/gameui/2_home', /\.png$/), bang = dau('config', /^cq_1_.*\.json$/), vi = dau('i18n', /^language_vi_.*\.json$/), nhac = '/resource/assets/sounds/background/' + fs.readdirSync(path.join(D, 'studio_assets/resource/assets/sounds/background')).find(x => /\.mp3$/.test(x)).replace('.mp3', '_1a2b3c4d.mp3'), xuong = dau('assets/bones/hero', /_ske.*\.(dbbin|json)$/);
  for (const [ten, u] of [['Ảnh giao diện', home], ['Bảng dữ liệu', bang], ['Âm thanh', nhac], ['Hình xương', xuong]]) {
    const nh = T.av(u.slice(1)), a = await req(p, u + '?av=' + nh), b = await req(p, u + '?av=cu123'), c = await req(p, u + '?v=2022'), d = await req(p, u, { 'if-none-match': a.h.etag });
    t(ten + ': đúng nhãn thì giữ 7 ngày; nhãn cũ hay không nhãn thì phải hỏi lại; chưa đổi thì 304', a.st === 200 && LAU.test(a.cc) && HOI.test(b.cc) && HOI.test(c.cc) && !!a.h.etag && d.st === 304 && !d.buf.length, { u, nh, a: a.cc, b: b.cc, c: c.cc, d: d.st });
  }
  for (const [ten, u] of [['Chữ tiếng Việt (được vá)', vi], ['main.min (được vá)', '/js/' + fs.readdirSync(path.join(D, 'web/js')).find(x => /^main\.min/.test(x))], ['File ở gốc web', '/versionAutoGen.2022111630.js']]) t(ten + ': luôn phải hỏi lại', HOI.test((await req(p, u + '?av=' + T.av(u.slice(1)))).cc) && HOI.test((await req(p, u + '?av=fix30')).cc), u);
  for (const [ten, u] of [['Banner Gacha', '/resource/assets/gameui/22_chest/bg_word_chest_0018_12345678.png'], ['Ảnh đại diện Origin 301', '/resource/assets/icon/head/pet/30101_12345678.png'], ['Mặt nạ thẻ Origin', '/resource/assets/gameui/9_hero/hero_origin/bg_hero_origin_014_12345678.png']]) {
    const a = await req(p, u + '?av=' + T.av(u.slice(1))), b = await req(p, u, { 'if-none-match': a.h.etag || 'x' });
    t(ten + ' (thay bằng code): vẫn đúng ảnh, hỏi lại mỗi lần, chưa đổi thì 304', a.st === 200 && a.h['content-type'] === 'image/png' && a.buf.length > 500 && HOI.test(a.cc) && b.st === 304, { st: a.st, cc: a.cc, len: a.buf.length, lai: b.st });
  }
  const thieu = await req(p, '/resource/assets/icon/item/99999999_12345678.png?av=fix30'), mat = await req(p, '/resource/assets/sounds/khong_co.mp3?av=fix30');
  t('File không có thật không bao giờ được giữ 7 ngày: có thêm file là thấy ngay', !LAU.test(thieu.cc) && !LAU.test(mat.cc) && mat.st === 204, [thieu.st, thieu.cc, mat.st, mat.cc]);
}

async function mayNha() {
  const p = 30212; await start(p, {}); const T = await trang(p), u = dau('assets/gameui/2_home', /\.png$/), a = await req(p, u + '?av=' + T.av(u.slice(1))), b = await req(p, u + '?av=fix30');
  t('Chạy trên máy nhà: mọi file đều hỏi lại server nên sửa hình là thấy ngay', T.av(u) === '0' && a.st === 200 && HOI.test(a.cc) && HOI.test(b.cc), [T.av(u), a.cc, b.cc]);
}

(async () => {
  try { nhomFile(); doiFile(); await Promise.all([etag(), serverThat(), mayNha()]); } catch (e) { bad++; console.log('LỖI ' + e.stack); }
  servers.forEach(s => s.kill('SIGKILL')); await sleep(200);
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {}
  console.log(bad ? `\nHỎNG ${bad}/${n}` : `\nĐẠT ${n}/${n}`); process.exit(bad ? 1 : 0);
})();
