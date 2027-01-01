// Thần Thú GO – B1: Sao 1→15 (tiến hóa tiêu pet), mảnh pet, hộp pet. Bảng số: star_tables.json (rút từ config). Chỉnh: star.json
// Sao của pet = cột qua_star của thẻ (card_id) trong hero_evolution_json; nấc kế = next_card_id. Nguyên liệu = evolution_item [hero_id|0, sao, hệ, số lượng].
// result 5005/5006 (TỰ ĐẶT): 0 ok, 1 không nâng được nữa, 2 thiếu/sai nguyên liệu, 3 không có pet, 4 thiếu cấp pet, 5 thiếu cấp nhân vật.
// result 4028/4025: 0 ok, 1 thiếu mảnh/hộp, 2 không hợp lệ, 3 không có mẫu pet trong heroes.json.
const T = require('./star_tables.json'), NP = require('./new_pets'), C = require('./cfg');
// hộp mở ra được gì: lấy theo bảng item_use của client (đủ cả hộp đời 2024), thiếu mới dùng bảng cũ
const useRow = id => (C.get('item_use_json') || {})[id] || {};
const boxOf = id => (useRow(id).fixed_item && !useRow(id).cost_item ? useRow(id).fixed_item : T.use[id]) || null;
const needPick = id => !!useRow(id).can_choose; // hộp tự chọn: phải chọn 1 món (4025), không mở lấy hết được
const CFG = { strict: true, startItems: [], starBonus: {} };
try { Object.assign(CFG, require('./star.json')); } catch (e) { console.log('star.json lỗi, dùng mặc định:', e.message); }
const starOfCard = c => (T.cards[c] || [0])[0];
const rnd = a => a[Math.floor(Math.random() * a.length)];

function make(ctx) {   // ctx: {bag, role, heroOf, del, heroes, BASE_N, POOL, lineup(): [], setLineup(l), camp(), G, giveItems}
  const { bag, role, heroOf, del, heroes, G } = ctx;
  let started = false;
  const starOf = h => starOfCard(h.card_id);
  const applyBonus = h => { const m = CFG.starBonus && CFG.starBonus[starOf(h)]; G.setSrc(h, 'star', m || null); G.recalc(h); };   // nguồn 'star' của calcHero (mặc định rỗng)
  const hasBonus = () => CFG.starBonus && Object.keys(CFG.starBonus).length > 0;
  const applyAll = () => { if (hasBonus()) heroes.forEach(h => { if (h.ref) applyBonus(h); }); };

  // kiểm nguyên liệu: gán mỗi uid trong costUids cho 1 dòng evolution_item; trả mảng uid dùng hoặc null nếu thiếu
  function pickMats(x, row, costUids) {
    const items = row[5].slice().sort((a, b) => (a[0] === 0) - (b[0] === 0));   // dòng chỉ định pet cụ thể trước, dòng "bất kỳ" sau (giống client)
    const pool = [...new Set(costUids || [])].filter(u => {
      const h = heroOf(u);
      if (!h || u === x.uid || h.lock) return false;
      if (h.hero_id >= 301 && h.hero_id <= 306) return false;
      if (ctx.isCoopBound && ctx.isCoopBound(u)) return false;
      return true;
    });
    const used = [];
    for (const [hid, star, race, num] of items) {
      let n = 0;
      for (const u of pool) {
        if (n >= num) break; if (used.includes(u)) continue;
        const h = heroOf(u), c = T.cards[h.card_id] || [0, 0, 0, h.hero_id];
        if (hid && h.hero_id !== hid) continue;
        if (star && c[0] !== star) continue;
        if (!hid && race && (T.heroes[h.hero_id] || {}).race !== race) continue;
        used.push(u); n++;
      }
      if (n < num) return null;
    }
    return used;
  }
  // nâng 1 sao cho pet x; trả {ok, code, mats}
  function upStar(x, costUids) {
    if (x.hero_id >= 301 && x.hero_id <= 306) return { ok: false, code: 1 };   // Origin tăng sao qua Tiến Hóa Cộng Hưởng (5223), không tiến hóa thường
    const row = T.cards[x.card_id];
    if (!row || !row[4]) return { ok: false, code: 1 };
    if (CFG.strict) {
      if (row[1] && x.lev < row[1]) return { ok: false, code: 4 };
      if (row[2] && role.lev < row[2]) return { ok: false, code: 5 };
    }
    let mats = pickMats(x, row, costUids);
    if (!mats) { if (CFG.strict) return { ok: false, code: 2 }; mats = [...new Set(costUids || [])].filter(u => u !== x.uid && heroOf(u) && !heroOf(u).lock); }
    const g = G.evolve(x);
    if (!g.ok && !(row[4] && T.cards[row[4]])) return { ok: false, code: 1 };
    if (x.card_id !== row[4]) { x.card_id = row[4]; }    // thẻ theo bảng gốc (hero_evolution_json.next_card_id)
    applyBonus(x);
    return { ok: true, code: 0, mats };
  }
  function consume(mats, send) {
    mats.forEach(u => del.add(u));
    const ln = ctx.lineup();
    if (ln.some(l => mats.includes(l.uid))) { ctx.setLineup(ln.filter(l => !mats.includes(l.uid))); for (let t = 1; t <= 12; t++) send(5015, Object.assign(ctx.camp(), { lineup_type: t })); }
  }

  const bagPush = ids => {
    const item_list = [], del_item_list = [];
    ids.forEach(id => {
      if ((bag[id] || 0) > 0) item_list.push({ uid: id, id, num: bag[id] });
      else del_item_list.push(id);
    });
    return { item_list, del_item_list };
  };
  const takeBag = (id, n) => { if ((bag[id] || 0) < n) return false; bag[id] -= n; if (bag[id] <= 0) delete bag[id]; return true; };
  const tplOf = hid => heroes.slice(0, ctx.BASE_N).find(h => h.hero_id === hid && h.ref) || NP.tpl(heroes, G, hid);
  function spawnPet(hid, wantStar) {   // pet Lv.1; thẻ đầu chuỗi (hoặc thẻ có đúng sao wantStar)
    const t = tplOf(hid); if (!t) return null;
    const ch = G.chainOf(t); let card = ch[0] || t.card_id;
    if (wantStar) { const c = ch.find(c => starOfCard(c) === wantStar); if (!c) return null; card = c; }
    const h = G.spawn(t, heroes.length + 1, 1, card); heroes.push(h); applyBonus(h);
    if (hid >= 301 && hid <= 306 && ctx.onOriginSpawn) ctx.onOriginSpawn(h);
    return h;
  }

  const handlers = {
    // Nâng sao (tiến hóa) 1 pet: tiêu pet nguyên liệu theo evolution_item
    5005: (r, send) => {
      const x = heroOf(r.hero_uid); if (!x) return send(5005, { result: 3, hero_uid: r.hero_uid });
      const g = upStar(x, r.cost_hero_uid);
      console.log('  nâng sao pet', x.hero_id, g.ok ? '-> ' + starOf(x) + ' sao, thẻ ' + x.card_id + ', tiêu ' + g.mats.length + ' pet' : 'thất bại, mã ' + g.code);
      if (!g.ok) return send(5005, { result: g.code, hero_uid: r.hero_uid });
      consume(g.mats, send);
      send(4001, { hero_list: [x], del_hero_list: g.mats });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5005, { result: 0, hero_uid: r.hero_uid });
    },
    // Nâng sao hàng loạt (nút "Tiến hóa thông minh"/ghép nhanh)
    5006: (r, send) => {
      const done = [], gone = [], got = [];
      (r.cost_list || []).forEach(c => {
        const x = heroOf(c.hero_uid); if (!x) return;
        const g = upStar(x, c.cost_hero_uid); if (!g.ok) { console.log('  nâng sao hàng loạt: bỏ pet', c.hero_uid, 'mã', g.code); return; }
        consume(g.mats, send); done.push(x.uid); got.push(x); g.mats.forEach(u => gone.push(u));
      });
      console.log('  nâng sao hàng loạt:', done.length, 'pet');
      if (done.length) {
        send(4001, { hero_list: got, del_hero_list: gone });
        if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      }
      send(5006, { result: done.length ? 0 : 2, hero_uid: done });
    },
    // Ghép mảnh: mảnh riêng (chipitemid của pet) hoặc mảnh 5 sao theo hệ (10143–10147...)
    4028: (r, send) => {
      const id = r.item_id, n = Math.max(1, r.target_num || 1), fail = c => send(4028, { result: c, item_id: id, item: [] });
      const hid = T.chips[id], el = T.elem[id];
      if (hid) {
        const need = (T.heroes[hid].need || 50) * n; if ((bag[id] || 0) < need) return fail(1);
        const got = []; for (let i = 0; i < n; i++) { const h = spawnPet(hid); if (!h) break; got.push(h); }
        if (!got.length) return fail(3);
        takeBag(id, (T.heroes[hid].need || 50) * got.length);
        console.log('  ghép mảnh', id, '->', got.map(h => h.hero_id + '@' + h.card_id).join(' '));
        send(4001, Object.assign({ hero_list: got }, bagPush([id])));
        send(4028, { result: 0, item_id: id, item: got.map(h => ({ type: 2, id: h.card_id, num: 1 })) });
      } else if (el && el.race) {
        const need = el.need * n; if ((bag[id] || 0) < need) return fail(1);
        const pool = ctx.POOL.filter(h => (T.heroes[h.hero_id] || {}).race === el.race && G.chainOf(h).some(c => starOfCard(c) === el.star));
        if (!pool.length) return fail(3);
        const got = []; for (let i = 0; i < n; i++) { const h = spawnPet(rnd(pool).hero_id, el.star); if (h) got.push(h); }
        if (!got.length) return fail(3);
        takeBag(id, el.need * got.length);
        console.log('  ghép mảnh', el.star, 'sao hệ', el.race, '->', got.map(h => h.hero_id + '@' + h.card_id).join(' '));
        send(4001, Object.assign({ hero_list: got }, bagPush([id])));
        send(4028, { result: 0, item_id: id, item: got.map(h => ({ type: 2, id: h.card_id, num: 1 })) });
      } else fail(2);
    },
    // Hộp pet, thần khí, chiến giáp, mảnh dung hợp...: xem trước các món trong hộp (4023), chọn 1 món (4025), mở lấy hết (4024)
    4023: (r, send) => send(4023, { result: boxOf(r.item_id) ? 0 : 2, item_list: (boxOf(r.item_id) || []).map(([id, num]) => ({ id, num })) }),
    4025: (r, send) => {
      const it = (r.item || {}), box = boxOf(it.id), n = Math.max(1, it.num || 1), fail = c => send(4025, { result: c, item: [] });
      if (!box) return fail(2);
      const ent = box.find(([id]) => id === r.choose_item_id); if (!ent) return fail(2);
      if (!takeBag(it.id, n)) return fail(1);
      const give = [{ id: ent[0], num: ent[1] * n }];
      console.log('  mở hộp', it.id, 'x' + n, '-> chọn', ent[0], 'x' + give[0].num);
      send(4025, { result: 0, item: give.map(g => ({ type: 1, id: g.id, num: g.num })) });
      send(4001, bagPush([it.id])); ctx.giveItems(give, send);
    },
    4024: (r, send) => {
      const it = r.item || {}, box = boxOf(it.id), n = Math.max(1, it.num || 1);
      if (!box || needPick(it.id) || !takeBag(it.id, n)) return send(4024, { result: 0, item: [] });
      const give = box.map(([id, num]) => ({ id, num: num * n }));
      console.log('  mở hộp', it.id, 'x' + n, '-> nhận hết', give.length, 'loại');
      send(4024, { result: 0, item: give.map(g => ({ type: 1, id: g.id, num: g.num })) });
      send(4001, bagPush([it.id])); ctx.giveItems(give, send);
    },
  };
  // quà khởi đầu (1 lần, khi save chưa có mục star) để Bình thử ghép mảnh/mở hộp
  function start() { if (started) return; started = true; (CFG.startItems || []).forEach(([id, n]) => { bag[id] = (bag[id] || 0) + n; }); }
  return { handlers, starOf, applyAll, upStar, spawnPet, start, dump: () => ({ v: 1 }), load: () => { started = true; } };
}
module.exports = { boxOf, make, starOfCard, T, CFG };
