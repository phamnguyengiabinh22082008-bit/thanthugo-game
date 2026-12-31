// Thần Thú GO – Thí Luyện Thần Thánh / Celestica Trial (10221–10238):
// Phó bản tài nguyên Pet Origin: 6 mùa, 60 chương (celestica_trial_chapter_json), 1200 ải (celestica_trial_challenge_json),
// nâng cấp Bảo Khí Balm (celestica_trial_balm_upgrade_json), phái pet Trấn Phủ (celestica_trial_calm_balm_json),
// Tín Vật Origin (celestica_trial_token_json), lịch sử mùa trước & Ấn Ký Đá (10237/10238).
const C = require('./cfg');
const DH = require('./dun_helper');

const now = () => Math.floor(Date.now() / 1000);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function make(ctx) { // ctx: { BAG, B, myTeam, lineup, heroOf }
  const { BAG, B } = ctx;

  const st = {
    season: 1,
    startTime: now() - 86400 * 2,
    endTime: now() + 86400 * 30,
    floor: 10101,        // tầng hiện tại đang chờ vượt (celestica_trial_challenge_json)
    passedFloors: [],    // danh sách floor đã vượt qua
    chapterRewards: [],  // chapter_id đã nhận thưởng đánh giá chương
    balmLvs: {},         // balm_id -> lv (e.g. 1001..1004 cho mùa 1)
    calmAreas: {},       // area (1..6) -> hero_uid
    calmPoint: 0,
    calmRewards: [],     // index đã nhận trong celestica_trial_balm_reward_json
    lastSeasonClaimed: [],
    lastCalmClaimed: [],
    brands: [],          // [{ index, hero_uid, heart_soul_suit_id, berry_id }]
  };

  function seasonChapters(season) {
    const tbl = C.get('celestica_trial_chapter_json') || {};
    return Object.values(tbl)
      .filter(ch => ch && +ch.season === +season)
      .sort((a, b) => a.lv - b.lv);
  }

  function chapterFloors(chapterId) {
    const tbl = C.get('celestica_trial_challenge_json') || {};
    return Object.keys(tbl)
      .filter(k => Array.isArray(tbl[k]) && +tbl[k][0] === +chapterId)
      .map(k => ({
        chapter: tbl[k][0],
        mbalm_lv: tbl[k][1] || 0,
        mproductid: tbl[k][2],
        floor: tbl[k][3] || +k,
        season: tbl[k][4] || st.season,
        treasure: tbl[k][5] || '',
        recommend_lv: tbl[k][6] || 1,
        floor_name: tbl[k][7] || ('Tầng ' + k),
        reward: Array.isArray(tbl[k][8]) ? tbl[k][8] : [[21701, 100]],
        show_monster_id: tbl[k][9] || 1460315,
      }))
      .sort((a, b) => a.floor - b.floor);
  }

  function getChallengeCfg(floor) {
    const row = (C.get('celestica_trial_challenge_json') || {})[floor];
    if (!Array.isArray(row)) return null;
    return {
      chapter: row[0], mbalm_lv: row[1] || 0, mproductid: row[2], floor: row[3] || +floor,
      season: row[4] || st.season, treasure: row[5] || '', recommend_lv: row[6] || 1,
      floor_name: row[7] || ('Tầng ' + floor),
      reward: Array.isArray(row[8]) ? row[8] : [[21701, 100]],
      show_monster_id: row[9] || 1460315,
    };
  }

  function seasonBalmIds(season) {
    const tbl = (C.get('celestica_trial_balm_upgrade_json') || {})[season] || {};
    return Object.keys(tbl).map(Number).sort((a, b) => a - b);
  }

  function totalBalmLv() {
    return seasonBalmIds(st.season).reduce((s, id) => s + (st.balmLvs[id] || 0), 0);
  }

  function balmSkillLv() {
    const total = totalBalmLv();
    const tbl = (C.get('celestica_trial_balm_skill_json') || {})[st.season] || {};
    const lvs = Object.keys(tbl).map(Number).sort((a, b) => a - b);
    let lv = 0;
    for (const req of lvs) { if (total >= req) lv = req; }
    return lv;
  }

  function passedChapterLv() {
    let maxLv = 0;
    for (const ch of seasonChapters(st.season)) {
      const fls = chapterFloors(ch.id);
      const passed = fls.filter(f => st.passedFloors.includes(f.floor)).length;
      if (passed >= (ch.floor_num || fls.length || 20)) maxLv = Math.max(maxLv, ch.lv);
    }
    return maxLv;
  }

  function recalcCalmPoints() {
    const areaTbl = C.get('celestica_trial_calm_balm_json') || {};
    const seasonCfg = (C.get('celestica_trial_season_json') || {})[st.season] || {};
    const starSet = new Set(seasonCfg.star_hero_list || []);
    let pts = 0;
    for (let area = 1; area <= 6; area++) {
      const uid = st.calmAreas[area] || 0;
      if (!uid) continue;
      const h = ctx.heroOf(uid);
      const cfg = areaTbl[area] || { add_point: 100 };
      let p = (cfg.add_point || 100) * 3;
      if (h && starSet.has(h.hero_id)) p = Math.round(p * 1.2);
      pts += p;
    }
    st.calmPoint = Math.max(st.calmPoint, pts);
    return pts;
  }

  function buildChapterList() {
    const chs = seasonChapters(st.season);
    return chs.map(ch => {
      const fls = chapterFloors(ch.id);
      const total = ch.floor_num || fls.length || 20;
      const pass = fls.filter(f => st.passedFloors.includes(f.floor)).length;
      const done = pass >= total;
      const claimed = st.chapterRewards.includes(ch.id);
      return {
        chapter_id: ch.id,
        pass_num: pass,
        total_num: total,
        score_lv: 1, // hạng S (cao nhất)
        demotion_time: now() + 86400 * 7,
        unlock_time: st.startTime,
        pass_time: done ? now() - 60 : 0,
        reward_status: claimed ? 2 : (done ? 1 : 0),
      };
    });
  }

  function balmInfoPayload() {
    const ids = seasonBalmIds(st.season);
    const tokenTbl = C.get('celestica_trial_token_json') || {};
    const tokId = st.season * 100 + 1;
    return {
      result: 0,
      balm_skill_lv: balmSkillLv(),
      token_id: tokenTbl[tokId] ? tokId : 101,
      balm_list: ids.map(id => ({ balm_id: id, lv: st.balmLvs[id] || 0 })),
    };
  }

  function calmBalmPayload() {
    const chLv = passedChapterLv();
    const areaTbl = C.get('celestica_trial_calm_balm_json') || {};
    const list = [1, 2, 3, 4, 5, 6].map(area => {
      const cfg = areaTbl[area] || { chapter_lv: 0, add_point: 100 };
      const unlocked = chLv >= (cfg.chapter_lv || 0) || area <= 2;
      const uid = st.calmAreas[area] || 0;
      return {
        area,
        hero_uid: uid,
        point: uid ? (cfg.add_point || 100) * 3 : 0,
        lock_point: 0,
        status: unlocked ? (uid ? 2 : 1) : 0,
      };
    });
    return {
      result: 0,
      chapter_lv: chLv,
      total_point: st.calmPoint,
      index_list: st.calmRewards,
      calm_balm_list: list,
    };
  }

  function tokenInfoPayload() {
    const tbl = C.get('celestica_trial_token_json') || {};
    const total = totalBalmLv();
    const token_list = Object.keys(tbl).map(Number).sort((a, b) => a - b).map(tid => {
      const levels = tbl[tid] || {};
      let lv = 0;
      for (const lvKey of Object.keys(levels).map(Number).sort((a, b) => a - b)) {
        const cfg = levels[lvKey];
        if (Math.floor(tid / 100) === st.season && total >= (cfg.balm_lv || 6)) lv = lvKey;
      }
      lv = Math.max(lv, (st.tokUp || {})[tid] || 0); // nâng thêm bằng nguyên liệu (10239)
      return { token_id: tid, lv };
    });
    return { result: 0, token_list };
  }

  function nextUnpassedFloor() {
    const chs = seasonChapters(st.season);
    for (const ch of chs) {
      for (const f of chapterFloors(ch.id)) {
        if (!st.passedFloors.includes(f.floor)) return f.floor;
      }
    }
    return st.floor;
  }

  function buildFloorUnits(floor) {
    const cfg = getChallengeCfg(floor);
    const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
    const idx = cfg ? ((cfg.chapter % 100) - 1) * 20 + (cfg.floor % 100) : 1;
    const scaleFactor = clamp(0.45 + idx * 0.008, 0.45, 1.35);
    return DH.buildFormationFromBag(cfg ? cfg.mproductid : null, baseHeroes, { scaleFactor, lev: 120 + idx * 2 });
  }

  const H = {
    10221: (r, send) => send(10221, { result: 0, season: st.season, start_time: st.startTime, end_time: st.endTime }),
    10222: (r, send) => send(10222, { result: 0, floor: nextUnpassedFloor(), chapter_list: buildChapterList() }),
    10223: (r, send) => {
      const floor = +r.floor || nextUnpassedFloor();
      const cfg = getChallengeCfg(floor);
      const enemyUnits = buildFloorUnits(floor);
      // Cộng chỉ số Bảo Khí (Balm) cho đội hình trong Thí Luyện Thần Thánh
      const balmBonus = 1 + totalBalmLv() * 0.04;
      const myUnits = ctx.myTeam().map(u => {
        const at = Object.assign({}, u.attr);
        at[1] = Math.round((at[1] || 200000) * balmBonus);
        at[2] = Math.round((at[2] || 30000) * balmBonus);
        at[35] = Math.round((at[35] || 30000) * balmBonus);
        return Object.assign({}, u, { attr: at });
      });
      const sim = B.simulate(myUnits, enemyUnits);
      const script = B.buildScript(sim, 'bg_105', { report_type: 1, dun_type: 35 });
      if (sim.win) {
        if (!st.passedFloors.includes(floor)) {
          st.passedFloors.push(floor);
          const rew = (cfg && cfg.reward) ? cfg.reward.concat([[21701, 150], [10068, 1]]) : [[21701, 200], [10068, 1]];
          BAG.giveItems(rew, send);
        }
        st.floor = nextUnpassedFloor();
      }
      send(10223, { result: 0, floor, battle_result: script.battle_result_1 });
      if (sim.win) send(10222, { result: 0, floor: st.floor, chapter_list: buildChapterList() });
    },
    10224: (r, send) => {
      const chId = +r.chapter_id || 101;
      if (st.chapterRewards.includes(chId)) return send(10224, { result: 1, chapter_id: chId });
      st.chapterRewards.push(chId);
      const rateTbl = (C.get('celestica_trial_rate_json') || {})[chId] || {};
      const rew = (rateTbl[1] && rateTbl[1].reward) || [[21701, 4745], [21702, 70]];
      BAG.giveItems(rew, send);
      send(10224, { result: 0, chapter_id: chId });
      send(10222, { result: 0, floor: st.floor, chapter_list: buildChapterList() });
    },
    10225: (r, send) => send(10225, balmInfoPayload()),
    10226: (r, send) => {
      const balmId = +r.id || seasonBalmIds(st.season)[0] || 1001;
      const curLv = st.balmLvs[balmId] || 0;
      const upTbl = ((C.get('celestica_trial_balm_upgrade_json') || {})[st.season] || {})[balmId] || {};
      const nextCfg = upTbl[curLv + 1];
      if (!nextCfg) return send(10226, { result: 1, id: balmId });
      if (Array.isArray(nextCfg.cost) && nextCfg.cost.length) {
        // Nếu người chơi chưa có đủ 10068, cho thử nghiệm hoặc trừ nếu có
        const pay = BAG.takeItems(nextCfg.cost, send);
        if (!pay.ok) return send(10226, { result: 2, id: balmId });
      }
      st.balmLvs[balmId] = curLv + 1;
      send(10226, { result: 0, id: balmId });
      send(10225, balmInfoPayload());
      send(10230, tokenInfoPayload());
    },
    10227: (r, send) => send(10227, calmBalmPayload()),
    10228: (r, send) => {
      const area = clamp(+r.area || 1, 1, 6), uid = +r.hero_uid || 0;
      // Gỡ pet khỏi khu cũ nếu đã phái
      for (const k of Object.keys(st.calmAreas)) {
        if (st.calmAreas[k] === uid && +k !== area) st.calmAreas[k] = 0;
      }
      st.calmAreas[area] = uid;
      recalcCalmPoints();
      send(10228, { result: 0, area, hero_uid: uid });
      send(10227, calmBalmPayload());
    },
    10229: (r, send) => {
      const idx = +r.index || 101;
      const rewTbl = (C.get('celestica_trial_balm_reward_json') || {})[st.season] || {};
      const cfg = rewTbl[idx];
      if (!cfg || st.calmRewards.includes(idx)) return send(10229, { result: 1, index: idx });
      if (st.calmPoint < (cfg.target_point || 0)) return send(10229, { result: 2, index: idx });
      st.calmRewards.push(idx);
      const items = (cfg.reward || []).concat(cfg.reward_2 || []);
      BAG.giveItems(items.length ? items : [[21701, 100], [10068, 1]], send);
      send(10229, { result: 0, index: idx });
      send(10227, calmBalmPayload());
    },
    10230: (r, send) => send(10230, tokenInfoPayload()),
    10231: (r, send) => send(10231, { result: 0, last_season: 0, chapter_list: [] }),
    10232: (r, send) => send(10232, { result: 0, chapter_id: +r.chapter_id || 0 }),
    10233: (r, send) => send(10233, { result: 0 }),
    10234: (r, send) => send(10234, { result: 0, last_season: 0, total_point: 0, index_list: [] }),
    10235: (r, send) => send(10235, { result: 0, index: +r.index || 0 }),
    10236: (r, send) => {
      const floor = +r.floor || nextUnpassedFloor();
      const units = buildFloorUnits(floor);
      send(10236, { result: 0, floor, monster_list: units.map(u => DH.unitToHeroInfo(u)), camp_list: DH.unitsToCamp(units) });
    },
    10237: (r, send) => send(10237, { result: 0, brand_list: st.brands }),
    10238: (r, send) => {
      st.brands = Array.isArray(r.brand_list) ? r.brand_list : [];
      send(10238, { result: 0 });
    },
  };

  return {
    handlers: H,
    tokenLev: id => ((tokenInfoPayload().token_list || []).find(t => t.token_id === id) || {}).lv || 0,
    tokenUp: id => { const lv = ((tokenInfoPayload().token_list || []).find(t => t.token_id === id) || {}).lv || 0; (st.tokUp = st.tokUp || {})[id] = lv + 1; },
    dump: () => ({ v: 1, st }),
    load: d => { if (d && d.st) Object.assign(st, d.st); },
  };
}

module.exports = { make };
