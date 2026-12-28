// Test Đợt 6 (B10, C5, E3, E4, E5): test stone 5040/5041, weekly, /admin API, save.js, ANDROID-CHAY.sh
const {spawn}=require('child_process'),http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),os=require('os');
const P=require('./packets.json');
const D=__dirname,TMP=path.join(os.tmpdir(),'ttg_d6_'+Date.now()+'.json'),PORT=30026;
let ok=true; const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};

// C5 weekly
const W=require('./weekly'),B=require('./battle');
const wt=W.teamForWeek(B,[],10);
t('C5 weekly tạo đội địch 6 con',wt.team.length===6&&wt.week===10);
// E5 ANDROID-CHAY.sh
t('E5 có file ANDROID-CHAY.sh',fs.existsSync(path.join(D,'ANDROID-CHAY.sh')));

const PASS='thu-admin-d6',AH={authorization:'Basic '+Buffer.from('admin:'+PASS).toString('base64')}; // /admin luôn cần mật khẩu (VPS1)
const srv=spawn(process.execPath,['server.js'],{cwd:D,env:{...process.env,PORT,TTG_SAVE:TMP,ADMIN_PASS:PASS}});
const done=()=>{srv.kill('SIGKILL');try{fs.rmSync(TMP,{force:true});}catch{}console.log(ok?'TẤT CẢ ĐẠT':'CÓ LỖI');process.exit(ok?0:1);};
const getJson=u=>new Promise((res,rej)=>http.get('http://127.0.0.1:'+PORT+u,{headers:AH},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res({st:r.statusCode,body:d}));}).on('error',rej));
const postJson=(u,b)=>new Promise((res,rej)=>{const pl=JSON.stringify(b),rq=http.request({host:'127.0.0.1',port:PORT,path:u,method:'POST',headers:{...AH,'content-type':'application/json','content-length':Buffer.byteLength(pl)}},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res({st:r.statusCode,body:JSON.parse(d||'{}')}));});rq.on('error',rej);rq.write(pl);rq.end();});

const INT={int8:1,uint8:1,int16:2,uint16:2,int32:4,uint32:4,int64:8,uint64:8,number:8};
const prim=(t,v)=>{if(t==='string'){const s=Buffer.from(String(v??'')),h=Buffer.alloc(2);h.writeUInt16BE(s.length);return Buffer.concat([h,s]);}const b=Buffer.alloc(INT[t]);v=Number(v)||0;if(t==='number')b.writeDoubleBE(v);else if(INT[t]===8)b.writeBigInt64BE(BigInt(Math.trunc(v)));else if(t[0]==='u')b.writeUIntBE(v>>>0,0,INT[t]);else b.writeIntBE(v,0,INT[t]);return b;};
const enc=(defs,o,out=[])=>{for(const [n,t,s] of Object.values(defs||[])){const v=o?.[n];if(t==='array'){const a=v||[];out.push(a.length<255?prim('uint8',a.length):Buffer.concat([prim('uint8',255),prim('int16',a.length)]));for(const x of a)(INT[s]||s==='string')?out.push(prim(s,x)):enc(P[s],x,out);}else if(INT[t]||t==='string')out.push(prim(t,v));else enc(P[t],v,out);}return out;};
const dec=(defs,c)=>{const o={};const one=t=>{if(t==='string'){const n=c.b.readUInt16BE(c.i);c.i+=2+n;return c.b.toString('utf8',c.i-n,c.i);}if(!INT[t])return dec(P[t],c);const n=INT[t],i=c.i;c.i+=n;return t==='number'?c.b.readDoubleBE(i):n===8?Number(c.b.readBigInt64BE(i)):t[0]==='u'?c.b.readUIntBE(i,n):c.b.readIntBE(i,n);};for(const [n,t,s] of Object.values(defs||[])){if(t==='array'){let l=one('uint8');if(l===255)l=one('int16');o[n]=Array.from({length:l},()=>one(s));}else o[n]=one(t);}return o;};
const pkt=(op,o)=>{const b=Buffer.concat(enc(P[op].c,o)),h=Buffer.alloc(7);h.writeUInt32BE(7+b.length);h.writeUInt16BE(op,4);return Buffer.concat([h,b]);};
const mask=d=>{const n=d.length,m=Buffer.from([1,2,3,4]),hd=Buffer.alloc(n<126?2:4);hd[0]=0x82;if(n<126)hd[1]=128|n;else{hd[1]=128|126;hd.writeUInt16BE(n,2);}const pl=Buffer.from(d);for(let i=0;i<n;i++)pl[i]^=m[i&3];return Buffer.concat([hd,m,pl]);};

setTimeout(async()=>{
  try {
    const a1=await getJson('/admin'); t('E3 GET /admin -> 200 HTML',a1.st===200&&a1.body.includes('Quản lý Mod'));
    const a2=await getJson('/admin/state'); t('E3 GET /admin/state ok',a2.st===200&&JSON.parse(a2.body).ok);
    const a3=await postJson('/admin/giftcode',{code:'TANTHU'}); t('E3/E1 POST /admin/giftcode TANTHU ok',a3.st===200&&a3.body.ok);
    const a4=await postJson('/admin/give',{id:2,num:100}); t('E3 POST /admin/give ok',a4.st===200&&a4.body.ok);
    // B10 WS
    await new Promise(res=>{
      const req=http.request({host:'127.0.0.1',port:PORT,headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':crypto.randomBytes(16).toString('base64')}});
      req.on('upgrade',(rs,sock)=>{
        let buf=Buffer.alloc(0),data=Buffer.alloc(0);const got=[];
        const send=(op,o)=>sock.write(mask(pkt(op,o)));
        sock.on('data',d=>{buf=Buffer.concat([buf,d]);for(;;){if(buf.length<2)return;let n=buf[1]&127,i=2;if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);i=4;}if(buf.length<i+n)return;const pl=buf.subarray(i,i+n);buf=buf.subarray(i+n);data=Buffer.concat([data,pl]);while(data.length>=7&&data.length>=data.readUInt32BE(0)){const l=data.readUInt32BE(0),op=data.readUInt16BE(4),body=data.subarray(7,l);data=data.subarray(l);got.push({op,d:dec(P[op].s,{b:body,i:0})});}}});
        const last=op=>{for(let i=got.length-1;i>=0;i--)if(got[i].op===op)return got[i].d;};
        setTimeout(()=>{
          send(5040,{hero_uid:1});
          setTimeout(()=>{
            t('B10 5040 kích hoạt thạch bản ok',last(5040)&&last(5040).result===0);
            send(5041,{hero_uid:1});
            setTimeout(()=>{
              t('B10 5041 nâng bậc thạch bản ok',last(5041)&&last(5041).result===0);
              sock.end(); res();
            },150);
          },150);
        },100);
      });
      req.end();
    });
  } catch(e){ t('Exception: '+e.message,false); }
  done();
},1400);
