// Test 4 Origin 303-306: cơ chế theo cấp chiêu (gọi thẳng battle.js) + gói tin thật 5016/5222/10002 (save tạm).
const {spawn}=require('child_process'),http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),os=require('os');
const B=require('./battle'),C=require('./cfg'),P=require('./packets.json');
let ok=true; const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};
let ROLL=0.99; const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const O4=require('./origin_skills').make({FXE:B.FXE,TG:B.TG,R:()=>ROLL,clamp,CFG:B.CFG});
const career=c=>(C.get('hero_basic_json')[Math.floor(c/10000)]||{}).career;
const DEF=+B.TB.okcards.find(c=>Math.floor(c/10000)<301&&career(c)===2), ATK=+B.TB.okcards.find(c=>Math.floor(c/10000)<301&&career(c)===1);
const ATTR={1:1000000,2:50000,3:10000,35:50000,36:10000,24:100};
const lv=n=>({1:n,2:n,3:n,7:n});
let IDX=1;
const mk=(card,camp,pos,level,attr)=>B.mkUnit({card,pos,attr:Object.assign({},ATTR,attr),ol:level?lv(level):undefined},camp,IDX++);
const CARD={303:3030315,304:3040315,305:3050315,306:3060315};
const newSt=()=>({ctl:0,lifesteal:0,dmgMine:0,dmgEnemy:0});
// chạy phần hiệu ứng sau khi chiêu trúng
const act=(u,kind,targets,o)=>{o=o||{};const sid=kind==='ult'?u.sk.big:kind==='small'?u.sk.small:u.sk.normal,s=O4.info(u,sid,B.skillInfo),real=o.real===undefined?10000:o.real;
  const a={u,vu:B.FXE.view(u),sx:s.sx,hits:targets.map(x=>({t:x,res:{dodge:false,block:!!o.block},real})),ult:kind==='ult',friends:o.friends||[u],foes:targets,eff:[],dealt:real*targets.length,isDmg:true};
  O4.after(a,newSt(),o.all||[u,...targets],o.r||1);return a;};
const stat=(u,sub)=>(u.st||[]).filter(s=>s.kind==='stat'&&s.sub===sub).reduce((a,s)=>a+s.data.pct*s.stacks,0);
const ctl=(u,sub)=>B.FXE.add(u,{kind:'ctl',sub,rounds:1,max:1,pos:false,src:u.index},null);

// ----- mã chiêu, nộ vào trận -----
{ const a=mk(CARD[303],1,6),b=mk(CARD[303],1,6,3);
  t('chưa nâng = cấp 1 (201303/301303), cấp 3 = 203303/303303',a.sk.big===201303&&a.sk.small===301303&&b.sk.big===203303&&b.sk.small===303303);
  t('nộ vào trận theo thiên phú: 303/305 đầy, 304/306 một nửa',mk(CARD[303],1,6).anger===100&&mk(CARD[305],1,6).anger===100&&mk(CARD[304],1,6).anger===50&&mk(CARD[306],1,6).anger===50); }
// ----- thông số chiêu -----
{ const m=mk(CARD[303],1,6,1),x=O4.info(m,m.sk.small,B.skillInfo).mult; m.o4.doubleSmall=true;
  t('303 tiểu kỹ 150%, sau đại chiêu gấp đôi',x===1.5&&O4.info(m,m.sk.small,B.skillInfo).mult===3);
  const n1=mk(CARD[304],1,6,1),n3=mk(CARD[304],1,6,3),e=u=>O4.info(u,u.sk.big,B.skillInfo).sx.effects;
  t('304 đại chiêu: cấp 1 +30%/tầng; cấp 3 +45%/tầng và xuyên 30% thủ',e(n1).length===1&&e(n1)[0].pct===30&&e(n3)[0].pct===45&&e(n3)[1].pct===30);
  t('304 tiểu kỹ: cấp 1 đơn thể, cấp 2+ hàng ngang',O4.info(n1,n1.sk.small,B.skillInfo).sx.target.k==='single'&&O4.info(n3,n3.sk.small,B.skillInfo).sx.target.k==='line');
  const z=mk(CARD[305],1,6,3); const u1=O4.info(z,z.sk.big,B.skillInfo); z.hp=z.hpMax*0.4;
  t('305 cấp 3: đại chiêu 170% đối xứng hàng; máu <50% tiểu kỹ bỏ qua né',u1.mult===1.7&&u1.sx.target.k==='sym_line'&&O4.info(z,z.sk.small,B.skillInfo).sx.effects.some(k=>k.k==='no_dodge'));
  t('đại chiêu cấp 2-3 vẫn gây sát thương (mô tả cấp chỉ ghi phần thêm)',[303,304,305,306].every(h=>{const u=mk(CARD[h],1,6,3),s=O4.info(u,u.sk.big,B.skillInfo);return s.dmg&&s.mult>=1;})); }
// ----- 303 Dark Mewtwo -----
{ const u=mk(CARD[303],1,6,3),m=mk(DEF,2,6),n5=mk(ATK,2,5),n3=mk(ATK,2,3),n4=mk(ATK,2,4),h=m.hp;
  act(u,'small',[m]);
  const extra=Math.min(m.hpMax*0.10,u.spatk)+m.hpMax*0.15;
  t('303 tiểu kỹ cấp 3 lên hệ thủ: thêm 10% (trần 100% ST phép) + 15% máu tối đa',Math.abs((h-m.hp)-extra)<=2);
  t('303 tiểu kỹ: cấm hồi máu, +20% sát thương phải nhận, -20% đỡ',stat(m,'healRecv')===-100&&B.FXE.heal(m,5000,[])===0&&stat(m,'vuln')===20&&stat(m,'block')===-20&&stat(m,'blockInt')===-20);
  const u2=mk(CARD[303],1,6,3),m6=mk(DEF,2,6),splash=Math.round((10000+Math.round(extra))*0.2);
  act(u2,'small',[m6],{all:[u2,m6,n5,n3,n4]});
  t('303 tràn 20% sang 2 ô kề (pos 5, 3), không tràn ô xa (pos 4)',n5.hpMax-n5.hp===splash&&n3.hpMax-n3.hp===splash&&n4.hp===n4.hpMax);
  const m2=mk(ATK,2,6),a5=mk(ATK,2,5),a3=mk(ATK,2,3),a4=mk(ATK,2,4),u1=mk(CARD[303],1,6,1);
  act(u1,'normal',[m2],{all:[u1,m2,a5,a3,a4]});
  t('303 đánh thường cấp 1: tràn 10% sang ô kề',a5.hpMax-a5.hp===1000&&a3.hpMax-a3.hp===1000&&a4.hp===a4.hpMax); }
{ const u=mk(CARD[303],1,6,3),f=mk(ATK,2,6),bk=mk(ATK,2,1),d=mk(DEF,2,5),h=d.hp,gb=u.gb;
  act(u,'ult',[f,d,bk]); const c1=stat(f,'healRecv');
  t('303 đại chiêu: hàng trước giảm hồi máu 30% lần đầu, hàng sau không bị; hệ thủ mất thêm 12% máu',c1===-30&&stat(bk,'healRecv')===0&&h-d.hp===Math.round(d.hpMax*0.12));
  f.st=[];act(u,'ult',[f,d,bk]);act(u,'ult',[f,d,bk]);act(u,'ult',[f,d,bk]);
  t('303 từ đại chiêu thứ 2: giảm hồi 50%, 3 hiệp; phá giáp +10% mỗi lần, tối đa 3 tầng',stat(f,'healRecv')===-50&&f.st.find(s=>s.sub==='healRecv').rounds===3&&u.gb-gb===3000);
  t('303 đại chiêu xong: tiểu kỹ kế tiếp gấp đôi',u.o4.doubleSmall===true); }
// ----- 304 Necrozma -----
{ const u=mk(CARD[304],1,6,1),f=mk(ATK,2,6);
  act(u,'normal',[f]); const a=u.lightStacks; act(u,'small',[f]); const b=u.lightStacks; act(u,'ult',[f]);
  t('304 Quang Năng: đánh thường +3, tiểu kỹ +2, đại chiêu cấp 1 tiêu hết',a===3&&b===5&&u.lightStacks===0);
  const v=mk(CARD[304],1,6,3); act(v,'normal',[f]); act(v,'ult',[f]); t('304 đại chiêu cấp 3 không tiêu Quang Năng',v.lightStacks===3);
  const mate=mk(ATK,1,5); ctl(mate,'stun'); B.FXE.add(mate,{kind:'stat',sub:'atk',rounds:3,max:1,pos:false,src:f.index,data:{pct:-20}},null);
  act(v,'normal',[f],{friends:[v,mate]});
  t('304 sau đánh thường: giải khống chế 1 đồng đội; cấp 3 xoá luôn bất lợi',!mate.st.some(s=>s.kind==='ctl')&&stat(mate,'atk')===0);
  const w=mk(CARD[304],1,6,1),pre=()=>{const p=[];p.plain=true;return p;};
  ctl(w,'freeze'); O4.turnStart(w,2,pre()); const stay=w.st.some(s=>s.kind==='ctl'); O4.setLight(w,2,null); O4.turnStart(w,2,pre());
  t('304 thiên phú 4 cấp 1: không có Quang Năng thì chịu; có thì tốn 1 tầng tự giải',stay&&!w.st.some(s=>s.kind==='ctl')&&w.lightStacks===1);
  ctl(v,'freeze'); const k=v.lightStacks; O4.turnStart(v,2,pre()); t('304 thiên phú 4 cấp 3: tự giải không tốn tầng, được 50% hút máu',!v.st.some(s=>s.kind==='ctl')&&v.lightStacks===k&&v.o4.lsRound===2); }
// ----- 305 Zacian -----
{ const u=mk(CARD[305],1,6,2),f=mk(ATK,2,1),def=B.FXE.view(f).def;
  for(let i=0;i<4;i++)act(u,'small',[f]);
  t('305 giáp vỡ cấp 2: -20%/tầng, tối đa 3 tầng',Math.abs(B.FXE.view(f).def-def*0.4)<1&&Math.abs(B.FXE.view(f).spdef-f.spdef*0.4)<1);
  t('305 EXC: đánh địch đang giảm thủ thì tăng 20% công',stat(u,'atk')===20);
  const z=mk(CARD[305],1,6,3); f.anger=80; ROLL=0.99; act(z,'ult',[f]); t('305 đại chiêu cấp 3: chắc chắn trừ 250 nộ (thang 100: -25)',f.anger===55);
  const a=mk(CARD[305],1,6,1),b=mk(CARD[305],1,6,3); a.hp=a.hpMax*0.4; b.hp=b.hpMax*0.4;
  t('305 thiên phú 4: mất 60% máu -> giảm sát thương 30% (cấp 1), 42% (cấp 3)',B.FXE.view(a).red===3000&&B.FXE.view(b).red===4200);
  const h=b.hp; act(b,'normal',[f],{real:1000}); t('305 thiên phú 4 cấp 2+: mất 60% máu -> hút máu 60%',Math.abs(b.hp-h-600)<=1);
  const d=mk(CARD[305],1,6,3),dead=mk(ATK,2,6); d.hp=d.hpMax*0.5; dead.hp=0;
  O4.actionEnd(d,[d,dead],[],newSt(),[d,dead]);
  t('305 có đơn vị gục: hồi 20% máu, +30% công vĩnh viễn',Math.abs(d.hp-d.hpMax*0.7)<=1&&stat(d,'atk')===30&&stat(d,'spatk')===30); }
// ----- 306 Calyrex -----
{ const u=mk(CARD[306],1,6,3),f=mk(ATK,2,6),low=mk(ATK,1,5); low.hp=low.hpMax*0.2; ROLL=0.99; B.setRng(()=>0.99);   // khống chế dùng RNG của trận
  act(u,'small',[f],{friends:[u,low]});
  t('306 tiểu kỹ: cấp khiên đỡ cho đồng đội máu thấp nhất, chặn đúng 1 đòn',O4.ward(low,[])===true&&O4.ward(low,[])===false);
  const h=low.hp,ev=[]; O4.roundEnd(1,[u,low,f],ev); t('306 cấp 3: mất khiên thì cuối hiệp hồi 10% máu',Math.abs(low.hp-h-low.hpMax*0.1)<=1&&ev.length===1);
  B.setRng(()=>0.1); act(u,'small',[f]); t('306 tiểu kỹ 40% đóng băng',f.st.some(s=>s.sub==='freeze')); B.setRng(null);
  u.hp=u.hpMax*0.5; u.anger=0; const h2=u.hp; O4.roundEnd(1,[u,f],[]); t('306 EXC cấp 3: mỗi địch đóng băng hồi 5% máu + 125 nộ (thang 100: +13)',Math.abs(u.hp-h2-u.hpMax*0.05)<=1&&u.anger===13);
  const g=mk(ATK,2,4); act(u,'ult',[g]); const fb=g.st.find(s=>s.kind==='frostbite');
  t('306 đại chiêu cấp 3: Tiệm Đông 2 hiệp, giảm 20% công',!!fb&&fb.rounds===2&&stat(g,'atk')===-20);
  const x=mk(ATK,2,2); O4.pend(x,x,201306,4); B.FXE.consumeCtl(x,[]); O4.actionEnd(x,[x],[],newSt(),[x]);
  t('306 Tiệm Đông: tung đại chiêu xong thì đóng băng ở lượt SAU (không bị xoá ngay)',B.FXE.gate(x).act===false);
  const mate=mk(ATK,1,4),all=[u,mate],base=B.FXE.view(mate);
  for(let r=1;r<=5;r++)O4.roundStart(r,all,[]);
  const v=B.FXE.view(mate);
  t('306 hào quang 4 hiệp: kháng bạo +32%, đỡ +32%, giảm sát thương +20%',v.critRes-base.critRes===3200&&v.block-base.block===3200&&v.red-base.red===2000);
  u.hp=0; O4.roundEnd(5,all,[]); const w=B.FXE.view(mate); t('306 gục: mất hào quang thiên phú 4',w.critRes===base.critRes&&w.block===base.block); }
// ----- trận đầy đủ, không lỗi, tiểu kỹ có tung -----
{ let seed=11; B.setRng(()=>(seed=(seed*16807)%2147483647)/2147483647);
  const team=()=>[303,304,305,306].map((h,i)=>({card:CARD[h],pos:i+3,attr:Object.assign({},ATTR,{1:300000}),ol:lv(3)}));
  const cnt={}; let err=0;
  for(let i=0;i<60;i++){try{const s=B.simulate(team(),team());Object.keys(s.stats.skills).forEach(k=>{const id=+k.split(':')[0];cnt[id]=(cnt[id]||0)+s.stats.skills[k];});B.buildScript(s);}catch(e){err++;if(err<3)console.log(e.stack);}}
  t('60 trận 4 Origin đấu nhau: không lỗi, đủ 4 tiểu kỹ cấp 3',err===0&&[303303,303304,303305,303306].every(id=>cnt[id]>0));
  B.setRng(null); }

// ----- client: trận có 303-306 không được đứng hình -----
{ const dir=path.join(__dirname,'web','js'),main=fs.readdirSync(dir).find(f=>/^main\.min.*\.js$/.test(f));
  const r=require('./bonesfix').patch(require('./clientpatch')(fs.readFileSync(path.join(dir,main),'utf8')).d,path.join(__dirname,'web'));
  const get=(r.d.match(/t\.getResourceCfg=function\(e\)\{[^}]*\}/)||[])[0];
  const tb={h00501:{offset_pos:[-130,0]},h01001:{offset_pos:[1,2]}};
  const fn=get&&new Function('t','return '+get.replace('t.getResourceCfg=',''))({_resourceCfg:tb});
  t('client có cấu hình hoạt ảnh cho bóng đen h30000 (bảng gốc không có mã này)',!!fn&&fn('h30000')===tb.h00501&&fn('h01001')===tb.h01001&&fn('m9999')===undefined);
  t('303-306: có ảnh tạm thì dùng ảnh tạm (armature trùng mã, đủ stand/attack/skill/hit), không thì bóng đen',['h30301','h30401','h30501','h30601'].every(c=>{const f=path.join(__dirname,'custom_assets','bones','hero',c+'_ske.dbbin');if(!fs.existsSync(f))return r.map[c]==='h30000'||r.map[c]===undefined;const a=JSON.parse(fs.readFileSync(f,'utf8')).armature[0];return r.map[c]===undefined&&a.name===c&&['stand','attack','skill','hit'].every(n=>a.animation.some(x=>x.name===n));}));
  const ske=JSON.parse(fs.readFileSync(path.join(__dirname,'custom_assets','bones','hero','h30000_ske.json'),'utf8'));
  t('armature bóng đen đặt tên trùng mã h30000 (client dựng hình theo tên mã)',ske.armature[0].name==='h30000'&&['stand','attack','skill','hit','dead'].every(n=>ske.armature[0].animation.some(a=>a.name===n))); }

// ----- gói tin thật -----
const INT={int8:1,uint8:1,int16:2,uint16:2,int32:4,uint32:4,int64:8,uint64:8,number:8};
const prim=(ty,v)=>{if(ty==='string'){const s=Buffer.from(String(v??'')),h=Buffer.alloc(2);h.writeUInt16BE(s.length);return Buffer.concat([h,s]);}const b=Buffer.alloc(INT[ty]);v=Number(v)||0;if(ty==='number')b.writeDoubleBE(v);else if(INT[ty]===8)b.writeBigInt64BE(BigInt(Math.trunc(v)));else if(ty[0]==='u')b.writeUIntBE(v>>>0,0,INT[ty]);else b.writeIntBE(v,0,INT[ty]);return b;};
const enc=(defs,o,out=[])=>{for(const [n,ty,s] of Object.values(defs||[])){const v=o?.[n];if(ty==='array'){const a=v||[];out.push(a.length<255?prim('uint8',a.length):Buffer.concat([prim('uint8',255),prim('int16',a.length)]));for(const x of a)(INT[s]||s==='string')?out.push(prim(s,x)):enc(P[s],x,out);}else if(INT[ty]||ty==='string')out.push(prim(ty,v));else enc(P[ty],v,out);}return out;};
const dec=(defs,c)=>{const o={};const one=ty=>{if(ty==='string'){const n=c.b.readUInt16BE(c.i);c.i+=2+n;return c.b.toString('utf8',c.i-n,c.i);}if(!INT[ty])return dec(P[ty],c);const n=INT[ty],i=c.i;c.i+=n;return ty==='number'?c.b.readDoubleBE(i):n===8?Number(c.b.readBigInt64BE(i)):ty[0]==='u'?c.b.readUIntBE(i,n):c.b.readIntBE(i,n);};for(const [n,ty,s] of Object.values(defs||[])){if(ty==='array'){let l=one('uint8');if(l===255)l=one('int16');o[n]=Array.from({length:l},()=>one(s));}else o[n]=one(ty);}return o;};
const pkt=(op,o)=>{const b=Buffer.concat(enc(P[op].c,o)),h=Buffer.alloc(7);h.writeUInt32BE(7+b.length);h.writeUInt16BE(op,4);return Buffer.concat([h,b]);};
const mask=d=>{const n=d.length,m=Buffer.from([1,2,3,4]),hd=Buffer.alloc(n<126?2:4);hd[0]=0x82;if(n<126)hd[1]=128|n;else{hd[1]=128|126;hd.writeUInt16BE(n,2);}const pl=Buffer.from(d);for(let i=0;i<n;i++)pl[i]^=m[i&3];return Buffer.concat([hd,m,pl]);};

const D=__dirname,TMP=path.join(os.tmpdir(),'ttg_o4_'+Date.now()+'.json'),PORT=30061;
// save tạm: bản sao save.json, đưa chiêu Origin của con 303 về chưa nâng
const sv=JSON.parse(fs.readFileSync(path.join(D,'save.json'),'utf8'));
const uidOf=h=>sv.heroes.findIndex(x=>Math.floor((Array.isArray(x)?x[1]:x.card_id)/10000)===h)+1;
const uids=[303,304,305,306].map(uidOf);
if(uids.some(u=>!u)){console.log('BỎ QUA phần gói tin: save.json không đủ 4 Origin');console.log(ok?'TẤT CẢ ĐẠT':'CÓ LỖI');process.exit(ok?0:1);}
if(sv.origin&&sv.origin.origin&&sv.origin.origin[uids[0]])sv.origin.origin[uids[0]].skill_list=[];
fs.writeFileSync(TMP,JSON.stringify(sv));
const srv=spawn(process.execPath,['server.js'],{cwd:D,env:{...process.env,PORT,TTG_SAVE:TMP}});
const done=()=>{srv.kill('SIGKILL');try{fs.rmSync(TMP,{force:true});}catch{}console.log(ok?'TẤT CẢ ĐẠT':'CÓ LỖI');process.exit(ok?0:1);};
setTimeout(()=>{
  const req=http.request({host:'127.0.0.1',port:PORT,headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':crypto.randomBytes(16).toString('base64')}});
  req.on('upgrade',(res,sock)=>{
    let buf=Buffer.alloc(0),data=Buffer.alloc(0);const got=[];
    const send=(op,o)=>sock.write(mask(pkt(op,o)));
    sock.on('data',d=>{buf=Buffer.concat([buf,d]);for(;;){if(buf.length<2)return;let n=buf[1]&127,i=2;if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);i=4;}else if(n===127){if(buf.length<10)return;n=Number(buf.readBigUInt64BE(2));i=10;}if(buf.length<i+n)return;const pl=buf.subarray(i,i+n);buf=buf.subarray(i+n);data=Buffer.concat([data,pl]);while(data.length>=7&&data.length>=data.readUInt32BE(0)){const l=data.readUInt32BE(0),op=data.readUInt16BE(4),body=data.subarray(7,l);data=data.subarray(l);got.push({op,d:dec(P[op].s,{b:body,i:0})});}}});
    const last=op=>{for(let i=got.length-1;i>=0;i--)if(got[i].op===op)return got[i].d;};
    (async()=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      send(3004,{}); await wait(300);
      const lev=()=>(last(4001).hero_list[0].origin_info.skill_list.find(x=>x.type===2)||{}).skill_lev;
      send(5222,{hero_uid:uids[0],skill_type:2}); await wait(150); const a=last(5222).result===0&&lev();
      send(5222,{hero_uid:uids[0],skill_type:2}); await wait(150); const b=last(5222).result===0&&lev();
      send(5222,{hero_uid:uids[0],skill_type:2}); await wait(150);
      t('5222 nâng tiểu kỹ 303: cấp 1 -> 2 -> 3, tối đa thì từ chối',a===2&&b===3&&last(5222).result===3);
      send(5016,{camp_group_list:[{group:1,hero_list:uids.map((uid,i)=>({uid,pos:i+3}))}]}); await wait(300);
      send(10003,{}); await wait(150); const dun=last(10003).g_dun_id;
      let small=false, ids=new Set();
      for(let i=0;i<4&&!small;i++){ send(10002,{dun_id:dun,battle_type:1}); await wait(500);
        const br=last(10002)&&last(10002).battle_result_1, bt=br&&br.battles[0]; if(!bt)continue;
        const mine=new Set(bt.actors.filter(x=>x.camp===1&&Math.floor(x.id/10000)===303).map(x=>x.index));
        bt.big_rounds.forEach(R=>R.rounds.forEach(r=>r.skill_event.forEach(e=>{if(mine.has(e.index[0]))ids.add(e.skill_id);})));
        small=ids.has(303303); }
      t('10002 trận thật: Dark Mewtwo của mình dùng tiểu kỹ đúng cấp đã nâng (303303)  ['+[...ids].join(',')+']',small&&!ids.has(301303));
      sock.end(); done();
    })().catch(e=>{t('gói tin: '+e.message,false);done();});
  });
  req.on('error',e=>{t('WS: '+e.message,false);done();});
  req.end();
},1600);
