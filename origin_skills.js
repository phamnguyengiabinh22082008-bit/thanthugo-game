// Thần Thú GO – Origin 301-306 (Rayquaza, Lugia, Dark Mewtwo, Necrozma, Zacian, Calyrex):
// Toàn bộ đại chiêu, tiểu kỹ, nội tại EXC, thiên phú cấp 1-3 chuẩn 100% bảng gốc VN/2024
// (hero_origin_skill_up_json + hero_origin_cultivate_json + skill_initiative_json + skill_passivity_json + buffer_basic_json).
// QUAN TRỌNG: Mọi buff/hồi máu/sát thương lan (splash)/Bạo Lôi lên bản thân, đồng đội hoặc mục tiêu phụ PHẢI phát với show_stage=4 (FRAME_STOP)
// để client Egret (_getInjureList chỉ lấy show_stage=2) KHÔNG bắn hoạt ảnh tấn công nhầm vào đồng đội hoặc mục tiêu phụ!
const C = require('./cfg'), SX = require('./skillfx');
const BID = SX.BUFF_ID;
const HIDS = [301, 302, 303, 304, 305, 306];
// Mã buff chuẩn buffer_basic_json (kèm hiệu ứng hình ảnh gốc: 13001->b0022_2, 13007-13009->dhh30102, 14001/14027->b0025 giáp tím, 17104->b0016/b0017)
const BUFF = {
  deltaLink: 13001,
  deltaStream1: 13002, deltaStream2: 13003, deltaStream3: 13004,
  baolei1: 13007, baolei2: 13008, baolei3: 13009,
  undying301: 13018,
  prisonEnemy: 14001,
  prisonAlly: 14027,
  featherDance: 14019,
  healCut1: 15001, healCut2: 15002, healBan: 15003,
  light1: 16001, light2: 16002,
  break1: 17005, break2: 17007,
  chill: 17101,
  ward: 17104,
};
const MULT = {
  normal: { 301: 1.2, 302: 1.1, 303: 1.2, 304: 1.3, 305: 1.2, 306: 1.1 },
  small: { 301: 1.2, 302: 1.1, 303: 1.5, 304: 1.3, 305: 1.4, 306: 1.2 },
  ult: { 301: 1.3, 302: 1.3, 303: 1.2, 304: 1.1, 305: 1.5, 306: 1.0 },
};
const TARGET = {
  normal: { 302: 'prison_first', 303: 'facing_front', 305: 'sym_single' },
  small: { 301: 'line', 302: 'prison_first', 303: 'facing_front', 305: 'sym_single' },
  ult: { 301: 'all', 302: 'all', 303: 'all', 304: 'all', 305: 'sym_line', 306: 'all' },
};

function make(env) { // { FXE, TG, R, clamp, CFG }
  const { FXE, TG, R, clamp, CFG } = env;
  const MAX_A = CFG.angerMax;
  const O = Object.assign({
    smallChance: 0.2,     // thiên phú 400040 ghi "默认为20%"
    smallBonus: 0.6,      // 怒气III（攻） +60% -> 80%
    lightCap: 0,          // trần Quang Năng (bảng gốc không ghi trần)
    splash: [0.1, 0.2],   // 溅射 bậc 1 / bậc 2 (417840/417850)
  }, CFG.origin4);
  const talentsOf = card => {
    let row; try { row = C.get('hero_origin_cultivate_json')[card]; } catch { row = null; }
    return ((row && row.skill) || []).filter(x => x[0] >= 4 && x[0] <= 6).map(x => x[1]);
  };

  // ----- tiện ích -----
  const emit = (eff, t, item, stage) => { if (!eff) return; if (eff.plain) eff.push(item); else eff.push({ index: t.index, show_stage: stage || 4, attr_change: [], buff_change: [item] }); };
  const controlled = u => (u.st || []).filter(s => s.kind === 'ctl' && s.rounds > 0);
  const defDown = u => (u.st || []).some(s => s.kind === 'stat' && (s.sub === 'def' || s.sub === 'spdef') && s.rounds > 0 && s.data.pct < 0);
  const pick1 = list => list[Math.floor(R() * list.length)];
  const buff = (t, sub, pct, rounds, max, skill, src, eff, o) => FXE.add(t, Object.assign({ kind: 'stat', sub, rounds, max, pos: pct > 0, src: src.index, skill, data: { pct } }, o || {}), eff);
  const heal = (u, amt, eff, vt) => { const r = FXE.heal(u, amt, eff, vt, 4); u.statHeal += r; return r; };
  const streamBuffId = lv => lv >= 3 ? BUFF.deltaStream3 : lv >= 2 ? BUFF.deltaStream2 : BUFF.deltaStream1;

  function setLight(u, n, eff) {
    n = Math.max(0, n); if (O.lightCap) n = Math.min(O.lightCap, n);
    u.lightStacks = n;
    const s = (u.st || []).find(x => x.kind === 'light');
    if (!n) { if (s) FXE.remove(u, s, eff, 4); return; }
    if (!s) FXE.add(u, { kind: 'light', id: u.o4.exc >= 2 ? BUFF.light2 : BUFF.light1, rounds: 99, stacks: n, max: 9999, pos: true, noDispel: true, src: u.index, stage: 4 }, eff);
    else { s.stacks = n; s.rounds = 99; emit(eff, u, { buff_index: s.bid, buff_id: s.id, remain_round: s.rounds, status: 4 }, 4); }
  }

  // ----- gắn vào đơn vị khi vào trận -----
  function init(u, t) {
    const hid = Math.floor((u.card || 0) / 10000);
    if (!HIDS.includes(hid) || t.sk) return;
    const lv = t.ol || {}, L = k => clamp(Math.round(lv[k] || 1), 1, 3);
    const tal = talentsOf(u.card), rage = Math.max(0, ...tal.filter(id => id >= 400000 && id < 401000));
    const o = u.o4 = {
      hid, ult: L(1), small: L(2), exc: L(3), t4: L(7), tal, rage,
      ultCount: 0, gb: 0, doubleSmall: false, lsRound: 0,
      deltaLinkIdx: 0, baoleiCount: 0, deltaCritStacks: 0,
      smallBonusStacks: 0, selfNextRed: false,
      selfPrisonUsed: false, allySavesLeft: L(7) >= 2 ? 2 : 1, featherStacks: 0,
    };
    u.sk = { normal: 101000 + hid, big: 200000 + o.ult * 1000 + hid, small: 300000 + o.small * 1000 + hid };
    if (rage === 400010 || rage === 400040) u.anger = MAX_A; // 怒气II/III（攻）: vào trận đầy nộ (303, 305)
    if (hid === 305) u.viewHook = v => {                     // 百战勇士: mất máu càng nhiều càng giảm sát thương
      const lost = Math.max(0, (u.hpMax - u.hp) / u.hpMax * 100);
      v.red += Math.min(o.t4 >= 3 ? 42 : 30, Math.floor(lost / 2) * (o.t4 >= 3 ? 1.5 : 1)) * 100;
    };
  }

  function pickDeltaAlly(ray, U) {
    const others = U.filter(a => a.camp === ray.camp && a !== ray && a.hp > 0);
    if (!others.length) return null;
    // Ưu tiên đồng minh đứng ngay dưới cùng cột, sau đó đồng minh gần nhất
    const below = others.find(f => TG.isFront(f.pos) === TG.isFront(ray.pos) && TG.lineOf(f.pos) === TG.lineOf(ray.pos) + 1);
    return below || others.slice().sort((a, b) => Math.abs(a.pos - ray.pos) - Math.abs(b.pos - ray.pos))[0];
  }

  function linkDelta(ray, U, eff, grantInitialStream) {
    const ally = pickDeltaAlly(ray, U);
    ray.o4.deltaLinkIdx = ally ? ally.index : 0;
    if (ally) {
      FXE.add(ally, { kind: 'delta_link', id: BUFF.deltaLink, rounds: 99, max: 1, pos: true, noDispel: true, src: ray.index, key: 'delta_link:' + ray.index, stage: 4 }, eff);
      if (grantInitialStream) {
        FXE.add(ally, {
          kind: 'delta_stream', id: streamBuffId(ray.o4.ult), rounds: 99,
          stacks: 1, max: ray.o4.ult >= 3 ? 3 : 2, pos: true, src: ray.index, skill: 417510,
          key: 'delta_stream:' + ray.index, stage: 4, data: { pct: ray.o4.ult >= 2 ? 50 : 30 }
        }, eff);
      }
    }
  }

  function onStart(U) {
    U.forEach(u => {
      const o = u.o4; if (!o) return;
      if (o.hid === 301) {
        // 417510: hiệp 1 bất tử + đầu trận tặng đồng minh liên kết 1 tầng Luồng Khí Delta + dấu Liên Kết Delta (13001 -> b0022_2)
        FXE.add(u, { kind: 'undying', id: BUFF.undying301, rounds: 1, max: 1, pos: true, noDispel: true, src: u.index, stage: 4, data: {} }, null);
        linkDelta(u, U, null, true);
      } else if (o.hid === 302) {
        // 417610 (羽毛舞): giảm ST vật lý theo % máu đã mất (tối đa +15%) + +10%/tầng Vũ Mao Vũ; 436910: có địch bị giam -> +20 Tốc độ
        const prevHook = u.viewHook;
        u.viewHook = v => {
          if (prevHook) prevHook(v);
          const lostRatio = Math.max(0, 1 - u.hp / Math.max(1, u.hpMax));
          v.pRed += Math.round(lostRatio * 1500) + (o.featherStacks || 0) * 1000;
          if (U.some(x => x.camp !== u.camp && x.hp > 0 && (x.st || []).some(s => s.kind === 'ctl' && s.sub === 'prison' && s.rounds > 0))) {
            v.spd += 20;
          }
        };
        // Hàng sau đồng đội nhận 70% hiệu ứng giảm ST vật lý theo máu đã mất của Lugia (tối đa +10.5%)
        U.filter(a => a.camp === u.camp && a !== u && a.pos <= 3).forEach(a => {
          const oldH = a.viewHook;
          a.viewHook = v => {
            if (oldH) oldH(v);
            if (u.hp > 0) {
              const lostRatio = Math.max(0, 1 - u.hp / Math.max(1, u.hpMax));
              v.pRed += Math.round(lostRatio * 1500 * 0.7);
            }
          };
        });
      }
    });
  }

  // ----- thông số chiêu theo cấp -----
  function info(u, sid, base) {
    const o = u.o4; if (!o) return null;
    const kind = sid === u.sk.big ? 'ult' : sid === u.sk.small ? 'small' : sid === u.sk.normal ? 'normal' : null;
    if (!kind) return null;
    const hid = o.hid, effects = [];
    let mult = MULT[kind][hid], k = TARGET[kind][hid] || 'single';
    if (kind === 'small') {
      if (hid === 301) {
        if (o.small >= 3 && o.baoleiCount >= 3) mult = 1.65;             // Bạo Lôi đủ 3 lần nâng sát thương Phá Hoại Tử Quang
        if (o.small >= 2) effects.push({ k: 'extra_true', lostTargetPct: 30 });
      }
      if (hid === 303 && o.doubleSmall) mult *= 2;                       // tiểu kỹ đầu tiên sau đại chiêu: sát thương gốc gấp đôi
      if (hid === 304 && o.small >= 2) k = 'line';                       // cấp 2+: đánh cả hàng ngang (2 mục tiêu)
      if (hid === 305 && o.small >= 3) { mult = 1.6; if (u.hp < u.hpMax / 2) effects.push({ k: 'no_dodge' }); }
    } else if (kind === 'ult') {
      if (hid === 304) {
        effects.push({ k: 'dmg_bonus', cond: 'light_stacks', pct: o.exc >= 2 ? 45 : 30 });
        if (o.ult >= 2) effects.push({ k: 'ignore_def', pct: 30 });
      }
      if (hid === 305) { if (o.ult >= 3) mult = 1.7; effects.push({ k: 'extra_true', cumLostSelfPct: 40 }); }
    }
    return Object.assign({}, base(sid), { id: sid, mult, spec: hid === 301 || hid === 303 || hid === 304, dmg: true, heal: false,
      sx: { id: sid, target: { k, n: k === 'line' || k === 'sym_line' ? 2 : 1 }, effects, o4: kind } });
  }

  function pickSmall(u, ult, forced, g, r) {
    const o = u.o4; if (!o || ult || forced || !g.ult) return null;      // câm lặng chặn cả tiểu kỹ
    let ch = O.smallChance + (o.rage === 400040 ? O.smallBonus : 0) + (o.smallBonusStacks || 0) * 0.2;
    if (o.hid === 306 && o.small >= 3 && r <= 2) ch = 1;                 // 2 hiệp đầu chắc chắn tung
    return R() < ch ? u.sk.small : null;
  }

  // Necrozma thiên phú 4: tới lượt mà đang bị khống chế -> tốn 1 Quang Năng để tự giải (cấp 3 không tốn)
  function turnStart(u, r, pre) {
    const o = u.o4; if (!o || o.hid !== 304) return;
    const list = controlled(u).filter(s => !s.noDispel);
    if (!list.length) return;
    if (o.t4 < 3) { if (u.lightStacks < 1) return; setLight(u, u.lightStacks - 1, pre); }
    list.forEach(s => FXE.remove(u, s, pre));
    if (o.t4 >= 2) o.lsRound = r;                                        // hút máu 50% trong hiệp này
  }

  // Hết lượt bị khống chế: xử lý hậu quả khi Hắc Ám Cấm Cố (14001 địch / 14027 Lugia & đồng đội) kết thúc
  const skipped = (u, g, r, pre, outEv) => {
    if (g.list.some(s => s.sub === 'freeze')) u.frozenRound = r;
    if (g.list.some(s => s.sub === 'prison') && u.prisonMeta) {
      const pm = u.prisonMeta; u.prisonMeta = null;
      if (pm.kind === 'lugia_self') {
        // 417610: Lugia tự giải giam -> nhận +150 nộ (+15 thang 100)
        FXE.setAnger(u, pm.angerGain || 15, outEv || null, MAX_A);
      } else if (pm.kind === 'lugia_ally') {
        // 436930: đồng minh giải giam ở cấp 3 -> hồi 10% Máu tối đa
        if (pm.healPct > 0 && u.hp > 0) {
          const hr = FXE.heal(u, u.hpMax * pm.healPct / 100, outEv || null, null, 4);
          if (pm.by) pm.by.statHeal += hr;
        }
      } else {
        // 202302 / 203302: địch giải giam -> cấp 2 giảm 20% Công 2 hiệp, cấp 3 trừ thêm 250 nộ (-25)
        if (pm.ultLev >= 2) {
          buff(u, 'atk', -20, 2, 1, 202302, u, pre, { id: 14002 });
          buff(u, 'spatk', -20, 2, 1, 202302, u, pre);
        }
        if (pm.ultLev >= 3) FXE.setAnger(u, -25, outEv || null, MAX_A);
      }
    }
  };

  // Khi sắp nhận sát thương chí tử: kích hoạt Hắc Ám Bất Khuất (Lugia 302 tự cứu 1 lần) hoặc Hắc Ám Thủ Hộ (Lugia 302 cứu 1-2 đồng đội -> giáp tím b0025!)
  function onLethal(t, U, eff) {
    if (!t || t.hp <= 0) return false;
    // Nếu đang có sẵn giáp tím Hắc Ám Cấm Cố thì bất tử
    if ((t.st || []).some(s => s.kind === 'ctl' && s.sub === 'prison' && s.noDispel && s.rounds > 0)) return true;
    // 1. Chính Origin Lugia (302) lần đầu nhận sát thương chí tử -> giữ 1 máu + tự giam trong giáp tím 14027 (b0025)
    if (t.o4 && t.o4.hid === 302 && !t.o4.selfPrisonUsed) {
      t.o4.selfPrisonUsed = true;
      FXE.add(t, { kind: 'ctl', sub: 'prison', id: BUFF.prisonAlly, rounds: 1, max: 1, pos: true, noDispel: true, src: t.index, skill: 417610, stage: 4 }, eff);
      t.prisonMeta = { kind: 'lugia_self', angerGain: 15 };
      return true;
    }
    // 2. Đồng đội của Origin Lugia (302) đang sống trên sân -> cứu 1 (Lv.1) hoặc 2 (Lv.2+) đồng đội đầu tiên bằng giáp tím 14027 (b0025)!
    const lugia = U.find(l => l.camp === t.camp && l !== t && l.hp > 0 && l.o4 && l.o4.hid === 302 && l.o4.allySavesLeft > 0);
    if (lugia) {
      lugia.o4.allySavesLeft--;
      FXE.add(t, { kind: 'ctl', sub: 'prison', id: BUFF.prisonAlly, rounds: 1, max: 1, pos: true, noDispel: true, src: lugia.index, skill: 436910, stage: 4 }, eff);
      t.prisonMeta = { kind: 'lugia_ally', healPct: lugia.o4.t4 >= 3 ? 10 : 0, by: lugia };
      return true;
    }
    return false;
  }

  // Đóng băng áp lên chính người đang đánh: chờ hết lượt, nếu không consumeCtl sẽ xoá ngay
  const pend = (u, src, skill, stage) => { (u.pendingCtl = u.pendingCtl || []).push({ src, def: { kind: 'ctl', sub: 'freeze', id: BID.freeze, rounds: 1, max: 1, pos: false, src: src.index, skill, stage: stage || 4 } }); };

  // Khiên đỡ của Calyrex (17104) + Hắc Ám Cấm Cố của Origin Lugia (14001 địch chỉ nhận ST từ Lugia; 14027 đồng minh/Lugia bất tử hoàn toàn!)
  function ward(t, eff, attacker) {
    const pr = (t.st || []).find(x => x.kind === 'ctl' && x.sub === 'prison' && x.rounds > 0);
    if (pr) {
      if (pr.noDispel) return true; // 14027: 友方禁锢 = 无敌 (miễn mọi sát thương)
      if (attacker && !(attacker.o4 && attacker.o4.hid === 302)) return true; // 14001: 敌方禁锢 = chỉ Origin Lugia đánh trúng
    }
    const s = (t.st || []).find(x => x.kind === 'ward' && x.rounds > 0);
    if (!s) return false;
    FXE.remove(t, s, eff, 4); return true;
  }

  // Luồng Khí Delta (301) giảm sát thương trực tiếp (30% Lv.1 / 50% Lv.2+, trừ 1 tầng mỗi đòn) + giảm 10% đòn kế lên chính Rayquaza
  function directDmgMul(t, eff) {
    let mul = 1;
    if (t.o4 && t.o4.hid === 301 && t.o4.selfNextRed) {
      t.o4.selfNextRed = false;
      mul *= 0.90;
    }
    const ds = (t.st || []).find(x => x.kind === 'delta_stream' && x.stacks > 0 && x.rounds > 0);
    if (ds) {
      mul *= (1 - (ds.data.pct || 30) / 100);
      ds.stacks--;
      if (ds.stacks <= 0) FXE.remove(t, ds, eff, 4);
    }
    return mul;
  }

  // Calyrex (306) & Lugia (302) khi bị đánh: thiên phú nộ (防 400030/400060) + Calyrex EXC 25% đóng băng kẻ đánh
  function attacked(u, t, eff) {
    const o = t.o4; if (!o || t.hp <= 0 || u.camp === t.camp) return;
    if (o.hid === 306 && R() < 0.25) pend(u, t, 418110, 4);
    if (o.rage === 400030 || o.rage === 400060) {
      FXE.setAnger(t, 13, eff, MAX_A);                                   // +1/8 nộ
      if (o.rage === 400060 && R() < 0.5) FXE.setAnger(u, -13, eff, MAX_A);
    }
  }

  // ----- hiệu ứng sau khi chiêu trúng -----
  function after(a, st, U, r) {
    const { u, vu, sx, hits, ult, eff, friends } = a;
    const landed = hits.filter(h => !h.res.dodge);

    // Origin Lugia (302) Vũ Mao Vũ (417620/417630): mỗi khi địch dùng Đại chiêu (ult) -> Lugia nhận 1 tầng Vũ Mao Vũ (tối đa 2)
    if (ult) {
      U.forEach(lg => {
        if (!lg.o4 || lg.o4.hid !== 302 || lg.hp <= 0 || lg.camp === u.camp || lg.o4.exc < 2) return;
        if (lg.o4.featherStacks < 2) {
          lg.o4.featherStacks++;
          FXE.add(lg, { kind: 'feather_dance', id: BUFF.featherDance, rounds: 99, stacks: 1, max: 2, pos: true, noDispel: true, src: lg.index, skill: 417620, stage: 4 }, eff);
        }
      });
    }

    // Origin Rayquaza (301) Bạo Lôi: mỗi khi đồng minh đang được Liên Kết Delta đánh Bạo Kích -> giáng sét tím (dhh30102 via 13007-13009) ở stage=4!
    const critTargets = landed.filter(h => h.res.crit && h.t.hp > 0);
    if (critTargets.length) {
      U.forEach(ray => {
        if (!ray.o4 || ray.o4.hid !== 301 || ray.hp <= 0 || ray.camp !== u.camp || ray.o4.deltaLinkIdx !== u.index) return;
        const ro = ray.o4, vray = FXE.view(ray);
        const blBuffId = ro.t4 >= 3 ? BUFF.baolei3 : ro.t4 >= 2 ? BUFF.baolei2 : BUFF.baolei1;
        critTargets.forEach(h => {
          if (h.t.hp <= 0) return;
          let blDmg = vray.spatk * (ro.t4 >= 2 ? 0.50 : 0.30);
          if (ro.t4 >= 3) blDmg += Math.max(vu.atk, vu.spatk) * 0.30;
          emit(eff, h.t, { buff_index: 90000 + ro.baoleiCount + 1, buff_id: blBuffId, remain_round: 0, status: 1 }, 4);
          const dealtBl = FXE.hurt(h.t, Math.max(1, Math.round(blDmg)), eff, 0, { stage: 4, onLethal: (tgt, ef) => onLethal(tgt, U, ef) });
          ray.statDmg += dealtBl; h.t.statTank += dealtBl;
          if (ray.camp === 1) st.dmgMine += dealtBl; else st.dmgEnemy += dealtBl;
          ro.baoleiCount++;
          if (ro.exc >= 3 && ro.smallBonusStacks < 3) ro.smallBonusStacks++;
        });
      });
    }

    const o = u.o4; if (!o || !sx.o4) return;
    const kind = sx.o4, live = landed.filter(h => h.t.hp > 0);
    const foes = U.filter(x => x.camp !== u.camp && x.hp > 0);
    let total = a.dealt;
    const dmg = (t, amt, opt) => {
      if (amt < 1 || t.hp <= 0) return 0;
      const n = FXE.hurt(t, amt, eff, 0, Object.assign({ onLethal: (tgt, ef) => onLethal(tgt, U, ef) }, opt || {}));
      u.statDmg += n; t.statTank += n; total += n;
      if (u.camp === 1) st.dmgMine += n; else st.dmgEnemy += n;
      return n;
    };

    if (o.hid === 301) {
      if (kind === 'ult') {
        o.selfNextRed = true;
        const linked = U.find(a0 => a0.index === o.deltaLinkIdx && a0.hp > 0);
        if (linked) {
          FXE.add(linked, {
            kind: 'delta_stream', id: streamBuffId(o.ult), rounds: 99,
            stacks: 2, max: o.ult >= 3 ? 3 : 2, pos: true, src: u.index, skill: sx.id,
            key: 'delta_stream:' + u.index, stage: 4, data: { pct: o.ult >= 2 ? 50 : 30 }
          }, eff);
        }
      }
    } else if (o.hid === 302) {
      if (kind === 'ult') {
        if (foes.length > 1) {
          const back = TG.col(foes, 'back');
          const pool = back.length ? back : foes;
          const pick = pick1(pool);
          if (pick && FXE.tryCtl(u, vu, pick, FXE.view(pick), { ctl: 'prison', chance: 1, rounds: 1 }, sx.id, eff, false)) {
            pick.prisonMeta = { kind: 'enemy', ultLev: o.ult, by: u.index };
            st.ctl++; u.statCtl += 1;
          }
        }
      } else if (kind === 'small') {
        if (o.small >= 2 && o.smallBonusStacks < 3) o.smallBonusStacks++;
        live.forEach(h => {
          if ((h.t.st || []).some(s => s.kind === 'ctl' && s.sub === 'prison' && s.rounds > 0)) {
            FXE.setAnger(h.t, o.small >= 3 ? -20 : -13, eff, MAX_A);
            buff(h.t, 'atk', -10, 2, 1, sx.id, u, eff, { stage: 4, id: 14005 });
            buff(h.t, 'spatk', -10, 2, 1, sx.id, u, eff, { stage: 4 });
          }
        });
      }
    } else if (o.hid === 303) {
      if (kind === 'ult') {
        o.ultCount++;
        live.forEach(h => { if (h.t.career === 2) dmg(h.t, h.t.hpMax * 0.12, { stage: 4 }); });
        const cut = o.ult >= 2 && o.ultCount >= 2 ? 50 : 30, rounds = o.ult >= 3 ? 3 : 2, front = TG.col(foes, 'front');
        const cutId = cut >= 50 ? BUFF.healCut2 : BUFF.healCut1;
        (front.length ? front : foes).forEach(t => { if (t.hp > 0) buff(t, 'healRecv', -cut, rounds, 1, 201303, u, eff, { id: cutId, stage: 4 }); });
        const aliveF = (front.length ? front : foes).filter(t => t.hp > 0);
        if (o.ult >= 3 && aliveF.length && R() < 0.5) buff(pick1(aliveF), 'healRecv', -100, 1, 1, 417860, u, eff, { id: BUFF.healBan, stage: 4 });
        o.doubleSmall = true;
        if (o.exc >= 2 && o.gb < 3) { o.gb++; u.gb = (u.gb || 0) + 1000; }        // +10% phá giáp vĩnh viễn, tối đa 3 tầng
      } else {
        const main = landed[0];
        if (kind === 'small') o.doubleSmall = false;
        if (!main) return;
        if (kind === 'small') {
          const t = main.t;
          if (t.hp > 0) buff(t, 'healRecv', -100, 2, 1, sx.id, u, eff, { id: BUFF.healBan, stage: 4 });   // cấm hồi máu 2 hiệp
          let extra = 0;
          if (o.small >= 2 && !main.res.block) extra += Math.min(t.hpMax * (o.small >= 3 ? 0.10 : 0.08), vu.spatk * (o.small >= 3 ? 1 : 0.8));
          if (o.small >= 2 && t.career === 2) extra += t.hpMax * (o.small >= 3 ? 0.15 : 0.12);
          main.real = (main.real || 0) + dmg(t, extra, { stage: 4 });
          if (t.hp > 0) {                                                          // thiên phú 4 暗影共鸣
            const v = o.t4 >= 3 ? 20 : 10;
            buff(t, 'vuln', v, 2, 1, 437010, u, eff, { pos: false, id: BID.vuln, stage: 4 });
            if (o.t4 >= 2) { buff(t, 'block', -v, 2, 1, 437020, u, eff, { stage: 4 }); buff(t, 'blockInt', -v, 2, 1, 437020, u, eff, { stage: 4 }); }
          }
        }
        // Sát thương lan (溅射 10%/20%) sang ô kề (stage=4 để hoạt ảnh đấm CHỈ đánh 1 mục tiêu chính, không lao sang nhiều con!)
        const rate = kind === 'small' ? (o.exc >= 3 ? 0.2 : 0.1) : O.splash[o.exc >= 3 ? 1 : 0];
        TG.crossOf(main.t, U.filter(x => x.camp === main.t.camp && x !== u)).forEach(t => dmg(t, (main.real || 0) * rate, { bypassShield: true, stage: 4 }));
      }
    } else if (o.hid === 304) {
      if (kind === 'ult') { if (o.ult < 3) setLight(u, 0, eff); }
      else {
        // 417910 (+2 EXC) + 417940 (+1 nội tại đánh thường) = +3 đánh thường, +2 tiểu kỹ (stage=4)
        setLight(u, u.lightStacks + (kind === 'normal' ? 3 : 2), eff);
        // 417960-417990: giải khống chế cho 1 đồng minh (stage=4 để không bắn tia lên đồng minh!)
        const ally = friends.filter(f => f !== u && f.hp > 0 && controlled(f).some(s => !s.noDispel));
        if (ally.length) {
          const f = pick1(ally);
          controlled(f).filter(s => !s.noDispel).forEach(s => FXE.remove(f, s, eff, 4));
          if (o.small >= 3) FXE.dispel(f, 'debuff', 99, eff, 4);                    // cấp 3: xóa luôn mọi bất lợi
        }
      }
    } else if (o.hid === 305) {
      const broken = hits.some(h => defDown(h.t));                                  // tính trước khi đặt thêm tầng giáp vỡ
      if (kind === 'small') live.forEach(h => {
        const v = o.small >= 2 ? 20 : 10;
        buff(h.t, 'def', -v, 3, 3, sx.id, u, eff, { id: o.small >= 2 ? BUFF.break2 : BUFF.break1, stage: 4 });
        buff(h.t, 'spdef', -v, 3, 3, sx.id, u, eff, { stage: 4 });
      });
      if (kind === 'ult' && o.ult >= 2) live.forEach(h => { if (h.t.hp > 0 && R() < (o.ult >= 3 ? 1 : 0.7)) FXE.setAnger(h.t, -25, eff, MAX_A); });
      if (broken) { buff(u, 'atk', 20, 2, 1, 418010, u, eff, { stage: 4 }); buff(u, 'spatk', 20, 2, 1, 418010, u, eff, { stage: 4 }); }
    } else if (o.hid === 306) {
      if (kind === 'ult') live.forEach(h => {
        FXE.add(h.t, { kind: 'frostbite', id: BUFF.chill, rounds: o.ult >= 3 ? 2 : 1, max: 1, pos: false, src: u.index, skill: sx.id, stage: 4 }, eff);
        if (o.ult >= 2) { buff(h.t, 'atk', -20, 1, 1, sx.id, u, eff, { stage: 4 }); buff(h.t, 'spatk', -20, 1, 1, sx.id, u, eff, { stage: 4 }); }
      });
      if (kind === 'small') {
        live.forEach(h => { if (h.t.hp > 0 && FXE.tryCtl(u, vu, h.t, FXE.view(h.t), { ctl: 'freeze', chance: 0.4, rounds: 1 }, sx.id, eff, false)) { st.ctl++; u.statCtl += 1; } });
        // 302306: tạo Khiên Kháng (17104 -> 50036) cho đồng minh máu thấp nhất ở stage=4 (KHÔNG biến đồng minh thành mục tiêu bị tấn công!)
        const low = friends.filter(f => f.hp > 0).sort((x, y) => x.hp / x.hpMax - y.hp / y.hpMax)[0];
        if (o.small >= 2 && low) {
          FXE.add(low, { kind: 'ward', id: BUFF.ward, rounds: 1, max: 1, pos: true, src: u.index, skill: sx.id, stage: 4 }, eff);
          low.wardLive = { heal: o.small >= 3, by: u };
        }
      }
    }

    // hút máu từ nội tại (stage=4 sẵn trong heal())
    let ls = 0;
    if (o.hid === 304 && o.lsRound === r) ls = 50;
    if (o.hid === 305 && o.t4 >= 2) ls = Math.min(100, Math.floor(Math.max(0, 1 - u.hp / u.hpMax) * 100));
    if (ls > 0 && total > 0 && u.hp > 0) st.lifesteal += heal(u, total * ls / 100, eff, vu);
  }

  // thiên phú nộ (技): đánh thường/tiểu kỹ +1/4 (II) hoặc +1/2 (III); III còn +1/4 sau đại chiêu
  function angerBonus(u, ult) {
    const o = u.o4; if (!o) return 0;
    if (o.rage === 400020) return ult ? 0 : 25;
    if (o.rage === 400050) return ult ? 25 : 50;
    return 0;
  }

  // Calyrex gục thì mất hào quang thiên phú 4
  function dropAuras(U) {
    U.forEach(c => {
      if (!c.o4 || c.o4.hid !== 306 || c.hp > 0) return;
      U.forEach(a => (a.st || []).filter(s => s.src === c.index && s.key.startsWith('aura306:')).forEach(s => FXE.remove(a, s, null)));
    });
  }
  // Zacian: bất kỳ ai gục vì đòn trực tiếp -> hồi máu + tăng công vĩnh viễn; Origin Rayquaza: tự nối lại Liên Kết Delta nếu đồng minh liên kết gục
  function onDeaths(dead, U, eff) {
    U.forEach(z => {
      if (!z.o4 || z.hp <= 0) return;
      if (z.o4.hid === 301 && dead.some(x => x.index === z.o4.deltaLinkIdx)) {
        linkDelta(z, U, eff, false);
      }
      if (z.o4.hid !== 305 || z.o4.exc < 2) return;
      const n = dead.filter(x => x !== z).length; if (!n) return;
      const big = z.o4.exc >= 3;
      heal(z, z.hpMax * (big ? 0.2 : 0.1) * n, eff);
      ['atk', 'spatk'].forEach(k => buff(z, k, big ? 30 : 20, 99, 99, 418020, z, eff, { noDispel: true, stacks: n, stage: 4 }));
    });
    dropAuras(U);
  }
  // gọi sau mỗi lượt đánh; before = các đơn vị còn sống trước lượt
  function actionEnd(u, before, eff, st, U) {
    (u.pendingCtl || []).forEach(p => {
      if (u.hp <= 0 || FXE.has(u, 'immune_ctl')) return;
      FXE.add(u, Object.assign({ stage: 4 }, p.def), eff);
      if (p.src !== u) { st.ctl++; p.src.statCtl += 1; }
    });
    u.pendingCtl = null;
    const dead = before.filter(x => x.hp <= 0);
    if (dead.length) onDeaths(dead, U, eff);
  }

  function roundStart(r, U, eff) {
    U.forEach(u => {
      const o = u.o4; if (!o || u.hp <= 0) return;
      const mates = U.filter(a => a.camp === u.camp && a.hp > 0);
      if (o.hid === 301) {
        if (r >= 2 && u.hp < u.hpMax) heal(u, Math.round((u.hpMax - u.hp) * 0.25), eff);
        // 417520 / 417540: EXC Lv.2+ mỗi hiệp +5% bạo cho đồng minh liên kết (tối đa 3 tầng), đủ 3 tầng +10% bạo thương
        if (o.exc >= 2 && o.deltaCritStacks < 3) {
          const linked = U.find(a0 => a0.index === o.deltaLinkIdx && a0.hp > 0);
          if (linked) {
            o.deltaCritStacks++;
            buff(linked, 'crit', 5, 99, 3, 417520, u, eff, { noDispel: true, stage: 4, key: 'ray_crit:' + u.index });
            if (o.deltaCritStacks >= 3) buff(linked, 'critInt', 10, 99, 1, 417540, u, eff, { noDispel: true, stage: 4, key: 'ray_critint:' + u.index });
          }
        }
        if (o.tal.includes(463040)) buff(u, 'boost', 5, 99, 4, 463040, u, eff, { noDispel: true, stage: 4 });
      }
      if (o.hid === 302) {
        if (o.tal.includes(462030)) mates.forEach(a => buff(a, 'red', 5, 99, 4, 462030, u, eff, { noDispel: true, stage: 4, key: 'tech302:red:' + u.index }));
      }
      if (o.hid === 304) {
        if (o.exc >= 3 && mates.some(a => a !== u && controlled(a).length)) setLight(u, u.lightStacks + 2, eff);
        if (o.tal.includes(463040)) buff(u, 'boost', 5, 99, 4, 463040, u, eff, { noDispel: true, stage: 4 });             // 输出技IV
      }
      if (o.hid === 306) {
        const v = o.t4 >= 3 ? 8 : 5;                                                                             // thiên phú 4, cộng dồn 4 hiệp
        const aura = (a, prefix, sub, pct) => buff(a, sub, pct, 99, 4, 437310, u, eff, { noDispel: true, stage: 4, key: prefix + ':' + sub + ':' + u.index });
        mates.forEach(a => {
          aura(a, 'aura306', 'critRes', v);
          if (o.t4 >= 2) aura(a, 'aura306', 'block', v);
          if (o.tal.includes(462030)) aura(a, 'tech306', 'red', 5);                                              // 对技TIV
        });
      }
    });
  }

  function roundEnd(r, U, endEv) {
    const tmp = [];
    U.forEach(u => {
      const o = u.o4;
      // 417620/417630: Origin Lugia tiêu hao 1 tầng Vũ Mao Vũ hồi 60%/75% Vật Công cho toàn đội
      if (o && o.hid === 302 && u.hp > 0 && o.exc >= 2 && o.featherStacks > 0) {
        o.featherStacks--;
        const fs = (u.st || []).find(s => s.kind === 'feather_dance');
        if (fs) {
          fs.stacks = Math.max(0, fs.stacks - 1);
          if (fs.stacks <= 0) FXE.remove(u, fs, tmp, 4);
        }
        const pct = o.exc >= 3 ? 0.75 : 0.60;
        const healAmt = Math.round(FXE.view(u).atk * pct);
        U.filter(a => a.camp === u.camp && a.hp > 0).forEach(a => {
          const hr = FXE.heal(a, healAmt, tmp, null, 4);
          u.statHeal += hr;
        });
      }
      if (o && o.hid === 306 && u.hp > 0 && o.exc >= 2) {                    // mỗi địch bị đóng băng trong hiệp (tối đa 3)
        const n = Math.min(3, U.filter(x => x.camp !== u.camp && x.hp > 0 && (x.frozenRound === r || controlled(x).some(s => s.sub === 'freeze'))).length);
        if (n) { heal(u, u.hpMax * 0.05 * n, tmp); if (o.exc >= 3) FXE.setAnger(u, Math.round(12.5 * n), tmp, MAX_A); }
      }
      if (u.wardLive && !(u.st || []).some(s => s.kind === 'ward')) {          // khiên đỡ vừa mất -> cấp 3 hồi 10% máu
        if (u.wardLive.heal && u.hp > 0) { const n = FXE.heal(u, u.hpMax * 0.1, tmp, null, 4); u.wardLive.by.statHeal += n; }
        u.wardLive = null;
      }
    });
    dropAuras(U);
    tmp.forEach(e => endEv.push({ index: e.index, buff_index: 0, buff_id: 1, remain_round: 0, attr_change: e.attr_change, buff_change: e.buff_change }));
  }

  return { init, onStart, info, pickSmall, turnStart, skipped, onLethal, ward, directDmgMul, attacked, pend, after, angerBonus, actionEnd, roundStart, roundEnd, setLight, O };
}
module.exports = { make, HIDS };
