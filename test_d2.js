// Test Đợt 2 (B0, B2a, B3e, B3f, B4a, B4c, B12) qua server thật (save tạm)
const {spawn}=require('child_process'),http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),os=require('os');
const P=require('./packets.json');
const D=__dirname,TMP=path.join(os.tmpdir(),'ttg_d2_'+Date.now()+'.json'),PORT=30022;
const INT={int8:1,uint8:1,int16:2,uint16:2,int32:4,uint32:4,int64:8,uint64:8,number:8};
const prim=(t,v)=>{if(t==='string'){const s=Buffer.from(String(v??'')),h=Buffer.alloc(2);h.writeUInt16BE(s.length);return Buffer.concat([h,s]);}const b=Buffer.alloc(INT[t]);v=Number(v)||0;if(t==='number')b.writeDoubleBE(v);else if(INT[t]===8)b.writeBigInt64BE(BigInt(Math.trunc(v)));else if(t[0]==='u')b.writeUIntBE(v>>>0,0,INT[t]);else b.writeIntBE(v,0,INT[t]);return b;};
const enc=(defs,o,out=[])=>{for(const [n,t,s] of Object.values(defs||[])){const v=o?.[n];if(t==='array'){const a=v||[];out.push(a.length<255?prim('uint8',a.length):Buffer.concat([prim('uint8',255),prim('int16',a.length)]));for(const x of a)(INT[s]||s==='string')?out.push(prim(s,x)):enc(P[s],x,out);}else if(INT[t]||t==='string')out.push(prim(t,v));else enc(P[t],v,out);}return out;};
const dec=(defs,c)=>{const o={};const one=t=>{if(t==='string'){const n=c.b.readUInt16BE(c.i);c.i+=2+n;return c.b.toString('utf8',c.i-n,c.i);}if(!INT[t])return dec(P[t],c);const n=INT[t],i=c.i;c.i+=n;return t==='number'?c.b.readDoubleBE(i):n===8?Number(c.b.readBigInt64BE(i)):t[0]==='u'?c.b.readUIntBE(i,n):c.b.readIntBE(i,n);};for(const [n,t,s] of Object.values(defs||[])){if(t==='array'){let l=one('uint8');if(l===255)l=one('int16');o[n]=Array.from({length:l},()=>one(s));}else o[n]=one(t);}return o;};
const pkt=(op,o)=>{const b=Buffer.concat(enc(P[op].c,o)),h=Buffer.alloc(7);h.writeUInt32BE(7+b.length);h.writeUInt16BE(op,4);return Buffer.concat([h,b]);};
const mask=d=>{const n=d.length,m=Buffer.from([1,2,3,4]),hd=Buffer.alloc(n<126?2:4);hd[0]=0x82;if(n<126)hd[1]=128|n;else{hd[1]=128|126;hd.writeUInt16BE(n,2);}const pl=Buffer.from(d);for(let i=0;i<n;i++)pl[i]^=m[i&3];return Buffer.concat([hd,m,pl]);};
let ok=true; const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};

// Unit test B0/B2a
const EVO=require('./evo'),G=require('./growth'),LV=require('./level');
LV.install(G,EVO);
t('B0 trần cấp sao 15 = 500',EVO.capOfCard(G,1330315)===500);
t('B0 hero_upgrade_json có chi phí cấp 1..499',LV.costOf(1).length>0&&LV.costOf(499).length>0);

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
      const souls=bag.filter(x=>x.heart_soul_info&&x.heart_soul_info.length);
      t('B3e túi có Soul Heart ('+souls.length+')',souls.length>=6);
      const h=hs.find(x=>x.hero_id===117)||hs[0];
      const p0=pw(h);
      // B3e dress 6 slots
      const sSuit1=souls.filter(x=>x.id>=93011&&x.id<=93016);
      for(const s of sSuit1){ send(5176,{hero_uid:h.uid,item_uid:s.uid}); await wait(60); }
      const hAfterSoul=last(4001).hero_list[0];
      t('B3e mặc đủ 6 Soul Heart tăng lực chiến ('+p0+' -> '+pw(hAfterSoul)+')',last(5176).result===0&&pw(hAfterSoul)>p0);
      send(5179,{hero_uid:h.uid,item_uid:sSuit1[0].uid,cost_item:[]}); await wait(120);
      t('B3e 5179 tăng sao Soul Heart ok',last(5179).result===0);
      send(5201,{hero_uid:h.uid,target_heart_soul_list:[{item_uid:sSuit1[0].uid,target_star:3}]}); await wait(120);
      t('B3e 5201 xem trước lực chiến ok',last(5201).result===0&&last(5201).power_after>last(5201).power_before);
      // B3f battleData check (unit)
      const hW=hs.find(x=>x.hero_id===117);
      if(hW){
        const pw1=pw(hAfterSoul);
        send(5120,{uid:hW.uid}); await wait(120);
        const hWp=last(4001).hero_list[0];
        t('B4a 5120 nâng trang sức riêng ok (lv='+hWp.weapon_lev+', pw '+pw1+'->'+pw(hWp)+')',last(5120).result===0&&hWp.weapon_lev>=1&&pw(hWp)>=pw1);
      } else t('B4a tìm được pet 117',false);
      // B4c/B12 god_eqm
      send(5103,{hero_uid:h.uid}); await wait(120);
      t('B4c/B12 5103 mặc nhanh 4 ô trang bị ok',last(5103).result===0);
      send(5104,{item_id:71011,num:1}); await wait(120);
      t('B4c 5104 ghép trang bị 71011 -> 71021',last(5104).result===0&&last(5104).target_item[0].id===71021);
      send(5178,{hero_uid:h.uid}); await wait(120);
      t('B3e 5178 tháo nhanh Soul Heart ok',last(5178).result===0);
      sock.end(); done();
    })();
  });
  req.on('error',e=>{t('WS: '+e.message,false);done();});
  req.end();
},1400);
