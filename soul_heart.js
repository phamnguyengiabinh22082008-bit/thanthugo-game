// Thần Thú GO – B3e/B3f: Soul Heart (魂心) 6 ô I-VI, tăng sao, hiệu quả bộ 2/4/6 món.
// Gói: 5176 mặc/thay, 5177 tháo, 5178 tháo nhanh, 5179 tăng sao, 5201 xem trước lực chiến.
const C = require('./cfg');
const CFG = { giftVersion: 1, startIds: [93011, 93012, 93013, 93014, 93015, 93016], baseAttr: { 1: 15000, 2: 2000, 3: 1000, 35: 2000, 36: 1000 }, starMult: 0.35, suitEffects: {} };
try { Object.assign(CFG, require('./soul_heart.json')); } catch (e) { console.log('soul_heart.json lỗi:', e.message); }
const UID0 = 3000000;

function make(ctx) { // ctx: { bag, BAG, heroOf, G, heroes }
  const { BAG, heroOf, G } = ctx;
  const itemTbl = () => C.get('hero_heart_soul_item_json');
  const suitTbl = () => C.get('hero_heart_soul_suit_json');
  const upTbl = () => C.get('hero_heart_soul_up_star_json');
  const expItemTbl = () => C.get('hero_heart_soul_exp_item_json') || {};
  const basicTbl = () => C.get('hero_heart_soul_basic_json') || {};
  const souls = {};
  let nextUid = UID0, giftV = 0;

  function provideExpOfSoul(m) {
    const cfg = itemTbl()[m.id] || {};
    const baseProvide = +cfg.provide_exp || 50;
    const mq = qualityOf(m.id);
    const up = upTbl()[mq] || {};
    let acc = m.exp || 0;
    for (let st = 1; st <= (m.star || 0); st++) {
      if (up[st] && up[st].exp) acc += up[st].exp;
    }
    const bt = basicTbl();
    const rate = +(bt.recycle_percent_rate || (Object.values(bt)[0] && Object.values(bt)[0].recycle_percent_rate) || 80);
    return Math.floor(acc * rate / 100) + baseProvide;
  }

  const isSoul = id => !!itemTbl()[id];
  const qualityOf = id => Math.min(6, Math.max(3, Math.floor((+id - 90000) / 1000)));
  const attrOfSoul = (s, starOverride) => {
    const it = itemTbl()[s.id] || { pos: 1 }, st = starOverride !== undefined ? starOverride : s.star;
    const qm = 1 + Math.max(0, qualityOf(s.id) - 3) * 0.25;
    const sm = 1 + st * (CFG.starMult || 0.35);
    const out = {};
    Object.keys(CFG.baseAttr).forEach(k => {
      out[+k] = Math.round(CFG.baseAttr[k] * qm * sm * (it.pos <= 2 ? 1.15 : 1));
    });
    return out;
  };
  const info = s => {
    const m = attrOfSoul(s);
    return {
      uid: s.uid, id: s.id, num: 1,
      heart_soul_info: [{ is_lock: s.lock || 0, hero_uid: s.hero_uid || 0, star: s.star, exp: s.exp || 0, attr_list: Object.keys(m).map(k => ({ key: +k, value: m[k] })) }],
    };
  };
  function create(id, star = 0) {
    if (!isSoul(id)) return null;
    const s = { uid: nextUid++, id: +id, star, exp: 0, hero_uid: 0 };
    souls[s.uid] = s;
    return s;
  }
  const worn = h => (h.heart_soul_list || []).map(x => souls[x.uid]).filter(Boolean);
  function calcBonus(h) {
    const m = {};
    worn(h).forEach(s => {
      const a = attrOfSoul(s);
      Object.keys(a).forEach(k => { m[+k] = (m[+k] || 0) + a[k]; });
    });
    return m;
  }
  function activeSuits(h) {
    const cnt = {};
    worn(h).forEach(s => {
      const sid = (itemTbl()[s.id] || {}).suit_id;
      if (sid) cnt[sid] = (cnt[sid] || 0) + 1;
    });
    const out = [], st = suitTbl();
    Object.keys(cnt).forEach(sid => {
      const tiers = [2, 4, 6].filter(t => cnt[sid] >= t && (st[sid] || {})[t]);
      if (tiers.length) out.push({ suit_id: +sid, count: cnt[sid], tiers, name: ((st[sid] || {})[tiers[0]] || {}).name || '' });
    });
    return out;
  }
  G.registerSource('soul_heart', h => {
    if (!h.heart_soul_list || !h.heart_soul_list.length) return null;
    const m = calcBonus(h);
    return Object.keys(m).length ? m : null;
  });
  const apply = h => { if (h && h.ref) G.recalc(h); };
  const ready = h => { if (h && !h.heart_soul_list) h.heart_soul_list = []; };
  const battleData = h => {
    if (!h) return [];
    const out = [];
    activeSuits(h).forEach(s => {
      const def = (CFG.suitEffects || {})[s.suit_id] || (CFG.suitEffects || {}).default || {};
      s.tiers.forEach(t => {
        const fx = def[t];
        if (fx) out.push(Object.assign({ type: 'soul_heart_suit', suit_id: s.suit_id, tier: t }, fx));
      });
    });
    return out;
  };
  const bagItems = () => Object.values(souls).map(info);
  const pushUpdate = (send, hs, items, dels) => send(4001, { hero_list: hs || [], item_list: items || [], del_item_list: dels || [] });

  const H = {
    5176: (r, send) => {
      const h = heroOf(r.hero_uid), s = souls[r.item_uid];
      if (!h || !s) return send(5176, { result: 3, hero_uid: r.hero_uid, item_uid: r.item_uid });
      ready(h);
      const pos = (itemTbl()[s.id] || {}).pos || 1;
      const items = [], hs = new Set([h]);
      if (s.hero_uid && s.hero_uid !== h.uid) {
        const oldH = heroOf(s.hero_uid);
        if (oldH) { oldH.heart_soul_list = (oldH.heart_soul_list || []).filter(x => x.uid !== s.uid); apply(oldH); hs.add(oldH); }
      }
      const prevIdx = h.heart_soul_list.findIndex(x => ((itemTbl()[x.item_id] || {}).pos || 1) === pos);
      if (prevIdx >= 0) {
        const prev = souls[h.heart_soul_list[prevIdx].uid];
        if (prev) { prev.hero_uid = 0; items.push(info(prev)); }
        h.heart_soul_list.splice(prevIdx, 1);
      }
      s.hero_uid = h.uid;
      h.heart_soul_list.push({ item_id: s.id, uid: s.uid });
      apply(h);
      items.push(info(s));
      pushUpdate(send, [...hs], items);
      send(5176, { result: 0, hero_uid: h.uid, item_uid: s.uid });
    },
    5177: (r, send) => {
      const h = heroOf(r.hero_uid), s = souls[r.item_uid];
      if (!h || !s) return send(5177, { result: 3, hero_uid: r.hero_uid, item_uid: r.item_uid });
      ready(h);
      h.heart_soul_list = h.heart_soul_list.filter(x => x.uid !== s.uid);
      s.hero_uid = 0; apply(h);
      pushUpdate(send, [h], [info(s)]);
      send(5177, { result: 0, hero_uid: h.uid, item_uid: s.uid });
    },
    5178: (r, send) => {
      const h = heroOf(r.hero_uid);
      if (!h) return send(5178, { result: 3 });
      ready(h);
      const items = [];
      h.heart_soul_list.forEach(x => { const s = souls[x.uid]; if (s) { s.hero_uid = 0; items.push(info(s)); } });
      h.heart_soul_list = []; apply(h);
      pushUpdate(send, [h], items);
      send(5178, { result: 0 });
    },
    5179: (r, send) => {
      const h = heroOf(r.hero_uid), s = souls[r.item_uid];
      if (!s) return send(5179, { result: 3, hero_uid: r.hero_uid, item_uid: r.item_uid, extra_item_list: [] });
      const q = qualityOf(s.id), nxt = ((upTbl()[q] || {})[s.star + 1]);
      if (!nxt) return send(5179, { result: 1, hero_uid: r.hero_uid, item_uid: r.item_uid, extra_item_list: [] });
      const reqList = Array.isArray(r.cost_item) ? r.cost_item : [];
      if (!reqList.length) return send(5179, { result: 2, hero_uid: r.hero_uid, item_uid: r.item_uid, extra_item_list: [] });
      const eTbl = expItemTbl();
      const soulMats = [], seenSoul = new Set(), stackCost = {};
      let gain = 0;
      for (const x of reqList) {
        const xid = +x.id || 0, xnum = Math.max(1, +x.num || 1);
        if (!xid) continue;
        const m = souls[xid];
        if (m) {
          if (m.uid === s.uid || m.hero_uid || seenSoul.has(m.uid)) continue;
          seenSoul.add(m.uid);
          soulMats.push(m);
          gain += provideExpOfSoul(m);
        } else if (eTbl[xid]) {
          stackCost[xid] = (stackCost[xid] || 0) + xnum;
          gain += (+eTbl[xid].provide_exp || 10) * xnum;
        }
      }
      const stackPairs = Object.keys(stackCost).map(k => [+k, stackCost[k]]);
      if (gain <= 0) return send(5179, { result: 2, hero_uid: r.hero_uid, item_uid: r.item_uid, extra_item_list: [] });
      if (stackPairs.length) {
        if (!BAG || !BAG.hasItems(stackPairs)) return send(5179, { result: 2, hero_uid: r.hero_uid, item_uid: r.item_uid, extra_item_list: [] });
        BAG.takeItems(stackPairs, send);
      }
      const dels = [];
      soulMats.forEach(m => { delete souls[m.uid]; dels.push(m.uid); });
      s.exp = (s.exp || 0) + gain;
      while (true) {
        const nx = (upTbl()[q] || {})[s.star + 1];
        if (!nx || s.exp < nx.exp) break;
        s.exp -= nx.exp; s.star++;
      }
      if (!((upTbl()[q] || {})[s.star + 1])) s.exp = 0;
      if (h) apply(h);
      pushUpdate(send, h ? [h] : [], [info(s)], dels);
      send(5179, { result: 0, hero_uid: r.hero_uid, item_uid: s.uid, extra_item_list: [] });
    },
    5201: (r, send) => {
      const h = heroOf(r.hero_uid);
      if (!h) return send(5201, { result: 3, hero_uid: r.hero_uid, power_before: 0, power_after: 0 });
      const before = (h.attr.find(a => a.key === 34) || {}).value || 0;
      const oldStars = {};
      (r.target_heart_soul_list || []).forEach(p => { const s = souls[p.item_uid]; if (s) { oldStars[s.uid] = s.star; s.star = p.target_star; } });
      const after = G.calcHero(h).power;
      Object.keys(oldStars).forEach(u => { if (souls[u]) souls[u].star = oldStars[u]; });
      send(5201, { result: 0, hero_uid: h.uid, power_before: before, power_after: after });
    },
  };
  function gift() {
    if (giftV >= CFG.giftVersion) return;
    giftV = CFG.giftVersion;
    (CFG.startIds || []).forEach(id => create(id, 0));
  }
  const start = () => gift();
  const dump = () => ({ v: 1, next: nextUid, gift: giftV, list: Object.values(souls) });
  function load(d) {
    if (!d) return start();
    giftV = d.gift || 0;
    (d.list || []).forEach(s => { souls[s.uid] = s; });
    nextUid = Math.max(d.next || UID0, ...Object.keys(souls).map(u => +u + 1), UID0);
    Object.values(souls).forEach(s => {
      const h = s.hero_uid && heroOf(s.hero_uid);
      if (h) { ready(h); if (!h.heart_soul_list.some(x => x.uid === s.uid)) h.heart_soul_list.push({ item_id: s.id, uid: s.uid }); apply(h); }
      else s.hero_uid = 0;
    });
    gift();
  }
  const onHeroGone = uid => { Object.values(souls).forEach(s => { if (s.hero_uid === uid) s.hero_uid = 0; }); };
  return { handlers: H, bagItems, isSoul, create, info, activeSuits, battleData, ready, start, dump, load, onHeroGone, souls };
}
module.exports = { make, CFG };
