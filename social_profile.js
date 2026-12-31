// Thần Thú GO – Đợt 7 (Social & Profile):
// - Mở sẵn Thẻ Tuần/Tháng/Nửa năm (attr 23/24/25 = 1) -> mở khóa Bỏ qua trận & Tăng tốc x2/x3 + Tự động chiến đấu
// - Đổi tên/Avatar/Khung (4002–4005), Danh hiệu cộng chỉ số thật (4381–4385), Huy chương (4730–4732)
// - Hòm thư / Mail (4101–4107), Bạn bè & Xem đội hình người khác (4411–4420)
// - Đồ Giám Pokédex cộng chỉ số thật (4321–4325), Thành tựu (4351–4354)
// - Chiến báo / Replay (15003, 15005), Nhập Giftcode trực tiếp trong game (9310)
const C = require('./cfg');
const now = () => Math.floor(Date.now() / 1000);

function make(ctx) { // ctx: { role, heroes, live, heroOf, lineup, BAG, G, B, PVP, TK, getCurDun, getStage, hub }
  const { role, BAG, G, B, PVP, TK, hub } = ctx;

  // Chỉ mở sẵn Thẻ Tuần/Tháng/Nửa năm cho bản Offline/Admin; tài khoản mới Lv.1 VIP 0 chơi từ đầu như bản gốc!
  if (!ctx.isFreshMP) {
    [23, 24, 25].forEach(k => {
      let a = role.attr_list.find(x => x.key === k);
      if (!a) { a = { key: k, value: 1 }; role.attr_list.push(a); }
      else if (!a.value) a.value = 1;
    });
  }

  const st = {
    name: role.name || 'Binh',
    faceId: (role.role_icon && role.role_icon.face_id) || 1,
    frameId: (role.role_icon && role.role_icon.frame_id) || 0,
    frames: [0, 1, 2, 3, 4, 5],
    // Danh hiệu: title_id -> { status: 0=đã mở, 1=đang đeo, title_stage: 1.. }
    titles: {
      1: { title_id: 1, status: 1, valid_time: 0, title_stage: 1, bonusOn: false },
      2: { title_id: 2, status: 0, valid_time: 0, title_stage: 1, bonusOn: false },
      3: { title_id: 3, status: 0, valid_time: 0, title_stage: 1, bonusOn: false },
      4: { title_id: 4, status: 0, valid_time: 0, title_stage: 1, bonusOn: false },
      5: { title_id: 5, status: 0, valid_time: 0, title_stage: 1, bonusOn: false },
    },
    medalId: 101,
    medals: [{ id: 101, lev: 3, value: 500, is_new: 0 }],
    // Hòm thư khởi đầu (tài khoản mới Lv.1 VIP 0 chỉ nhận 1 thư chào mừng tân thủ gọn gàng)
    mails: ctx.isFreshMP ? [
      {
        mail_id: 1001, title: 'Chào mừng Huấn Luyện Viên mới!',
        content: 'Chào mừng bạn đến với Thần Thú GO! Hãy bắt đầu hành trình từ Lv.1 cùng Pichu. Bạn có thể bấm "Bỏ qua hướng dẫn" ở góc trên bên phải nếu đã quen cách chơi, và nhập Giftcode trong Cài đặt -> Mã đổi khi Admin phát mã quà nhé!',
        time: now() - 60, has_read: 0, has_get: 0,
        item_list: [{ id: 1, num: 10000 }, { id: 27, num: 2000 }],
      },
    ] : [
      {
        mail_id: 1001, title: 'Chào mừng đến Thần Thú GO Offline!',
        content: 'Cảm ơn bạn đã trải nghiệm bản Offline đầy đủ! Tặng bạn quà khởi đầu gồm Vé Gacha Cao Cấp, Kim Cương và Đá Đột Phá. Đã mở sẵn Thẻ Tháng (Bỏ qua trận & x3 tốc độ), Hồi sinh tướng, Boss Thế Giới, Điện Tinh Linh, Đập Trứng và Nhà Pet!',
        time: now() - 7200, has_read: 0, has_get: 0,
        item_list: [{ id: 2, num: 10000 }, { id: 10006, num: 50 }, { id: 20601, num: 20000 }, { id: 10055, num: 20 }],
      },
      {
        mail_id: 1002, title: 'Thưởng Xếp Hạng Đấu Trường',
        content: 'Chúc mừng Huấn Luyện Viên đạt thứ hạng cao tại Đấu Trường Offline. Nhận thưởng xu, kim cương và mảnh thần thú!',
        time: now() - 3600, has_read: 0, has_get: 0,
        item_list: [{ id: 1, num: 500000 }, { id: 2, num: 3000 }, { id: 10153, num: 5 }],
      },
      {
        mail_id: 1003, title: 'Danh sách Giftcode miễn phí',
        content: 'Bạn có thể nhập trực tiếp các mã trong Cài đặt -> Mã đổi: TANTHU, THANTHUGO, ECHDIEUKY, POKEMON, QUOCDAN, PICHU4SAO, GROUP3K, GROUP5K, GROUP8K, GROUP10K, MUNGRAMAT, MUNGGAMETOP1, MUNGSINHNHAT.',
        time: now() - 1800, has_read: 0, has_get: 0,
        item_list: [{ id: 2, num: 2000 }, { id: 27, num: 500000 }],
      },
      {
        mail_id: 1004, title: 'Quà cập nhật Đợt 7 (YouTube Audit)',
        content: 'Đã bổ sung Hồi sinh tướng 100% tài nguyên, Đồ Giám Pokédex, Danh Hiệu cộng chỉ số, Boss Thế Giới, Điện Tinh Linh, Đập Trứng Vàng, Nhà Pet, Thành Tựu, Chiến Báo Replay và Vòng Sáng Đội Hình!',
        time: now() - 300, has_read: 0, has_get: 0,
        item_list: [{ id: 10006, num: 30 }, { id: 10055, num: 30 }, { id: 13002, num: 2 }],
      },
    ],
    // Bạn bè (lấy mặc định 3 bot đầu làm bạn, 2 bot còn lại trong gợi ý)
    friends: [],
    blackList: [],
    applyList: [],
    // Đồ Giám Pokédex
    goldCardGroup: 0,
    normalArenaActive: {}, // area -> [group_index]
    pmdexCards: {},        // card_item_id -> num
    // Thành Tựu
    achDrawn: [],          // [index]
    achValDrawn: [],       // [target_achieve_point]
    // Chúc Phúc / Thần Hữu (Bless 5171–5172): group_id -> cấp đã xem (tắt chấm đỏ)
    blessSeen: {},
  };

  function initDefaults() {
    const bots = PVP.bots();
    if (hub) {
      // Online: lọc sạch bot giả cũ (100001..100005); Admin tự có đủ 5 Siêu Bot (900001..900005) trong Bạn bè để PK So Tài 1 chạm!
      const allowBotIds = new Set(bots.map(b => b.role_id));
      st.friends = (st.friends || []).filter(id => allowBotIds.has(id));
      st.applyList = (st.applyList || []).filter(id => allowBotIds.has(id));
      if (ctx.isAdmin) {
        bots.forEach(b => { if (!st.friends.includes(b.role_id)) st.friends.push(b.role_id); });
      }
    } else if (!st.friends.length) {
      st.friends = bots.slice(0, 3).map(b => b.role_id);
      st.applyList = bots.slice(3, 4).map(b => b.role_id);
    }
    if (!Object.keys(st.pmdexCards).length) {
      try {
        const cards = C.get('pmdex_card_basic_json') || {};
        Object.keys(cards).slice(0, 24).forEach(cid => { st.pmdexCards[+cid] = 2; });
      } catch {}
    }
  }
  initDefaults();

  // ===== Nguồn chỉ số Danh Hiệu & Đồ Giám cho toàn đội (growth.js) =====
  // Chỉ cộng khi người chơi tự kích hoạt/nâng bậc danh hiệu (4383/4385) hoặc kích hoạt nhóm Đồ Giám (4323/4324), tránh làm lệch HP gốc của pet khi test fresh save
  function calcTitleBonus() {
    const out = {};
    let cfg = {};
    try { cfg = C.get('title_up_stage_json') || {}; } catch {}
    Object.values(st.titles).forEach(t => {
      if (t.bonusOn === false) return;
      const row = (cfg[t.title_id] || {})[t.title_stage || 1];
      if (row && Array.isArray(row.attr)) row.attr.forEach(([k, v]) => { out[k] = (out[k] || 0) + v; });
    });
    return out;
  }
  function calcPmdexBonus() {
    const out = {};
    try {
      const nCfg = C.get('pmdex_normal_card_basic_json') || {};
      Object.keys(st.normalArenaActive).forEach(area => {
        (st.normalArenaActive[area] || []).forEach(gi => {
          const row = (nCfg[area] || {})[gi];
          if (row && Array.isArray(row[1])) row[1].forEach(([k, v]) => { out[k] = (out[k] || 0) + v; });
        });
      });
      const gCfg = C.get('pmdex_gold_card_basic_json') || {};
      for (let g = 1; g <= st.goldCardGroup; g++) {
        const row = gCfg[g];
        if (row && Array.isArray(row.attr)) row.attr.forEach(([k, v]) => { out[k] = (out[k] || 0) + v; });
      }
    } catch {}
    return out;
  }
  // ===== Chúc Phúc / Thần Hữu (Bless — hero_bless_basic_json, 47 nhóm / 188 mốc) =====
  let _blessCache = null;
  function getBlessGroups() {
    if (_blessCache) return _blessCache;
    const groups = {};
    try {
      const tbl = C.get('hero_bless_basic_json') || {};
      const evo = C.get('hero_evolution_json') || {};
      Object.values(tbl).forEach(row => {
        if (!row || !row.groupID || !row.work) return;
        const ev = evo[row.work];
        const workHero = (Array.isArray(ev) && ev[14]) ? +ev[14] : Math.floor(row.work / 10000);
        const workStar = (Array.isArray(ev) && ev[11]) ? +ev[11] : (row.work % 100);
        const g = groups[row.groupID] || (groups[row.groupID] = {
          groupId: +row.groupID, type: +row.type || 1,
          targets: Array.isArray(row.group) ? row.group.map(Number) : [],
          workHero, levels: [],
        });
        g.levels.push({ level: +row.level || 1, work: +row.work, workHero, workStar, attr: Array.isArray(row.attr) ? row.attr : [] });
      });
      Object.values(groups).forEach(g => g.levels.sort((a, b) => a.level - b.level));
    } catch {}
    _blessCache = groups;
    return groups;
  }
  function maxStarByHero() {
    const evo = C.get('hero_evolution_json') || {};
    const m = {};
    ctx.live().forEach(h => {
      const ev = evo[h.card_id];
      const stStar = (Array.isArray(ev) && ev[11]) ? +ev[11] : (h.card_id % 100);
      if (stStar > (m[h.hero_id] || 0)) m[h.hero_id] = stStar;
    });
    return m;
  }
  function unlockedBlessLev(grp, stars) {
    let best = 0;
    for (const lv of grp.levels) {
      if ((stars[lv.workHero] || 0) >= lv.workStar) best = lv.level;
    }
    return best;
  }
  function buildBlessNoticeList() {
    const groups = getBlessGroups();
    const seen = st.blessSeen || {};
    const list = [];
    Object.keys(seen).forEach(k => {
      const gid = +k, glev = +seen[k] || 0;
      if (glev > 0 && groups[gid] && groups[gid].levels.some(x => x.level === 1)) {
        list.push({ group_id: gid, group_lev: glev });
      }
    });
    return list;
  }
  function calcBlessBonus(h) {
    if (!h || !h.ref) return null;
    const groups = getBlessGroups();
    const stars = maxStarByHero();
    const hb = C.get('hero_basic_json') || {};
    const aj = C.get('attr_json') || {};
    const race = (hb[h.hero_id] && hb[h.hero_id].race) || 0;
    const baseMul = G.fLevH(h) * G.fQuaH(h);
    const out = {};
    Object.values(groups).forEach(g => {
      const hit = g.type === 1 ? g.targets.includes(h.hero_id) : (race > 0 && g.targets.includes(race));
      if (!hit) return;
      const ulv = unlockedBlessLev(g, stars);
      if (ulv <= 0) return;
      // Tầng 1 thường là cộng chỉ số thẳng (+400 công); tầng 2..4 là cộng % (5% -> 10% -> 15% lấy mốc cao nhất đã mở)
      const lv1 = g.levels.find(x => x.level === 1);
      const top = g.levels.find(x => x.level === ulv);
      const applyAttr = arr => (arr || []).forEach(([aid, val]) => {
        const meta = aj[aid];
        const t = G.TYPE(aid);
        if (meta && meta.value_type === 2) {
          const baseStat = (h.ref[t] || 0) * baseMul;
          if (baseStat > 0) out[t] = (out[t] || 0) + Math.round(baseStat * val / 10000);
        } else {
          out[t] = (out[t] || 0) + val;
        }
      });
      if (ulv === 1) applyAttr(lv1 && lv1.attr);
      else {
        if (lv1) applyAttr(lv1.attr.filter(([aid]) => !(aj[aid] && aj[aid].value_type === 2)));
        applyAttr(top && top.attr);
      }
    });
    return Object.keys(out).length ? out : null;
  }
  G.registerSource('title', () => calcTitleBonus());
  G.registerSource('pmdex', () => calcPmdexBonus());
  G.registerSource('bless', h => calcBlessBonus(h));
  function recalcAll(send) {
    const updated = [];
    ctx.live().forEach(h => { if (h.ref) { G.recalc(h); updated.push(h); } });
    if (send && updated.length) send(4001, { hero_list: updated.slice(0, 30) });
  }

  function botToFriend(b, type) {
    const sr = PVP.botSimpleRole(b);
    return {
      type: type || 1, f_role_id: sr.role_id, name: sr.name, role_icon: sr.role_icon,
      lev: sr.lev, last_visit_time: now() - 60, power: sr.power, guild_id: 1001, guild_name: sr.guild_name,
    };
  }
  const findBotById = id => PVP.bots().find(b => b.role_id === +id);

  // ===== Tính danh sách Thành Tựu thật =====
  function evalAchProgress(picked) {
    const livePets = ctx.live();
    const uniqueHeroes = new Set(livePets.map(h => h.hero_id)).size;
    const maxLev = livePets.reduce((m, h) => Math.max(m, h.lev || 1), 1);
    const curDun = ctx.getCurDun ? ctx.getCurDun() : 100101;
    const need = picked[6] || 1, cat = String(picked[3] || ''), cond = String(picked[10] || '');
    if (cond === 'dun') {
      if (cat === 'tower') {
        const tf = (ctx.PVE && ctx.PVE.st && ctx.PVE.st.towerFinish) || 0;
        return tf >= need ? need : 0;
      }
      return curDun >= need ? need : 0;
    }
    if (cond === 'hero_id_num') return uniqueHeroes;
    if (cond === '{chest_type_a,2}') return ctx.getChestScore ? ctx.getChestScore(2) : 0;
    if (cond === 'arena' || cond === 'arena_win_a') return (ctx.PVP && ctx.PVP.st && ctx.PVP.st.winNum) || 0;
    if (cond.startsWith('{race_tower_type,')) {
      const rt = +(cond.match(/\d+/) || [0])[0];
      const fl = (ctx.PVE && ctx.PVE.st && ctx.PVE.st.raceFloors && ctx.PVE.st.raceFloors[rt]) || 1;
      return Math.max(0, fl - 1);
    }
    if (cond.includes('lev')) return maxLev;
    return 0;
  }

  function buildAchData() {
    let basic = {};
    try { basic = C.get('ach_basic_json') || {}; } catch {}
    const achList = [];
    let achVal = 0;
    Object.keys(basic).forEach(achIdStr => {
      const achId = +achIdStr;
      const group = basic[achIdStr];
      if (!group || typeof group !== 'object') return;
      const entries = Object.values(group).filter(Array.isArray).sort((a, b) => a[0] - b[0]);
      // Chọn mục đầu tiên chưa nhận (hoặc mục cuối nếu đã nhận hết)
      let picked = null;
      for (const row of entries) {
        const idx = row[0], pts = row[5] || 0;
        if (st.achDrawn.includes(idx)) { achVal += pts; continue; }
        if (!picked) picked = row;
      }
      if (!picked && entries.length) picked = entries[entries.length - 1];
      if (!picked) return;
      const idx = picked[0], need = picked[6] || 1;
      const fin = evalAchProgress(picked);
      const drawn = st.achDrawn.includes(idx);
      const status = drawn ? 2 : (fin >= need ? 1 : 0);
      achList.push({ ach_id: achId, index: idx, finish_num: Math.min(fin, need), need_num: need, status });
    });
    return { ach_value: achVal, draw_ach_value_list: st.achValDrawn, ach_list: achList };
  }

  function addMail(title, content, list) { // thư thưởng của các chế độ mới
    const id = Math.max(5000, ...st.mails.map(m => m.mail_id || 0)) + 1;
    st.mails.unshift({ mail_id: id, title, content, time: now(), has_read: 0, has_get: 0, item_list: list || [] });
    if (st.mails.length > 60) st.mails.length = 60;
  }
  const mailHeader = m => ({
    mail_id: m.mail_id, title: m.title, time: m.time, has_read: m.has_read,
    item_list: (m.item_list || []).map(x => ({ id: x.id, num: x.num })), has_get: m.has_get,
  });

  const H = {
    // ===== Hồ sơ nhân vật (4002–4005) =====
    4002: (r, send) => {
      const nm = String(r.name || '').trim().slice(0, 20) || role.name;
      st.name = role.name = nm;
      send(4002, { result: 0, name: nm });
    },
    4003: (r, send) => {
      st.faceId = +r.face_id || 1;
      role.role_icon = Object.assign(role.role_icon || {}, { face_id: st.faceId });
      send(4003, { result: 0, face_id: st.faceId });
    },
    4004: (r, send) => {
      st.frameId = +r.frame_id || 0;
      role.role_icon = Object.assign(role.role_icon || {}, { frame_id: st.frameId });
      send(4004, { result: 0, frame_id: st.frameId, type: 1 });
    },
    4005: (r, send) => send(4005, { frame_id_list: st.frames.map(f => ({ frame_id: f, is_new: 0, expire_time: 0 })) }),

    // ===== Hòm Thư / Mail (4101–4106) =====
    4101: (r, send) => send(4101, { mail: st.mails.map(mailHeader) }),
    4102: (r, send) => {
      const m = st.mails.find(x => x.mail_id === +r.mail_id);
      if (!m) return send(4102, { result: 1, mail: { mail_id: +r.mail_id || 0, content: '', item_list: [] } });
      m.has_read = 1;
      send(4102, { result: 0, mail: { mail_id: m.mail_id, content: m.content, item_list: m.item_list } });
    },
    4103: (r, send) => {
      const m = st.mails.find(x => x.mail_id === +r.mail_id);
      if (!m || m.has_get) return send(4103, { result: 1, mail_id: +r.mail_id || 0 });
      m.has_read = 1; m.has_get = 1;
      if (m.item_list.length) BAG.giveItems(m.item_list.map(x => [x.id, x.num]), send);
      send(4103, { result: 0, mail_id: m.mail_id });
    },
    4104: (r, send) => {
      const ids = [], all = [];
      st.mails.forEach(m => {
        if (!m.has_get && m.item_list.length) {
          m.has_read = 1; m.has_get = 1; ids.push(m.mail_id);
          m.item_list.forEach(x => all.push([x.id, x.num]));
        }
      });
      if (all.length) BAG.giveItems(all, send);
      send(4104, { result: 0, mail_id_list: ids });
    },
    4105: (r, send) => {
      const delIds = [];
      st.mails = st.mails.filter(m => {
        const removable = m.has_read && (m.has_get || !m.item_list.length);
        if (removable) { delIds.push(m.mail_id); return false; }
        return true;
      });
      send(4105, { mail: delIds });
    },
    4106: (r, send) => {
      const m = st.mails.find(x => x.mail_id === +r.mail_id);
      if (m) m.has_read = 1;
      send(4106, { result: 0, mail_id: +r.mail_id || 0 });
    },

    // ===== Đồ Giám / Pokédex (4321–4325) =====
    4321: (r, send) => send(4321, {
      gold_card_group: st.goldCardGroup,
      normal_card_arena: Object.keys(st.normalArenaActive).map(a => ({ arena: +a, active_group_list: st.normalArenaActive[a] })),
    }),
    4322: (r, send) => send(4322, {
      card_item_list: Object.keys(st.pmdexCards).filter(k => st.pmdexCards[k] > 0).map(k => ({ id: +k, num: st.pmdexCards[k] })),
    }),
    4323: (r, send) => {
      st.goldCardGroup++;
      recalcAll(send);
      send(4323, { result: 0 });
    },
    4324: (r, send) => {
      const area = +r.area || 1, gi = +r.group_index || 1;
      const arr = st.normalArenaActive[area] || (st.normalArenaActive[area] = []);
      if (!arr.includes(gi)) arr.push(gi);
      recalcAll(send);
      send(4324, { result: 0, arena: area, group_index: gi });
    },
    4325: (r, send) => {
      const cid = +r.card_item_id || 0, n = Math.max(1, +r.num || 1);
      const cur = st.pmdexCards[cid] || 0;
      const take = Math.min(cur, n);
      st.pmdexCards[cid] = Math.max(0, cur - take);
      if (take > 0) BAG.giveItems([[19, 10 * take], [1, 5000 * take]], send);
      send(4325, { result: 0, card_item_id: cid, remain_num: st.pmdexCards[cid] });
    },

    // ===== Thành Tựu (4351–4354) =====
    4351: (r, send) => send(4351, buildAchData()),
    4352: (r, send) => {
      // Client AchItemRender gửi ach_id (VD: 4, 6) chứ KHÔNG phải index (4001, 6001) -> hỗ trợ cả ach_id lẫn index!
      const ids = r.ach_id_list || [], rewards = [], claimedIds = [];
      let basic = {}; try { basic = C.get('ach_basic_json') || {}; } catch {}
      const byIdx = {};
      Object.values(basic).forEach(grp => Object.values(grp || {}).forEach(row => { if (Array.isArray(row)) byIdx[row[0]] = row; }));
      ids.forEach(rawId => {
        let row = null;
        if (basic[rawId] && typeof basic[rawId] === 'object') {
          const entries = Object.values(basic[rawId]).filter(Array.isArray).sort((a, b) => a[0] - b[0]);
          row = entries.find(e => !st.achDrawn.includes(e[0])) || null;
        }
        if (!row && byIdx[rawId] && !st.achDrawn.includes(byIdx[rawId][0])) {
          row = byIdx[rawId];
        }
        if (!row) return;
        const idx = row[0], need = row[6] || 1;
        if (evalAchProgress(row) < need) return;
        st.achDrawn.push(idx);
        claimedIds.push(rawId);
        if (Array.isArray(row[7])) row[7].forEach(([id, num]) => rewards.push([id, num]));
        else rewards.push([2, 200]);
      });
      if (rewards.length) BAG.giveItems(rewards, send);
      send(4352, { result: claimedIds.length ? 0 : 1, ach_id_list: claimedIds.length ? claimedIds : ids });
      const d = buildAchData();
      send(4353, { ach_value: d.ach_value, ach_list: d.ach_list });
      send(4351, d);
    },
    4354: (r, send) => {
      const val = +r.ach_value || 0;
      const cur = buildAchData();
      if (val <= 0 || cur.ach_value < val || st.achValDrawn.includes(val)) {
        return send(4354, { result: 1, ach_value: val });
      }
      st.achValDrawn.push(val);
      let rew = [[2, 250]];
      try {
        const hit = Object.values(C.get('ach_reward_json') || {}).find(x => x.target_achieve_point === val);
        if (hit && Array.isArray(hit.reward)) rew = hit.reward;
      } catch {}
      BAG.giveItems(rew, send);
      send(4354, { result: 0, ach_value: val });
      send(4351, buildAchData());
    },

    // ===== Danh Hiệu (4381–4385) & Huy Chương (4730–4732) =====
    4381: (r, send) => send(4381, { title_list: Object.values(st.titles) }),
    4382: (r, send) => {
      const tid = +r.title_id || 1;
      if (!st.titles[tid]) st.titles[tid] = { title_id: tid, status: 0, valid_time: 0, title_stage: 1 };
      const cur = st.titles[tid].status;
      Object.values(st.titles).forEach(t => { if (t.status === 1) t.status = 0; });
      st.titles[tid].status = cur === 1 ? 0 : 1;
      send(4382, { result: 0 });
      send(4384, { title_list: Object.values(st.titles) });
    },
    4383: (r, send) => {
      const tid = +r.title_id || 1;
      try {
        const tb = (C.get('title_basic_json') || {})[tid];
        if (tb && tb.item_id && BAG.count(tb.item_id) > 0) BAG.takeItems([[tb.item_id, 1]], send);
      } catch {}
      if (!st.titles[tid]) st.titles[tid] = { title_id: tid, status: 0, valid_time: 0, title_stage: 1, bonusOn: true };
      else st.titles[tid].bonusOn = true;
      recalcAll(send);
      send(4383, { result: 0 });
      send(4384, { title_list: [st.titles[tid]] });
    },
    4385: (r, send) => {
      const tid = +r.title_id || 1;
      if (!st.titles[tid]) st.titles[tid] = { title_id: tid, status: 0, valid_time: 0, title_stage: 1, bonusOn: true };
      let maxStg = 10;
      try {
        const stgMap = (C.get('title_up_stage_json') || {})[tid];
        if (stgMap) maxStg = Math.max(...Object.keys(stgMap).map(Number).filter(n => n > 0), 1);
      } catch {}
      if ((st.titles[tid].title_stage || 1) >= maxStg) return send(4385, { result: 2 });
      try {
        const tb = (C.get('title_basic_json') || {})[tid];
        if (tb && tb.item_id && BAG.count(tb.item_id) > 0) BAG.takeItems([[tb.item_id, 1]], send);
      } catch {}
      st.titles[tid].bonusOn = true;
      st.titles[tid].title_stage = Math.min(maxStg, (st.titles[tid].title_stage || 1) + 1);
      recalcAll(send);
      send(4385, { result: 0 });
      send(4384, { title_list: [st.titles[tid]] });
    },
    4730: (r, send) => send(4730, { medal_id: st.medalId, medal_list: st.medals }),
    4731: (r, send) => { st.medalId = +r.medal_id || 0; send(4731, { result: 0, medal_id: st.medalId }); },
    4732: (r, send) => {
      const m = st.medals.find(x => x.id === +r.medal_id);
      if (m) m.is_new = 0;
      send(4732, { result: 0, medal_id: +r.medal_id || 0 });
    },

    // ===== Bạn Bè & Xem Đội Hình Người Khác (4411–4420) =====
    4411: (r, send) => {
      const profToFriend = (p, ftype) => ({
        type: ftype || 1, f_role_id: p.role_id, name: p.name,
        role_icon: { face_id: p.face_id || 1, frame_id: p.frame_id || 0 },
        lev: p.lev || 1, last_visit_time: hub && hub.onlineIds().includes(p.role_id) ? now() : (p.lastSeen || now() - 60),
        power: p.power || 100000, guild_id: p.guild_id || 0, guild_name: p.guild_name || '',
      });
      const realFr = hub ? hub.getFriends(role.role_id || 1).map(id => hub.getProfile(id)).filter(Boolean).map(p => profToFriend(p, 1)) : [];
      const realReq = hub ? hub.getFriendReqs(role.role_id || 1).map(id => hub.getProfile(id)).filter(Boolean).map(p => profToFriend(p, 2)) : [];
      send(4411, {
        good_list: [...realFr, ...st.friends.map(findBotById).filter(Boolean).map(b => botToFriend(b, 1))],
        apply_list: [...realReq, ...st.applyList.map(findBotById).filter(Boolean).map(b => botToFriend(b, 2))],
        black_list: st.blackList.map(findBotById).filter(Boolean).map(b => botToFriend(b, 3)),
      });
    },
    4412: (r, send) => {
      const id = +r.f_role_id;
      if (hub && hub.getProfile(id) && id !== (role.role_id || 1)) {
        hub.sendFriendReq(role.role_id || 1, id);
        return send(4412, { result: 0, f_role_id: id });
      }
      if (id && !st.friends.includes(id) && findBotById(id)) st.friends.push(id);
      send(4412, { result: 0, f_role_id: id });
      const b = findBotById(id);
      if (b) send(4419, { op: 1, friend_info: botToFriend(b, 1) });
    },
    4413: (r, send) => {
      const id = +r.f_role_id;
      if (hub && hub.getProfile(id)) hub.removeFriend(role.role_id || 1, id);
      st.friends = st.friends.filter(x => x !== id);
      send(4413, { result: 0 });
    },
    4414: (r, send) => {
      const id = +r.f_role_id;
      if (hub && hub.getProfile(id)) hub.acceptFriend(role.role_id || 1, id, !!r.is_agree);
      st.applyList = st.applyList.filter(x => x !== id);
      if (r.is_agree && !st.friends.includes(id) && findBotById(id)) st.friends.push(id);
      send(4414, { result: 0 });
    },
    4415: (r, send) => {
      const id = +r.f_role_id;
      if (hub && hub.getProfile(id)) hub.removeFriend(role.role_id || 1, id);
      st.friends = st.friends.filter(x => x !== id);
      if (!st.blackList.includes(id) && findBotById(id)) st.blackList.push(id);
      send(4415, { result: 0 });
    },
    4416: (r, send) => {
      st.blackList = st.blackList.filter(x => x !== +r.f_role_id);
      send(4416, { result: 0 });
    },
    4417: (r, send) => {
      const q = String(r.name || '').toLowerCase();
      const realHits = hub ? hub.allProfiles().filter(p => p.role_id !== (role.role_id || 1) && (!q || p.name.toLowerCase().includes(q))).map(p => ({
        type: 1, f_role_id: p.role_id, name: p.name, role_icon: { face_id: p.face_id || 1, frame_id: p.frame_id || 0 },
        lev: p.lev || 1, last_visit_time: p.lastSeen || now(), power: p.power || 100000, guild_id: p.guild_id || 0, guild_name: p.guild_name || '',
      })) : [];
      const botHits = PVP.bots().filter(b => !q || b.name.toLowerCase().includes(q)).map(b => botToFriend(b, 1));
      send(4417, { result: 0, select_list: [...realHits, ...botHits] });
    },
    4418: (r, send) => {
      const myFr = hub ? hub.getFriends(role.role_id || 1) : [];
      const realRec = hub ? hub.allProfiles().filter(p => p.role_id !== (role.role_id || 1) && !myFr.includes(p.role_id)).map(p => ({
        type: 1, f_role_id: p.role_id, name: p.name, role_icon: { face_id: p.face_id || 1, frame_id: p.frame_id || 0 },
        lev: p.lev || 1, last_visit_time: p.lastSeen || now(), power: p.power || 100000, guild_id: p.guild_id || 0, guild_name: p.guild_name || '',
      })) : [];
      send(4418, {
        select_list: [...realRec, ...PVP.bots().filter(b => !st.friends.includes(b.role_id)).map(b => botToFriend(b, 1))],
      });
    },
    4420: (r, send) => {
      const id = +r.t_role_id;
      if (id === (role.role_id || 1)) {
        const myHeroes = (ctx.lineup ? ctx.lineup() : []).map(l => ctx.heroOf(l.uid)).filter(Boolean);
        return send(4420, { result: 0, t_role: PVP.mySimpleRole(), hero_list: myHeroes });
      }
      const real = hub && hub.getProfile(id);
      if (real && real.teamSnapshot) {
        return send(4420, { result: 0, t_role: hub.profileToSimpleRole(real), hero_list: real.teamSnapshot.heroInfos || [] });
      }
      const b = findBotById(id) || PVP.bots()[0];
      if (!b) return send(4420, { result: 1, t_role: PVP.mySimpleRole(), hero_list: [] });
      const bt = PVP.buildBotTeam(b);
      send(4420, { result: 0, t_role: PVP.botSimpleRole(b), hero_list: bt.heroInfos });
    },

    // ===== Thông báo thần hữu Bless / Chúc Phúc (5171–5172) =====
    5171: (r, send) => send(5171, { god_bless_list: buildBlessNoticeList() }),
    5172: (r, send) => {
      const gid = +r.group_id || 0;
      const groups = getBlessGroups();
      if (gid && groups[gid]) {
        const stars = maxStarByHero();
        const ulv = unlockedBlessLev(groups[gid], stars);
        st.blessSeen = st.blessSeen || {};
        st.blessSeen[gid] = Math.max(st.blessSeen[gid] || 0, ulv || 1);
      }
      send(5172, { group_id: gid, result: 0 });
      send(5171, { god_bless_list: buildBlessNoticeList() });
    },

    // ===== Nhập Giftcode trực tiếp trong game (9310) =====
    9310: (r, send) => {
      const res = TK.redeemGiftcode(r.card_id, send);
      const errCode = res.ok ? 0 : (res.code === 1 ? 701 : res.code === 2 ? 700 : (res.code || 701));
      send(9310, { result: errCode, card_id: r.card_id || '' });
    },

    // ===== Chiến Báo / Lịch Sử Trận & Replay (15003, 15005) =====
    15003: (r, send) => send(15003, { report_type: r.report_type || 0, log_list: B.listBattleLogs(r.report_type || 0) }),
    15005: (r, send) => {
      const rec = B.getBattleLog(r.battle_id);
      if (!rec) return send(15005, { result: 1, report_type: r.report_type || 0, battle_id: r.battle_id || 0, data: { battle_id: 0, max_big_round_num: 15, battles: [], stat: [], result: 1, bg_map: 'bg_101', atk_icon: { face_id: 1, frame_id: 0 }, def_icon: { face_id: 1, frame_id: 0 }, guide_group_list: [], show_flag: 0 }, item_list: [], spe_list: [] });
      send(15005, { result: 0, report_type: r.report_type || 0, battle_id: rec.data.battle_id, data: rec.data, item_list: [], spe_list: [] });
    },
  };

  function pushBlessInit(send) {
    send(5171, { god_bless_list: buildBlessNoticeList() });
  }

  function pushInit(send) {
    pushBlessInit(send);
    send(4101, { mail: st.mails.map(mailHeader) });
    send(4381, { title_list: Object.values(st.titles) });
    send(4351, buildAchData());
    send(4730, { medal_id: st.medalId, medal_list: st.medals });
  }

  function unlockTitle(tid, send) {
    const id = +tid || 0;
    if (!id) return;
    if (!st.titles[id]) st.titles[id] = { title_id: id, status: 0, valid_time: 0, title_stage: 1, bonusOn: true };
    else st.titles[id].bonusOn = true;
    recalcAll(send);
    if (send) send(4384, { title_list: [st.titles[id]] });
  }

  return {
    handlers: H,
    pushInit,
    pushBlessInit,
    recalcAll,
    unlockTitle,
    addMail,
    calcBlessBonus,
    buildBlessNoticeList,
    dump: () => ({ v: 1, st }),
    load: d => {
      if (d && d.st) {
        Object.assign(st, d.st);
        // Di chuyển save cũ từng lưu nhầm ach_id (<1000) thay vì index (>=1000) trong achDrawn
        if (Array.isArray(st.achDrawn) && st.achDrawn.some(x => x > 0 && x < 1000)) {
          let basic = {}; try { basic = C.get('ach_basic_json') || {}; } catch {}
          const fixed = new Set();
          st.achDrawn.forEach(x => {
            if (x >= 1000) { fixed.add(x); return; }
            const grp = basic[x];
            if (grp && typeof grp === 'object') {
              const first = Object.values(grp).filter(Array.isArray).sort((a, b) => a[0] - b[0])[0];
              if (first) fixed.add(first[0]);
            }
          });
          st.achDrawn = [...fixed];
        }
        if (st.name) role.name = st.name;
        if (st.faceId) role.role_icon = Object.assign(role.role_icon || {}, { face_id: st.faceId });
        if (st.frameId !== undefined) role.role_icon = Object.assign(role.role_icon || {}, { frame_id: st.frameId });
      }
      initDefaults();
    },
  };
}
module.exports = { make };
