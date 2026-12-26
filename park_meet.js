// Thần Thú GO – Công Viên Safari / Park & Park Plus (4451–4511) + Kỳ Ngộ / Meet (4600–4608):
// - Công Viên Cổ Điển (4451–4453): park_area_json, park_area_stage_json
// - Công Viên Nâng Cấp / Park Plus (4470–4488, 4500–4511): 6 khu vực thám hiểm, mượn pet bạn bè,
//   Đội Rocket (Giovanni / Jessie & James), Pokémon Hoang Dã (Entei/Raikou/Suicune), Rương May Mắn & Tiệm Giảm Giá!
// - Kỳ Ngộ / Meet (4600–4608): 3 loại kỳ ngộ (Gặp Cao Thủ, Gặp Pet Hoang, Gặp Rương Kho Báu) luôn sẵn tương tác!
const C = require('./cfg');
const DH = require('./dun_helper');

const now = () => Math.floor(Date.now() / 1000);
const toItems = l => (l || []).map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] } : { id: +x.id, num: +x.num });

function make(ctx) { // ctx: { role, BAG, B, myTeam, lineup, heroOf, PVP }
  const { role, BAG, B, PVP } = ctx;

  // =========================================================================
  // 1. CÔNG VIÊN SAFARI (4451–4453) & PARK PLUS (4470–4511)
  // =========================================================================
  const park = {
    // Classic Park
    status: 0, // 0=chờ, 1=đang thám hiểm, 2=đã xong chờ nhận quà
    arenaId: 1,
    stageId: 1,
    uids: [],
    endTime: 0,
    // Park Plus (6 khu 1..6)
    areas: {},         // areaId -> { unlocked, fightEndTime, careerGroup, heroes, friendHeroes, vipHeroes }
    helpRemain: 10,
    monPkFree: 5,
    rockets: [],       // [{ id, pk_id, monster_group, expire_time }]
    rocketFinish: [],  // [{ id, pk_id, monster_group, role_id, role_name }]
    mons: [],          // [{ id, mon_id, monster_group, hp_rate, expire_time }]
    chests: [],        // [{ id, chest_id, expire_time }]
    shops: [],         // [{ id, shop_id, expire_time }]
    nextEvtId: 5001,
  };

  function ensureParkPlusInit() {
    const areaTbl = C.get('park_plus_area_json') || {};
    const ids = Object.keys(areaTbl).map(Number).filter(n => n > 0).sort((a, b) => a - b);
    (ids.length ? ids : [1, 2, 3, 4, 5, 6]).forEach((aid, idx) => {
      if (!park.areas[aid]) {
        park.areas[aid] = {
          area_id: aid,
          unlocked: idx === 0,
          fight_end_time: 0,
          career_group: (idx % 9) + 1,
          heroes: [],
          friendHeroes: [],
          vipHeroes: [],
        };
      }
    });
    const t0 = now();
    if (!park.rockets.length) {
      park.rockets.push(
        { id: park.nextEvtId++, pk_id: 1, monster_group: 140000101, expire_time: t0 + 3600 * 6 },
        { id: park.nextEvtId++, pk_id: 2, monster_group: 140000201, expire_time: t0 + 3600 * 6 },
      );
    }
    if (!park.mons.length) {
      park.mons.push(
        { id: park.nextEvtId++, mon_id: 1, monster_group: 140000101, hp_rate: 100, expire_time: t0 + 3600 * 6 },
        { id: park.nextEvtId++, mon_id: 2, monster_group: 140000201, hp_rate: 100, expire_time: t0 + 3600 * 6 },
      );
    }
    if (!park.chests.length) {
      park.chests.push(
        { id: park.nextEvtId++, chest_id: 1, expire_time: t0 + 3600 * 6 },
        { id: park.nextEvtId++, chest_id: 2, expire_time: t0 + 3600 * 6 },
      );
    }
    if (!park.shops.length) {
      park.shops.push(
        { id: park.nextEvtId++, shop_id: 1, expire_time: t0 + 3600 * 6 },
        { id: park.nextEvtId++, shop_id: 2, expire_time: t0 + 3600 * 6 },
      );
    }
  }

  function park2AreaObj(aid) {
    ensureParkPlusInit();
    const a = park.areas[aid] || { area_id: aid, fight_end_time: 0, career_group: 1, heroes: [], friendHeroes: [], vipHeroes: [] };
    return {
      area_id: aid,
      fight_end_time: a.fight_end_time || 0,
      career_group: a.career_group || 1,
      fight_info: {
        hero_list: a.heroes || [],
        friend_hero_list: a.friendHeroes || [],
        vip_hero_list: a.vipHeroes || [],
      },
    };
  }

  function park2EventPayload() {
    ensureParkPlusInit();
    return {
      rocket_help_list: [],
      rocket_source_list: park.rockets,
      rocket_finish_list: park.rocketFinish,
      mon_source_list: park.mons,
      mon_help_list: [],
      chest_list: park.chests,
      shop_list: park.shops,
    };
  }

  // =========================================================================
  // 2. KỲ NGỘ / MEET (4600–4608)
  // =========================================================================
  const meet = {
    events: [],
    nextId: 1001,
  };

  function seedMeetEvents() {
    const bots = PVP ? PVP.bots() : [];
    const b0 = bots[0];
    const hasType = t => meet.events.some(e => e.meet_type === t);
    if (!hasType(1) && b0) {
      meet.events.push({
        id: meet.nextId++,
        meet_type: 1, // Gặp Cao Thủ (ngưỡng mộ hoặc khiêu chiến)
        hard: 1,
        target_role: [{ target_role: PVP.botSimpleRole(b0) }],
        target_chest: [],
        target_monster: [],
        _botId: b0.role_id,
      });
    }
    if (!hasType(2)) {
      meet.events.push({
        id: meet.nextId++,
        meet_type: 2, // Gặp Pokémon Hoang (cho ăn hoặc chiến đấu)
        hard: 1,
        target_role: [],
        target_chest: [],
        target_monster: [{ card_id: 1460315, power: PVP ? Math.round(PVP.teamPower() * 0.65) : 500000, preview_items: [1, 2, 27, 10006] }],
      });
    }
    if (!hasType(3)) {
      meet.events.push({
        id: meet.nextId++,
        meet_type: 3, // Gặp Rương Kho Báu (mở miễn phí hoặc dùng chìa)
        hard: 1,
        target_role: [],
        target_chest: [{ preview_items: [2, 10006, 10103, 20601], key_items: [{ id: 2, num: 50 }], icon: 'bg_meet_0002_png' }],
        target_monster: [],
      });
    }
  }

  function finishMeet(id, send) {
    meet.events = meet.events.filter(e => e.id !== id);
    if (send) send(4601, { id });
    seedMeetEvents();
    if (send) send(4600, { event_list: meet.events });
  }

  const H = {
    // ----- Công Viên Cổ Điển (4451–4453) -----
    4451: (r, send) => {
      const rem = park.status === 1 ? Math.max(0, park.endTime - now()) : 0;
      if (park.status === 1 && rem === 0) park.status = 2;
      const hs = park.uids.map(u => ctx.heroOf(u)).filter(Boolean).map(h => ({ uid: h.uid, card_id: h.card_id, attr: h.attr }));
      send(4451, {
        status: park.status, arena_id: park.arenaId, stage_id: park.stageId,
        day_hero_id_list: [139, 123, 109], hero_list: hs, remain_second: rem,
      });
    },
    4452: (r, send) => {
      park.uids = (r.uid || []).filter(u => ctx.heroOf(u));
      if (!park.uids.length) park.uids = ctx.lineup().slice(0, 3).map(l => l.uid);
      park.status = 2; // hoàn thành nhanh trong bản offline để nhận thưởng ngay!
      park.endTime = now();
      send(4452, { result: 0 });
    },
    4453: (r, send) => {
      park.status = 0;
      park.uids = [];
      const rew = [
        { item_id: 1, item_num: 120000, type: 1, tag: 0 },
        { item_id: 27, item_num: 45000, type: 1, tag: 0 },
        { item_id: 20601, item_num: 120, type: 1, tag: 1 },
        { item_id: 2, item_num: 100, type: 1, tag: 1 },
      ];
      BAG.giveItems(rew.map(x => [x.item_id, x.item_num]), send);
      send(4453, { result: 0, is_next_arena: 0, reward_item: rew });
    },

    // ----- Công Viên Nâng Cấp / Park Plus (4470–4488, 4500–4511) -----
    4470: (r, send) => {
      ensureParkPlusInit();
      const area_list = Object.keys(park.areas).map(Number).sort((a, b) => a - b).map(park2AreaObj);
      send(4470, { area_list });
    },
    4471: (r, send) => send(4471, { area_info: park2AreaObj(+r.area_id || 1) }),
    4472: (r, send) => {
      ensureParkPlusInit();
      const aid = +r.area_id || 1;
      const cfg = (C.get('park_plus_area_json') || {})[aid];
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const units = DH.buildFormationFromBag(cfg ? cfg.pk_monster_group_id : null, baseHeroes, { scaleFactor: 0.55 + aid * 0.05 });
      const sim = B.simulate(ctx.myTeam(), units);
      const script = B.buildScript(sim, 'bg_103', { report_type: 1, dun_type: 14 });
      if (sim.win) {
        if (park.areas[aid]) park.areas[aid].unlocked = true;
        BAG.giveItems((cfg && cfg.pk_drop) || [[1, 100000], [27, 40000]], send);
      }
      send(4472, { result: 0, area_id: aid, battle_result: script.battle_result_1 });
      send(4471, { area_info: park2AreaObj(aid) });
    },
    4473: (r, send) => {
      ensureParkPlusInit();
      const aid = +r.area_id || 1;
      const a = park.areas[aid] || park.areas[1];
      const mapHero = u => { const h = ctx.heroOf(u); return h ? { uid: h.uid, card_id: h.card_id, lev: h.lev } : null; };
      a.heroes = (r.card_uid || []).map(mapHero).filter(Boolean);
      a.vipHeroes = (r.vip_card_uid || []).map(mapHero).filter(Boolean);
      a.friendHeroes = r.friend_card_uid || [];
      a.fight_end_time = now() + 5; // cho hoàn thành sau 5 giây để test nhận quà ngay!
      send(4473, { result: 0 });
      send(4471, { area_info: park2AreaObj(aid) });
    },
    4474: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const friend_list = bots.map(b => ({
        role_id: b.role_id, name: b.name, lev: b.lev || 180,
        hero_list: (b.cards || []).slice(0, 3).map((c, i) => ({ uid: 910000 + b.role_id % 100 * 10 + i, card_id: c, lev: b.lev || 180 })),
      }));
      send(4474, { page: +r.page || 1, friend_list });
    },
    4475: (r, send) => {
      ensureParkPlusInit();
      const aid = +r.area_id || 1;
      const a = park.areas[aid];
      if (a) { a.fight_end_time = 0; a.heroes = []; a.friendHeroes = []; a.vipHeroes = []; }
      const rew = [[1, 150000 * aid], [27, 50000 * aid], [20601, 100 * aid], [2, 80], [10104, 5]];
      BAG.giveItems(rew, send);
      // Sinh thêm sự kiện công viên mới khi hoàn thành thám hiểm
      park.chests.push({ id: park.nextEvtId++, chest_id: (aid % 3) + 1, expire_time: now() + 3600 * 6 });
      send(4475, { result: 0, area_id: aid, item_list: toItems(rew) });
      send(4471, { area_info: park2AreaObj(aid) });
      send(4480, park2EventPayload());
    },
    4480: (r, send) => send(4480, park2EventPayload()),
    4481: (r, send) => send(4481, { help_remain_num: park.helpRemain, mon_pk_free_num: park.monPkFree }),
    4482: (r, send) => send(4482, { help_info: { id: +r.id || 0, source_role_id: role.role_id || 1, source_role_name: role.name || 'Binh', monster_group: 140000101, pk_id: 1, expire_time: now() + 3600 } }),
    4483: (r, send) => send(4483, { id: +r.id || 0 }),
    4484: (r, send) => send(4484, { source: park.rockets }),
    4485: (r, send) => send(4485, { finish_info: park.rocketFinish[0] || { id: +r.id || 0, pk_id: 1, monster_group: 140000101, role_id: role.role_id || 1, role_name: role.name || 'Binh' } }),
    4486: (r, send) => send(4486, { result: 0, id: +r.id || 0 }),
    4487: (r, send) => {
      const id = +r.id || 0;
      const fin = park.rocketFinish.find(x => x.id === id);
      park.rocketFinish = park.rocketFinish.filter(x => x.id !== id);
      const rCfg = (C.get('park_plus_rocket_attack_json') || {})[fin ? fin.pk_id : 1];
      BAG.giveItems((rCfg && rCfg.win_drop_preview) || [[10006, 2], [2, 150]], send);
      send(4487, { result: 0, id });
      send(4480, park2EventPayload());
    },
    4488: (r, send) => {
      ensureParkPlusInit();
      const id = +r.id || (park.rockets[0] && park.rockets[0].id) || 0;
      const rk = park.rockets.find(x => x.id === id);
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const units = DH.buildFormationFromBag(rk ? rk.monster_group : 140000101, baseHeroes, { scaleFactor: 0.6 });
      const sim = B.simulate(ctx.myTeam(), units);
      const script = B.buildScript(sim, 'bg_105');
      if (sim.win && rk) {
        park.rockets = park.rockets.filter(x => x.id !== id);
        park.rocketFinish.push({ id: rk.id, pk_id: rk.pk_id, monster_group: rk.monster_group, role_id: role.role_id || 1, role_name: role.name || 'Binh' });
        const rCfg = (C.get('park_plus_rocket_attack_json') || {})[rk.pk_id];
        BAG.giveItems((rCfg && rCfg.win_drop_preview) || [[10006, 2], [1, 120000]], send);
      }
      send(4488, { result: 0, id, battle_result: script.battle_result_1 });
      send(4480, park2EventPayload());
    },
    4500: (r, send) => send(4500, { mon_list: park.mons }),
    4501: (r, send) => send(4501, { mon: { id: +r.id || 0, mon_id: 1, monster_group: 140000101, hp_rate: 100, source_role_id: 1, source_role_name: role.name || 'Binh', expire_time: now() + 3600 } }),
    4502: (r, send) => {
      ensureParkPlusInit();
      const id = +r.id || (park.mons[0] && park.mons[0].id) || 0;
      const mn = park.mons.find(x => x.id === id);
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const units = DH.buildFormationFromBag(mn ? mn.monster_group : 140000101, baseHeroes, { scaleFactor: 0.65 });
      const sim = B.simulate(ctx.myTeam(), units);
      const script = B.buildScript(sim, 'bg_103');
      if (sim.win && mn) {
        park.mons = park.mons.filter(x => x.id !== id);
        const mCfg = (C.get('park_plus_dogz_json') || {})[mn.mon_id];
        BAG.giveItems((mCfg && mCfg.kill_preview_item) || [[10006, 2], [10007, 2], [2, 150]], send);
        send(4503, { id });
      }
      send(4502, { result: 0, id, battle_result: script.battle_result_1 });
      send(4480, park2EventPayload());
    },
    4503: (r, send) => send(4503, { id: 0 }),
    4504: (r, send) => send(4504, { result: 0, id: +r.id || 0 }),
    4505: (r, send) => send(4505, { chest_list: park.chests }),
    4506: (r, send) => {
      ensureParkPlusInit();
      const id = +r.id || (park.chests[0] && park.chests[0].id) || 0;
      const ch = park.chests.find(x => x.id === id);
      park.chests = park.chests.filter(x => x.id !== id);
      const cCfg = (C.get('park_plus_luckybox_json') || {})[ch ? ch.chest_id : 1];
      const rew = (cCfg && cCfg.drop_show) || [[2, 150], [20601, 150], [10006, 1]];
      BAG.giveItems(rew, send);
      send(4506, { result: 0, id, item: toItems(rew) });
      send(4480, park2EventPayload());
    },
    4510: (r, send) => send(4510, { shop_item: park.shops }),
    4511: (r, send) => {
      ensureParkPlusInit();
      const id = +r.id || (park.shops[0] && park.shops[0].id) || 0;
      const sh = park.shops.find(x => x.id === id);
      const sCfg = (C.get('park_plus_discount_item_json') || {})[sh ? sh.shop_id : 1];
      if (sCfg && Array.isArray(sCfg.cost) && sCfg.cost.length) {
        const pay = BAG.takeItems(sCfg.cost, send);
        if (!pay.ok) return send(4511, { result: 2, id });
      }
      park.shops = park.shops.filter(x => x.id !== id);
      BAG.giveItems((sCfg && sCfg.item_list) || [[10103, 10]], send);
      send(4511, { result: 0, id });
      send(4480, park2EventPayload());
    },

    // ----- Kỳ Ngộ / Meet (4600–4608) -----
    4600: (r, send) => { seedMeetEvents(); send(4600, { event_list: meet.events }); },
    4601: (r, send) => send(4601, { id: 0 }),
    4602: (r, send) => {
      const id = +r.id || 0;
      const rew = [[1, 100000], [2, 100], [27, 40000]];
      BAG.giveItems(rew, send);
      send(4602, { result: 0, id, item_list: toItems(rew) });
      finishMeet(id, send);
    },
    4603: (r, send) => {
      const id = +r.id || 0;
      const ev = meet.events.find(e => e.id === id);
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === (ev && ev._botId)) || (PVP && PVP.bots()[0]);
      const bt = bot ? PVP.buildBotTeam(bot) : null;
      send(4603, {
        result: 0, id,
        hero_list: bt ? bt.heroInfos : [],
        camp_list: bt ? [{ group: 1, hero_list: bt.heroInfos.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }] : [],
      });
    },
    4604: (r, send) => {
      const id = +r.id || 0;
      const ev = meet.events.find(e => e.id === id);
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === (ev && ev._botId)) || (PVP && PVP.bots()[0]);
      const bt = bot ? PVP.buildBotTeam(bot) : null;
      const enemy = bt ? bt.battleUnits : B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), 8);
      const sim = B.simulate(ctx.myTeam(), enemy);
      const script = B.buildScript(sim, 'bg_102');
      if (sim.win) BAG.giveItems([[2, 200], [1, 150000], [10006, 2]], send);
      send(4604, { result: 0, id, battle_result: script.battle_result_1 });
      finishMeet(id, send);
    },
    4605: (r, send) => {
      const id = +r.id || 0;
      const rew = [[27, 60000], [20601, 150], [2, 120]];
      BAG.giveItems(rew, send);
      send(4605, { result: 0, id, item_list: toItems(rew) });
      finishMeet(id, send);
    },
    4606: (r, send) => {
      const id = +r.id || 0;
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const units = DH.buildCustomFormation([{ pos: 4, card_id: 1460315, lev: 150, boss: true }, { pos: 5, card_id: 1410315, lev: 140 }], baseHeroes, { scaleFactor: 0.6 });
      const sim = B.simulate(ctx.myTeam(), units);
      const script = B.buildScript(sim, 'bg_103');
      if (sim.win) BAG.giveItems([[2, 200], [10006, 2], [10103, 5]], send);
      send(4606, { result: 0, id, battle_result: script.battle_result_1 });
      finishMeet(id, send);
    },
    4607: (r, send) => {
      const id = +r.id || 0;
      const rew = [[2, 150], [1, 120000], [20601, 200]];
      BAG.giveItems(rew, send);
      send(4607, { result: 0, id, open_result: 1, item_list: toItems(rew) });
      finishMeet(id, send);
    },
    4608: (r, send) => {
      const id = +r.id || 0;
      BAG.takeItems([[2, 50]], send);
      const rew = [[2, 300], [10006, 3], [10103, 10]];
      BAG.giveItems(rew, send);
      send(4608, { result: 0, id, item_list: toItems(rew) });
      finishMeet(id, send);
    },
  };

  function pushInit(send) {
    ensureParkPlusInit();
    seedMeetEvents();
    H[4470]({}, send);
    H[4480]({}, send);
    H[4481]({}, send);
    H[4600]({}, send);
  }

  return {
    handlers: H,
    pushInit,
    dump: () => ({ v: 1, park, meet }),
    load: d => {
      if (!d) return;
      if (d.park) Object.assign(park, d.park);
      if (d.meet) Object.assign(meet, d.meet);
    },
  };
}

module.exports = { make };
