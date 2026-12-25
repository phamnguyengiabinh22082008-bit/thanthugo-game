// Test Đợt 4 (D2a-e, D1d, D1e, D3): kiểm hiệu ứng trận từ A4 + khắc chế hệ + override skill + gói nhanh 10060-10063
const {spawn}=require('child_process'),http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),os=require('os');
const B=require('./battle'),P=require('./packets.json');
const D=__dirname,TMP=path.join(os.tmpdir(),'ttg_d4_'+Date.now()+'.json'),PORT=30024;
let ok=true; const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};

// D1d: raceMul khắc chế hệ
const D2=require('./battle_d2').make(B.FXE,B.CFG);
const rm1=D2.raceMul(1010105,1020105); // kiểm tra không lỗi
t('D1d raceMul chạy không lỗi',typeof rm1.mul==='number'&&typeof rm1.restrain==='boolean');

// D2a-e: đăng ký nguồn giả lập đủ cả 5 loại hiệu ứng -> chạy simulate 10 trận
B.registerFx('test_d2',(m,camp)=>camp===1?[
  {type:'orb_suit',stats:[[117,500],[125,300],[127,400]]},
  {type:'berry_passive',berry_id:70004},
  {type:'artifact_active',round:1,dmg_pct:26,turns:2},
  {type:'artifact_combo',combo:'guardian',counter_atk_pct:100,heal_of_counter_pct:50},
  {type:'imprint',name:'rayquaza_mark',end_round_atk_pct:90,back_row_bonus_pct:25,lifesteal_pct:10},
  {type:'soul_heart_suit',cond:'round_ge',n:3,atk_pct:15,dmg_pct:7,reduce_heal_pct:30},
  {type:'origin_bonus',strengthen_lev:2,break_lev:1},
]:[]);
const baseAttr={1:300000,2:40000,3:15000,35:40000,36:15000,24:110};
const team=Array.from({length:6},(_,i)=>({card:B.TB.okcards[i],pos:i+1,attr:Object.assign({},baseAttr)}));
const ene=Array.from({length:6},(_,i)=>({card:B.TB.okcards[i+6],pos:i+1,attr:Object.assign({},baseAttr)}));
let simOk=0;
for(let i=0;i<10;i++){ const s=B.simulate(team,ene); if(s.actors.length===12&&s.rounds>=1&&s.rounds<=15) simOk++; }
t('D2a-e 10 trận có đủ 5 nguồn hiệu ứng chạy sạch ('+simOk+'/10)',simOk===10);

// D1e: skill_fx_override.json được nạp
const ov=require('./skill_fx_override.json');
t('D1e skill_fx_override có >=10 skill',Object.keys(ov).filter(k=>/^\d+$/.test(k)).length>=10);
t('D1e skill 203146 (Rayquaza) có hiệu ứng',B.SX.get(203146).effects.length>0);

// D3: quick_afk net test
const INT={int8:1,uint8:1,int16:2,uint16:2,int32:4,uint32:4,int64:8,uint64:8,number:8};
const prim=(t,v)=>{if(t==='string'){const s=Buffer.from(String(v??'')),h=Buffer.alloc(2);h.writeUInt16BE(s.length);return Buffer.concat([h,s]);}const b=Buffer.alloc(INT[t]);v=Number(v)||0;if(t==='number')b.writeDoubleBE(v);else if(INT[t]===8)b.writeBigInt64BE(BigInt(Math.trunc(v)));else if(t[0]==='u')b.writeUIntBE(v>>>0,0,INT[t]);else b.writeIntBE(v,0,INT[t]);return b;};
const enc=(defs,o,out=[])=>{for(const [n,t,s] of Object.values(defs||[])){const v=o?.[n];if(t==='array'){const a=v||[];out.push(a.length<255?prim('uint8',a.length):Buffer.concat([prim('uint8',255),prim('int16',a.length)]));for(const x of a)(INT[s]||s==='string')?out.push(prim(s,x)):enc(P[s],x,out);}else if(INT[t]||t==='string')out.push(prim(t,v));else enc(P[t],v,out);}return out;};
const dec=(defs,c)=>{const o={};const one=t=>{if(t==='string'){const n=c.b.readUInt16BE(c.i);c.i+=2+n;return c.b.toString('utf8',c.i-n,c.i);}if(!INT[t])return dec(P[t],c);const n=INT[t],i=c.i;c.i+=n;return t==='number'?c.b.readDoubleBE(i):n===8?Number(c.b.readBigInt64BE(i)):t[0]==='u'?c.b.readUIntBE(i,n):c.b.readIntBE(i,n);};for(const [n,t,s] of Object.values(defs||[])){if(t==='array'){let l=one('uint8');if(l===255)l=one('int16');o[n]=Array.from({length:l},()=>one(s));}else o[n]=one(t);}return o;};
const pkt=(op,o)=>{const b=Buffer.concat(enc(P[op].c,o)),h=Buffer.alloc(7);h.writeUInt32BE(7+b.length);h.writeUInt16BE(op,4);return Buffer.concat([h,b]);};
const mask=d=>{const n=d.length,m=Buffer.from([1,2,3,4]),hd=Buffer.alloc(n<126?2:4);hd[0]=0x82;if(n<126)hd[1]=128|n;else{hd[1]=128|126;hd.writeUInt16BE(n,2);}const pl=Buffer.from(d);for(let i=0;i<n;i++)pl[i]^=m[i&3];return Buffer.concat([hd,m,pl]);};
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
      send(3004,{}); await wait(200);
      send(10060,{}); await wait(120);
      t('D3 10060 trả free_day_num > 0',last(10060).free_day_num>0);
      send(10061,{type:1}); await wait(150);
      t('D3 10061 đánh nhanh nhận thưởng ok',last(10061).result===0&&last(10061).item_list_1.length>0);
      sock.end(); done();
    })();
  });
  req.on('error',e=>{t('WS: '+e.message,false);done();});
  req.end();
},1400);
