// Thần Thú GO – server offline (không cần cài thêm gói nào). Chạy: node server.js
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const P=require('./packets.json'),H=require('./handlers'),CP=require('./clientpatch'),BF=require('./bonesfix'),IF=require('./iconfix'),ADM=require('./admin'),SAVE=require('./save'),AUTH=require('./auth'),AUTH_UI=require('./auth_ui'),SESS=require('./sessions'),STORE=require('./world_store'),VI=require('./vi_patch'),ORIGIN_CUT=require('./origin_cutscene'),STATIC=require('./static_cache'),LABEL=require('./asset_label'),PARTS=require('./code_parts'),ZIP=require('./packet_zip'),HANDOVER=require('./handover'),UP24=require('./up2024');
const LOG_ERR=path.join(__dirname,'error.log'),LOG_UNH=path.join(__dirname,'unhandled.log');
const logLine=(f,msg)=>{try{fs.appendFileSync(f,new Date().toISOString()+' '+msg+'\n');}catch{}};
const logged=new Set(),logOnce=(f,op,msg)=>{if(logged.has(f+op))return;logged.add(f+op);logLine(f,msg);}; // mỗi mã gói ghi một lần, khỏi đầy ổ đĩa
// Lỗi làm sập server thì vẫn lưu dữ liệu mọi người chơi rồi mới tắt (host tự bật lại), không để mất mấy phút chưa kịp gửi
let dangSap=false;
process.on('uncaughtException',e=>{console.log('LỖI SẬP',e&&e.stack);logLine(LOG_ERR,'sập '+(e&&e.stack));if(dangSap)return;dangSap=true;try{SESS.flushAll();}catch{}Promise.race([STORE.finish(),new Promise(r=>setTimeout(r,25000))]).finally(()=>process.exit(1));});
process.on('unhandledRejection',e=>{console.log('LỖI promise',e&&e.message);logOnce(LOG_ERR,String(e&&e.message),String(e&&e.stack));}); // một yêu cầu hỏng không được làm sập cả server
const WEB=path.join(__dirname,'web'),STUDIO=path.join(__dirname,'studio_assets','resource','assets'),PORT=+process.env.PORT||30001,HOST=process.env.HOST||'0.0.0.0';
const INT={int8:1,uint8:1,int16:2,uint16:2,int32:4,uint32:4,int64:8,uint64:8,number:8};
function prim(t,v){
  if(t==='string'){const s=Buffer.from(String(v??''));const h=Buffer.alloc(2);h.writeUInt16BE(s.length);return Buffer.concat([h,s]);}
  const b=Buffer.alloc(INT[t]);v=Number(v)||0;
  if(t==='number')b.writeDoubleBE(v);else if(INT[t]===8)b.writeBigInt64BE(BigInt(Math.trunc(v)));
  else if(t[0]==='u')b.writeUIntBE(v>>>0&(2**(8*INT[t])-1)>>>0,0,INT[t]);else b.writeIntBE(v,0,INT[t]);
  return b;
}
const fields=d=>Object.values(d||[]);
function enc(defs,obj,out){
  for(const [name,type,sub] of fields(defs)){
    const v=obj?.[name];
    if(type==='array'){const a=v||[];if(!Array.isArray(a))throw new Error('trường '+name+':['+sub+'] không phải danh sách: '+JSON.stringify(a).slice(0,120));out.push(a.length<255?prim('uint8',a.length):Buffer.concat([prim('uint8',255),prim('int16',a.length)]));
      for(const x of a) (INT[sub]||sub==='string')?out.push(prim(sub,x)):enc(P[sub],UP24.up(sub,x),out);}
    else if(INT[type]||type==='string')out.push(prim(type,v));
    else enc(P[type],UP24.up(type,v),out);
  }
  return out;
}
function dec(defs,c){
  const o={};
  const one=t=>{if(t==='string'){const n=c.b.readUInt16BE(c.i);c.i+=2+n;return c.b.toString('utf8',c.i-n,c.i);}
    if(!INT[t])return dec(P[t],c);const n=INT[t],i=c.i;c.i+=n;
    return t==='number'?c.b.readDoubleBE(i):n===8?Number(c.b.readBigInt64BE(i)):t[0]==='u'?c.b.readUIntBE(i,n):c.b.readIntBE(i,n);};
  for(const [name,type,sub] of fields(defs)){
    if(type==='array'){let n=one('uint8');if(n===255)n=one('int16');o[name]=Array.from({length:n},()=>one(sub));}else o[name]=one(type);
  }
  return o;
}
function packet(op,obj){
  const body=Buffer.concat(enc(P[op].s,obj,[])),h=Buffer.alloc(7);h.writeUInt32BE(7+body.length);h.writeUInt16BE(op,4);return Buffer.concat([h,body]);
}
function frame(d){const n=d.length;let h;if(n<126)h=Buffer.from([0x82,n]);else if(n<65536){h=Buffer.from([0x82,126,n>>8,n&255]);}else{h=Buffer.alloc(10);h[0]=0x82;h[1]=127;h.writeBigUInt64BE(BigInt(n),2);}return Buffer.concat([h,d]);}
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.mp4':'video/mp4'};
// Tìm ảnh theo tên gốc (bỏ mã băm) trong web/, nếu thiếu thì lấy từ 4.718 file gốc nhà phát hành trong studio_assets/
const bare=p=>path.basename(p).replace(/_[0-9a-f]{6,10}(?=\.\w+$)/,'');
const CUSTOM=path.join(__dirname,'custom_assets');
const real=require('./ten_file').real; // đường dẫn thật, không phân biệt hoa/thường
// Hình của bản Trung đời 2024, xếp thư mục như resource/assets/ nhưng tên không có mã băm. Chỉ chứa hình game chưa có hoặc đã đổi nội dung nên được ưu tiên hơn web/resource/assets và studio_assets, chỉ sau hình tiếng Việt
const CN24=path.join(__dirname,'cn2024');
function findStudio(f){
  const rel=path.posix.normalize(f.replace(/\\/g,'/')).replace(/^.*?resource\/assets(?:_[a-z]+)?\/(test\/)?/,'');
  const name=bare(rel);
  // Ưu tiên custom_assets (vd bóng đen h30000 cho 4 Origin chưa có file gốc)
  const cp=path.join(CUSTOM,path.dirname(rel),name);
  const rc=real(cp);if(rc)return rc;
  if(/\.dbbin$/i.test(name)){const cj=path.join(CUSTOM,path.dirname(rel),name.replace(/\.dbbin$/i,'.json')),rj=real(cj);if(rj)return rj;}
  const p=path.join(STUDIO,path.dirname(rel),name);
  return real(p);
}
// Ảnh nền sự kiện client gọi chung ở 33_act/banner, trong bộ hình lại nằm ở thư mục riêng của từng sự kiện: tra theo tên
let BANNER=null;
function banner24(n){if(!BANNER){BANNER={};const d=path.join(CN24,'gameui/33_act');const go=x=>{let l=[];try{l=fs.readdirSync(x,{withFileTypes:true})}catch{}for(const e of l){const q=path.join(x,e.name);if(e.isDirectory())go(q);else if(!BANNER[e.name])BANNER[e.name]=q}};go(d)}return BANNER[n]||null}
function find(f){
  const rel=path.posix.normalize(f.replace(/\\/g,'/')).replace(/^.*?resource\/assets(_vi|_cn)?\/(test\/)?/,'');
  if(/^gameui\/33_act\/banner\//.test(rel)){const p=banner24(bare(rel));if(p)return p}
  for(const root of ['assets_vi','2024','assets']){
    if(root==='2024'){const p=path.join(CN24,path.dirname(rel),bare(rel)),r=real(p);if(r)return r;continue;}
    const dir=real(path.join(WEB,'resource',root,path.dirname(rel)));if(!dir)continue;
    try{const hit=fs.readdirSync(dir).find(x=>bare(x)===bare(rel));if(hit)return path.join(dir,hit);}catch{}}
  return findStudio(f);
}
// Ảnh thay bằng code: banner Gacha Thường (Pichu theo yêu cầu) và Gacha VIP, mặt nạ thẻ Pet Origin chưa có trong APK/studio_assets, ảnh đại diện 6 pet Origin (301-306) và 12 Flash
// chưa có trên CDN gốc 2022-01 (tuyệt đối giữ nguyên 100% ảnh gốc có sẵn trong APK và studio_assets). Muốn thay thêm ảnh nào thì viết vào đây: asset_label.js nhìn hàm này để biết ảnh nào phải đổi nhãn
function special(f){
  const b=/bg_word_chest_0018/.test(f)?'gacha_thuong.png':/bg_word_chest_0022/.test(f)?'gacha_vip.png':'';
  if(b&&fs.existsSync(path.join(CUSTOM,b)))return path.join(CUSTOM,b);
  const x=IF.resolveCustomUi(f)||IF.resolveSyncedHead(f,WEB,BF.getMap(WEB));
  return x&&x.file||null;
}
try{console.log('Icon pet thiếu (đã có icon thay):',IF.report(WEB,path.join(__dirname,'thieu_hinh.txt')));}catch{}
// Vá nội dung file chữ của client. static_cache.js giữ kết quả trong RAM nên mỗi file chỉ vá một lần
// PATCHED: các file được vá, trình duyệt luôn phải hỏi lại server. Muốn vá thêm loại file nào trong patchText thì thêm vào đây
// Mã hệ thống (sys_open_basic_json) chưa có phần server: 84 giải liên server, 85/100 thách đấu quán quân, 94 công viên thần thú, 97 chiến trường di tích, 101 tiểu đội, 104 bang chiến boss, 105 công viên bắt pet
const CHUA_LAM=[87]; // 87: bảng xem trước tính năng, mọi thứ đã mở sẵn nên không cần
const PATCHED=/^\/(js\/|manifest\.)|\/i18n\/language_vi_/i;
function patchText(f,d){
  if(!PATCHED.test(f))return d;
  if(/^\/manifest\./.test(f))return PARTS.manifest(d,x=>{const o=fs.readFileSync(path.join(WEB,x));return [String(o),String(patchText('/'+x,o))];}); // main.min gửi thành nhiều phần, xem code_parts.js
  if(/\/js\/main\.min/.test(f)&&PARTS.ready())return PARTS.whole();
  if(/\/js\/main\.min/.test(f))d=String(d) // bỏ màn đăng nhập và chọn máy chủ
    .replace('else if(e.GameCfg.getSdkName()&&"DummySDK"!==','else if(false&&"DummySDK"!==')
    .replace('return 1===e||7===e||8===e||11===e||10===e||35===e||34===e}','return 1===e||7===e||8===e||11===e||10===e||35===e||34===e||39===e||999===e}') // Tiệm Cổ Đại (39) và Tiệm Dị Giới (999) dùng khung cửa hàng mới
    .replace(/isSystemOpened=function\(([\w,]*)\)\{/g,(m,a)=>m+'return ['+CHUA_LAM+'].indexOf('+a.split(',')[0]+')<0;') // mở khóa mọi tính năng, trừ các chế độ liên server đời 2024 chưa làm
    .replace(/fontFamily([:=])"Microsoft (?:YaHei|JhengHei)"/g,'fontFamily$1"Arial"')
    .replace('_supportLanguageDict={cn:','_supportLanguageDict={vi:"Tiếng Việt",cn:') // bản Trung 2024 bỏ tiếng Việt khỏi danh sách
    .replace('window.defaultLanguage=e.Util.getQueryURL("lang",e.GameCfg.getGameUrl())||e.Store.get("defaultLanguage",!0)||e.GameSDK.getSystemLanguage()||window.defaultLanguage','window.defaultLanguage="vi"')
    .replace('this._serverIp===e&&this.isConnected()?!0:','')
    .replace('this._openPanel(e.Panel.LoginPanel)','(e.GameCfg.setAccountId("offline"),this.startLogin())')
    .replace('this._loginHistory=o.login_history,this._accountData=o;','this._loginHistory=o.login_history,this._accountData=o;e.ViewMgr.close(e.Panel.LoginPanel);var _sv=(o.new_server||[])[0]||{server_id:1,name:""};e.GameCfg.setServerName(_sv.name);e.GameCfg.setServerId(_sv.server_id);this.serverChoose(_sv.server_id);return;');
  if(/\/js\/main\.min/.test(f)&&!process.env.TTG_NOPATCH){const r=CP(d);d=r.d;if(!srv.logged){srv.logged=1;console.log('Vá client (bỏ hiệu ứng thiếu file):',r.n+'/'+r.total);}}
  if(/\/js\/main\.min/.test(f)&&!process.env.TTG_NOPATCH){const b=BF.patch(d,WEB);d=b.d;if(!srv.bf){srv.bf=1;console.log('Vá hình pet thiếu (bonesfix):',b.n+'/1',b.info);}}
  if(/\/js\/assetsmanager\.min/.test(f)&&!process.env.TTG_NOPATCH)d=String(d).replace(/(\.call\(o,null,[ir]\)),Promise\.reject\(null\)/g,'$1,Promise.resolve(null)');
  if(/\/js\/eui\.min/.test(f)&&!process.env.TTG_NOPATCH)d=String(d)+require('./fit_layout').code; // chữ Việt dài không làm vỡ khung
  if(/\/js\/socket\.min/.test(f)&&!process.env.TTG_NOPATCH)d=ZIP.patchClient(d);
  // xuống dòng ở khoảng trắng: bản Trung coi chữ có dấu tiếng Việt như chữ Hán nên cắt ngay giữa chữ ("tầ/ng")
  if(/\/js\/egret\.min/.test(f)&&!process.env.TTG_NOPATCH)d=String(d).replace(/\(\?=\[\\\\u00BF-\\\\u1FFF\\\\u2C00-\\\\uD7FF\]\|\\\\b\|\\\\s\)/,()=>'(?=[\\\\u2C00-\\\\uD7FF]|\\\\s)');
  if(/\/i18n\/language_vi_.*\.json$/i.test(f)&&!process.env.TTG_NOPATCH)d=VI.patchLangVi(d);
  if(/\/js\/default\.thm_.*\.js$/i.test(f)&&!process.env.TTG_NOPATCH)d=VI.patchThemeJs(d);
  if(/\/js\/loading\.min_.*\.js$/i.test(f)&&!process.env.TTG_NOPATCH)d=VI.patchLoadingJs(d);
  return d;
}
// Nhãn file tự tính trong asset_label.js, ra bản mới không phải đổi số nào
LABEL.init([bare,findStudio,find].join('\n'),u=>PATCHED.test(u)||!!special(u));
// Gửi một file thay thế: trình duyệt hỏi lại mỗi lần, chưa đổi thì không phải tải lại
const thay=(q,r,file,type)=>STATIC.send(q,r,file,{'content-type':type||'image/png','cache-control':'no-cache'},d=>d,()=>{r.writeHead(404);r.end();});
// Không có file gốc: thử file thay thế, hết cách mới báo 404
function missing(f,r,q){
  if(/\.mp3$/.test(f)){r.writeHead(204);return r.end();}if(/\/font\/number_vip_[^/]+\.fnt$/.test(f)){const vf=path.join(WEB,'resource','assets','font','vip_charge_2b987c26.fnt');if(fs.existsSync(vf))return thay(q,r,vf,'application/json');}const ic=IF.resolve(f,WEB);if(ic){if(ic.file)return thay(q,r,ic.file);r.writeHead(200,{'content-type':'image/png'});return r.end(ic.buf);}console.log('404',f);r.writeHead(404);return r.end();
}
const CLIENTS=new Set();
// Cho /health: số giây CPU đã dùng (Render free chỉ có 0,1 CPU) và lượng đã gửi ra ngoài (Render free cho 5 GB/tháng), tính từ lúc bật
const cpuS=()=>{const c=process.cpuUsage();return Math.round((c.user+c.system)/1e6);};
const dangMo=new Set();let daGui=0;
const outMB=()=>{let n=daGui+STORE.sentBytes();for(const s of dangMo)n+=s.bytesWritten;return Math.round(n/1048576);};
// Đẩy gói của phiên offline: chỉ tới người đang ở phiên đó. Trước đây gửi cho cả người đã đăng nhập nên họ thấy pet, túi đồ của chủ server
const pushAll=(op,obj)=>CLIENTS.forEach(fn=>{if(fn.offline)fn(op,obj);});
const readJson=AUTH.readJsonBody;
const khachLa=(q,acc)=>!acc&&AUTH.isStranger(q);
const tuChoi=r=>{r.writeHead(401,{'content-type':'application/json; charset=utf-8'});r.end('{"ok":false,"code":3,"msg":"Cần đăng nhập"}');};
const srv=http.createServer((q,r)=>{
  if(HANDOVER.hold(q,()=>srv.emit('request',q,r)))return;
  if(AUTH.handleHttp(q,r))return;
  if(ADM.handle(q,r,H,pushAll,SESS,AUTH))return;
  if(q.method==='POST'&&q.url.split('?')[0]==='/api/quick_level'){
    readJson(q).then(b=>{
      const acc=AUTH.verifyToken(b.token||(q.headers.authorization||'').replace(/^Bearer\s+/i,''));
      if(khachLa(q,acc))return tuChoi(r);
      const targetH=acc?SESS.getSession(acc):H;
      const pushFn=acc?(op,obj)=>SESS.hub.sendTo(acc.role_id,op,obj):pushAll;
      const res=targetH._api&&targetH._api.quickLevelUp?targetH._api.quickLevelUp(b.hero_uid,pushFn):{ok:false,code:3};
      r.writeHead(200,{'content-type':'application/json; charset=utf-8'});r.end(JSON.stringify(res));
    });
    return;
  }
  if(q.method==='POST'&&q.url.split('?')[0]==='/api/skip_guide'){
    readJson(q).then(b=>{
      const acc=AUTH.verifyToken(b.token||(q.headers.authorization||'').replace(/^Bearer\s+/i,''));
      if(khachLa(q,acc))return tuChoi(r);
      const targetH=acc?SESS.getSession(acc):H;
      const pushFn=acc?(op,obj)=>SESS.hub.sendTo(acc.role_id,op,obj):pushAll;
      const res=targetH._api&&targetH._api.skipGuide?targetH._api.skipGuide(pushFn):{ok:true};
      r.writeHead(200,{'content-type':'application/json; charset=utf-8'});r.end(JSON.stringify(res));
    });
    return;
  }
  let f;try{f=decodeURIComponent(q.url.split('?')[0]);}catch{}
  // Chỉ nhận đường dẫn bắt đầu bằng "/": dạng "http://x/../data/accounts.json" từng đọc được file ngoài web/, còn "/%" và "/%00" từng làm sập server
  if(!f||f[0]!=='/'||/[\0-\x1f]/.test(f)){r.writeHead(400);return r.end();}
  f=path.posix.normalize(f.replace(/\\/g,'/'));if(f==='/')f='/index.html';
  if(f==='/health'||f==='/ping'){
    r.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
    return r.end(JSON.stringify({ok:true,status:'alive',uptime:Math.floor(process.uptime()),clients:CLIENTS.size,onlinePlayers:SESS.hub.onlineCount(),registeredUsers:AUTH.listUsers().length,memMB:Math.round(process.memoryUsage().rss/1048576),cpuS:cpuS(),outMB:outMB(),outBy:STATIC.sentMB(),...ZIP.info(),cloudSave:STORE.isGistEnabled()?'gist':SAVE.isCloudEnabled(),...STORE.cloudInfo()}));
  }
  if(f==='/log'){r.writeHead(204);return r.end();}
  const ph=PARTS.find(f);
  if(ph)return STATIC.packed(q,r,{'content-type':'application/javascript; charset=utf-8','cache-control':'public, max-age=31536000, immutable'},ph,'code');
  if(ph===null){r.writeHead(404,{'cache-control':'no-store'});return r.end();}
  const sp=special(f);if(sp)return thay(q,r,sp);
  let full=path.join(WEB,f);
  // Ưu tiên 27 file âm thanh gốc MP3 trong studio_assets/ (tránh file stub 106 byte "No Content" btn_108f086b.mp3 trong web/)
  const am=/\.mp3$/i.test(f)&&f.startsWith('/resource/')&&findStudio(f);
  if(am)full=am;else if(!fs.existsSync(full)&&f.startsWith('/resource/'))full=find(f)||full;
  if(f==='/index.html')return fs.readFile(full,(e,d)=>{
    if(e)return missing(f,r,q);
    d=String(d)
      .replace(/window\.SERVER_CONFIG\s*=\s*\[[^\]]*\]/,'window.SERVER_CONFIG=[location.host,location.host,location.host]')
      .replace('window.isTest = true',()=>'window.isTest = false; '+LABEL.script())
      .replace('s.src = src;','s.src = src + (src.indexOf("?") >= 0 ? "&" : "?") + "av=' + LABEL.BASE + '";')
      .replace(/window\.(logURL|errorURL) = '[^']*'/g,"window.$1 = '/log'");
    d=VI.patchIndexText(d);
    d=ORIGIN_CUT.injectIntoIndexHtml(d);
    d=PARTS.injectIntoIndexHtml(d);
    if(process.env.TTG_NOAUTH!=='1')d=AUTH_UI.injectIntoIndexHtml(d);
    r.writeHead(200,{'content-type':MIME['.html'],'cache-control':'no-store'});r.end(d);
  });
  // no-cache = trình duyệt luôn hỏi lại server (ETag), nên sửa bản vá là người chơi nhận ngay
  const hdr={'content-type':MIME[path.extname(full)]||'application/octet-stream','cache-control':LABEL.fresh(f,q.url)?'public, max-age=604800':'no-cache'};
  STATIC.send(q,r,full,hdr,d=>patchText(f,d),()=>missing(f,r,q));
});
srv.on('connection',s=>{dangMo.add(s);s.on('close',()=>{dangMo.delete(s);daGui+=s.bytesWritten;});});
const MAX_PKT=1<<20; // gói của client chỉ vài KB, quá 1 MB là gói phá
srv.on('upgrade',(q,s)=>{
  if(HANDOVER.hold(q,()=>srv.emit('upgrade',q,s)))return;
  let tok='';
  try{tok=new URL(q.url||'/', 'http://localhost').searchParams.get('token')||'';}catch{}
  const acc=AUTH.verifyToken(tok);
  if(khachLa(q,acc)){s.on('error',()=>{});return s.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');}
  const key=crypto.createHash('sha1').update(q.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  const goi=ZIP.open(q.url); // trang xin nén thì nén gói trước khi gửi
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+key+'\r\n\r\n');
  let buf=Buffer.alloc(0),data=Buffer.alloc(0);s.on('error',()=>{});
  const sessH=acc?SESS.getSession(acc):H;
  const send=(op,obj)=>{try{UP24.use(sessH._api);s.write(frame(goi(packet(op,obj||{}))));}catch(e){console.log('encode',op,e.message);}};
  // Giữ kết nối WebSocket ổn định qua proxy Cloud (Render / Hugging Face / Cloudflare) bằng RFC-6455 Ping mỗi 25s
  const pingTimer=setInterval(()=>{try{if(!s.destroyed)s.write(Buffer.from([0x89,0x00]));}catch{}},25000);
  if(pingTimer.unref)pingTimer.unref();
  if(acc)SESS.hub.setOnline(acc.role_id,send,acc.username);
  const cleanup=()=>{clearInterval(pingTimer);CLIENTS.delete(send);if(acc){SESS.hub.setOffline(acc.role_id,send);SESS.leave(acc.role_id);}};
  send.offline=!acc;CLIENTS.add(send);s.on('close',cleanup);s.on('end',cleanup);
  s.on('data',d=>{
    buf=Buffer.concat([buf,d]);
    for(;;){
      if(buf.length<2)return;let n=buf[1]&127,i=2;
      if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);i=4;}else if(n===127){if(buf.length<10)return;n=Number(buf.readBigUInt64BE(2));i=10;}
      if(n>MAX_PKT)return s.destroy();
      if(buf.length<i+4+n)return;
      const op0=buf[0]&15,m=buf.subarray(i,i+4);const pl=Buffer.from(buf.subarray(i+4,i+4+n));buf=buf.subarray(i+4+n);
      pl.forEach((_,k)=>pl[k]^=m[k&3]);
      if(op0===8)return s.end();
      if(op0===9){try{s.write(Buffer.from([0x8a,0x00]));}catch{}continue;}
      if(op0>8)continue;
      data=Buffer.concat([data,pl]);
      while(data.length>=7&&data.length>=data.readUInt32BE(0)){
        const len=data.readUInt32BE(0);if(len<7)return s.destroy(); // độ dài 0 từng làm vòng lặp này chạy mãi, đứng cả server
        const op=data.readUInt16BE(4),body=data.subarray(7,len);data=data.subarray(len);
        const def=P[op];if(!def)continue;let req={};try{req=dec(def.c,{b:body,i:0});}catch(e){}
        console.log('>',acc?('['+acc.username+']'):'',op,def.m,JSON.stringify(req).slice(0,120));
        const isHttps=(q.headers['x-forwarded-proto']==='https')||/https/i.test(q.headers['cf-visitor']||'')||/^https:/i.test(q.headers.origin||'');
        if(sessH[op]){try{sessH[op](req,send,q.headers.host,isHttps);}catch(e){console.log('LỖI gói',op,e.message);logOnce(LOG_ERR,op,'gói '+op+' '+(def.m||'')+' '+e.stack);}}else{logOnce(LOG_UNH,op,op+' '+(def.m||'')+' '+(def.d||''));if(def.s)send(op,{});}
      }
      if(data.length>MAX_PKT)return s.destroy();
    }
  });
});
const moCua=()=>srv.listen(PORT,HOST,()=>{console.log('Mở trình duyệt: http://localhost:'+PORT+' (bind '+HOST+':'+PORT+')');AUTH.prepareAdmin();});
// CPU của Render free rất yếu: vá và nén sẵn các file nặng rồi mới nhận khách, lúc đó bản cũ vẫn đang phục vụ. Có các phần của main.min rồi thì khỏi nén cả file
const fileNang=()=>fs.readdirSync(WEB).filter(f=>/^manifest\..*\.json$/.test(f)).map(f=>'/'+f).concat(fs.readdirSync(WEB).filter(f=>/^versionAutoGen\..*\.js$/.test(f)).map(f=>'/'+f),fs.readdirSync(path.join(WEB,'resource')).filter(f=>/\.json$/.test(f)).map(f=>'/resource/'+f),['js','resource/i18n','resource/config'].flatMap(d=>fs.readdirSync(path.join(WEB,d)).filter(f=>d==='js'?/\.js$/.test(f):/^(language_vi_|cq_\d+_).*\.json$/.test(f)).map(f=>'/'+d+'/'+f)));
const nenSan=(ds,xong)=>STATIC.warm(ds.map(f=>[path.join(WEB,f),d=>patchText(f,d)]),xong),laMain=f=>PARTS.MAIN.test(f.slice(1));
if(process.env.TTG_BR_BUILD)nenSan(fileNang(),()=>require('./br_cache').build().then(()=>process.exit(0))); // node nen_br.js
else if(process.env.RENDER){const ds=fileNang();nenSan(ds.filter(f=>!laMain(f)),()=>PARTS.ready()?moCua():nenSan(ds.filter(laMain),moCua));}else moCua();
