// Test Đợt 3 (B7a-c, B8a-c, B9, B11) qua server thật (save tạm)
const {spawn}=require('child_process'),http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),os=require('os');
const P=require('./packets.json');
const D=__dirname,TMP=path.join(os.tmpdir(),'ttg_d3_'+Date.now()+'.json'),PORT=30023;
const INT={int8:1,uint8:1,int16:2,uint16:2,int32:4,uint32:4,int64:8,uint64:8,number:8};
const prim=(t,v)=>{if(t==='string'){const s=Buffer.from(String(v??'')),h=Buffer.alloc(2);h.writeUInt16BE(s.length);return Buffer.concat([h,s]);}const b=Buffer.alloc(INT[t]);v=Number(v)||0;if(t==='number')b.writeDoubleBE(v);else if(INT[t]===8)b.writeBigInt64BE(BigInt(Math.trunc(v)));else if(t[0]==='u')b.writeUIntBE(v>>>0,0,INT[t]);else b.writeIntBE(v,0,INT[t]);return b;};
const enc=(defs,o,out=[])=>{for(const [n,t,s] of Object.values(defs||[])){const v=o?.[n];if(t==='array'){const a=v||[];out.push(a.length<255?prim('uint8',a.length):Buffer.concat([prim('uint8',255),prim('int16',a.length)]));for(const x of a)(INT[s]||s==='string')?out.push(prim(s,x)):enc(P[s],x,out);}else if(INT[t]||t==='string')out.push(prim(t,v));else enc(P[t],v,out);}return out;};
const dec=(defs,c)=>{const o={};const one=t=>{if(t==='string'){const n=c.b.readUInt16BE(c.i);c.i+=2+n;return c.b.toString('utf8',c.i-n,c.i);}if(!INT[t])return dec(P[t],c);const n=INT[t],i=c.i;c.i+=n;return t==='number'?c.b.readDoubleBE(i):n===8?Number(c.b.readBigInt64BE(i)):t[0]==='u'?c.b.readUIntBE(i,n):c.b.readIntBE(i,n);};for(const [n,t,s] of Object.values(defs||[])){if(t==='array'){let l=one('uint8');if(l===255)l=one('int16');o[n]=Array.from({length:l},()=>one(s));}else o[n]=one(t);}return o;};
const pkt=(op,o)=>{const b=Buffer.concat(enc(P[op].c,o)),h=Buffer.alloc(7);h.writeUInt32BE(7+b.length);h.writeUInt16BE(op,4);return Buffer.concat([h,b]);};
const mask=d=>{const n=d.length,m=Buffer.from([1,2,3,4]),hd=Buffer.alloc(n<126?2:4);hd[0]=0x82;if(n<126)hd[1]=128|n;else{hd[1]=128|126;hd.writeUInt16BE(n,2);}const pl=Buffer.from(d);for(let i=0;i<n;i++)pl[i]^=m[i&3];return Buffer.concat([hd,m,pl]);};
let ok=true; const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};

const srv=spawn(process.execPath,['server.js'],{cwd:D,env:{...process.env,PORT,TTG_SAVE:TMP}});
const done=()=>{srv.kill('SIGKILL');try{fs.rmSync(TMP,{force:true});}catch{}console.log(ok?'TẤT CẢ ĐẠT':'CÓ LỖI');process.exit(ok?0:1);};
setTimeout(()=>{
  const req=http.request({host:'127.0.0.1',port:PORT,headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':crypto.randomBytes(16).toString('base64')}});
  req.on('upgrade',(res,sock)=>{
    let buf=Buffer.alloc(0),data=Buffer.alloc(0);const got=[];
    const send=(op,o)=>sock.write(mask(pkt(op,o)));
    sock.on('data',d=>{buf=Buffer.concat([buf,d]);for(;;){if(buf.length<2)return;let n=buf[1]&127,i=2;if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);i=4;}else if(n===127){if(buf.length<10)return;n=Number(buf.readBigUInt64BE(2));i=10;}if(buf.length<i+n)return;const pl=buf.subarray(i,i+n);buf=buf.subarray(i+n);data=Buffer.concat([data,pl]);while(data.length>=7&&data.length>=data.readUInt32BE(0)){const l=data.readUInt32BE(0),op=data.readUInt16BE(4),body=data.subarray(7,l);data=data.subarray(l);got.push({op,d:dec(P[op].s,{b:body,i:0})});}}});
    const last=op=>{for(let i=got.length-1;i>=0;i--)if(got[i].op===op)return got[i].d;};
    const pw=h=>(h.attr.find(a=>a.key===34)||{}).value||0;
    (async()=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      send(3004,{}); await wait(250);
      const hs=last(5001).hero_list, bag=last(4021).bag_list;
      const h=hs.find(x=>x.hero_id===117)||hs[0], p0=pw(h);
      // B7a-c adv_god
      const advs=bag.filter(x=>x.adv_god_info&&x.adv_god_info.length);
      t('B7 túi có thần khí cao cấp ('+advs.length+')',advs.length>=4);
      send(5151,{adv_god_item_id:72111,hero_uid:h.uid}); await wait(120);
      t('B7a 5151 ghép thần khí cho pet ok',last(5151).result===0);
      const newAdv=last(4001).item_list.find(x=>x.adv_god_info&&x.adv_god_info.length);
      send(5152,{item_uid:newAdv.uid,item_list:[{id:1,num:5}]}); await wait(120);
      t('B7a 5152 cường hóa thần khí ok',last(5152).result===0);
      // B8c share + origin
      send(5161,{uid:h.uid,pos:1}); await wait(100);
      t('B8c 5161 cộng hưởng share_in ok',last(5161).result===0);
      send(5221,{hero_id:h.hero_id}); await wait(100);
      t('B8c 5221 kích hoạt Origin ok',last(5221).result===0);
      send(5228,{hero_uid:h.uid}); await wait(100);
      const hOr=last(4001).hero_list[0];
      t('B8c 5228 tăng cường Origin tăng lực chiến ('+p0+'->'+pw(hOr)+')',last(5228).result===0&&pw(hOr)>p0);
      send(5229,{hero_uid:h.uid}); await wait(100);
      t('B8c 5229 đột phá Origin ok',last(5229).result===0);
      // B9/B11 fashion + mount (type 4)
      send(4551,{}); await wait(100);
      t('B9/B11 4551 trả đủ 4 loại (gồm thú cưỡi)',last(4551).fashion_type_list.length===4);
      send(4553,{type:4,op_type:2}); await wait(100);
      t('B11 4553 nâng sao thú cưỡi ok',last(4553).result===0&&last(4553).fashion_type_info.star_info.star>=1);
      send(4554,{type:3,index:1}); await wait(100);
      t('B9 4554 tiến cấp skin ok',last(4554).result===0);
      send(4555,{type:4,index:2}); await wait(100);
      t('B11 4555 đổi thú cưỡi ok',last(4555).result===0&&last(4555).index===2);
      send(4571,{}); await wait(100);
      t('B9 4571 danh sách bộ skin',last(4571).suit_list.length>0);
      sock.end(); done();
    })();
  });
  req.on('error',e=>{t('WS: '+e.message,false);done();});
  req.end();
},1400);
