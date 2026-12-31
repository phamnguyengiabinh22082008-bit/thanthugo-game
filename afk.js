// Thần Thú GO – C2a/C2b: Thưởng ải thật (dun_basic_json), đồ rơi, treo máy (10003/10004/10006/10007/10008/10009).
// Chỉnh hệ số tại reward.json. Mọi tiền/đồ đi qua bag.js (A3).
const C = require('./cfg');
const CFG = {
  goldMult: 1, expMult: 1, candyMult: 1, dropChance: 0.45,
  dropPool: [[10143, 5], [10144, 5], [10145, 5], [10146, 5], [10147, 5], [10012, 500], [10056, 200], [13002, 1], [10153, 1], [51, 50]],
  afkMinSeconds: 60, afkDefaultHourCap: 16, sweepPerDay: 20, chestEveryStages: 5,
  chestReward: [[2, 200], [10006, 2], [10143, 10], [13002, 1]],
};
try { Object.assign(CFG, require('./reward.json')); } catch (e) { console.log('reward.json lỗi:', e.message); }
const now = () => Math.floor(Date.now() / 1000);

function make(ctx) { // ctx: { BAG, B, getStage, getCurDun, setCurDun, getLastBattle, getVipLev }
  const { BAG, B } = ctx;
  const dunBasic = () => C.get('dun_basic_json');
  const dunAfk = () => C.get('dun_afk_json');
  const vipPriv = () => C.get('vip_priv_json');
  let lastClaim = now(), sweepUsed = 0, sweepDay = '';
  const drawnChests = new Set();
  const tutClear = new Set();
  // Quà vượt lần đầu 3 ải đầu tiên cho tài khoản Lv.1 VIP 0 để chạy mượt chuỗi hướng dẫn ghép Squirtle/Charmander/Bulbasaur + mặc trang bị
  const TUT_FIRST_CLEAR = {
    100101: [[40025, 40], [71012, 1], [71013, 1]],
    100102: [[40024, 40]],
    100103: [[40026, 40], [10006, 10]],
  };

  const today = () => new Date().toISOString().slice(0, 10);
  const checkSweepDay = () => { const d = today(); if (sweepDay !== d) { sweepDay = d; sweepUsed = 0; } };
  const remainSweep = () => { checkSweepDay(); return Math.max(0, (CFG.sweepPerDay || 20) - sweepUsed); };

  function stageReward(dunId, stage) {
    const row = dunBasic()[dunId] || [];
    const disp = Array.isArray(row[19]) ? row[19] : [[1, 1350], [27, 450], [29, 240]];
    const scale = 1 + Math.max(0, (stage || 1) - 1) * 0.05;
    const out = [];
    disp.forEach(([id, num]) => {
      let m = 1;
      if (id === 1) m = CFG.goldMult;
      else if (id === 5) m = CFG.expMult;
      else if (id === 27) m = CFG.candyMult;
      out.push({ id: +id, num: Math.max(1, Math.round(num * scale * m)) });
    });
    if (!out.some(x => x.id === 5)) out.push({ id: 5, num: Math.max(1, Math.round(450 * scale * CFG.expMult)) });
    const drops = [];
    if (Array.isArray(CFG.dropPool) && CFG.dropPool.length && Math.random() < (CFG.dropChance || 0.45)) {
      const p = CFG.dropPool[Math.floor(Math.random() * CFG.dropPool.length)];
      drops.push({ id: +p[0], num: +p[1] || 1 });
    }
    return { base: out, drops, all: out.concat(drops) };
  }

  function afkPerMin(dunId) {
    const row = dunAfk()[dunId] || dunAfk()['100101'] || [];
    const list = Array.isArray(row[1]) ? row[1] : [[1, 233], [5, 8], [27, 78], [29, 10]];
    return list.map(([id, num]) => {
      let m = 1;
      if (id === 1) m = CFG.goldMult;
      else if (id === 5) m = CFG.expMult;
      else if (id === 27) m = CFG.candyMult;
      return { id: +id, num: Math.max(1, Math.round(num * m)) };
    });
  }

  function milestoneChests() {
    const st = ctx.getStage(), every = Math.max(1, CFG.chestEveryStages || 5), list = B.TB.list1;
    const can = [];
    let next = 0;
    for (let i = every; i <= Math.min(list.length, st + every); i += every) {
      const did = list[i - 1];
      if (!did) continue;
      if (i <= st && !drawnChests.has(did)) can.push(did);
      else if (i > st && !next) next = did;
    }
    return { can, next };
  }

  const afkInfo = () => {
    const curDun = ctx.getCurDun(), { can, next } = milestoneChests();
    return {
      g_dun_id: curDun,
      afk_type_list: [1, 2, 3].map(t => ({
        dun_type: t, remain_sweep_num: t === 1 ? remainSweep() : 0,
        cur_dun_id: t === 1 ? curDun : B.TB.first[t],
        can_draw_dun_chest_list: t === 1 ? can : [],
        next_chest_dun_id: t === 1 ? next : 0,
      }))
    };
  };

  const H = {
    10003: (r, send) => send(10003, afkInfo()),
    10004: (r, send) => {
      if (B.TB.list1.includes(r.dun_id)) ctx.setCurDun(r.dun_id);
      send(10004, { result: 0, dun_id: ctx.getCurDun() });
      send(10003, afkInfo());
    },
    10006: (r, send) => {
      const curDun = ctx.getCurDun();
      const vp = vipPriv()[ctx.getVipLev ? ctx.getVipLev() : 15] || {};
      const capSec = (vp.afk_max_hour || CFG.afkDefaultHourCap || 16) * 3600;
      const elapsed = Math.min(capSec, Math.max(CFG.afkMinSeconds || 60, now() - lastClaim));
      const mins = Math.max(1, Math.floor(elapsed / 60));
      lastClaim = now();
      const per = afkPerMin(curDun);
      const gain = per.map(x => ({ id: x.id, num: x.num * mins }));
      const drops = [];
      const nDrops = Math.min(5, Math.max(1, Math.floor(mins / 30)));
      for (let i = 0; i < nDrops; i++) {
        if (CFG.dropPool.length && Math.random() < CFG.dropChance) {
          const p = CFG.dropPool[Math.floor(Math.random() * CFG.dropPool.length)];
          drops.push({ id: +p[0], num: +p[1] || 1 });
        }
      }
      BAG.giveItems(gain.concat(drops), send);
      send(10006, {
        total_time: elapsed, dun_id: curDun,
        per_item_list: per.map(x => ({ id: x.id, num: x.num })),
        item_list_1: gain.map(x => ({ id: x.id, num: x.num })),
        item_list_2: [], item_list_3: [],
        item_drop_list: drops.map(x => ({ id: x.id, num: x.num })),
      });
      send(10009, { num: 0 });
    },
    10007: (r, send) => {
      const did = +r.dun_id, { can } = milestoneChests();
      if (!can.includes(did) || drawnChests.has(did)) {
        return send(10007, { result: 1, dun_id: did, card_id: 0, items: [] });
      }
      drawnChests.add(did);
      const rw = (CFG.chestReward || []).map(([id, num]) => ({ id: +id, num: +num }));
      BAG.giveItems(rw, send);
      send(10007, { result: 0, dun_id: did, card_id: 0, items: rw.map(x => ({ id: x.id, num: x.num })) });
      send(10003, afkInfo());
    },
    10008: (r, send) => {
      if (remainSweep() <= 0) return send(10008, { result: 1, dun_id: r.dun_id });
      sweepUsed++;
      const rw = stageReward(r.dun_id || ctx.getCurDun(), ctx.getStage());
      BAG.giveItems(rw.all, send);
      send(10008, { result: 0, dun_id: r.dun_id || ctx.getCurDun() });
      send(10003, afkInfo());
    },
    10009: (r, send) => {
      const mins = Math.max(0, Math.floor((now() - lastClaim) / 60));
      send(10009, { num: mins });
    },
    15010: (r, send) => {
      const lb = ctx.getLastBattle(), w = lb.win;
      const rw = w ? stageReward(lb.dun, ctx.getStage()) : { all: [] };
      if (w && ctx.isFreshMP && TUT_FIRST_CLEAR[lb.dun] && !tutClear.has(lb.dun)) {
        tutClear.add(lb.dun);
        TUT_FIRST_CLEAR[lb.dun].forEach(([id, num]) => rw.all.push({ id, num }));
      }
      send(15010, {
        result: 0, battle_id: r.battle_id, dun_type: 1, dun_id: lb.dun,
        item_list: rw.all.map(x => ({ uid: 0, id: x.id, num: x.num })), spe_list: [],
      });
      if (w && rw.all.length) BAG.giveItems(rw.all, send);
      if (w) send(10003, afkInfo());
    },
  };
  const dump = () => ({ v: 1, lastClaim, sweepUsed, sweepDay, drawnChests: [...drawnChests], tutClear: [...tutClear] });
  const load = d => {
    if (!d) return;
    if (d.lastClaim) lastClaim = d.lastClaim;
    sweepUsed = d.sweepUsed || 0; sweepDay = d.sweepDay || '';
    (d.drawnChests || []).forEach(x => drawnChests.add(+x));
    (d.tutClear || []).forEach(x => tutClear.add(+x));
  };
  function preview() { // như 10006 nhưng chỉ xem, không nhận
    const vp = vipPriv()[ctx.getVipLev ? ctx.getVipLev() : 15] || {}, cap = (vp.afk_max_hour || CFG.afkDefaultHourCap || 16) * 3600;
    const el = Math.min(cap, Math.max(0, now() - lastClaim)), mins = Math.floor(el / 60), per = afkPerMin(ctx.getCurDun());
    return { total_time: el, dun_id: ctx.getCurDun(), per_item_list: per, item_list_1: mins ? per.map(x => ({ id: x.id, num: x.num * mins })) : [], item_list_2: [], item_list_3: [], item_drop_list: [] };
  }
  return { handlers: H, preview, afkInfo, stageReward, afkPerMin, dump, load, remainSweep };
}
module.exports = { make, CFG };
