// Thần Thú GO – D3: Chiến đấu Nhanh (10060 thông tin, 10061 đánh nhanh nhận thưởng AFK tức thì, 10063 thưởng tiến độ).
const CFG = { freeDayNum: 5, goldDayNum: 10, rewardMin: 120, goldCost: 50 };
try { Object.assign(CFG, require('./quick.json')); } catch (e) { console.log('quick.json lỗi:', e.message); }
const now = () => Math.floor(Date.now() / 1000);

function make(ctx) { // ctx: { BAG, AFK, getCurDun }
  const { BAG, AFK } = ctx;
  let freeLeft = CFG.freeDayNum, goldLeft = CFG.goldDayNum, itemUsed = 0, periodNum = 0, day = '';
  const drawn = new Set();

  const checkDay = () => {
    const d = new Date().toISOString().slice(0, 10);
    if (day !== d) { day = d; freeLeft = CFG.freeDayNum; goldLeft = CFG.goldDayNum; itemUsed = 0; }
  };
  const info = () => {
    checkDay();
    return {
      item_id: 10058, free_day_num: freeLeft, gold_day_num: goldLeft, item_day_num: itemUsed,
      reward_min: CFG.rewardMin, next_gold_price: [{ id: 2, num: CFG.goldCost }],
      afk_reward_list: [],
      period_reward_list: [{ id: 1, num: 5, status: drawn.has(1) ? 2 : (periodNum >= 5 ? 1 : 0) }],
      period_afk_num: periodNum, end_time: now() + 86400,
    };
  };
  const H = {
    10060: (r, send) => send(10060, info()),
    10061: (r, send) => {
      checkDay();
      if (freeLeft > 0) freeLeft--;
      else if (goldLeft > 0 && BAG.takeItems([[2, CFG.goldCost]], send).ok) goldLeft--;
      else return send(10061, { result: 1, item_id: 10058, reward_minute: 0, dun_id: ctx.getCurDun(), item_list_1: [], item_list_2: [] });
      periodNum++;
      const per = AFK.afkPerMin(ctx.getCurDun());
      const gain = per.map(x => ({ id: x.id, num: x.num * CFG.rewardMin }));
      BAG.giveItems(gain, send);
      send(10061, { result: 0, item_id: 10058, reward_minute: CFG.rewardMin, dun_id: ctx.getCurDun(), item_list_1: gain, item_list_2: [] });
      send(10060, info());
    },
    10063: (r, send) => {
      const id = +r.id || 1;
      if (drawn.has(id) || periodNum < 5) return send(10063, { result: 1, id });
      drawn.add(id);
      BAG.giveItems([[2, 300], [10006, 3]], send);
      send(10063, { result: 0, id });
      send(10060, info());
    },
  };
  const dump = () => ({ v: 1, freeLeft, goldLeft, itemUsed, periodNum, day, drawn: [...drawn] });
  const load = d => {
    if (!d) return;
    freeLeft = d.freeLeft !== undefined ? d.freeLeft : CFG.freeDayNum;
    goldLeft = d.goldLeft !== undefined ? d.goldLeft : CFG.goldDayNum;
    itemUsed = d.itemUsed || 0; periodNum = d.periodNum || 0; day = d.day || '';
    (d.drawn || []).forEach(x => drawn.add(+x));
  };
  return { handlers: H, dump, load, info };
}
module.exports = { make, CFG };
