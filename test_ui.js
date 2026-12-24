// Tự test giao diện: node test_ui.js  (cài 1 lần: npm i playwright && npx playwright install chromium)
// Chạy trên bản save tạm, chụp các menu vào ui_shots/, ghi lỗi JS và gói tin chưa xử lý vào ui_shots/bao_cao.txt
const {spawn}=require('child_process'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const D=__dirname,SAVE=path.join(D,'save.json'),OUT=path.join(D,'ui_shots'),PORT=30009;
fs.mkdirSync(OUT,{recursive:true});
const bak=fs.existsSync(SAVE)?fs.readFileSync(SAVE):null;
const P=require('./packets.json');
let log='';const srv=spawn(process.execPath,['server.js'],{cwd:D,env:{...process.env,PORT}});
srv.stdout.on('data',d=>log+=d);srv.stderr.on('data',d=>log+=d);
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),errs=[];
(async()=>{let b;try{
  await sleep(2000);
  b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  const pg=await b.newPage({viewport:{width:420,height:780}});
  pg.on('pageerror',e=>errs.push(String(e&&e.stack||e).slice(0,300)));
  pg.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,300));});
  await pg.goto('http://localhost:'+PORT);await sleep(30000);
  await pg.screenshot({path:path.join(OUT,'thanh.png')});
  for(const [n,x] of [['tham',105],['pet',175],['dau',245],['trainer',310],['tui',378]]){
    await pg.mouse.click(x,745);await sleep(5000);await pg.screenshot({path:path.join(OUT,n+'.png')});}
}catch(e){errs.push('test_ui: '+e.message);}
finally{
  if(b)await b.close();srv.kill('SIGKILL');
  if(bak)fs.writeFileSync(SAVE,bak);else fs.rmSync(SAVE,{force:true});
  const H=new Set();try{const src=log.split('\n').filter(l=>l.startsWith('> '));
    process.env.TTG_STAGE='1';const M=require('./handlers');
    src.forEach(l=>{const [,op]=l.split(' ');if(!M[op]&&op!=='3999')H.add(op+' '+((P[op]||{}).d||(P[op]||{}).m));});}catch(e){errs.push(e.message);}
  if(bak)fs.writeFileSync(SAVE,bak);
  fs.writeFileSync(path.join(OUT,'bao_cao.txt'),'LỖI JS:\n'+[...new Set(errs)].join('\n')+'\n\nGÓI CHƯA XỬ LÝ:\n'+[...H].join('\n')+'\n');
  fs.writeFileSync(path.join(OUT,'server.log'),log);
  console.log(fs.readFileSync(path.join(OUT,'bao_cao.txt'),'utf8'));process.exit(0);
}})();
