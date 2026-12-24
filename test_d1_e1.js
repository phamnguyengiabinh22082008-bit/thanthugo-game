// Test Đợt 1 (A3, C3, C1a, C1b, C2a, C2b, E1): test unit + gửi gói thật qua server.js (save tạm)
const {spawn}=require('child_process'),http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),os=require('os');
const P=require('./packets.json');
const D=__dirname,TMP=path.join(os.tmpdir(),'ttg_d1_'+Date.now()+'.json'),PORT=30021;
const INT={int8:1,uint8:1,int16:2,uint16:2,int32:4,uint32:4,int64:8,uint64:8,number:8};
const prim=(t,v)=>{if(t==='string'){const s=Buffer.from(String(v??'')),h=Buffer.alloc(2);h.writeUInt16BE(s.length);return Buffer.concat([h,s]);}const b=Buffer.alloc(INT[t]);v=Number(v)||0;if(t==='number')b.writeDoubleBE(v);else if(INT[t]===8)b.writeBigInt64BE(BigInt(Math.trunc(v)));else if(t[0]==='u')b.writeUIntBE(v>>>0,0,INT[t]);else b.writeIntBE(v,0,INT[t]);return b;};
const enc=(defs,o,out=[])=>{for(const [n,t,s] of Object.values(defs||[])){const v=o?.[n];if(t==='array'){const a=v||[];out.push(a.length<255?prim('uint8',a.length):Buffer.concat([prim('uint8',255),prim('int16',a.length)]));for(const x of a)(INT[s]||s==='string')?out.push(prim(s,x)):enc(P[s],x,out);}else if(INT[t]||t==='string')out.push(prim(t,v));else enc(P[t],v,out);}return out;};
const dec=(defs,c)=>{const o={};const one=t=>{if(t==='string'){const n=c.b.readUInt16BE(c.i);c.i+=2+n;return c.b.toString('utf8',c.i-n,c.i);}if(!INT[t])return dec(P[t],c);const n=INT[t],i=c.i;c.i+=n;return t==='number'?c.b.readDoubleBE(i):n===8?Number(c.b.readBigInt64BE(i)):t[0]==='u'?c.b.readUIntBE(i,n):c.b.readIntBE(i,n);};for(const [n,t,s] of Object.values(defs||[])){if(t==='array'){let l=one('uint8');if(l===255)l=one('int16');o[n]=Array.from({length:l},()=>one(s));}else o[n]=one(t);}return o;};
const pkt=(op,o)=>{const b=Buffer.concat(enc(P[op].c,o)),h=Buffer.alloc(7);h.writeUInt32BE(7+b.length);h.writeUInt16BE(op,4);return Buffer.concat([h,b]);};
const mask=d=>{const n=d.length,m=Buffer.from([1,2,3,4]),hd=Buffer.alloc(n<126?2:4);hd[0]=0x82;if(n<126)hd[1]=128|n;else{hd[1]=128|126;hd.writeUInt16BE(n,2);}const pl=Buffer.from(d);for(let i=0;i<n;i++)pl[i]^=m[i&3];return Buffer.concat([hd,m,pl]);};

let ok=true; const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};

// Unit test A3 bag.js
const BAGM=require('./bag'),bag={},role={attr_list:[{key:1,value:1000},{key:2,value:50}]};
const B=BAGM.make({bag,role});
B.giveItems([[10006,5],[1,500]]);
t('A3 giveItems cộng xu và item',B.count(1)===1500&&B.count(10006)===5);
t('A3 takeItems chặn khi thiếu',!B.takeItems([[10006,9]]).ok&&B.count(10006)===5);
t('A3 takeItems trừ đúng',B.takeItems([[10006,3],[1,500]]).ok&&B.count(10006)===2&&B.count(1)===1000);

// Unit test E1 giftcode
const TK=require('./tasks').make({BAG:B});
t('E1 giftcode TANTHU hợp lệ',TK.redeemGiftcode('tanthu').ok);
t('E1 giftcode TANTHU chặn dùng lần 2',!TK.redeemGiftcode('TANTHU').ok);

// Net test qua server.js (save tạm)
const srv=spawn(process.execPath,['server.js'],{cwd:D,env:{...process.env,PORT,TTG_SAVE:TMP}});
const done=()=>{srv.kill('SIGKILL');try{fs.rmSync(TMP,{force:true});}catch{}console.log(ok?'TẤT CẢ ĐẠT':'CÓ LỖI');process.exit(ok?0:1);};
setTimeout(()=>{
  const req=http.request({host:'127.0.0.1',port:PORT,headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':crypto.randomBytes(16).toString('base64')}});
  req.on('upgrade',(res,sock)=>{
    let buf=Buffer.alloc(0),data=Buffer.alloc(0);const got=[];
    const send=(op,o)=>sock.write(mask(pkt(op,o)));
    sock.on('data',d=>{
      buf=Buffer.concat([buf,d]);
      for(;;){if(buf.length<2)return;let n=buf[1]&127,i=2;if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);i=4;}else if(n===127){if(buf.length<10)return;n=Number(buf.readBigUInt64BE(2));i=10;}if(buf.length<i+n)return;const pl=buf.subarray(i,i+n);buf=buf.subarray(i+n);data=Buffer.concat([data,pl]);
        while(data.length>=7&&data.length>=data.readUInt32BE(0)){const l=data.readUInt32BE(0),op=data.readUInt16BE(4),body=data.subarray(7,l);data=data.subarray(l);got.push({op,d:dec(P[op].s,{b:body,i:0})});}}
    });
    const last=op=>{for(let i=got.length-1;i>=0;i--)if(got[i].op===op)return got[i].d;};
    (async()=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      send(3004,{}); await wait(200);
      const r3004=last(3004), vipAttr=(r3004.role.attr_list||[]).find(a=>a.key===6);
      t('C3 role có VIP exp (key 6 >= 202500 -> V15)',!!(vipAttr&&vipAttr.value>=202500));
      send(4341,{}); await wait(120);
      t('C3 4341 trả vip_draw_gift_list',Array.isArray(last(4341).vip_draw_gift_list));
      send(4342,{vip_lev:1}); await wait(120);
      t('C3 4342 nhận quà VIP 1 ok',last(4342).result===0);
      send(4342,{vip_lev:1}); await wait(120);
      t('C3 4342 chặn nhận lại VIP 1',last(4342).result===3);
      send(4027,{item_list:[{id:29,num:1}]}); await wait(120);
      t('C3 4027 bán đồ ok',last(4027).result===0);
      // C1a/C1b gacha
      send(4332,{chest_type:1,type:1,num_type:2}); await wait(200);
      const r4332=last(4332);
      t('C1a 4332 rút x10 trả 10 pet',r4332&&r4332.result===0&&r4332.item_list.length===10);
      send(4334,{chest_type:2,race:1}); await wait(120);
      t('C1a 4334 chọn wish list ok',last(4334).result===0);
      // C2a/C2b afk/sweep
      send(10003,{}); await wait(120);
      const r10003=last(10003);
      t('C2b 10003 trả remain_sweep_num > 0',r10003&&r10003.afk_type_list[0].remain_sweep_num>0);
      send(10006,{}); await wait(150);
      const r10006=last(10006);
      t('C2b 10006 nhận thưởng treo máy',r10006&&r10006.item_list_1.length>0);
      send(10008,{dun_id:100101}); await wait(150);
      t('C2b 10008 quét ải ok',last(10008).result===0);
      // E1 sign/daily/online/mission
      send(4301,{}); await wait(120);
      t('E1 4301 thông tin điểm danh',last(4301).nth_day>=1);
      send(4302,{}); await wait(120);
      t('E1 4302 điểm danh ngày 1 ok',last(4302).result===0);
      send(4302,{}); await wait(120);
      t('E1 4302 chặn điểm danh lần 2 cùng ngày',last(4302).result===1);
      send(4361,{}); await wait(120);
      t('E1 4361 danh sách nhiệm vụ ngày',last(4361).daily_task_list.length>0);
      send(6020,{}); await wait(120);
      t('E1 6020 quà online',last(6020).reward_items.length>0);
      send(6030,{}); await wait(120);
      const mInfo=last(6030);
      t('E1 6030 nhiệm vụ phiêu lưu',mInfo.task_list.length>=3);
      send(6031,{id:mInfo.task_list[0].id,uid_list:[1]}); await wait(120);
      t('E1 6031 bắt đầu nhiệm vụ phiêu lưu',last(6031).result===0);
      send(6034,{id:mInfo.task_list[0].id,type:1}); await wait(120);
      t('E1 6034 tăng tốc nhiệm vụ',last(6034).result===0);
      send(6032,{id:mInfo.task_list[0].id}); await wait(120);
      t('E1 6032 nhận thưởng nhiệm vụ',last(6032).result===0);
      sock.end(); done();
    })();
  });
  req.on('error',e=>{t('WS: '+e.message,false);done();});
  req.end();
},1400);
