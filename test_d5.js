// Test Đợt 5 (N1-N6, E6, C4a-b, C6a-b) qua server thật (save tạm)
const {spawn}=require('child_process'),http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),os=require('os');
const P=require('./packets.json');
const D=__dirname,TMP=path.join(os.tmpdir(),'ttg_d5_'+Date.now()+'.json'),PORT=30025;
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
    (async()=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      send(3004,{}); await wait(200);
      // N1
      send(4672,{}); await wait(100);
      t('N1 4672 danh sách châu báu Trainer',last(4672).data_list.length>=3);
      send(4673,{type:1}); await wait(100);
      t('N1 4673 nâng cấp châu báu ok',last(4673).result===0&&last(4673).trainer_treasure.lev>=2);
      // N2 / N3 / E6 / N4 / N5 / N6
      send(10020,{}); await wait(80); t('N2 10020 thông tin tháp',last(10020).sweep_num>0);
      send(10021,{}); await wait(80); t('N2 10021 quét tháp ok',last(10021).result===0);
      send(10030,{}); await wait(80); t('N3/E6 10030 thông tin Gym/Đạo quán',!!last(10030));
      send(10040,{}); await wait(80); t('N3 10040 Tứ Thiên Vương ok',!!last(10040));
      send(10053,{}); await wait(80); t('N4 10053 Phó bản hằng ngày',last(10053).daily_type_list.length>=4);
      send(10051,{dun_type:1}); await wait(80); t('N4 10051 quét phó bản ngày ok',last(10051).result===0);
      send(10070,{}); await wait(80); t('N5 10070 Rừng Sương Mù ok',!!last(10070));
      send(10111,{}); await wait(80); t('N5 10111 Địa lao ok',last(10111).result===0);
      send(10151,{}); await wait(80); t('N5 10151 Hang cuối ok',last(10151).result===0);
      send(10221,{}); await wait(80); t('N6 10221 Thí Luyện Thần Thánh ok',last(10221).result===0);
      // C4/C6
      send(9741,{uid:1}); await wait(80); t('C6a 9741 Túi Phúc Bingo 16 ô',last(9741).bingo_nums_list.length===16);
      send(9742,{uid:1,draw_type:2}); await wait(80); t('C6a 9742 mở Bingo 5 lần ok',last(9742).result===0&&last(9742).normal_reward_list.length===5);
      send(9901,{uid:1}); await wait(80); t('C4b 9901 Tầm Bảo ok',last(9901).result===0);
      send(9902,{uid:1,type:2}); await wait(80); t('C4b 9902 mở Tầm Bảo x10 ok',last(9902).result===0&&last(9902).fix_reward.length===10);
      sock.end(); done();
    })();
  });
  req.on('error',e=>{t('WS: '+e.message,false);done();});
  req.end();
},1400);
