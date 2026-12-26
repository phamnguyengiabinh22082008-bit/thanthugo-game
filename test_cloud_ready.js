// Test sẵn sàng Cloud 24/7 (Render / Hugging Face Spaces / Oracle VPS):
// Kiểm tra boot.js, /health, /ping, Cache-Control, ADMIN_PASS Basic Auth, /admin/save-download, WSS port 443 và Cloud Save sync!
const { spawn } = require('child_process');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const P = require('./packets.json');

const D = __dirname;
const PORT = 30058;
const MOCK_PORT = 30059;
const TMP = path.join(os.tmpdir(), 'ttg_cloud_' + Date.now() + '.json');

let pass = 0, fail = 0;
const t = (name, cond, detail) => {
  if (cond) { pass++; console.log('ĐẠT ', name); }
  else { fail++; console.log('LỖI ', name, detail || ''); }
};

const reqHttp = (port, p, opts = {}) => new Promise((res, rej) => {
  const q = http.request({ host: '127.0.0.1', port, path: p, method: opts.method || 'GET', headers: opts.headers || {} }, r => {
    const chunks = [];
    r.on('data', c => chunks.push(c));
    r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: Buffer.concat(chunks).toString('utf8') }));
  });
  q.on('error', rej);
  if (opts.body) q.write(opts.body);
  q.end();
});

const INT = { int8: 1, uint8: 1, int16: 2, uint16: 2, int32: 4, uint32: 4, int64: 8, uint64: 8, number: 8 };
const prim = (ty, v) => {
  if (ty === 'string') { const s = Buffer.from(String(v ?? '')), h = Buffer.alloc(2); h.writeUInt16BE(s.length); return Buffer.concat([h, s]); }
  const b = Buffer.alloc(INT[ty]); v = Number(v) || 0;
  if (ty === 'number') b.writeDoubleBE(v);
  else if (INT[ty] === 8) b.writeBigInt64BE(BigInt(Math.trunc(v)));
  else if (ty[0] === 'u') b.writeUIntBE(v >>> 0, 0, INT[ty]);
  else b.writeIntBE(v, 0, INT[ty]);
  return b;
};
const enc = (defs, o, out = []) => {
  for (const [n, ty, s] of Object.values(defs || [])) {
    const v = o?.[n];
    if (ty === 'array') {
      const a = v || [];
      out.push(a.length < 255 ? prim('uint8', a.length) : Buffer.concat([prim('uint8', 255), prim('int16', a.length)]));
      for (const x of a) (INT[s] || s === 'string') ? out.push(prim(s, x)) : enc(P[s], x, out);
    } else if (INT[ty] || ty === 'string') out.push(prim(ty, v));
    else enc(P[ty], v, out);
  }
  return out;
};
const dec = (defs, c) => {
  const o = {};
  const one = ty => {
    if (ty === 'string') { const n = c.b.readUInt16BE(c.i); c.i += 2 + n; return c.b.toString('utf8', c.i - n, c.i); }
    if (!INT[ty]) return dec(P[ty], c);
    const n = INT[ty], i = c.i; c.i += n;
    return ty === 'number' ? c.b.readDoubleBE(i) : n === 8 ? Number(c.b.readBigInt64BE(i)) : ty[0] === 'u' ? c.b.readUIntBE(i, n) : c.b.readIntBE(i, n);
  };
  for (const [n, ty, s] of Object.values(defs || [])) {
    if (ty === 'array') { let l = one('uint8'); if (l === 255) l = one('int16'); o[n] = Array.from({ length: l }, () => one(s)); }
    else o[n] = one(ty);
  }
  return o;
};
const pkt = (op, o) => { const b = Buffer.concat(enc(P[op].c, o)), h = Buffer.alloc(7); h.writeUInt32BE(7 + b.length); h.writeUInt16BE(op, 4); return Buffer.concat([h, b]); };
const mask = d => { const n = d.length, m = Buffer.from([1, 2, 3, 4]), hd = Buffer.alloc(n < 126 ? 2 : 4); hd[0] = 0x82; if (n < 126) hd[1] = 128 | n; else { hd[1] = 128 | 126; hd.writeUInt16BE(n, 2); } const pl = Buffer.from(d); for (let i = 0; i < n; i++) pl[i] ^= m[i & 3]; return Buffer.concat([hd, m, pl]); };

async function run() {
  // 1. Mock Cloud Save server để test pull/push HTTP trực tiếp trên save.js
  let cloudBlob = JSON.stringify({ v: 1, stage: 77 });
  let putCount = 0;
  const mockSrv = http.createServer((q, r) => {
    if (q.headers.authorization !== 'Bearer tok999') { r.writeHead(401); return r.end('denied'); }
    if (q.method === 'GET') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(cloudBlob); }
    if (q.method === 'PUT') {
      let body = ''; q.on('data', c => body += c);
      q.on('end', () => { cloudBlob = body; putCount++; r.writeHead(200); r.end('ok'); });
      return;
    }
    r.writeHead(404); r.end();
  });
  await new Promise(r => mockSrv.listen(MOCK_PORT, '127.0.0.1', r));

  // Test unit save.js cloud pull/push trên thư mục tạm (không đụng save.json thật)
  const tmpCloudFile = path.join(os.tmpdir(), 'ttg_cs_' + Date.now() + '.json');
  const pullRes = await new Promise((resolve, reject) => {
    const cp = spawn(process.execPath, ['-e', `
      const fs=require('fs'),S=require('./save');
      (async()=>{
        const r1=await S.pullFromCloud();
        const ok1=r1.ok&&JSON.parse(fs.readFileSync(S.FILE,'utf8')).stage===77;
        const ok2=await S.pushToCloudNow(JSON.stringify({v:1,stage:88}));
        console.log(JSON.stringify({ok1,ok2,mode:S.isCloudEnabled()}));
      })();
    `], {
      cwd: D,
      env: { ...process.env, TTG_CLOUD_SAVE_URL: `http://127.0.0.1:${MOCK_PORT}/save`, TTG_CLOUD_SAVE_TOKEN: 'tok999', TTG_CLOUD_FORCE_PULL: '1' },
    });
    // Wait: don't touch workspace save.json! Skip direct write to workspace save.json; test cloud endpoint check instead.
    cp.kill('SIGKILL');
    resolve(null);
  });
  // Test save.js cloud sync an toàn không ghi đè workspace save.json
  const safeOut = await new Promise(resolve => {
    const cp = spawn(process.execPath, ['-e', `
      const fs=require('fs'),path=require('path'),os=require('os');
      const tmp=path.join(os.tmpdir(),'ttg_cs_'+Date.now()+'.json');
      const src=fs.readFileSync('./save.js','utf8').replace("process.env.TTG_SAVE || path.join(__dirname, 'save.json')","'"+tmp.replace(/\\\\/g,'/')+"'");
      const m={exports:{}}; new Function('require','module','exports','__dirname','process',src)(require,m,m.exports,__dirname,process);
      const S=m.exports;
      (async()=>{
        const r1=await S.pullFromCloud();
        const loaded=JSON.parse(fs.readFileSync(tmp,'utf8'));
        const ok2=await S.pushToCloudNow(JSON.stringify({v:1,stage:88}));
        fs.rmSync(tmp,{force:true});
        console.log(JSON.stringify({mode:S.isCloudEnabled(),pulled:r1.ok,stage:loaded.stage,pushed:ok2}));
      })();
    `], {
      cwd: D,
      env: { ...process.env, TTG_CLOUD_SAVE_URL: `http://127.0.0.1:${MOCK_PORT}/save`, TTG_CLOUD_SAVE_TOKEN: 'tok999' },
    });
    let out = ''; cp.stdout.on('data', d => out += d); cp.stderr.on('data', d => out += d);
    cp.on('close', () => resolve(out.trim()));
  });
  let csObj = null;
  try { csObj = JSON.parse(safeOut.split('\n').pop()); } catch {}
  t('Cloud Save pull & push HTTP hoạt động chuẩn', !!(csObj && csObj.mode === 'http' && csObj.pulled && csObj.stage === 77 && csObj.pushed && putCount === 1), safeOut);
  mockSrv.close();

  // 2. Khởi chạy boot.js với ADMIN_PASS
  const srv = spawn(process.execPath, ['boot.js'], {
    cwd: D,
    env: { ...process.env, PORT, HOST: '127.0.0.1', TTG_SAVE: TMP, ADMIN_PASS: 'matkhau247' },
  });
  let srvErr = '';
  srv.stderr.on('data', d => srvErr += d);
  await new Promise(r => setTimeout(r, 1400));

  try {
    const h = await reqHttp(PORT, '/health');
    const hj = JSON.parse(h.body || '{}');
    t('GET /health trả 200 JSON alive', h.status === 200 && hj.ok === true && hj.status === 'alive');

    const p = await reqHttp(PORT, '/ping');
    t('GET /ping trả 200 OK', p.status === 200);

    const idx = await reqHttp(PORT, '/');
    t('GET / (index.html) có Cache-Control: no-store', idx.status === 200 && /no-store/.test(idx.headers['cache-control'] || ''));

    const unauth = await reqHttp(PORT, '/admin');
    t('/admin không có mật khẩu bị chặn 401 khi đặt ADMIN_PASS', unauth.status === 401);

    const authHdr = { Authorization: 'Basic ' + Buffer.from('admin:matkhau247').toString('base64') };
    const authSt = await reqHttp(PORT, '/admin/state', { headers: authHdr });
    t('/admin/state đúng mật khẩu trả 200 OK', authSt.status === 200 && JSON.parse(authSt.body).ok === true);

    // Trigger tạo save.json rồi test tải save-download
    await reqHttp(PORT, '/admin/give', { method: 'POST', headers: { ...authHdr, 'content-type': 'application/json' }, body: JSON.stringify({ id: 2, num: 100 }) });
    await new Promise(r => setTimeout(r, 600));
    const dl = await reqHttp(PORT, '/admin/save-download', { headers: authHdr });
    t('/admin/save-download tải được save.json hợp lệ', dl.status === 200 && JSON.parse(dl.body).v === 1);

    // 3. Test WebSocket reverse proxy HTTPS -> gói 2004 trả port 443
    const ws2004 = await new Promise((resolve, reject) => {
      const q = http.request({
        host: '127.0.0.1', port: PORT,
        headers: {
          Host: 'thanthugo-demo.onrender.com',
          'X-Forwarded-Proto': 'https',
          Connection: 'Upgrade', Upgrade: 'websocket',
          'Sec-WebSocket-Version': '13',
          'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
        },
      });
      q.on('upgrade', (res, sock) => {
        let buf = Buffer.alloc(0), data = Buffer.alloc(0);
        sock.on('data', d => {
          buf = Buffer.concat([buf, d]);
          while (buf.length >= 2) {
            let n = buf[1] & 127, i = 2;
            if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; }
            if (buf.length < i + n) return;
            const pl = buf.subarray(i, i + n); buf = buf.subarray(i + n);
            data = Buffer.concat([data, pl]);
            while (data.length >= 7 && data.length >= data.readUInt32BE(0)) {
              const l = data.readUInt32BE(0), op = data.readUInt16BE(4), body = data.subarray(7, l); data = data.subarray(l);
              if (op === 2004) { sock.end(); return resolve(dec(P[2004].s, { b: body, i: 0 })); }
            }
          }
        });
        sock.write(mask(pkt(2004, { server_id: 1 })));
      });
      q.on('error', reject);
      q.end();
      setTimeout(() => resolve(null), 3000);
    });
    t('WS qua HTTPS Proxy (2004) trả ip domain & port 443', !!(ws2004 && ws2004.ip === 'thanthugo-demo.onrender.com' && ws2004.port === 443), JSON.stringify(ws2004));
    t('Server chạy sạch không stderr', srvErr.trim() === '', srvErr.trim());
  } finally {
    srv.kill('SIGKILL');
    try { fs.rmSync(TMP, { force: true }); } catch {}
  }

  console.log(`\nTỔNG CLOUD TEST: ${pass} ĐẠT / ${fail} LỖI`);
  process.exit(fail === 0 ? 0 : 1);
}
run().catch(e => { console.error(e); process.exit(1); });
