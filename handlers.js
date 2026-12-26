const now=()=>Math.floor(Date.now()/1000);
const info={server_id:1,server_name:'Offline',name:'Offline',status:1};
const role={role_id:1,role_icon:{face_id:1,frame_id:0},name:'Binh',srv_id:1,power:9999999,vip_lev:15,lev:100,attr_list:[{key:1,value:999999999},{key:2,value:999999999},{key:4,value:100},{key:5,value:0}],token_list:[]};
const heroes=require('./heroes.json').map(([id,card,attr],i)=>({uid:i+1,hero_id:id,lev:100,real_lev:100,card_id:card,attr}));
const B=require('./battle'),G=require('./growth'),SAVE=require('./save');
const EVO=require('./evo');EVO.install(G,role);   // B2: tiến hóa E1→E3 (nối chuỗi thẻ, hệ số chỉ số theo bậc, trần cấp theo thẻ): xem evo.js, evo.json
const LV=require('./level');LV.install(G,EVO);   // B0/B2a: trần cấp 500 + bảng chi phí hero_upgrade_json
// ===== Giai đoạn 2: đội hình + ải vô hạn =====
const LIST=B.TB.list1, firstDun=LIST[0], nextOf={}; LIST.forEach((d,i)=>nextOf[d]=LIST[i+1]||null);
let lastBattle={id:0,dun:0,win:false};
let curDun=firstDun, stage=+process.env.TTG_STAGE||1, enemy=null, lineup=heroes.filter(h=>h.attr.length).slice(0,6).map((h,i)=>({uid:h.uid,pos:i+1}));
const camp=()=>({lineup_type:0,camp_group_list:[{group:1,hero_list:lineup,trainer_treasure:{},suit_camp:{}}]});
function myTeam(){return lineup.map(l=>{const h=heroOf(l.uid);if(!h)return null;const a={};h.attr.forEach(x=>a[x.key]=x.value);
  if(!a[1]){a[1]=200000;a[2]=30000;a[3]=12000;a[35]=30000;a[36]=12000;}return {card:h.card_id,pos:l.pos,attr:a};}).filter(Boolean);}
const afkInfo=()=>({g_dun_id:curDun,afk_type_list:[1,2,3].map(t=>({dun_type:t,remain_sweep_num:0,cur_dun_id:t===1?curDun:B.TB.first[t],can_draw_dun_chest_list:[],next_chest_dun_id:0}))});
// Chỉ số gốc + Lực chiến (attr 34) + tốc độ (attr 24): xem growth.js
heroes.forEach(G.init);
const BASE_N=heroes.length;   // pet gốc (uid 1..BASE_N); pet rút được có uid sau đó
const del=new Set(),bag={},SHOP=require('./shop_tables.json');
const BRM=require('./berry'),OBM=require('./orb');let BR,OB;   // trái cây (6.3): xem berry.js
const _delAdd=del.add.bind(del);del.add=u=>{_delAdd(u);if(BR)BR.onHeroGone(u);if(OB)OB.onHeroGone(u);if(POT)POT.onHeroGone(u);return del;};
const live=()=>heroes.filter(h=>!del.has(h.uid)),heroOf=u=>{const h=heroes[u-1];return h&&!del.has(h.uid)?h:null;};
// ===== Hộp rút / gacha (gói 4331, 4332, 4333) =====
// Client: loại phần thưởng 2 = pet, id = card_id. Cấu hình hộp nằm ở client nên server tự định: rút MIỄN PHÍ, ra pet Lv.1 ở thẻ thấp.
const CHESTS=[1,2,5],chestScore={},chestReward={},chestWish={};
let GC={chests:{},scoreReward:[],vipGift:[]};try{GC=require('./gacha.json');}catch(e){console.log('gacha.json lỗi, dùng mặc định:',e.message);}   // tỉ lệ, giá, quà điểm: sửa trong gacha.json
const ODDS=new Proxy({},{get:(_,t)=>(GC.chests[t]||GC.chests[1]||{}).odds||[70,25,5]});   // % ra thẻ bậc 0,1,2,3 trong chuỗi tiến hóa
const cfgOf=t=>GC.chests[t]||GC.chests[1]||{};
const BAGM=require('./bag'),BXM=require('./bag_ext'),GCM=require('./gacha_ext'),AFKM=require('./afk'),TKM=require('./tasks');let BAG,BX,GCX,AFK,TK;
BAG=BAGM.make({bag,role,getBR:()=>BR,getOB:()=>OB,isBerry:BRM.isBerry,isOrb:OBM.isOrb});
function giveItems(list,send){return BAG.giveItems(list,send);}
const okHero=new Set(B.TB.okcards.map(c=>B.TB.cards[c][0]));                              // chỉ pet có đủ hình (tránh ô tím)
const POOL=heroes.slice(0,BASE_N).filter(h=>h.ref&&G.chainOf(h).length>1&&okHero.has(h.hero_id));
function drawPet(type){
  const odds=ODDS[type]||ODDS[1];let r=Math.random()*100,pos=0;
  for(let i=0;i<odds.length;i++){pos=i;if((r-=odds[i])<0)break;}
  const tpl=POOL[Math.floor(Math.random()*POOL.length)],ch=G.chainOf(tpl);
  const h=G.spawn(tpl,heroes.length+1,1,ch[Math.min(pos,ch.length-1)]);heroes.push(h);return h;}
const chestList=()=>({chest_type_list:CHESTS.map(t=>({chest_type:t,next_free_time:-1,free_remain_num:0,remain_num:0,score:chestScore[t]||0,reward_score:chestReward[t]||0,start_time:0,end_time:0,career:0})),wish_list:CHESTS.map(t=>({chest_type:t,need_num:0,cur_num:0,race:chestWish[t]||0})),score_new:0,score_box:{cost_score:0,item_id:0,desc:''}});
const coinPush=()=>({attr_list:role.attr_list.map(a=>({key:a.key,value:a.value}))});
BR=BRM.make({bag,role,heroOf,G});
const BRAM=require('./bracelet');let BRA;   // vòng tay (B4): xem bracelet.js
const POTM=require('./potential');let POT;   // tiềm lực (B5): xem potential.js
const SRM=require('./star');let lineupRef=null;   // sao/mảnh/hộp pet (B1): xem star.js
OB=OBM.make({bag,role,heroOf,G,heroes:()=>heroes});   // ngọc (B3): xem orb.js
heroes.forEach(OB.ready);{const _hp=heroes.push.bind(heroes);heroes.push=(...a)=>{a.forEach(OB.ready);return _hp(...a);};}

// ===== Nạp tiến trình đã lưu (save.js) =====
const sv=SAVE.read();
if(sv&&sv.v===1){
  const tplOf=id=>heroes.slice(0,BASE_N).find(h=>h.hero_id===id&&h.ref);
  if((sv.demote||0)!==G.DEMOTE)console.log('TTG_DEMOTE khác lần trước -> bỏ qua dữ liệu pet đã lưu (xóa save.json nếu muốn chơi lại từ đầu)');
  else{(sv.extra||[]).forEach(id=>{const t=tplOf(id);if(t)heroes.push(G.spawn(t,heroes.length+1,1,t.card_id));else heroes.push({uid:heroes.length+1,hero_id:id,lev:1,real_lev:1,card_id:0,attr:[]});});
    (sv.heroes||[]).forEach(([lev,card,lock],i)=>{const h=heroes[i];if(!h||!h.ref)return;h.lev=h.real_lev=lev;h.card_id=card;if(lock)h.lock=lock;G.recalc(h);});
    (sv.del||[]).forEach(u=>del.add(u));Object.assign(chestScore,sv.chest||{});Object.assign(chestReward,sv.chestReward||{});Object.assign(chestWish,sv.chestWish||{});}
  (sv.role||[]).forEach(([k,v])=>{const a=BAG.ensureAttr(k);if(a)a.value=v;if(k===4)role.lev=v;});
  if(!process.env.TTG_STAGE&&sv.stage>0)stage=sv.stage;
  if(LIST.includes(sv.curDun))curDun=sv.curDun;
  const ln=(sv.lineup||[]).filter(l=>heroOf(l.uid));if(ln.length)lineup=ln;
  Object.assign(bag,sv.bag||{});
  if(sv.berry){BR.load(sv.berry);}
  if(sv.orb){OB.load(sv.orb);}
  console.log('Đã nạp save.json: ải',stage,'| xu',role.attr_list[0].value,'| pet đã mất',del.size);
}

if(!(sv&&sv.v===1&&sv.orb))OB.start();   // lần đầu (chưa có ngọc trong save): tặng ngọc theo orb.json
if(!(sv&&sv.v===1&&sv.berry))BR.start();   // lần đầu (chưa có trái cây trong save): tặng trái cây + vật phẩm theo berry.json
const SR=SRM.make({bag,role:Object.assign(role,{lev:role.lev}),heroOf,del,heroes,BASE_N,POOL,G,giveItems,lineup:()=>lineup,setLineup:l=>{lineup=l;},camp});
if(sv&&sv.star)SR.load(sv.star);else SR.start();SR.applyAll();
POT=POTM.make({bag,role,heroOf,G,heroes:()=>heroes,lineup:()=>lineup,starOf:h=>SR.starOf(h)});   // B5
heroes.forEach(POT.ready);{const _hp2=heroes.push.bind(heroes);heroes.push=(...a)=>{a.forEach(POT.ready);return _hp2(...a);};}
if(sv&&sv.potential)POT.load(sv.potential);else POT.start();
const A4=require('./battle_data');A4.add('berry',h=>BR.battleData(h));A4.add('orb',h=>OB.battleData(h));A4.add('potential',h=>POT.battleData(h));A4.install(B,{lineup:()=>lineup,heroOf});   // A4: gom hiệu ứng quả/ngọc/tiềm lực -> trận (battle_data.js); module sau chỉ thêm A4.add('tên',h=>...)
const SHM=require('./soul_heart'),WPM=require('./weapon'),GEM=require('./god_eqm');
const SH=SHM.make({bag,heroOf,G,heroes:()=>heroes});heroes.forEach(SH.ready);{const _hp3=heroes.push.bind(heroes);heroes.push=(...a)=>{a.forEach(SH.ready);return _hp3(...a);};}if(sv&&sv.soulHeart)SH.load(sv.soulHeart);else SH.start();A4.add('soul_heart',h=>SH.battleData(h));   // B3e/B3f
const WP=WPM.make({BAG,heroOf,G,heroes:()=>heroes});if(sv&&sv.weapon)WP.load(sv.weapon);else WP.start();   // B4a
const GE=GEM.make({BAG,bag,heroOf,G,heroes:()=>heroes});if(sv&&sv.godEqm)GE.load(sv.godEqm);else GE.start();A4.add('god_eqm',h=>GE.battleData(h));   // B4c/B12
const AGM=require('./adv_god'),ORM=require('./origin'),FSM=require('./fashion');
const AG=AGM.make({BAG,heroOf,G,heroes:()=>heroes});heroes.forEach(AG.ready);{const _hp4=heroes.push.bind(heroes);heroes.push=(...a)=>{a.forEach(AG.ready);return _hp4(...a);};}if(sv&&sv.advGod)AG.load(sv.advGod);else AG.start();A4.add('adv_god',h=>AG.battleData(h));   // B7a-c
const OR=ORM.make({heroOf,G,heroes:()=>heroes});heroes.forEach(OR.ready);if(sv&&sv.origin)OR.load(sv.origin);A4.add('origin',h=>OR.battleData(h));   // B8a-c
const FS=FSM.make({G,heroes:()=>heroes});if(sv&&sv.fashion)FS.load(sv.fashion);   // B9/B11
const TTM=require('./trainer_treasure'),PVEM=require('./pve'),EVM=require('./events'),SHOPM=require('./shop_auction');
const TT=TTM.make({G,heroes:()=>heroes,role});if(sv&&sv.trainerTreasure)TT.load(sv.trainerTreasure);   // N1
let PVE=null;   // Khởi tạo sau PVP & GLD để có bot BXH & tên Clan
const SHPA=SHOPM.make({role,BAG,OB,OBM,bag});if(sv&&sv.shopAuction)SHPA.load(sv.shopAuction);   // Cửa hàng thật (4250-4253) + Đấu giá (4281-4286)
const EV=EVM.make({BAG});if(sv&&sv.events)EV.load(sv.events);   // C4a/C4b/C6a/C6b
const STM=require('./stone'),STN=STM.make({heroOf,G,heroes:()=>heroes});heroes.forEach(STN.ready);if(sv&&sv.stone)STN.load(sv.stone);   // B10
BRA=BRAM.make({bag,role,heroOf,G,heroes:()=>heroes});if(sv&&sv.bracelet)BRA.load(sv.bracelet);else BRA.start();   // B4
if(sv&&sv.bagMeta)BAG.load(sv.bagMeta);else BAG.start();   // A3
BX=BXM.make({BAG,role});if(sv&&sv.vip)BX.load(sv.vip);else BX.start();   // C3
GCX=GCM.make({BAG,role,heroes,POOL,okHero,G,chestScore,chestReward,chestWish,CHESTS,gc:GC});   // C1a/C1b
AFK=AFKM.make({BAG,B,getStage:()=>stage,getCurDun:()=>curDun,setCurDun:d=>{curDun=d;},getLastBattle:()=>lastBattle,getVipLev:()=>BX.vipLevNow()});if(sv&&sv.afk)AFK.load(sv.afk);   // C2a/C2b
const QKM=require('./quick_afk');TK=TKM.make({BAG});if(sv&&sv.tasks)TK.load(sv.tasks);   // E1
const PVPM=require('./pvp_bots'),GLDM=require('./guild');let GLD=null;
const PVP=PVPM.make({role,heroes,live,lineup:()=>lineup,heroOf,myTeam,B,BAG,G,getCurDun:()=>curDun,getGuildName:()=>GLD?GLD.myGuildName():''});if(sv&&sv.pvp)PVP.load(sv.pvp);
GLD=GLDM.make({role,B,BAG,myTeam,PVP});if(sv&&sv.guild)GLD.load(sv.guild);
const QK=QKM.make({role,BAG,AFK,PVP,getCurDun:()=>curDun});if(sv&&sv.quick)QK.load(sv.quick);   // D3: chiến đấu nhanh 10060-10064
PVE=PVEM.make({role,BAG,B,myTeam,lineup:()=>lineup,heroOf,heroes:()=>heroes,PVP,getStage:()=>stage,getCurDun:()=>curDun,getGuildName:()=>GLD?GLD.myGuildName():''});if(sv&&sv.pve)PVE.load(sv.pve);   // Fix16: Full PVE Phó Bản chuẩn config
const SPM=require('./social_profile'),RBM=require('./reborn_modes'),SUM=require('./social_util'),PMM=require('./park_meet'),CIM=require('./cross_islands'),CEM=require('./cross_endgame');
const SP=SPM.make({role,heroes,live,heroOf,lineup:()=>lineup,BAG,G,B,PVP,TK,getCurDun:()=>curDun,getStage:()=>stage});if(sv&&sv.social)SP.load(sv.social);
const RB=RBM.make({role,heroOf,lineup:()=>lineup,myTeam,heroes,BASE_N,POOL,BAG,G,LV,B,PVP,getGuildName:()=>GLD?GLD.myGuildName():''});if(sv&&sv.rebornModes)RB.load(sv.rebornModes);
const SU=SUM.make({role,BAG,B,G,heroes,BASE_N,POOL,heroOf,PVP,getCurDun:()=>curDun,myTeam,lineup:()=>lineup});if(sv&&sv.socialUtil)SU.load(sv.socialUtil);
const PM=PMM.make({role,BAG,B,myTeam,lineup:()=>lineup,heroOf,PVP});if(sv&&sv.parkMeet)PM.load(sv.parkMeet);
const CI=CIM.make({role,BAG,B,myTeam,lineup:()=>lineup,heroOf,PVP,getGuildName:()=>GLD?GLD.myGuildName():''});if(sv&&sv.crossIslands)CI.load(sv.crossIslands);
const CE=CEM.make({role,BAG,B,G,heroes,BASE_N,POOL,myTeam,lineup:()=>lineup,heroOf,PVP,getGuildName:()=>GLD?GLD.myGuildName():''});if(sv&&sv.crossEndgame)CE.load(sv.crossEndgame);
SP.recalcAll();

const M={
  // Lên cấp: mỗi lần gửi = +1 cấp (hoặc đột phá ở mốc 10/20/40/60/80/100...), trừ đúng nguyên liệu (xu + kẹo EXP 27 + đá đột phá 20601). result: 0 ok, 1 đã tối đa, 2 thiếu nguyên liệu, 3 không có pet
  5003:(r,send)=>{const x=heroOf(r.hero_uid);if(!x)return send(5003,{result:3,hero_uid:r.hero_uid});
    const g=LV.levelUpOne(x,BAG,G);
    console.log('  lên cấp pet',x.hero_id,g.ok?'-> Lv.'+x.lev+' lực chiến '+x.attr.find(a=>a.key===34).value:'thất bại, mã '+g.code);
    send(5003,{result:g.code,hero_uid:r.hero_uid});
    if(g.ok){const p={hero_list:[x],attr_list:g.attrs&&g.attrs.length?g.attrs:coinPush().attr_list};if(g.items&&g.items.length)p.item_list=g.items;if(g.dels&&g.dels.length)p.del_item_list=g.dels;send(4001,p);}},
  // Tiến hóa: thẻ (card_id) nhảy sang bậc kế tiếp trong chuỗi, nguyên liệu (cost_hero_uid, không khóa) bị tiêu. result: 0 ok, 1 không tiến hóa được nữa, 3 không có pet
  5005:(r,send)=>{const x=heroOf(r.hero_uid);if(!x)return send(5005,{result:3,hero_uid:r.hero_uid});
    const g=G.evolve(x);
    console.log('  tiến hóa pet',x.hero_id,g.ok?'-> thẻ '+x.card_id+' lực chiến '+x.attr.find(a=>a.key===34).value:'thất bại, mã '+g.code);
    if(!g.ok)return send(5005,{result:g.code,hero_uid:r.hero_uid});
    const mats=[...new Set(r.cost_hero_uid||[])].filter(u=>u!==x.uid&&heroOf(u)&&!heroOf(u).lock);
    mats.forEach(u=>del.add(u));
    send(5005,{result:0,hero_uid:r.hero_uid});
    send(4001,{hero_list:[x],del_hero_list:mats});
    if(lineup.some(l=>mats.includes(l.uid))){lineup=lineup.filter(l=>!mats.includes(l.uid));for(let t=1;t<=12;t++)send(5015,Object.assign(camp(),{lineup_type:t}));}},
  5007:(r,send)=>{const x=heroes[r.hero_uid-1];if(x)x.lock=r.lock;send(5007,{result:0,hero_uid:r.hero_uid,lock:r.lock});},
  5072:(r,send)=>{(r.hero_uid_list||[]).forEach(u=>del.add(u));send(5072,{result:0,hero_uid_list:r.hero_uid_list||[]});
    send(4001,{del_hero_list:r.hero_uid_list||[]});},
  5074:(r,send)=>send(5074,{result:0,hero_uid_list:r.hero_uid_list||[],item_list:[]}),
  4330:(r,send)=>{const it=(GC.vipGift||[]).map(x=>({id:x.id,num:x.num}));send(4330,{result:0,score_new:0,item_list:it});giveItems(it,send);},
  4331:(r,send)=>send(4331,chestList()),
  4332:(r,send)=>{const n=r.num_type===1?1:10,c=cfgOf(r.chest_type),cost=(n===1?c.single:c.ten)||0;
    if(cost&&role.attr_list[1].value<cost){console.log('  rút hộp: thiếu kim cương',cost);return send(4332,{result:1,chest_type:r.chest_type,num_type:r.num_type,item_list:[]});}
    const got=[];for(let i=0;i<n;i++)got.push(drawPet(r.chest_type));
    role.attr_list[1].value-=cost;chestScore[r.chest_type]=(chestScore[r.chest_type]||0)+n*(c.score||1);
    console.log('  rút hộp',r.chest_type,'x'+n,'phí',cost,'->',got.map(h=>h.hero_id+'@'+h.card_id).join(' '));
    send(4332,{result:0,chest_type:r.chest_type,num_type:r.num_type,item_list:got.map(h=>({type:2,id:h.card_id,num:1}))});
    send(4001,Object.assign({hero_list:got},coinPush()));send(4331,chestList());},
  4333:(r,send)=>{if((chestScore[r.chest_type]||0)<r.reward_score||(chestReward[r.chest_type]||0)>=r.reward_score)return send(4333,{result:1,chest_type:r.chest_type,reward_score:r.reward_score,item_list:[],score_new_reward:0});
    chestReward[r.chest_type]=r.reward_score;const it=(GC.scoreReward||[]).map(x=>({id:x.id,num:x.num}));
    console.log('  nhận thưởng điểm hộp',r.chest_type,'mốc',r.reward_score);
    send(4333,{result:0,chest_type:r.chest_type,reward_score:r.reward_score,item_list:it,score_new_reward:0});giveItems(it,send);},
  4334:(r,send)=>{chestWish[r.chest_type]=r.race;send(4334,{result:0,chest_type:r.chest_type,race:r.race});},
  4251:(r,send)=>{const sh=SHOP[r.shop_type]||{};send(4251,{shop_info:{shop_type:r.shop_type,next_rf_time:now()+3600,expire_time:0,has_rf_times:0,
      item_list:Object.keys(sh).map(i=>({index:+i,rest_times:99,max_times:99})),rf_tag_list:[]}});},
  4252:(r,send)=>{const row=(SHOP[r.shop_type]||{})[r.index]||[];const n=Math.max(1,r.num||1);
    const items=[];row.forEach(([id,c])=>{if(OBM.isOrb(id)){for(let i=0;i<c*n;i++)items.push(OB.info(OB.add(id)));}else{bag[id]=(bag[id]||0)+c*n;items.push({uid:id,id,num:bag[id]});}});
    send(4252,{result:0,shop_type:r.shop_type,shop_item:{index:r.index,rest_times:99,max_times:99}});
    if(items.length)send(4001,{item_list:items});},
  4024:(r,send)=>send(4024,{result:0,item:[]}),
  4027:(r,send)=>send(4027,{result:0}),
  15006:(r,send)=>send(15006,{result:0,report_type:r.report_type||0,battle_id:r.battle_id,stat:B.getStat(r.battle_id)}),
  15010:(r,send)=>{const w=lastBattle.win;const coin=w?1350:0,exp=w?450:0;
    send(15010,{result:0,battle_id:r.battle_id,dun_type:1,dun_id:lastBattle.dun,item_list:w?[{uid:0,id:1,num:coin},{uid:0,id:5,num:exp}]:[],spe_list:[]});
    if(w){role.attr_list[0].value+=coin;role.attr_list[3].value+=exp;send(4001,{attr_list:role.attr_list.map(a=>({key:a.key,value:a.value}))});}},
  15011:(r,send)=>send(15011,{result:0,battle_id:r.battle_id,dun_type:1}),
  5017:(r,send)=>send(5017,{lineup_type:r.lineup_type,hero_inherit:[]}),
  5011:(r,send)=>{lineup=lineup.filter(l=>l.uid!==r.hero_uid);send(5011,{result:0,hero_uid:r.hero_uid,lineup_type:r.lineup_type});send(5015,Object.assign(camp(),{lineup_type:r.lineup_type}));},
  5015:(r,send)=>send(5015,Object.assign(camp(),{lineup_type:r.lineup_type})),
  5016:(r,send)=>{const l=(r.camp_group_list[0]||{}).hero_list||[];if(l.length)lineup=l.map(x=>({uid:x.uid,pos:x.pos}));send(5016,{result:0});for(let t=1;t<=12;t++)send(5015,Object.assign(camp(),{lineup_type:t}));},
  10003:(r,send)=>send(10003,afkInfo()),
  10004:(r,send)=>{send(10004,{result:0,dun_id:r.dun_id});},
  10002:(r,send)=>{
    if(PVE&&PVE.handleDunBattle(r.dun_id,r.battle_type,send))return;
    if(!enemy)enemy=B.makeEnemyTeam(lineup.map(l=>heroOf(l.uid)).filter(h=>h&&h.attr.length),stage);   // thua => giữ nguyên đội cũ
    const sim=B.simulate(myTeam(),enemy);
    console.log('  trận ải',stage,'dun',r.dun_id,sim.win?'THẮNG':'THUA','sau',sim.rounds,'lượt');
    const o=B.buildScript(sim);lastBattle={id:o.battle_result_1.battle_id,dun:r.dun_id,win:sim.win};o.dun_id=r.dun_id;o.battle_type=r.battle_type;send(10002,o);
    if(sim.win){stage++;enemy=null;curDun=nextOf[r.dun_id]?r.dun_id:firstDun;}   // hết ải trong bảng thì quay vòng, độ khó vẫn tăng
  },
  2001:(r,send,host)=>{const [ip,port]=host.split(':');send(2001,{result:0,new_server:[info],login_history:[],server_size:1,game_channel_id:r.game_channel_id});},
  2002:(r,send)=>send(2002,{server_list:[info]}),
  2004:(r,send,host,isHttps)=>{const p=String(host||'localhost:30001').split(':');const ip=p[0],port=p[1]?+p[1]:(isHttps?443:80);send(2004,{result:0,acc_id:'offline',md5:'x',ip,port,plat_id:306,server_id:1});},
  3001:(r,send)=>{send(3001,{result:0});send(3003);},
  3004:(r,send)=>{send(3004,{role});send(5001,{hero_list:live()});for(let t=1;t<=12;t++)send(5015,Object.assign(camp(),{lineup_type:t}));send(10003,afkInfo());send(4331,chestList());send(3011);},
  5001:(r,send)=>send(5001,{hero_list:live()}),
  3005:(r,send)=>send(3005,{open_server_day:30,now_time:now(),max_lev:200}),
  3017:(r,send)=>send(3017,{result:0,lang:r.lang||'vi'}),
};
const bagAll=()=>{const b=BR.bagList();b.bag_list=b.bag_list.concat(OB.bagItems(),SH.bagItems(),AG.bagItems());return b;};
Object.assign(M,BR.handlers,OB.handlers,{4021:(r,send)=>send(4021,bagAll())});
Object.assign(M,SR.handlers,POT.handlers,BRA.handlers,SH.handlers,WP.handlers,GE.handlers,AG.handlers,OR.handlers,FS.handlers,TT.handlers,PVE.handlers,SHPA.handlers,EV.handlers,STN.handlers);   // B1/B5/B3e/B4a/B4c/B7/B8/B9/B10/B11/N1-N6/Fix16/C4/C6
Object.assign(M,GCX.handlers,AFK.handlers,QK.handlers,TK.handlers,PVP.handlers,GLD.handlers,SP.handlers,RB.handlers,SU.handlers,PM.handlers,CI.handlers,CE.handlers,{4341:BX.handlers[4341],4342:BX.handlers[4342],4027:BX.handlers[4027]});   // C1/C2/C3/D3/E1/PVP/Guild/Đợt7/Fix17 Full Gameplay
const _15010=M[15010];M[15010]=(r,send,host)=>{if(PVE&&PVE.handleBattleReward(r.battle_id,send))return;return _15010(r,send,host);};
Object.assign(M,EVO.make({heroOf,G}).handlers);   // B2: 5200 xem trước lực chiến khi tiến hóa   // B1: ghi đè 5005 + thêm 5006, 4023/4024/4025/4028
['5016','5011'].forEach(k=>{const f=M[k];if(!f)return;M[k]=(r,send,host)=>{f(r,send,host);POT.applyAll();const hs=heroes.filter(h=>h.talent_list&&h.talent_list.length);if(hs.length)send(4001,{hero_list:hs});};});   // B5: đổi đội hình -> tính lại tiềm lực cùng phe/nghề
const _4024=M[4024];M[4024]=(r,send,host)=>{const id=(r.item||{}).id;return OB.isBox(id)?OB.handlers[4024](r,send):(SR.handlers&&require('./star_tables.json').use[id])?_4024(r,send,host):BX.canUse(id)?BX.handlers[4024](r,send):_4024(r,send,host);};   // B3+C3: hộp ngọc / hộp pet / hộp item_use_json
const _3004=M[3004];M[3004]=(r,send,host)=>{
  _3004(r,send,host);
  send(4021,bagAll());send(4341,{vip_draw_gift_list:[]});send(10003,AFK.afkInfo());
  GLD.pushGuildId(send);PVP.pushArenaBase(send);SP.pushInit(send);RB.pushInit(send);
  // Đẩy bất đồng bộ các gói khởi tạo phụ (PVE/Shop/Safari/Liên Server) giãn nhịp để 3004 và các gói kế tiếp phản hồi tức thì
  const queue=[()=>SHPA.pushInit(send),()=>PVE.pushInit(send),()=>SU.pushInit(send),()=>PM.pushInit(send),()=>CI.pushInit(send),()=>CE.pushInit(send)];
  let qi=0;const step=()=>{if(qi<queue.length){try{queue[qi++]();}catch(e){console.log('pushInit lỗi:',e.message);}if(qi<queue.length)setTimeout(step,35);}};
  setTimeout(step,60);
};
const _10002=M[10002];M[10002]=(r,send,host)=>{_10002(r,send,host);TK.addTaskProgress('dun_num',1);};
// Mỗi gói tin xử lý xong thì (nếu dữ liệu có đổi) ghi save.json sau 0.4 giây
const state=()=>({v:1,demote:G.DEMOTE,heroes:heroes.map(h=>[h.lev,h.card_id,h.lock||0]),extra:heroes.slice(BASE_N).map(h=>h.hero_id),chest:chestScore,chestReward,chestWish,del:[...del],role:role.attr_list.map(a=>[a.key,a.value]),stage,curDun,lineup,bag,bagMeta:BAG.dump(),vip:BX.dump(),afk:AFK.dump(),quick:QK.dump(),tasks:TK.dump(),pvp:PVP.dump(),guild:GLD.dump(),social:SP.dump(),rebornModes:RB.dump(),socialUtil:SU.dump(),parkMeet:PM.dump(),crossIslands:CI.dump(),crossEndgame:CE.dump(),soulHeart:SH.dump(),weapon:WP.dump(),godEqm:GE.dump(),advGod:AG.dump(),origin:OR.dump(),fashion:FS.dump(),trainerTreasure:TT.dump(),pve:PVE.dump(),shopAuction:SHPA.dump(),events:EV.dump(),stone:STN.dump(),berry:BR.dump(),orb:OB.dump(),star:SR.dump(),potential:POT.dump(),bracelet:BRA.dump()});
Object.keys(M).forEach(k=>{const f=M[k];M[k]=function(){const x=f.apply(this,arguments);SAVE.touch(state);return x;};});
SAVE.remember(state());
['SIGINT','SIGTERM'].forEach(sg=>process.on(sg,()=>{SAVE.flush(state);if(SAVE.isCloudEnabled()){Promise.race([SAVE.flushCloud(),new Promise(r=>setTimeout(r,4000))]).finally(()=>process.exit(0));}else process.exit(0);}));
process.on('exit',()=>SAVE.flush(state));
M._api={
  summary:()=>({stage,curDun,vipLev:BX.vipLevNow(),heroCount:live().length,gold:BAG.count(1),diamond:BAG.count(2),exp:BAG.count(27),breakStone:BAG.count(20601),guild:GLD.myGuildName()||'(Chưa vào)'}),
  giveItems:(l,push)=>{const res=BAG.giveItems(l,push);SAVE.touch(state);return res;},
  redeemGiftcode:(c)=>TK.redeemGiftcode(c),
  quickLevelUp:(uid,push)=>{
    const x=heroOf(+uid);if(!x)return {ok:false,code:3,msg:'Không tìm thấy pet'};
    const g=LV.quickLevelUp(x,BAG,G);
    if(g.ok){
      SAVE.touch(state);
      if(push){
        const p={hero_list:[x]};
        if(g.attrs&&g.attrs.length)p.attr_list=g.attrs;
        if(g.items&&g.items.length)p.item_list=g.items;
        if(g.dels&&g.dels.length)p.del_item_list=g.dels;
        push(4001,p);
        push(5003,{result:0,hero_uid:x.uid});
      }
      console.log('  tăng nhanh pet',x.hero_id,'Lv.'+g.fromLev,'-> Lv.'+g.toLev,'(mốc '+g.target+')');
    }
    return Object.assign(g,{hero_uid:x.uid,power:(x.attr.find(a=>a.key===34)||{}).value||0});
  },
  giveStarPack:(push)=>{
    const tplOf=hid=>heroes.slice(0,BASE_N).find(h=>h.hero_id===hid&&h.ref);
    const added=[];
    // Phôi 5★ (mỗi hệ 1/2/3 x5), 6★ (mỗi hệ 1/2/3 x5), 9★ (x3)
    const spec=[[120,1200105,5],[119,1190105,5],[117,1170105,5],[120,1200206,5],[119,1190206,5],[117,1170206,5],[120,1200209,3]];
    spec.forEach(([hid,card,n])=>{const t=tplOf(hid);if(!t)return;for(let i=0;i<n;i++){const h=G.spawn(t,heroes.length+1,1,card);heroes.push(h);added.push(h);}});
    const items=[[20601,500000],[27,50000000],[10143,5000],[10144,5000],[10145,5000],[10146,5000],[10147,5000]];
    const gi=BAG.giveItems(items);
    if(push)push(4001,{hero_list:added,attr_list:gi.attrs,item_list:gi.items});
    SAVE.touch(state);
    return {ok:true,addedPets:added.length,items:items.length};
  },
};
module.exports=M;
