// Test Đợt 0 (L1-L5): kiểm clientpatch L1, iconfix L2, chest 4331 L4, gói 3017 L5 qua server thật
const {spawn}=require('child_process'),http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path');
const P=require('./packets.json'),CP=require('./clientpatch'),IF=require('./iconfix');
const D=__dirname,WEB=path.join(D,'web'),SAVE=path.join(D,'save.json'),PORT=30019;
const bak=fs.existsSync(SAVE)?fs.readFileSync(SAVE):null;
const INT={int8:1,uint8:1,int16:2,uint16:2,int32:4,uint32:4,int64:8,uint64:8,number:8};
const prim=(t,v)=>{if(t==='string'){const s=Buffer.from(String(v??'')),h=Buffer.alloc(2);h.writeUInt16BE(s.length);return Buffer.concat([h,s]);}const b=Buffer.alloc(INT[t]);v=Number(v)||0;if(t==='number')b.writeDoubleBE(v);else if(INT[t]===8)b.writeBigInt64BE(BigInt(Math.trunc(v)));else if(t[0]==='u')b.writeUIntBE(v>>>0,0,INT[t]);else b.writeIntBE(v,0,INT[t]);return b;};
const enc=(defs,o,out=[])=>{for(const [n,t,s] of Object.values(defs||[])){const v=o?.[n];if(t==='array'){const a=v||[];out.push(a.length<255?prim('uint8',a.length):Buffer.concat([prim('uint8',255),prim('int16',a.length)]));for(const x of a)(INT[s]||s==='string')?out.push(prim(s,x)):enc(P[s],x,out);}else if(INT[t]||t==='string')out.push(prim(t,v));else enc(P[t],v,out);}return out;};
const dec=(defs,c)=>{const o={};const one=t=>{if(t==='string'){const n=c.b.readUInt16BE(c.i);c.i+=2+n;return c.b.toString('utf8',c.i-n,c.i);}if(!INT[t])return dec(P[t],c);const n=INT[t],i=c.i;c.i+=n;return t==='number'?c.b.readDoubleBE(i):n===8?Number(c.b.readBigInt64BE(i)):t[0]==='u'?c.b.readUIntBE(i,n):c.b.readIntBE(i,n);};for(const [n,t,s] of Object.values(defs||[])){if(t==='array'){let l=one('uint8');if(l===255)l=one('int16');o[n]=Array.from({length:l},()=>one(s));}else o[n]=one(t);}return o;};
const pkt=(op,o)=>{const b=Buffer.concat(enc(P[op].c,o)),h=Buffer.alloc(7);h.writeUInt32BE(7+b.length);h.writeUInt16BE(op,4);return Buffer.concat([h,b]);};
const mask=d=>{const n=d.length,m=Buffer.from([1,2,3,4]),hd=Buffer.alloc(n<126?2:4);hd[0]=0x82;if(n<126)hd[1]=128|n;else{hd[1]=128|126;hd.writeUInt16BE(n,2);}const pl=Buffer.from(d);for(let i=0;i<n;i++)pl[i]^=m[i&3];return Buffer.concat([hd,m,pl]);};

let ok=true; const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};
// L1: clientpatch
const mainFile=fs.readdirSync(path.join(WEB,'js')).find(x=>/^main\.min.*\.js$/.test(x));
const cp=CP(fs.readFileSync(path.join(WEB,'js',mainFile),'utf8'));
t('L1: clientpatch vá đủ '+cp.n+'/'+cp.total+' chỗ (gồm TopResourcePanel power)',cp.n===cp.total&&cp.d.includes('getTotalShareLevPower()>0'));
// L2: iconfix
['22101','22102','22103','22104','10050','10051','43002','75015'].forEach(id=>{
  const r=IF.resolve('/resource/assets/icon/item/'+id+'_deadbeef.png',WEB);
  t('L2: icon item '+id+' có file thay',!!(r&&r.file&&fs.existsSync(r.file)));
});
t('L3: gameui jpg thiếu trả PNG 1x1',!!(IF.resolve('/resource/assets/gameui/9_hero/hero_origin/bg_hero_origin_002_44b55cae.jpg',WEB)||{}).buf);

const srv=spawn(process.execPath,['server.js'],{cwd:D,env:{...process.env,PORT}});
const finish=()=>{srv.kill('SIGKILL');if(bak)fs.writeFileSync(SAVE,bak);console.log(ok?'TẤT CẢ ĐẠT':'CÓ LỖI');process.exit(ok?0:1);};
setTimeout(()=>{
  // HTTP /log -> 204
  http.get('http://127.0.0.1:'+PORT+'/log',res=>{
    t('L3: /log trả 204 (không 404)',res.statusCode===204);
    const req=http.request({host:'127.0.0.1',port:PORT,headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':crypto.randomBytes(16).toString('base64')}});
    req.on('upgrade',(res,sock)=>{
      let buf=Buffer.alloc(0),data=Buffer.alloc(0);const got=[];
      sock.on('data',d=>{
        buf=Buffer.concat([buf,d]);
        for(;;){if(buf.length<2)return;let n=buf[1]&127,i=2;if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);i=4;}if(buf.length<i+n)return;const pl=buf.subarray(i,i+n);buf=buf.subarray(i+n);data=Buffer.concat([data,pl]);
          while(data.length>=7&&data.length>=data.readUInt32BE(0)){const l=data.readUInt32BE(0),op=data.readUInt16BE(4),body=data.subarray(7,l);data=data.subarray(l);got.push({op,d:dec(P[op].s,{b:body,i:0})});}}
      });
      sock.write(mask(pkt(3017,{lang:'vi'})));
      sock.write(mask(pkt(4331,{})));
      setTimeout(()=>{
        const r3017=got.find(x=>x.op===3017);
        t('L5: gói 3017 trả result=0 lang=vi',!!(r3017&&r3017.d.result===0&&r3017.d.lang==='vi'));
        const r4331=got.find(x=>x.op===4331);
        const types=(r4331&&r4331.d.chest_type_list||[]).map(x=>x.chest_type);
        t('L4: gói 4331 không còn chest type 3,4 ('+types.join(',')+')',types.length>0&&!types.includes(3)&&!types.includes(4));
        sock.end();finish();
      },400);
    });
    req.on('error',e=>{t('WS connect: '+e.message,false);finish();});
    req.end();
  }).on('error',e=>{t('HTTP /log: '+e.message,false);finish();});
},2500);
