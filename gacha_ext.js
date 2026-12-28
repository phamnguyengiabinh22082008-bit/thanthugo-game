// Thần Thú GO – C1a/C1b: Chiêu mộ chi tiết (vé trước, hết vé dùng kim cương; pool từ chest_reward_json; wish list tăng tỉ lệ; điểm mốc từ chest_score_json; bảo hiểm/test rút miễn phí).
const C = require('./cfg'), ST = require('./star_tables.json');
const DEFAULT_CFG = { free: false, useTickets: true, wishBoost: 2, pityTen: true, chests: {}, scoreReward: [{ id: 2, num: 100 }], vipGift: [{ id: 2, num: 200 }] };

function make(ctx) { // ctx: { BAG, role, heroes, POOL, okHero, G, chestScore, chestReward, chestWish, CHESTS, gc }
  const { BAG, role, heroes, POOL, okHero, G, chestScore, chestReward, chestWish, CHESTS } = ctx;
  const GC = Object.assign({}, DEFAULT_CFG, ctx.gc || {});
  const basic = () => C.get('chest_basic_json');
  const rewards = () => C.get('chest_reward_json');
  const scores = () => C.get('chest_score_json');
  const cfgOf = t => (GC.chests && (GC.chests[t] || GC.chests[1])) || {};
  const oddsOf = t => cfgOf(t).odds || [70, 25, 5];
  const pity = {};

  function buildPool(type) {
    const tbl = rewards()[type];
    if (!tbl) return null;
    const list = [];
    for (const row of Object.values(tbl)) {
      if (!Array.isArray(row)) continue;
      const cardId = +row[6] || 0, w = Math.max(1, +row[5] || 1);
      if (cardId >= 1000000 && okHero.has(Math.floor(cardId / 10000))) {
        const hid = Math.floor(cardId / 10000);
        const tpl = POOL.find(h => h.hero_id === hid);
        if (tpl) list.push({ tpl, cardId, w, race: (ST.heroes[hid] || {}).race || 0 });
      }
    }
    return list.length ? list : null;
  }
  const poolCache = {};
  const getPool = type => poolCache[type] !== undefined ? poolCache[type] : (poolCache[type] = buildPool(type));

  function drawOne(type, forceHigh) {
    const wish = chestWish[type] || 0;
    const cp = getPool(type);
    if (cp && cp.length) {
      let cands = cp;
      if (forceHigh) {
        const hi = cp.filter(x => (ST.cards[x.cardId] || [0])[0] >= 5);
        if (hi.length) cands = hi;
      }
      const ws = cands.map(x => x.w * (wish && x.race === wish ? (GC.wishBoost || 2) : 1));
      const sum = ws.reduce((a, b) => a + b, 0);
      let r = Math.random() * sum, hit = cands[cands.length - 1];
      for (let i = 0; i < cands.length; i++) { if ((r -= ws[i]) < 0) { hit = cands[i]; break; } }
      const h = G.spawn(hit.tpl, heroes.length + 1, 1, hit.cardId);
      heroes.push(h);
      return h;
    }
    // fallback: dùng POOL + odds trong gacha.json
    const odds = oddsOf(type);
    let r = Math.random() * 100, pos = forceHigh ? Math.min(odds.length - 1, 1) : 0;
    if (!forceHigh) for (let i = 0; i < odds.length; i++) { pos = i; if ((r -= odds[i]) < 0) break; }
    const wishPool = wish ? POOL.filter(h => (ST.heroes[h.hero_id] || {}).race === wish) : [];
    const src = wishPool.length && Math.random() < 0.4 ? wishPool : POOL;
    const tpl = src[Math.floor(Math.random() * src.length)], ch = G.chainOf(tpl);
    const h = G.spawn(tpl, heroes.length + 1, 1, ch[Math.min(pos, ch.length - 1)]);
    heroes.push(h);
    return h;
  }

  function payCost(type, n, send) {
    if (GC.free) return { ok: true, used: 'free' };
    const b = basic()[type] || {};
    const c = cfgOf(type);
    const tCost = n === 1 ? b.single_item_cost : b.tenTimes_item_cost;
    if (GC.useTickets && Array.isArray(tCost) && tCost.length && BAG.hasItems(tCost)) {
      BAG.takeItems(tCost, send);
      return { ok: true, used: 'ticket' };
    }
    const dOverride = n === 1 ? c.single : c.ten;
    const dCost = (dOverride !== undefined && dOverride > 0) ? [[2, dOverride]] : (n === 1 ? b.single_cost : b.tenTimes_cost);
    if (dOverride === 0) return { ok: true, used: 'free' };
    if (Array.isArray(dCost) && dCost.length) {
      if (!BAG.hasItems(dCost)) return { ok: false, used: 'diamond', cost: dCost };
      BAG.takeItems(dCost, send);
      return { ok: true, used: 'diamond' };
    }
    return { ok: true, used: 'free' };
  }

  const getScoreNew = () => {
    if (chestScore._new !== undefined) return Math.max(0, +chestScore._new || 0);
    return CHESTS.reduce((s, t) => s + (+chestScore[t] || 0), 0);
  };
  const chestList = () => ({
    chest_type_list: CHESTS.map(t => {
      const scKeys = Object.keys(scores()[t] || {}).map(Number).filter(n => n > 0);
      // Rương lặp lại 1 mốc (Gacha 1/2/5): reward_score luôn là 0 để client luôn cho bấm nhận khi score >= mốc!
      const rwScore = scKeys.length <= 1 ? 0 : (chestReward[t] || 0);
      return {
        chest_type: t, next_free_time: -1, free_remain_num: 0, remain_num: 0,
        score: chestScore[t] || 0, reward_score: rwScore, start_time: 0, end_time: 0, career: 0,
      };
    }),
    wish_list: CHESTS.map(t => ({ chest_type: t, need_num: 0, cur_num: 0, race: chestWish[t] || 0 })),
    score_new: getScoreNew(),
    score_box: { cost_score: 500, item_id: 10143, desc: '' }
  });

  const H = {
    4330: (r, send) => {
      const cost = 500;
      const cur = getScoreNew();
      if (cur < cost) return send(4330, { result: 1, score_new: cur, item_list: [] });
      chestScore._new = cur - cost;
      const it = (GC.vipGift && GC.vipGift.length)
        ? GC.vipGift.map(x => ({ id: +x.id, num: +x.num }))
        : [{ id: 10143, num: 1 }];
      BAG.giveItems(it, send);
      send(4330, { result: 0, score_new: chestScore._new, item_list: it });
      send(4331, chestList());
    },
    4331: (r, send) => send(4331, chestList()),
    4332: (r, send) => {
      const t = +r.chest_type || 1, n = r.num_type === 1 ? 1 : (r.num_type === 3 ? 10 : 10);
      const paid = payCost(t, n, send);
      if (!paid.ok) {
        console.log('  rút hộp', t, 'x' + n, 'thiếu tài nguyên');
        return send(4332, { result: 1, chest_type: t, num_type: r.num_type, item_list: [] });
      }
      const got = [];
      for (let i = 0; i < n; i++) {
        pity[t] = (pity[t] || 0) + 1;
        const hi = GC.pityTen && pity[t] >= 10;
        const h = drawOne(t, hi);
        if (hi) pity[t] = 0;
        got.push(h);
      }
      const addScore = n * ((basic()[t] || {}).score || cfgOf(t).score || 1);
      chestScore[t] = (chestScore[t] || 0) + addScore;
      chestScore._new = getScoreNew() + addScore;
      send(4332, { result: 0, chest_type: t, num_type: r.num_type, item_list: got.map(h => ({ type: 2, id: h.card_id, num: 1 })) });
      send(4001, { hero_list: got });
      send(4331, chestList());
    },
    4333: (r, send) => {
      const t = +r.chest_type || 1;
      const scMap = scores()[t] || {};
      const keys = Object.keys(scMap).map(Number).filter(n => n > 0).sort((a, b) => a - b);
      const rs = +r.reward_score || keys[0] || 20;
      const isRepeatable = keys.length <= 1;
      if (isRepeatable) {
        if ((chestScore[t] || 0) < rs) {
          return send(4333, { result: 1, chest_type: t, reward_score: 0, item_list: [], score_new_reward: 0 });
        }
        chestScore[t] = Math.max(0, (chestScore[t] || 0) - rs);
        chestReward[t] = 0;
      } else {
        if ((chestScore[t] || 0) < rs || (chestReward[t] || 0) >= rs) {
          return send(4333, { result: 1, chest_type: t, reward_score: rs, item_list: [], score_new_reward: 0 });
        }
        chestReward[t] = rs;
      }
      const scRow = scMap[rs] || (keys[0] ? scMap[keys[0]] : null);
      const it = (scRow && Array.isArray(scRow.reward))
        ? scRow.reward.map(([id, num]) => ({ id: +id, num: +num }))
        : (GC.scoreReward || []).map(x => ({ id: +x.id, num: +x.num }));
      BAG.giveItems(it, send);
      send(4333, { result: 0, chest_type: t, reward_score: chestReward[t] || 0, item_list: it, score_new_reward: 0 });
      send(4331, chestList());
    },
    4334: (r, send) => {
      chestWish[r.chest_type] = r.race;
      send(4334, { result: 0, chest_type: r.chest_type, race: r.race });
    },
  };
  return { handlers: H, chestList, drawOne, getPool };
}
module.exports = { make };
