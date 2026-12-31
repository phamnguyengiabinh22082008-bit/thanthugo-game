// Thần Thú GO – B8a/B8b/B8c: Pha Lê Cộng Hưởng (5161/5162, Top 6 tự động) & Tiến Hóa Cộng Hưởng Origin (5221-5229).
// Chuẩn 100% nguyên tác từ help_basic_json['hero_origin'], ['hero_origin_evolve'], ['hero_origin_god'], ['share_lev']:
//   1. Cấp Pha Lê Cộng Hưởng = cấp thực thấp nhất trong Top 6 Pet thường cấp cao nhất (share_type=1).
//      Pet đặt vào ô Cộng Hưởng (5161, share_type=2) nhận cấp Pha Lê Cộng Hưởng (không vượt max_lev sao hiện tại).
//   2. Cấp Pet Origin (301-306) tự động theo Cấp Pha Lê Cộng Hưởng (giới hạn theo max_lev của cấp sao hiện tại: 5★=100 .. 12★-15★=340).
//   3. Tiến Hóa Cộng Hưởng Origin (5223): chọn đủ 3 Pet thường phẩm chất Chí Tôn (16) hoặc Thần Thoại (17), không trùng nhau, không đang cộng hưởng cho Origin khác:
//      - Sao Origin (card_id): khởi đầu 5★ (30x0105); khi đủ 3 Pet -> trung bình cộng cấp sao của 3 Pet (5..15★).
//      - Cả 3 Pet đều là Thần Thoại (potential >= 17) -> +8% chỉ số HP/P.ATK/S.ATK (hero_origin_basic_json.extra_percent).
//      - Phiến Đá (mở từ 6★): cấp = trung bình cộng stone_stage của 3 Pet.
//      - Trang Sức Riêng (mở từ 7★): cấp = trung bình cộng weapon_lev của 3 Pet.
//      - Trang Bị 4 ô: trung bình bậc từng ô; nếu cả 3 Pet cùng đeo Thần Khí Cổ ở ô đó -> nhận Thần Khí Cổ đúng hệ nghề nghiệp của Origin với cấp trung bình.
const C = require('./cfg');
const EVO = require('./evo');
const CFG = { strengthPctPerLev: 3, breakPctPerLev: 8, devPctPerLev: 5, skillPctPerLev: 4, marks: {} };
try { Object.assign(CFG, require('./origin.json')); } catch (e) { console.log('origin.json lỗi:', e.message); }

const isOriginId = hid => hid >= 301 && hid <= 306;
const isOriginHero = h => !!(h && isOriginId(h.hero_id));

function make(ctx) { // ctx: { heroOf, G, heroes, BAG, spawnOrigin, getAdvItems, setStone }
  const { heroOf, G, BAG } = ctx;
  const originMap = {};  // uid -> origin_hero_info
  let lastCrystal = 1;
  const shareSlots = {}; // uid -> share_pos (cho share_type = 2 đặt vào ô Pha Lê Cộng Hưởng)
  const coopCache = {};  // uid -> { mythicBonus, syncedGodIds, syncedAdvList }

  const originBasic = () => C.get('hero_origin_basic_json') || {};
  const heroBasic = () => C.get('hero_basic_json') || {};
  const godBasic = () => C.get('god_eqm_basic_json') || {};
  const godSuits = () => C.get('god_eqm_suit_json') || {};
  const godAdv = () => C.get('god_adv_json') || {};

  const starOfHero = h => {
    if (!h) return 5;
    const s = EVO.starOf(h.card_id);
    if (s) return s;
    return Math.max(1, (h.card_id || 5) % 100);
  };
  const cardForOriginStar = (hid, star) => {
    const target = Math.max(5, Math.min(15, star | 0));
    const ch = EVO.CHAINS[hid] || [];
    const hit = ch.find(c => EVO.starOf(c) === target);
    if (hit) return hit;
    const tier = target >= 10 ? 300 : (target >= 6 ? 200 : 100);
    return hid * 10000 + tier + target;
  };
  const potentialOf = h => {
    if (!h) return 0;
    const hb = heroBasic()[h.hero_id];
    return (hb && hb.potential) || 0;
  };

  const ensureOrigin = h => {
    if (!originMap[h.uid]) {
      originMap[h.uid] = {
        state: 0, dev_lev: 0, dev_chips: 0, strengthen_lev: 0, break_lev: 0, origin_lev: 0,
        skill_list: [], talent_list: [], origin_item_info: [], coop_herouid_list: [],
      };
    }
    h.origin_info = originMap[h.uid];
    return h.origin_info;
  };

  const activateOrigin = h => {
    if (!h) return null;
    const o = ensureOrigin(h);
    o.state = 1;
    o.origin_lev = Math.max(1, o.origin_lev || 1);
    return o;
  };

  const ready = h => {
    if (!h) return;
    if (originMap[h.uid]) h.origin_info = originMap[h.uid];
    else if (isOriginHero(h)) h.origin_info = ensureOrigin(h);
    if (h.real_lev === undefined || h.real_lev === null) h.real_lev = h.lev || 1;
    if (shareSlots[h.uid]) { h.share_type = 2; h.share_pos = shareSlots[h.uid]; }
    else if (h.share_type === undefined) { h.share_type = 0; h.share_pos = 0; }
  };

  // Kiểm tra 1 pet thường có đang cộng hưởng cho Pet Origin nào không (trả uid Origin, hoặc 0)
  function isCoopBound(uid, excludeOriginUid = 0) {
    uid = +uid;
    if (!uid) return 0;
    for (const oUidStr of Object.keys(originMap)) {
      const oUid = +oUidStr;
      if (excludeOriginUid && oUid === +excludeOriginUid) continue;
      const oh = heroOf(oUid);
      if (!oh || !isOriginHero(oh)) continue;
      const o = originMap[oUid];
      if (o && o.state && Array.isArray(o.coop_herouid_list) && o.coop_herouid_list.includes(uid)) return oUid;
    }
    return 0;
  }

  // Nguồn chỉ số 'resonance':
  //  - Cường hóa / Đột phá / Khai phá Origin (%)
  //  - Buff +8% khi đủ 3 Pet Thần Thoại (potential >= 17) (hero_origin_basic_json.extra_percent)
  //  - Trang bị 4 ô kế thừa trung bình từ 3 Pet cộng hưởng (god_eqm thường + bộ, hoặc Thần Khí Cổ đúng nghề nghiệp)
  G.registerSource('resonance', h => {
    const o = originMap[h.uid];
    if (!o || !o.state) return null;
    const ref = h.ref || {}, m = {};
    const add = (aid, val) => {
      if (!val) return;
      const t = G.TYPE(aid);
      m[t] = (m[t] || 0) + val;
    };

    const pct = (o.strengthen_lev || 0) * CFG.strengthPctPerLev + (o.break_lev || 0) * CFG.breakPctPerLev + (o.dev_lev || 0) * CFG.devPctPerLev;
    if (pct) [1, 2, 3, 35, 36].forEach(k => { if (ref[k]) add(k, Math.round(ref[k] * pct / 100)); });

    const cc = coopCache[h.uid];
    if (cc && cc.mythicBonus) {
      const ob = originBasic();
      const extra = Array.isArray(ob.extra_percent) ? ob.extra_percent : [[401, 800], [402, 800], [404, 800]];
      // 401=HP (key 1), 402=P.ATK (key 2), 404=S.ATK (key 35); 800 / 10000 = 8%
      const f = G.fLevH(h);
      const q = EVO.TB[h.card_id] && EVO.TB[G.chainOf(h)[h.refPos]] ? (EVO.TB[h.card_id][4] / EVO.TB[G.chainOf(h)[h.refPos]][4]) : 1;
      extra.forEach(([aid, rate]) => {
        const k = G.TYPE(aid);
        const baseVal = ref[k] ? ref[k] * f * q : 0;
        if (baseVal > 0 && rate > 0) add(k, Math.round(baseVal * rate / 10000));
      });
    }

    if (cc && isOriginHero(h)) {
      // Chỉ số trang bị thường + bộ trang bị kế thừa
      const tb = godBasic(), st = godSuits(), byStage = {};
      (cc.syncedGodIds || []).forEach(id => {
        const r = tb[id];
        if (!r) return;
        (r.attr || []).forEach(([aid, val]) => add(aid, val));
        if (r.stage) byStage[r.stage] = (byStage[r.stage] || 0) + 1;
      });
      Object.keys(byStage).forEach(sg => {
        const sr = st[sg];
        if (!sr) return;
        [2, 3, 4].forEach(n => {
          if (byStage[sg] >= n && Array.isArray(sr['attr_' + n])) {
            sr['attr_' + n].forEach(([aid, val]) => add(aid, val));
          }
        });
      });
      // Chỉ số Thần Khí Cổ kế thừa (đúng nghề nghiệp & cấp trung bình của 3 pet cộng hưởng)
      const advTbl = godAdv();
      (cc.syncedAdvList || []).forEach(({ id, lev }) => {
        const r = advTbl[id];
        if (!r) return;
        (r.attr || []).forEach(([aid, val]) => add(aid, val));
        (r.lev_attr || []).forEach(([aid, val]) => add(aid, val * Math.max(0, lev || 1)));
      });
    }

    return Object.keys(m).length ? m : null;
  });

  // Đồng bộ Pha Lê Cộng Hưởng (Top 6 tự động share_type=1 + các pet đặt ô share_type=2) -> trả crystalLev
  function syncCrystal(changed) {
    const liveNonOrigin = [];
    ctx.heroes().forEach(h => {
      if (!h || !heroOf(h.uid) || isOriginHero(h)) return;
      if (h.real_lev === undefined || h.real_lev === null) h.real_lev = h.lev || 1;
      liveNonOrigin.push(h);
    });
    // Dọn slot của pet đã bị xóa hoặc là Origin
    Object.keys(shareSlots).forEach(u => {
      const h = heroOf(+u);
      if (!h || isOriginHero(h)) delete shareSlots[u];
    });
    // Top 6 Pet thường (không nằm trong ô share_type=2) có real_lev cao nhất tự động vào Pha Lê Cộng Hưởng (share_type=1)
    const free = liveNonOrigin.filter(h => !shareSlots[h.uid]);
    free.sort((a, b) => (b.real_lev - a.real_lev) || (G.power(b) - G.power(a)) || (a.hero_id - b.hero_id) || (a.uid - b.uid));
    const top6 = free.slice(0, 6);
    const top6Set = new Set(top6.map(h => h.uid));
    const floor = ctx.crystalFloor ? ctx.crystalFloor() : 0;   // Pha Lê đã tiến hóa (era24.js) thì có cấp riêng
    const crystalLev = Math.max(floor, top6.length ? Math.max(1, Math.min(...top6.map(h => h.real_lev || 1))) : 1);
    lastCrystal = crystalLev;

    liveNonOrigin.forEach(h => {
      const prevType = h.share_type || 0;
      const prevPos = h.share_pos || 0;
      const prevLev = h.lev || 1;
      let nextType = 0, nextPos = 0, nextLev = h.real_lev || 1;
      if (shareSlots[h.uid]) {
        nextType = 2;
        nextPos = shareSlots[h.uid];
        const cap = Math.max(1, G.capOf(h) || 500);
        nextLev = Math.max(h.real_lev || 1, Math.min(crystalLev, cap));
      } else if (top6Set.has(h.uid)) {
        nextType = 1;
        nextPos = 0;
        nextLev = h.real_lev || 1;
      }
      if (prevType !== nextType || prevPos !== nextPos || prevLev !== nextLev) {
        h.share_type = nextType;
        h.share_pos = nextPos;
        h.lev = nextLev;
        if (prevLev !== nextLev && h.ref) G.recalc(h);
        if (changed) changed.add(h);
      }
    });
    return crystalLev;
  }

  // Tính 4 ô trang bị kế thừa từ 3 Pet cộng hưởng theo help_basic_json['hero_origin_god']
  function computeCoopGear(h, coopList, coopNum) {
    const syncedGodIds = [0, 0, 0, 0];
    const syncedAdvList = [];
    if (coopList.length < coopNum) return { syncedGodIds, syncedAdvList };

    const advTbl = godAdv();
    const advItems = (ctx.getAdvItems && ctx.getAdvItems()) || {};
    const career = (heroBasic()[h.hero_id] && heroBasic()[h.hero_id].career) || 1;

    for (let pos = 1; pos <= 4; pos++) {
      const advLevs = [];
      const tiers = [];
      coopList.forEach(c => {
        const advEntry = (c.hero_adv_god_list || []).find(x => (advTbl[x.item_id] || {}).pos === pos);
        if (advEntry) {
          const itemObj = advItems[advEntry.uid];
          advLevs.push(itemObj ? (itemObj.lev || 1) : 1);
          tiers.push(16);
        } else {
          const gid = (Array.isArray(c.hero_god_item) && c.hero_god_item[pos - 1]) || 0;
          if (gid >= 71011 && gid <= 71164) tiers.push(Math.max(1, Math.min(16, Math.floor((gid - 71000) / 10))));
          else tiers.push(0);
        }
      });
      if (advLevs.length === coopNum) {
        const avgLev = Math.max(1, Math.floor(advLevs.reduce((s, v) => s + v, 0) / coopNum));
        const advId = 72000 + career * 100 + pos * 10 + 1;
        if (advTbl[advId]) syncedAdvList.push({ id: advId, lev: avgLev, pos });
        else syncedGodIds[pos - 1] = 71160 + pos;
      } else {
        const avgTier = Math.floor(tiers.reduce((s, v) => s + v, 0) / coopNum);
        if (avgTier >= 1) syncedGodIds[pos - 1] = 71000 + avgTier * 10 + pos;
      }
    }
    return { syncedGodIds, syncedAdvList };
  }

  // Đồng bộ 1 Pet Origin: sao (TB 3 pet cộng hưởng), cấp (Pha Lê Cộng Hưởng, giới hạn theo trần sao),
  // +8% nếu 3 pet Thần Thoại, Phiến Đá (>=6★), Trang Sức (>=7★), và 4 ô Trang Bị / Thần Khí Cổ
  function syncOrigin(h, crystalLev, changed) {
    if (!h || !isOriginHero(h) || !heroOf(h.uid)) return;
    const o = ensureOrigin(h);
    const ob = originBasic();
    const coopNum = ob.coop_num || 3;
    const extraReq = ob.extra_percent_request || 17;
    const stoneReq = ob.stone_request || 6;
    const weaponReq = ob.weapon_request || 7;

    // Lọc danh sách coop hợp lệ (tồn tại, không phải chính nó, không phải Origin, không trùng)
    const seen = new Set();
    const cleanUids = [];
    const coopList = [];
    (o.coop_herouid_list || []).forEach(u => {
      u = +u;
      if (!u || u === h.uid || seen.has(u) || cleanUids.length >= coopNum) return;
      const ch = heroOf(u);
      if (!ch || isOriginHero(ch)) return;
      seen.add(u);
      cleanUids.push(u);
      coopList.push(ch);
    });
    const uidsChanged = cleanUids.length !== (o.coop_herouid_list || []).length || cleanUids.some((u, i) => u !== o.coop_herouid_list[i]);
    if (uidsChanged) o.coop_herouid_list = cleanUids;

    const fullCoop = coopList.length === coopNum;
    const avgStar = fullCoop
      ? Math.max(5, Math.min(15, Math.floor(coopList.reduce((s, c) => s + starOfHero(c), 0) / coopNum)))
      : 5;
    const targetCard = cardForOriginStar(h.hero_id, avgStar);
    const cardCap = Math.max(1, EVO.capOfCard(G, targetCard) || 100);
    const targetLev = Math.max(1, Math.min(crystalLev || 1, cardCap));
    const mythicBonus = fullCoop && coopList.every(c => potentialOf(c) >= extraReq);

    // Phiến Đá (mở từ 6 sao)
    let targetStoneAct = 0, targetStoneStage = 0;
    if (fullCoop && avgStar >= stoneReq) {
      targetStoneStage = Math.floor(coopList.reduce((s, c) => s + ((c.stone && c.stone.is_active) ? (c.stone.stone_stage || 0) : 0), 0) / coopNum);
      if (targetStoneStage > 0) targetStoneAct = 1;
    }

    // Trang Sức Riêng (mở từ 7 sao)
    let targetWpn = 0;
    if (fullCoop && avgStar >= weaponReq) {
      targetWpn = Math.floor(coopList.reduce((s, c) => s + (c.weapon_lev || 0), 0) / coopNum);
    }

    // Trang Bị 4 ô & Thần Khí Cổ
    const { syncedGodIds, syncedAdvList } = computeCoopGear(h, coopList, coopNum);
    const nextAdvList = syncedAdvList.map(x => ({ item_id: x.id, uid: 9000000 + h.uid * 10 + x.pos }));
    const nextOriginItems = syncedAdvList.length
      ? [{ origin_adv_god: syncedAdvList.map(x => ({ id: x.id, adv_god_info: { hero_uid: h.uid, god_lev: x.lev, god_exp: 0 } })) }]
      : [];

    const prevSig = JSON.stringify([
      h.card_id, h.lev, h.weapon_lev || 0, h.stone || null,
      h.hero_god_item || [], h.hero_adv_god_list || [], o.origin_item_info || [],
      coopCache[h.uid] ? coopCache[h.uid].mythicBonus : false,
    ]);

    h.card_id = targetCard;
    h.lev = targetLev;
    h.real_lev = targetLev;
    h.share_type = 0;
    h.share_pos = 0;
    h.weapon_lev = targetWpn;
    h.stone = { is_active: targetStoneAct, stone_stage: targetStoneStage };
    if (ctx.setStone) ctx.setStone(h.uid, targetStoneAct, targetStoneStage);
    h.hero_god_item = syncedGodIds.slice();
    h.hero_adv_god_list = nextAdvList;
    o.origin_item_info = nextOriginItems;
    coopCache[h.uid] = { mythicBonus, syncedGodIds, syncedAdvList };

    const nextSig = JSON.stringify([
      h.card_id, h.lev, h.weapon_lev || 0, h.stone || null,
      h.hero_god_item || [], h.hero_adv_god_list || [], o.origin_item_info || [],
      mythicBonus,
    ]);

    if (h.ref) G.recalc(h);
    if ((uidsChanged || prevSig !== nextSig) && changed) changed.add(h);
  }

  // Đồng bộ toàn bộ Pha Lê Cộng Hưởng + mọi Pet Origin đang sở hữu; nếu có send thì đẩy 4001 cho các pet đổi
  function syncAll(send, forceIncludeUids) {
    const changed = new Set();
    const crystalLev = syncCrystal(changed);
    ctx.heroes().forEach(h => {
      if (h && isOriginHero(h) && heroOf(h.uid)) syncOrigin(h, crystalLev, changed);
    });
    (forceIncludeUids || []).forEach(u => { const h = heroOf(u); if (h) changed.add(h); });
    if (send && changed.size) send(4001, { hero_list: [...changed] });
    return { crystalLev, changed: [...changed] };
  }

  function onHeroGone(uid, send) {
    uid = +uid;
    if (!uid) return;
    let touched = false;
    if (shareSlots[uid]) { delete shareSlots[uid]; touched = true; }
    Object.values(originMap).forEach(o => {
      if (o && Array.isArray(o.coop_herouid_list)) {
        const idx = o.coop_herouid_list.indexOf(uid);
        if (idx >= 0) { o.coop_herouid_list.splice(idx, 1); touched = true; }
      }
    });
    if (touched || send) syncAll(send);
  }

  const battleData = h => {
    if (!h) return [];
    const out = [];
    const mk = (CFG.marks || {})[h.hero_id];
    if (mk) out.push(Object.assign({}, mk));
    const o = originMap[h.uid];
    if (o && o.state) out.push({ type: 'origin_bonus', strengthen_lev: o.strengthen_lev, break_lev: o.break_lev, dev_lev: o.dev_lev });
    return out;
  };

  // cấp chiêu cho trận đấu: { 1: đại chiêu, 2: tiểu kỹ, 3: EXC, 7: thiên phú 4 } (chưa nâng = cấp 1)
  const skillLevels = h => {
    const o = h && originMap[h.uid];
    if (!o || !o.skill_list || !o.skill_list.length) return undefined;
    const lv = {}; o.skill_list.forEach(x => { lv[x.type] = x.skill_lev; });
    return lv;
  };

  const H = {
    5161: (r, send) => {
      const h = heroOf(r.uid);
      if (!h || isOriginHero(h)) return send(5161, { result: 3, uid: r.uid });
      const pos = Math.max(1, +r.pos || 1);
      // Nếu ô pos đang có pet khác thì gỡ pet cũ ra trước
      Object.keys(shareSlots).forEach(u => { if (shareSlots[u] === pos && +u !== h.uid) delete shareSlots[u]; });
      shareSlots[h.uid] = pos;
      syncAll(send, [h.uid]);
      send(5161, { result: 0, uid: h.uid });
    },
    5162: (r, send) => {
      const h = heroOf(r.uid);
      if (!h) return send(5162, { result: 3, uid: r.uid });
      delete shareSlots[h.uid];
      h.share_type = 0; h.share_pos = 0;
      h.lev = h.real_lev || 1;
      if (h.ref) G.recalc(h);
      syncAll(send, [h.uid]);
      send(5162, { result: 0, uid: h.uid });
    },
    5221: (r, send) => {
      const hid = +r.hero_id;
      let h = ctx.heroes().find(x => x.hero_id === hid && heroOf(x.uid));
      if (!h) {
        // Triệu hồi Pet Origin từ 50 mảnh (41001..41006) trực tiếp trong tab Pet Origin
        const hb = heroBasic()[hid] || {};
        const chipId = hb.chipitemid || (isOriginId(hid) ? 41000 + (hid - 300) : 0);
        const need = hb.item_num || 50;
        if (BAG && chipId) {
          if (!BAG.hasItems([[chipId, need]])) return send(5221, { result: 2, hero_id: hid, hero_uid: 0, card_id: 0 });
          BAG.takeItems([[chipId, need]], send);
        }
        if (ctx.spawnOrigin) h = ctx.spawnOrigin(hid);
      }
      if (!h) return send(5221, { result: 3, hero_id: hid, hero_uid: 0, card_id: 0 });
      activateOrigin(h);
      if (isOriginHero(h)) syncAll(send, [h.uid]);
      else { G.recalc(h); send(4001, { hero_list: [h] }); }
      send(5221, { result: 0, hero_id: h.hero_id, hero_uid: h.uid, card_id: h.card_id });
    },
    5222: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5222, { result: 3, hero_uid: r.hero_uid, skill_type: r.skill_type });
      const o = ensureOrigin(h); o.state = 1;
      let sk = o.skill_list.find(x => x.type === r.skill_type);
      if (!sk) { sk = { type: r.skill_type, skill_lev: 1, skill_id: [] }; o.skill_list.push(sk); }   // client coi chưa nâng là cấp 1
      const up = ((C.get('hero_origin_skill_up_json')[h.hero_id] || {})[r.skill_type]) || {};
      const next = up[sk.skill_lev + 1];
      if (!next) return send(5222, { result: 1, hero_uid: h.uid, skill_type: r.skill_type });           // đã tối đa
      const cost = (Array.isArray(next.uplevel_cost) ? next.uplevel_cost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5222, { result: 2, hero_uid: h.uid, skill_type: r.skill_type });
        BAG.takeItems(cost, send);
      }
      sk.skill_lev++; sk.skill_id = Array.isArray(next.skill_id) ? next.skill_id.slice() : [];
      send(4001, { hero_list: [h] });
      send(5222, { result: 0, hero_uid: h.uid, skill_type: r.skill_type });
    },
    5223: (r, send) => {
      const h = heroOf(r.hero_uid);
      if (!h || !isOriginHero(h)) return send(5223, { result: 3, hero_uid: r.hero_uid });
      const ob = originBasic();
      const coopNum = ob.coop_num || 3;
      const allowQua = Array.isArray(ob.coop_qua) && ob.coop_qua.length ? ob.coop_qua : [16, 17];
      const raw = Array.isArray(r.coop_herouid_list) ? r.coop_herouid_list.map(Number) : [];
      const uniq = [...new Set(raw.filter(u => u > 0 && u !== h.uid))];
      if (uniq.length !== coopNum) return send(5223, { result: 2, hero_uid: h.uid });
      for (const u of uniq) {
        const c = heroOf(u);
        if (!c || isOriginHero(c)) return send(5223, { result: 2, hero_uid: h.uid });
        if (!allowQua.includes(potentialOf(c))) return send(5223, { result: 2, hero_uid: h.uid });
        if (isCoopBound(u, h.uid)) return send(5223, { result: 4, hero_uid: h.uid });
      }
      const o = ensureOrigin(h);
      o.state = 1;
      o.coop_herouid_list = uniq;
      syncAll(send, [h.uid]);
      send(5223, { result: 0, hero_uid: h.uid });
    },
    5225: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5225, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h);
      let t = o.talent_list.find(x => x.node === r.coop_node_id);
      const curLev = t ? (t.talent_lev || 0) : 0;
      const tbl = ((C.get('hero_origin_talent_json') || {})[h.hero_id] || {})[r.coop_node_id] || {};
      const next = tbl[curLev + 1];
      if (!next) return send(5225, { result: 1, hero_uid: h.uid });
      if (next.need_development_lev && (o.dev_lev || 0) < next.need_development_lev) return send(5225, { result: 4, hero_uid: h.uid });
      const cost = (Array.isArray(next.uplevel_cost) ? next.uplevel_cost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5225, { result: 2, hero_uid: h.uid });
        BAG.takeItems(cost, send);
      }
      if (!t) { t = { node: r.coop_node_id, talent_lev: 0 }; o.talent_list.push(t); }
      t.talent_lev++;
      send(4001, { hero_list: [h] });
      send(5225, { result: 0, hero_uid: h.uid });
    },
    5226: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5226, { result: 3, hero_uid: r.hero_uid, dev_exp: 0 });
      const itemId = +r.item_id || 0, itemNum = Math.max(1, +r.item_num || 1);
      if (!itemId) return send(5226, { result: 1, hero_uid: h.uid, dev_exp: 0 });
      if (!BAG || !BAG.hasItems([[itemId, itemNum]])) return send(5226, { result: 2, hero_uid: h.uid, dev_exp: (ensureOrigin(h).dev_chips || 0) });
      BAG.takeItems([[itemId, itemNum]], send);
      const o = ensureOrigin(h); o.dev_chips = (o.dev_chips || 0) + itemNum;
      send(4001, { hero_list: [h] });
      send(5226, { result: 0, hero_uid: h.uid, dev_exp: o.dev_chips });
    },
    5227: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5227, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h); o.state = 1;
      const tbl = (C.get('hero_origin_develop_json') || {})[h.hero_id] || {};
      const next = tbl[(o.dev_lev || 0) + 1];
      if (!next) return send(5227, { result: 1, hero_uid: h.uid });
      if (next.need_total_chips && (o.dev_chips || 0) < next.need_total_chips) return send(5227, { result: 2, hero_uid: h.uid });
      const cost = (Array.isArray(next.node_cost) ? next.node_cost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5227, { result: 2, hero_uid: h.uid });
        BAG.takeItems(cost, send);
      }
      o.dev_lev = (o.dev_lev || 0) + 1; G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5227, { result: 0, hero_uid: h.uid });
    },
    5228: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5228, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h); o.state = 1;
      const tbl = (C.get('hero_origin_strengthen_json') || {})[h.hero_id] || {};
      const next = tbl[(o.strengthen_lev || 0) + 1];
      if (!next) return send(5228, { result: 1, hero_uid: h.uid });
      const rawCost = Array.isArray(next) ? next[0] : next.cost;
      const cost = (Array.isArray(rawCost) ? rawCost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5228, { result: 2, hero_uid: h.uid });
        BAG.takeItems(cost, send);
      }
      o.strengthen_lev = (o.strengthen_lev || 0) + 1; G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5228, { result: 0, hero_uid: h.uid });
    },
    5229: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5229, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h); o.state = 1;
      const tbl = (C.get('hero_origin_break_json') || {})[h.hero_id] || {};
      const next = tbl[(o.break_lev || 0) + 1];
      if (!next) return send(5229, { result: 1, hero_uid: h.uid });
      if (next.need_stren && (o.strengthen_lev || 0) < next.need_stren) return send(5229, { result: 4, hero_uid: h.uid });
      const cost = (Array.isArray(next.cost) ? next.cost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5229, { result: 2, hero_uid: h.uid });
        BAG.takeItems(cost, send);
      }
      o.break_lev = (o.break_lev || 0) + 1; G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5229, { result: 0, hero_uid: h.uid });
    },
  };

  const dump = () => ({ v: 2, origin: originMap, shareSlots });
  function load(d) {
    if (d) {
      Object.assign(originMap, d.origin || {});
      if (d.shareSlots && typeof d.shareSlots === 'object') {
        Object.assign(shareSlots, d.shareSlots);
      } else if (d.share && typeof d.share === 'object' && !Array.isArray(d.share)) {
        Object.keys(d.share).forEach(u => {
          const ent = d.share[u];
          if (ent && ent.share_pos > 0) shareSlots[+u] = ent.share_pos;
        });
      }
    }
    ctx.heroes().forEach(h => {
      // Mọi Pet Origin (301-306) đang sở hữu (không nằm trong del) luôn giữ trạng thái đã triệu hồi (state=1) khi load lại save!
      if (heroOf(h.uid) && isOriginHero(h)) activateOrigin(h);
      ready(h);
      if (h.ref && originMap[h.uid]) G.recalc(h);
    });
  }

  return {
    crystalLev: () => lastCrystal, usedSlots: () => Object.values(shareSlots),
    handlers: H, ready, ensureOrigin, activateOrigin, isOriginHero, isCoopBound,
    syncAll, onHeroGone, battleData, skillLevels, dump, load, originMap, shareSlots,
  };
}
module.exports = { make, CFG, isOriginId, isOriginHero };
