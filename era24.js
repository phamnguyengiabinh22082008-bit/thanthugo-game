// Thần Thú GO – ĐỜI 2024: các hệ thống mới của bản Trung.
//   Sinh Thái (4711–4713) · Dung Hợp Dị Giới (4741, 4742, 5241, 5251) · Thần Khí Cổ Đại (4751–4758, 5242)
//   Chiến Thuật (4766–4769) · Đồng Hành (4836–4840, 4858) · Chiến Giáp Tương Lai (5271, 5272) · Pha Lê Cộng Hưởng tiến hóa (5163–5167)
// Giá, chỉ số, điều kiện đều lấy từ bảng gốc 2024. Chỗ nào bản gốc để ở server (không có trong bảng) thì ghi TỰ ĐẶT.
const C = require('./cfg');
const PT = require('./potential_tables.json'), NP = require('./new_pets');

const CFG = {
  crystalMax: 600,          // TỰ ĐẶT: cấp trần của Pha Lê sau khi tiến hóa
  crystalNeedPet: 6,        // TỰ ĐẶT: số pet 12 sao cần có để nâng Pha Lê
  washRate: [100, 150, 200, 300, 400, 600, 800],  // TỰ ĐẶT: giá trị 7 bậc của một dòng tẩy luyện (1/10000)
  washWeight: [30, 25, 20, 12, 8, 4, 1],          // TỰ ĐẶT: tỷ lệ ra từng bậc
  giftVersion: 1,
  // quà để thử ngay các hệ thống mới, chỉ cho acc admin và bản offline
  adminItems: { fusion: 600, god: 600, armor: 1500, strategy: 200000, partner: 300 },
};
try { Object.assign(CFG, require('./era24.json')); } catch {}

const T = n => C.get(n + '_json') || {};
const WASH_ATTR = { 战斗中血量百分比: 106, 战斗中物攻百分比: 107, 战斗中特攻百分比: 109 };

function make(ctx) { // ctx: { G, BAG, role, heroes, live, heroOf, removeHeroes, lineupUids, starOf, stoneOf, syncCrystal, crystalLev, usedSlots, isFreshMP, addMail }
  const { G, BAG, role, heroOf } = ctx;
  const st = {
    eco: { 1: { lv: 0, exp: 0 }, 2: { lv: 0, exp: 0 }, 3: { lv: 0, exp: 0 }, 4: { lv: 0, exp: 0 } },
    fusion: {}, worn: {},                 // fusion: mã -> cấp; worn: uid -> { id, hide }
    gods: {}, godGeneral: 0,              // gods: mã -> { star, stren, brk, words, lock, uid, share }
    strat: {}, partner: {}, pgroup: {}, pev: {}, armor: {},
    crystal: { phase: 0, level: 0, open: 0 },
    gift: 0, day: '',
  };

  // ===== Quy đổi chỉ số: attr_json.value_type 2 là phần trăm (500 = 5%) của chỉ số gốc theo cấp và sao =====
  function addAttrs(out, h, list, mul) {
    const aj = T('attr');
    (list || []).forEach(([id, v]) => {
      const t = G.TYPE(id), a = aj[id];
      v *= mul === undefined ? 1 : mul;
      if (a && a.value_type === 2) { const base = (h.ref && h.ref[t] || 0) * G.fLevH(h) * G.fQuaH(h); v = Math.round(base * v / 10000); }
      if (v) out[t] = (out[t] || 0) + v;
    });
    return out;
  }
  const some = o => (Object.keys(o).length ? o : null);
  const powerOfList = list => { const m = {}; const aj = T('attr'); (list || []).forEach(([id, v]) => { if ((aj[id] || {}).value_type !== 2) m[G.TYPE(id)] = (m[G.TYPE(id)] || 0) + v; }); return G.powerOf(m); };
  const race = h => (T('hero_basic')[h.hero_id] || {}).race || 0;
  const rich = l => (l && l.length ? l : null);
  function pay(cost, send) { return !rich(cost) || BAG.takeItems(cost, send).ok; }
  function refresh(send, only) { // tính lại chỉ số rồi báo cho client
    const list = only ? only.filter(Boolean) : ctx.live();
    list.forEach(h => { if (h.ref) G.recalc(h); });
    const show = only ? list : list.filter(h => ctx.lineupUids().includes(h.uid)).concat(list.filter(h => !ctx.lineupUids().includes(h.uid)).slice(0, 24));
    if (send && show.length) send(4001, { hero_list: show });
    if (ctx.onChange) ctx.onChange();
  }

  // ===== 1. SINH THÁI =====
  const ecoRow = (t, lv) => (T('ecology_donate_upgrade')[t] || {})[lv];
  function ecoEvent(row) { // giá trị hiện tại của điều kiện đột phá
    if (!row || !row.event) return 0;
    if (row.event === 'lev') return role.lev || 1;
    const m = /hero_potential_star,(\d+),(\d+)/.exec(row.event);
    return m ? ctx.live().filter(h => ((PT.hero[h.hero_id] || {}).potential || 0) >= +m[1] && ctx.starOf(h) >= +m[2]).length : 0;
  }
  const mythNeed = lv => Math.min(st.eco[1].lv, st.eco[2].lv, st.eco[3].lv) >= lv;
  function ecoInfo(t) {
    const e = st.eco[t], next = ecoRow(t, e.lv + 1);
    let cap = e.lv; while (ecoRow(t, cap + 1) && !(ecoRow(t, cap + 1).param > 0)) cap++;
    const val = ecoEvent(next);
    let ok = 0;
    if (next) ok = t === 4 ? +(mythNeed(e.lv + 1) && val >= (next.param || 0)) : +(next.param > 0 && e.exp >= next.exp && val >= next.param);
    return { type: t, lv: e.lv, exp: e.exp, event_lev: cap, event_value: val, event_status: ok };
  }
  const sendEco = send => send(4711, { donate_list: [1, 2, 3, 4].map(ecoInfo) });
  function ecoAdd(t, exp) {
    const e = st.eco[t]; e.exp += exp;
    for (;;) {
      const n = ecoRow(t, e.lv + 1);
      if (!n) { e.exp = 0; break; }
      if (e.exp < n.exp) break;
      if (n.param > 0) { e.exp = n.exp; break; } // kẹt mốc, phải bấm Đột phá
      e.exp -= n.exp; e.lv++;
    }
  }
  const canDonate = (h, t) => h && race(h) === t && !(h.lock > 0) && ctx.starOf(h) >= 5 && ctx.starOf(h) <= 8 && (h.real_lev || h.lev) <= 1 && !h.share_type &&
    !ctx.lineupUids().includes(h.uid) && ((PT.hero[h.hero_id] || {}).potential || 0) < 15 && !(h.weapon_lev > 0) && !h.berry_eqm;

  // ===== 2. DUNG HỢP DỊ GIỚI =====
  const fusionOf = id => T('hero_fusion_id')[id];
  const fusionRow = (id, lv) => (T('hero_fusion_lev')[id] || {})[lv];
  const sendFusion = send => send(4741, { result: 0, fusion_list: Object.keys(st.fusion).map(id => ({ id: +id, lev: st.fusion[id] })) });

  // ===== 3. THẦN KHÍ CỔ ĐẠI =====
  const godB = id => T('hero_ancient_god_basic')[id];
  const godRow = (tb, id, lv) => (T('hero_ancient_god_' + tb)[id] || {})[lv];
  const sharePct = g => { // cộng hưởng: chủ lấy theo sao của mình, thần khí phụ lấy theo sao của chủ
    const own = g.share && g.share.length === 2 ? g : (g.now ? st.gods[g.now] : null);
    return own ? ((T('hero_ancient_god_resonance')[own.star] || {}).share_percent || 0) : 0;
  };
  function godAttrs(id) {
    const g = st.gods[id]; if (!g) return [];
    const s = godRow('strengthen', id, g.stren) || {}, r = godRow('star', id, g.star) || {}, b = godRow('break', id, g.brk) || {};
    const k = 1 + sharePct(g) / 10000;
    return (s.stren_attr || []).map(([a, v]) => [a, Math.round(v * k)]).concat(r.star_attr || [], b.break_attr || []);
  }
  function wordAttrs(id) {
    const g = st.gods[id]; if (!g) return [];
    const gain = 1 + ((godRow('break', id, g.brk) || {}).attr_percent || 0) / 10000;
    return Object.values(g.words || {}).map(w => [w.a, Math.round(w.v * gain)]);
  }
  const godInfo = id => {
    const g = st.gods[id];
    return {
      god_id: +id, star: g.star, real_star: g.star, quality: (godB(id) || {}).god_qua || 1, stren_lev: g.stren, break_lev: g.brk,
      power: powerOfList(godAttrs(id)), word_power: powerOfList(wordAttrs(id)), eqm_hero_uid: g.uid || 0, now_share_id: g.now || 0, share_list: g.share || [],
      word_lock_list: Object.keys(g.words || {}).map(i => ({ index: +i, is_lock: g.lock && g.lock[i] ? 1 : 0 })),
      attr_list: Object.keys(g.words || {}).map(i => ({ index: +i, word_index: g.words[i].w, attr_list: [{ key: g.words[i].a, value: g.words[i].v }] })),
    };
  };
  const sendGods = send => send(4751, { result: 0, is_general: st.godGeneral, ancient_god_list: Object.keys(st.gods).map(godInfo) });
  function rollWord() {
    const lib = T('hero_ancient_god_wash_library'), n = Object.keys(lib).length, groups = Math.floor(n / 7);
    let x = Math.random() * CFG.washWeight.reduce((a, b) => a + b, 0), q = 0;
    while (q < 6 && (x -= CFG.washWeight[q]) >= 0) q++;
    const w = Math.floor(Math.random() * groups) * 7 + q + 1, desc = (lib[w] || {}).word_desc || '';
    const aj = T('attr');
    let a = WASH_ATTR[desc] || +(Object.keys(aj).find(k => aj[k].name === desc && +k > 100 && aj[k].mod === 0) || 0);
    if (!a) a = /减伤/.test(desc) ? 121 : 117;
    return { w, a, v: CFG.washRate[q] };
  }
  function openWords(g) { Object.values(T('hero_ancient_god_wash')).forEach(r => { g.words = g.words || {}; if (g.stren >= r.need_stren && !g.words[r.word_index]) g.words[r.word_index] = rollWord(); }); }
  function godCost(cost) { // cho phép bù bằng Thần Khí vạn năng khi người chơi đã bật
    if (!st.godGeneral) return cost;
    const out = [];
    (cost || []).forEach(([id, num]) => {
      const have = Math.min(num, BAG.count(id)); if (have) out.push([id, have]);
      let left = num - have; const x = T('hero_ancient_god_interflow')[id] || {};
      [x.first_id, x.second_id].forEach(y => { if (y && left > 0) { const n = Math.min(left, BAG.count(y)); if (n) { out.push([y, n]); left -= n; } } });
      if (left > 0) out.push([id, left + have]);
    });
    return out;
  }

  // ===== 4. CHIẾN THUẬT =====
  const strat = t => st.strat[t] || { lev: 0, star: 0, skill: 0 };
  const stratMsg = t => { const s = strat(t); return { type: +t, lev: s.lev, star: s.star, skill_lev: s.skill }; };
  const stratTypes = () => Object.keys(T('strategy_basic')).filter(t => T('strategy_basic')[t].is_open);
  const sendStrat = send => send(4766, { result: 0, data_list: stratTypes().map(stratMsg) });

  // ===== 5. ĐỒNG HÀNH =====
  const evOf = id => T('partner_attr_addup')[id];
  function evValue(e) {
    if (!e) return 0;
    const m = /hero_potential_star,(\d+),(\d+)/.exec(e.event);
    if (m) return ctx.live().filter(h => ((PT.hero[h.hero_id] || {}).potential || 0) >= +m[1] && ctx.starOf(h) >= +m[2]).length;
    if (e.event === 'dun_main') return ctx.stage ? ctx.stage() : 0;
    return st.pev[e.event.replace(/[{}]/g, '')] || 0;
  }
  function partnerAttrs(id) {
    const p = st.partner[id], c = T('partner')[id]; if (!p || !c || !(p.lev > 0)) return [];
    const out = [];
    (c.basic_attr || []).forEach(([a, v]) => out.push([a, v]));
    (c.lev_attr || []).forEach(([a, v]) => out.push([a, v * (p.lev - 1)]));
    (c.star_attr || []).forEach(([a, v]) => out.push([a, v * p.star]));
    if (c.passitive_type === 1) (c.passitive_value || []).forEach(([a, v], i) => out.push([a, v + (((c.passitive_growth || [])[i] || [])[1] || 0) * p.star]));
    if (c.passitive_type === 3) (c.passitive_value || []).forEach(x => {
      const e = evOf(x), n = e ? Math.min(e.max_times, Math.floor(evValue(e) / e.event_value)) : 0;
      if (n) e.basic_attr.forEach(([a, v]) => out.push([a, (v + (e.growth_attr || 0) * p.star) * n]));
    });
    return out;
  }
  const groupRow = (g, i) => (T('partner_suit')[g] || {})[i];
  const allPartner = () => {
    const out = []; Object.keys(st.partner).forEach(id => out.push(...partnerAttrs(id)));
    Object.keys(st.pgroup).forEach(g => out.push(...((groupRow(g, st.pgroup[g]) || {}).attr || [])));
    return out;
  };
  const mergeAttr = l => { const m = {}; l.forEach(([a, v]) => { m[a] = (m[a] || 0) + v; }); return Object.keys(m).map(k => ({ key: +k, value: m[k] })); };
  function sendPartner(send) {
    const all = allPartner();
    send(4836, {
      result: 0, power: powerOfList(all), attr_list: mergeAttr(all),
      task_list: Object.values(T('partner_attr_addup')).filter(e => e && e.event).map(e => {
        const v = evValue(e), n = Math.min(e.max_times, Math.floor(v / e.event_value));
        return { task_id: e.passitive_type3_id, status: n >= e.max_times ? 2 : 1, finish_num: Math.min(v, e.event_value * e.max_times), need_num: e.event_value * e.max_times, event_value: e.event_value,
          basic_attr: e.basic_attr.map(([key, value]) => ({ key, value })), growth_attr: e.growth_attr || 0, desc: e.desc || '' };
      }),
      partner_list: Object.keys(T('partner')).map(id => ({ id: +id, lev: (st.partner[id] || {}).lev || 0, star: (st.partner[id] || {}).star || 0 })),
      group_list: Object.keys(T('partner_suit')).map(g => ({ group_id: +g, index: st.pgroup[g] || 0 })),
    });
  }

  // ===== 6. CHIẾN GIÁP TƯƠNG LAI =====
  const arB = hid => T('armour_basic')[hid];
  const arLev = (hid, lv) => (T('armour_upGrade')[hid] || {})[lv];
  const arStar = (hid, s) => (T('armour_upStar')[hid] || {})[s];

  // ===== 7. PHA LÊ CỘNG HƯỞNG TIẾN HÓA =====
  const shareCfg = () => { const b = T('hero_share_basic'); return b.evolution_lev ? b : (Object.values(b)[0] || {}); };
  const slotCfg = n => T('hero_share_extraopen')[n];
  const maxSlots = () => Object.keys(T('hero_share_extraopen')).length || 12;
  function openSlots() { // ô đã mở theo cấp Trainer như trước giờ vẫn giữ, không khóa lại ô đang có pet
    const byLev = Object.values(T('hero_share')).filter(x => x && x.needLev <= role.lev).length;
    return Math.min(maxSlots(), Math.max(2, byLev, st.crystal.open, ...ctx.usedSlots()));
  }
  const crystalCost = lv => [[1, 200000 * Math.ceil(lv / 20)], [27, 100000 * Math.ceil(lv / 20)]]; // TỰ ĐẶT
  function crystalInfo() {
    const c = st.crystal, o = openSlots(), n = slotCfg(o + 1) || {}, level = c.phase ? Math.max(c.level, ctx.crystalLev()) : ctx.crystalLev();
    return {
      level, max_level: CFG.crystalMax, level_up_items: c.phase && level < CFG.crystalMax ? crystalCost(level).map(([id, num]) => ({ id, num })) : [],
      open_cost_items: (n.cost_item || []).map(([id, num]) => ({ id, num })), open_cost_gold: (n.cost_gold || []).map(([id, num]) => ({ id, num })),
      open_nums: o, max_nums: maxSlots(), phase: c.phase, need_pet_num: CFG.crystalNeedPet, slot_list: [],
    };
  }

  // ===== Cộng chỉ số vào pet =====
  let fusAll = null, arAll = null, ptAll = null, stAll = null;
  const dirty = () => { fusAll = arAll = ptAll = stAll = null; };
  G.registerSource('ecology', h => {
    const r = race(h), rows = [];
    if (r >= 1 && r <= 3) rows.push(ecoRow(r, st.eco[r].lv)); else if (r >= 4) rows.push(ecoRow(4, st.eco[4].lv));
    const out = {}; rows.forEach(x => x && addAttrs(out, h, x.lv_attr)); return some(out);
  });
  G.registerSource('fusion', h => {
    if (!fusAll) { fusAll = []; Object.keys(st.fusion).forEach(id => fusAll.push(...((fusionRow(id, st.fusion[id]) || {}).attr || []))); }
    return fusAll.length ? some(addAttrs({}, h, fusAll)) : null;
  });
  G.registerSource('strategy', h => {
    if (!stAll) { stAll = []; Object.keys(st.strat).forEach(t => { const s = st.strat[t]; stAll.push(...(((T('strategy_level_up')[t] || {})[s.lev] || {}).attr || []), ...(((T('strategy_star_up')[t] || {})[s.star] || {}).attr || [])); }); }
    return stAll.length ? some(addAttrs({}, h, stAll)) : null;
  });
  G.registerSource('partner', h => { if (!ptAll) ptAll = allPartner(); return ptAll.length ? some(addAttrs({}, h, ptAll)) : null; });
  G.registerSource('ancient_god', h => {
    const id = Object.keys(st.gods).find(k => st.gods[k].uid === h.uid);
    return id ? some(addAttrs({}, h, godAttrs(id).concat(wordAttrs(id)))) : null;
  });
  G.registerSource('armor', h => {
    if (!arAll) { arAll = []; Object.keys(st.armor).forEach(u => { const x = heroOf(+u); if (x && st.armor[u].star > 0) arAll.push(...((arStar(x.hero_id, st.armor[u].star) || {}).attr || [])); }); }
    const out = {}; addAttrs(out, h, arAll);
    const a = st.armor[h.uid];
    if (a && a.star > 0) { addAttrs(out, h, (arLev(h.hero_id, a.lev) || {}).attr); addAttrs(out, h, (arStar(h.hero_id, a.star) || {}).attr_self); }
    return some(out);
  });

  // Phần 2024 của một pet, up2024.js ghép vào gói hero_info
  function heroExtra(h) {
    const w = st.worn[h.uid], id = Object.keys(st.gods).find(k => st.gods[k].uid === h.uid), a = st.armor[h.uid];
    return {
      fusion_id: w ? w.id : 0, fusion_is_hide: w && w.hide ? 1 : 0, armor_info: { lev: a ? a.lev : 0, star: a ? a.star : 0 },
      ancient_god: id ? { ancient_god: godInfo(id), star_lev: st.gods[id].star } : {}, potential: (PT.hero[h.hero_id] || {}).potential || 0,
    };
  }
  // Hiệu ứng trong trận: dòng "战斗中提升X%特攻/物攻/血量" của da dị giới (cộng thẳng khi vào trận)
  function battleData(h) {
    const out = [], w = st.worn[h.uid], P = T('skill_passivity');
    const val = k => (h.attr.find(a => a.key === k) || {}).value || 0;
    const row = w && fusionRow(w.id, st.fusion[w.id]);
    ((row && row.skill) || []).forEach(sid => {
      const p = P[sid], d = p ? String(p[7] || p.desc || '') : '';
      let m = /提升(\d+(?:\.\d+)?)%(特攻|物攻)/.exec(d); if (m) { const k = m[2] === '特攻' ? 35 : 2; out.push({ type: 'stat', stat: k, value: Math.round(val(k) * m[1] / 100) }); }
      m = /(?:最大)?(?:血量|生命)\D{0,4}(\d+(?:\.\d+)?)%/.exec(d); if (m) out.push({ type: 'stat', stat: 1, value: Math.round(val(1) * m[1] / 100) });
    });
    return out;
  }

  // Nhãn gắn vào pet khi vào trận (era24_battle.js đọc): sao Chiến Giáp, hình đang mặc, Chiến Thuật của đội
  function battleTag(h, stratType) {
    const w = st.worn[h.uid], a = st.armor[h.uid], b = a && a.star > 0 && arB(h.hero_id), god = Object.keys(st.gods).find(k => st.gods[k].uid === h.uid), s = strat(stratType || 1);
    return { armor: b ? a.star : 0, armorId: b ? b.fusion_id : 0, fusion: w ? w.id : 0, hide: w && w.hide ? 1 : 0, god: +god || 0, godStar: god ? st.gods[god].star : 0,
      strat: s.lev > 0 && s.skill > 0 && stratTypes().includes(String(stratType || 1)) ? { type: +stratType || 1, skill: s.skill, star: s.star } : null };
  }

  const H = {
    // --- Sinh Thái ---
    4711: (r, send) => sendEco(send),
    4712: (r, send) => {
      const t = +r.type, list = [...new Set(r.ids || [])].slice(0, 6).map(heroOf);
      if (!(t >= 1 && t <= 3) || !list.length || !list.every(h => canDonate(h, t))) return send(4712, { result: 1, type: t });
      let exp = 0; list.forEach(h => { exp += (T('ecology_donate_exp')[ctx.starOf(h)] || {}).exp || 0; });
      ctx.removeHeroes(list.map(h => h.uid), send); ecoAdd(t, exp);
      sendEco(send); send(4712, { result: 0, type: t }); refresh(send);
    },
    4713: (r, send) => {
      const t = +r.type, e = st.eco[t]; if (!e || !ecoInfo(t).event_status) return send(4713, { result: 1, type: t });
      const pre = e.lv; e.lv++; e.exp = 0;
      sendEco(send); send(4713, { result: 0, type: t, pre_lv: pre, after_lv: e.lv }); refresh(send);
    },
    // --- Dung Hợp Dị Giới ---
    4741: (r, send) => sendFusion(send),
    4742: (r, send) => {
      const id = +r.id, cur = st.fusion[id] || 0, n = fusionRow(id, cur + 1);
      if (!fusionOf(id) || !n) return send(4742, { result: 1, id });
      if (!pay(n.cost, send)) return send(4742, { result: 2, id });
      st.fusion[id] = cur + 1; dirty(); sendFusion(send); send(4742, { result: 0, id }); refresh(send);
    },
    5241: (r, send) => {
      const h = heroOf(r.hero_uid), id = +r.fusion_id || 0;
      if (!h || (id && (!(st.fusion[id] > 0) || (fusionOf(id) || {}).hero_id !== h.hero_id))) return send(5241, { result: 1, hero_uid: r.hero_uid, fusion_id: id });
      if (id) { Object.keys(st.worn).forEach(u => { if (st.worn[u].id === id) { delete st.worn[u]; const o = heroOf(+u); if (o && o !== h) send(4001, { hero_list: [o] }); } }); st.worn[h.uid] = { id, hide: 0 }; } else delete st.worn[h.uid];
      send(4001, { hero_list: [h] }); send(5241, { result: 0, hero_uid: h.uid, fusion_id: id });
    },
    5251: (r, send) => {
      const w = st.worn[r.hero_uid]; if (w) w.hide = r.is_hide ? 1 : 0;
      const h = heroOf(r.hero_uid); if (h) send(4001, { hero_list: [h] });
      send(5251, { result: w ? 0 : 1, hero_uid: r.hero_uid, is_hide: r.is_hide });
    },
    // --- Thần Khí Cổ Đại ---
    4751: (r, send) => sendGods(send),
    4752: (r, send) => {
      const id = +r.god_id, b = godB(id);
      if (!b || st.gods[id]) return send(4752, { result: 1, god_id: id });
      if (!pay(b.active_cost, send)) return send(4752, { result: 2, god_id: id });
      const g = st.gods[id] = { star: 1, stren: 1, brk: 0, words: {}, lock: {}, uid: 0, share: [], now: 0 }; openWords(g);
      sendGods(send); send(4752, { result: 0, god_id: id });
    },
    4753: (r, send) => {
      const id = +r.god_id, g = st.gods[id], n = g && godRow('strengthen', id, g.stren + 1);
      if (!n) return send(4753, { result: 1, god_id: id });
      if (!pay(n.stren_cost, send)) return send(4753, { result: 2, god_id: id });
      g.stren++; openWords(g); sendGods(send); send(4753, { result: 0, god_id: id }); if (g.uid) refresh(send, [heroOf(g.uid)]);
    },
    4754: (r, send) => {
      const id = +r.god_id, g = st.gods[id], n = g && godRow('break', id, g.brk + 1);
      if (!n || g.stren < (n.need_stren_lev || 0)) return send(4754, { result: 1, god_id: id });
      if (!pay(n.break_cost, send)) return send(4754, { result: 2, god_id: id });
      g.brk++; sendGods(send); send(4754, { result: 0, god_id: id }); if (g.uid) refresh(send, [heroOf(g.uid)]);
    },
    4755: (r, send) => {
      const id = +r.god_id, g = st.gods[id], n = g && godRow('star', id, g.star + 1);
      if (!n) return send(4755, { result: 1, god_id: id });
      if (!pay(godCost(n.star_cost), send)) return send(4755, { result: 2, god_id: id });
      g.star++; sendGods(send); send(4755, { result: 0, god_id: id }); if (g.uid) refresh(send, [heroOf(g.uid)]);
    },
    4756: (r, send) => {
      const id = +r.god_id, g = st.gods[id]; if (!g) return send(4756, { result: 1, god_id: id });
      g.lock = {}; (r.word_lock_list || []).forEach(x => { if (x.is_lock) g.lock[x.index] = 1; });
      const c = T('hero_ancient_god_common'), base = c.reset_cost ? c : (Object.values(c)[0] || {}), open = Object.keys(g.words).filter(i => !g.lock[i]);
      if (!open.length) return send(4756, { result: 1, god_id: id });
      const n = Object.keys(g.lock).length, cost = (base.reset_cost || []).concat(n ? (base.lock_cost || []).map(([a, v]) => [a, v * n]) : []);
      if (!pay(cost, send)) return send(4756, { result: 2, god_id: id });
      open.forEach(i => { g.words[i] = rollWord(); }); sendGods(send); send(4756, { result: 0, god_id: id }); if (g.uid) refresh(send, [heroOf(g.uid)]);
    },
    4757: (r, send) => {
      const id = +r.god_id, g = st.gods[id], l = [...new Set(r.share_god_id_list || [])].map(Number);
      if (!g || g.now || (l.length && (l.length !== 2 || l.some(x => x === id || !st.gods[x] || (st.gods[x].now && st.gods[x].now !== id) || (st.gods[x].share || []).length)))) return send(4757, { result: 1, god_id: id });
      const hs = new Set([g.uid]); (g.share || []).forEach(x => { if (st.gods[x]) { st.gods[x].now = 0; hs.add(st.gods[x].uid); } });
      g.share = l; l.forEach(x => { st.gods[x].now = id; hs.add(st.gods[x].uid); });
      sendGods(send); send(4757, { result: 0, god_id: id }); refresh(send, [...hs].filter(Boolean).map(heroOf));
    },
    4758: (r, send) => { st.godGeneral = st.godGeneral ? 0 : 1; send(4758, { result: 0, is_general: st.godGeneral }); },
    5242: (r, send) => {
      const h = heroOf(r.hero_uid), id = +r.ancient_god_id || 0, need = PT.hero[(h || {}).hero_id] || {};
      if (!h || (id && !st.gods[id]) || (id && (ctx.starOf(h) < 5 || (need.potential || 0) < 15))) return send(5242, { result: 1, hero_uid: r.hero_uid, ancient_god_id: id });
      const hs = [h]; Object.values(st.gods).forEach(g => { if (g.uid === h.uid) g.uid = 0; });
      if (id) { const g = st.gods[id]; if (g.uid) hs.push(heroOf(g.uid)); g.uid = h.uid; }
      refresh(send, hs); sendGods(send); send(5242, { result: 0, hero_uid: h.uid, ancient_god_id: id });
    },
    // --- Chiến Thuật ---
    4766: (r, send) => sendStrat(send),
    4767: (r, send) => {
      const t = +r.type, s = strat(t), n = (T('strategy_level_up')[t] || {})[s.lev + 1];
      if (!stratTypes().includes(String(t)) || !n) return send(4767, { result: 1, type: t });
      if (!pay(n.cost, send)) return send(4767, { result: 2, type: t });
      st.strat[t] = { lev: s.lev + 1, star: s.star, skill: Math.max(1, s.skill) }; dirty(); sendStrat(send); send(4767, { result: 0, type: t }); refresh(send);
    },
    4768: (r, send) => {
      const t = +r.type, s = strat(t), n = (T('strategy_star_up')[t] || {})[s.star + 1];
      if (!s.lev || !n) return send(4768, { result: 1, type: t });
      if (!pay(n.cost, send)) return send(4768, { result: 2, type: t });
      s.star++; dirty(); sendStrat(send); send(4768, { result: 0, type: t }); refresh(send);
    },
    4769: (r, send) => {
      const t = +r.type, s = strat(t), n = (T('strategy_skill_up')[t] || {})[s.skill + 1];
      if (!s.lev || !n) return send(4769, { result: 1, type: t });
      if (!pay(n.cost, send)) return send(4769, { result: 2, type: t });
      s.skill++; sendStrat(send); send(4769, { result: 0, type: t });
    },
    // --- Đồng Hành ---
    4836: (r, send) => sendPartner(send),
    4840: (r, send) => {
      const id = +r.partner_id, c = T('partner')[id], n = c && ((T('partner_upstar')[c.potential] || {})[0] || {}).cost;
      if (!c || (st.partner[id] && st.partner[id].lev > 0)) return send(4840, { result: 1, partner_id: id });
      if (!pay([[c.item_id, n || 10]], send)) return send(4840, { result: 2, partner_id: id });
      st.partner[id] = { lev: 1, star: 0 }; dirty(); sendPartner(send); send(4840, { result: 0, partner_id: id }); refresh(send);
    },
    4838: (r, send) => {
      const id = +r.partner_id, p = st.partner[id], c = T('partner')[id], n = p && c && (T('partner_upgrade')[c.potential] || {})[p.lev + 1];
      if (!n || p.star < (n.need_star || 0)) return send(4838, { result: 1, partner_id: id });
      if (!pay(n.cost, send)) return send(4838, { result: 2, partner_id: id });
      p.lev++; dirty(); sendPartner(send); send(4838, { result: 0, partner_id: id }); refresh(send);
    },
    4837: (r, send) => {
      const id = +r.partner_id, p = st.partner[id], c = T('partner')[id], n = p && c && (T('partner_upstar')[c.potential] || {})[p.star + 1];
      if (!n) return send(4837, { result: 1, partner_id: id });
      const b = T('partner_basic'), base = b.transfer_item ? b : (Object.values(b)[0] || {}), conv = (base.transfer_item || []).find(x => x[0] === c.potential);
      if (!pay([[p.star >= (base.transter_star || 10) && conv ? conv[1] : c.item_id, n.cost]], send)) return send(4837, { result: 2, partner_id: id });
      p.star++; dirty(); sendPartner(send); send(4837, { result: 0, partner_id: id }); refresh(send);
    },
    4839: (r, send) => {
      const g = +r.group_id, n = groupRow(g, (st.pgroup[g] || 0) + 1), mem = Object.values(T('partner')).filter(p => p.group_id === g);
      if (!n || !mem.length || !mem.every(p => (st.partner[p.partner_id] || {}).lev > 0 && st.partner[p.partner_id].star >= (n.need_star || 0))) return send(4839, { result: 1, group_id: g });
      st.pgroup[g] = (st.pgroup[g] || 0) + 1; dirty(); sendPartner(send); send(4839, { result: 0, group_id: g }); refresh(send);
    },
    4858: (r, send) => send(4858, { result: 0, power: powerOfList(partnerAttrs(+r.partner_id)) }),
    // --- Chiến Giáp Tương Lai ---
    5272: (r, send) => {
      const h = heroOf(r.hero_uid), a = h && (st.armor[h.uid] || { lev: 0, star: 0 }), c = h && arB(h.hero_id) && arStar(h.hero_id, a.star), n = c && arStar(h.hero_id, a.star + 1);
      if (!n || a.lev < (c.need_lev || 0)) return send(5272, { result: 1, hero_uid: r.hero_uid });
      if (!a.star) { const l = arLev(h.hero_id, 1) || {}; if (ctx.starOf(h) < (l.need_pet_star || 0) || ctx.stoneOf(h) < (l.need_stone_lev || 0)) return send(5272, { result: 3, hero_uid: h.uid }); }
      if (!pay(c.cost, send)) return send(5272, { result: 2, hero_uid: h.uid });
      st.armor[h.uid] = { star: a.star + 1, lev: Math.max(1, a.lev) }; dirty(); refresh(send, [h].concat(ctx.lineupUids().map(heroOf).filter(x => x && x !== h))); send(5272, { result: 0, hero_uid: h.uid });
    },
    5271: (r, send) => {
      const h = heroOf(r.hero_uid), a = h && st.armor[h.uid], c = a && arLev(h.hero_id, a.lev), n = c && arLev(h.hero_id, a.lev + 1);
      if (!n) return send(5271, { result: 1, hero_uid: r.hero_uid });
      if (!pay(c.cost, send)) return send(5271, { result: 2, hero_uid: h.uid });
      a.lev++; refresh(send, [h]); send(5271, { result: 0, hero_uid: h.uid });
    },
    // --- Pha Lê Cộng Hưởng ---
    5166: (r, send) => send(5166, Object.assign({ result: 0 }, crystalInfo())),
    5163: (r, send) => {
      if (st.crystal.phase || ctx.crystalLev() < (shareCfg().evolution_lev || 340)) return send(5163, Object.assign({ result: 1 }, crystalInfo()));
      st.crystal.phase = 1; st.crystal.level = ctx.crystalLev(); ctx.syncCrystal(send); send(5163, Object.assign({ result: 0 }, crystalInfo()));
    },
    5164: (r, send) => {
      const i = crystalInfo();
      if (!i.phase || i.level >= i.max_level || ctx.live().filter(h => ctx.starOf(h) >= 12).length < CFG.crystalNeedPet) return send(5164, Object.assign({ result: 1 }, i));
      if (!pay(crystalCost(i.level), send)) return send(5164, Object.assign({ result: 2 }, i));
      st.crystal.level = i.level + 1; ctx.syncCrystal(send); send(5164, Object.assign({ result: 0 }, crystalInfo()));
    },
    5165: (r, send) => {
      const o = openSlots(), n = slotCfg(o + 1);
      if (!n || !pay(+r.type === 2 ? n.cost_gold : (BAG.hasItems(n.cost_item || []) ? n.cost_item : n.cost_gold), send)) return send(5165, Object.assign({ result: n ? 2 : 1 }, crystalInfo()));
      st.crystal.open = o + 1; send(5165, Object.assign({ result: 0 }, crystalInfo()));
    },
    5167: (r, send) => send(5167, { result: 0, share_slot: { pos: +r.pos || 0, cd_end_time: 0 } }),
    // --- Chúc Phúc: các thẻ pet từng có ---
    5173: (r, send) => send(5173, { result: 0, card_list: [...new Set(ctx.live().map(h => h.card_id))] }),
  };

  function pushInit(send) { sendEco(send); sendFusion(send); sendGods(send); sendStrat(send); sendPartner(send); H[5166]({}, send); H[5173]({}, send); }
  const bump = (ev, n) => { st.pev[ev] = (st.pev[ev] || 0) + (n || 1); ptAll = null; };

  function kit() { // đủ nguyên liệu để mở thử từng hệ thống
    const q = CFG.adminItems, m = [];
    Object.keys(T('hero_fusion_lev')).forEach(id => { const c = (fusionRow(id, 1) || {}).cost; if (c) m.push([c[0][0], q.fusion]); });
    Object.values(T('hero_ancient_god_basic')).forEach(b => { if (b.show && b.active_cost) m.push([b.active_cost[0][0], q.god]); });
    [[26001, 500000], [26002, 50000], [26003, 50000], [26004, 2000], [30001, 60000], [28102, 5000], [57001, 100000], [10059, 5000]].forEach(x => m.push(x));
    Object.values(T('armour_basic')).forEach(a => m.push([a.item_direction, q.armor]));
    stratTypes().forEach(t => { const c = ((T('strategy_level_up')[t] || {})[1] || {}).cost; if (c) m.push([c[0][0], q.strategy]); });
    Object.values(T('partner')).forEach(p => m.push([p.item_id, q.partner]));
    // nguyên liệu của các bậc sau (bậc đầu ở trên chưa nhắc tới)
    const have = new Set(m.map(x => x[0]));
    const rest = x => { if (!Array.isArray(x)) return; if (typeof x[0] === 'number') { if (x[0] > 1000 && !have.has(x[0])) { have.add(x[0]); m.push([x[0], 20000]); } } else x.forEach(rest); };
    ['strategy_level_up', 'strategy_star_up', 'strategy_skill_up', 'armour_upGrade', 'armour_upStar', 'hero_fusion_lev', 'partner_upgrade'].forEach(n => Object.values(T(n)).forEach(o => Object.values(o).forEach(r => rest(r && r.cost))));
    Object.values(T('hero_ancient_god_interflow')).forEach(r => [r.first_id, r.second_id].forEach(i => { if (i && !have.has(i)) { have.add(i); m.push([i, 200]); } }));
    ((T('partner_basic').transfer_item) || (Object.values(T('partner_basic'))[0] || {}).transfer_item || []).forEach(x => { if (!have.has(x[1])) m.push([x[1], 2000]); });
    return m;
  }
  function gift() { if (ctx.isFreshMP || st.gift >= CFG.giftVersion) return; st.gift = CFG.giftVersion; BAG.giveItems(kit()); if (ctx.spawnPet) NP.IDS.forEach(id => ctx.spawnPet(id)); }
  const onHeroGone = u => { delete st.worn[u]; if (st.armor[u]) { delete st.armor[u]; dirty(); } Object.values(st.gods).forEach(g => { if (g.uid === u) g.uid = 0; }); };
  const load = d => { if (d && d.st) Object.keys(st).forEach(k => { if (d.st[k] !== undefined) st[k] = d.st[k]; }); dirty(); };
  return { handlers: H, dump: () => ({ v: 1, st }), load, gift, kit, pushInit, heroExtra, stratMsg, battleData, battleTag, onHeroGone, bump, addAttrs, state: st, crystalFloor: () => (st.crystal.phase ? st.crystal.level : 0) };
}
module.exports = { make, CFG };
