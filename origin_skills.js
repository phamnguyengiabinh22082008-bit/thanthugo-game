// Thần Thú GO – Origin 303-306 (Dark Mewtwo, Necrozma, Zacian, Calyrex): tiểu kỹ, nội tại EXC, thiên phú theo BẢNG GỐC
// (hero_origin_skill_up_json + skill_initiative_json + skill_passivity_json, cấp 1-3). 301/302 giữ nguyên ở battle_d2.js.
// battle.js gọi: init, info, pickSmall, turnStart, skipped, ward, attacked, pend, after, angerBonus, actionEnd, roundStart, roundEnd.
// Chỗ bảng gốc không ghi rõ được đánh dấu CHƯA XÁC MINH; đổi số trong battle.json -> "origin4".
const C = require('./cfg'), SX = require('./skillfx');
const BID = SX.BUFF_ID;
const HIDS = [301, 302, 303, 304, 305, 306];
// mã buff gốc (buffer_basic_json) để client hiện biểu tượng
const BUFF = { healBan: 15003, healCut: 6907, break1: 17005, break2: 17007, light1: 16001, light2: 16002, chill: 17101, deltaLink: 14003, deltaStream: 14004 };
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
    smallChance: 0.2,     // thiên phú ghi "mặc định 20%"
    smallBonus: 0.6,      // 怒气III（攻） +60% (CHƯA XÁC MINH: cộng thẳng thành 80%)
    lightCap: 0,          // trần Quang Năng; 0 = không giới hạn (bảng gốc không ghi trần)
    splash: [0.1, 0.2],   // 溅射 bậc 1 / bậc 2 của đánh thường (CHƯA XÁC MINH: theo tên buff 15004/15005)
  }, CFG.origin4);
  const talentsOf = card => {
    let row; try { row = C.get('hero_origin_cultivate_json')[card]; } catch { row = null; }
    return ((row && row.skill) || []).filter(x => x[0] >= 4 && x[0] <= 6).map(x => x[1]);
  };

  // ----- tiện ích -----
  const emit = (eff, t, item) => { if (!eff) return; if (eff.plain) eff.push(item); else eff.push({ index: t.index, show_stage: 2, attr_change: [], buff_change: [item] }); };
  const controlled = u => (u.st || []).filter(s => s.kind === 'ctl' && s.rounds > 0);
  const defDown = u => (u.st || []).some(s => s.kind === 'stat' && (s.sub === 'def' || s.sub === 'spdef') && s.rounds > 0 && s.data.pct < 0);
  const pick1 = list => list[Math.floor(R() * list.length)];
  // chỉ số tạm; o: { pos, id, noDispel, stacks, key }
  const buff = (t, sub, pct, rounds, max, skill, src, eff, o) => FXE.add(t, Object.assign({ kind: 'stat', sub, rounds, max, pos: pct > 0, src: src.index, skill, data: { pct } }, o || {}), eff);
  const heal = (u, amt, eff, vt) => { const r = FXE.heal(u, amt, eff, vt, 4); u.statHeal += r; return r; };

  function setLight(u, n, eff) {
    n = Math.max(0, n); if (O.lightCap) n = Math.min(O.lightCap, n);
    u.lightStacks = n;
    const s = (u.st || []).find(x => x.kind === 'light');
    if (!n) { if (s) FXE.remove(u, s, eff); return; }
    if (!s) FXE.add(u, { kind: 'light', id: u.o4.exc >= 2 ? BUFF.light2 : BUFF.light1, rounds: 99, stacks: n, max: 9999, pos: true, noDispel: true, src: u.index }, eff);
    else { s.stacks = n; s.rounds = 99; emit(eff, u, { buff_index: s.bid, buff_id: s.id, remain_round: s.rounds, status: 4 }); }
  }

  // ----- gắn vào đơn vị khi vào trận -----
  function init(u, t) {
    const hid = Math.floor((u.card || 0) / 10000);
    if (!HIDS.includes(hid) || t.sk) return;                 // t.sk = đội giả lập khi test chiêu
    const lv = t.ol || {}, L = k => clamp(Math.round(lv[k] || 1), 1, 3);
    const tal = talentsOf(u.card), rage = Math.max(0, ...tal.filter(id => id >= 400000 && id < 401000));
    const o = u.o4 = { hid, ult: L(1), small: L(2), exc: L(3), t4: L(7), tal, rage, ultCount: 0, gb: 0, doubleSmall: false, lsRound: 0, deltaLinkIdx: 0, baoleiCount: 0, smallBonusStacks: 0, selfNextRed: false };
    u.sk = { normal: 101000 + hid, big: 200000 + o.ult * 1000 + hid, small: 300000 + o.small * 1000 + hid };
    if (rage === 400010 || rage === 400040) u.anger = MAX_A; // 怒气II/III（攻）: vào trận đầy nộ (bậc khác = nửa nộ, mặc định của trận)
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

  function linkDelta(ray, U, eff) {
    const ally = pickDeltaAlly(ray, U);
    ray.o4.deltaLinkIdx = ally ? ally.index : 0;
    if (ally) FXE.add(ally, { kind: 'delta_link', id: BUFF.deltaLink, rounds: 99, max: 1, pos: true, noDispel: true, src: ray.index, key: 'delta_link:' + ray.index }, eff);
  }

  function onStart(U) {
    U.forEach(u => {
      const o = u.o4; if (!o) return;
      if (o.hid === 301) {
        FXE.add(u, { kind: 'undying', rounds: 1, max: 1, pos: true, src: u.index, data: {} }, null);
        linkDelta(u, U, null);
      } else if (o.hid === 302) {
        const pRedAdd = o.t4 >= 3 ? 1500 : 1000;
        U.filter(a => a.camp === u.camp && a.pos <= 3).forEach(a => { a.pRed = (a.pRed || 0) + pRedAdd; });
      }
    });
  }

  // ----- thông số chiêu theo cấp (mô tả cấp 2-3 chỉ ghi phần thêm nên không đọc bằng skillfx) -----
  function info(u, sid, base) {
    const o = u.o4; if (!o) return null;
    const kind = sid === u.sk.big ? 'ult' : sid === u.sk.small ? 'small' : sid === u.sk.normal ? 'normal' : null;
    if (!kind) return null;
    const hid = o.hid, effects = [];
    let mult = MULT[kind][hid], k = TARGET[kind][hid] || 'single';
    if (kind === 'small') {
      if (hid === 301) {
        if (o.small >= 3 && o.baoleiCount >= 3) mult = 1.65;             // Bạo Lôi kích hoạt đủ 3 lần nâng mạnh sát thương Phá Hoại Tử Quang
        if (o.small >= 2) effects.push({ k: 'extra_true', lostTargetPct: 30 });
      }
      if (hid === 303 && o.doubleSmall) mult *= 2;                       // tiểu kỹ đầu tiên sau đại chiêu: sát thương gốc gấp đôi
      if (hid === 304 && o.small >= 2) k = 'line';                       // cấp 2: đánh cả hàng ngang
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

  // Necrozma thiên phú 4: tới lượt mà đang bị khống chế -> tốn 1 Quang Năng để tự giải
  function turnStart(u, r, pre) {
    const o = u.o4; if (!o || o.hid !== 304) return;
    const list = controlled(u); if (!list.length) return;
    if (o.t4 < 3) { if (u.lightStacks < 1) return; setLight(u, u.lightStacks - 1, pre); }
    list.forEach(s => FXE.remove(u, s, pre));
    if (o.t4 >= 2) o.lsRound = r;                                        // hút máu 50% trong hiệp này
  }
  const skipped = (u, g, r, pre) => {
    if (g.list.some(s => s.sub === 'freeze')) u.frozenRound = r;
    // Hắc Ám Cấm Cố (Origin Lugia 302) kết thúc sau khi mất lượt -> Lv.2 giảm 20% Công 2 hiệp, Lv.3 trừ thêm 250 nộ (thang 100: -25)
    if (g.list.some(s => s.sub === 'prison') && u.prisonMeta) {
      const pm = u.prisonMeta; u.prisonMeta = null;
      if (pm.ultLev >= 2) {
        buff(u, 'atk', -20, 2, 1, 202302, u, pre);
        buff(u, 'spatk', -20, 2, 1, 202302, u, pre);
      }
      if (pm.ultLev >= 3) FXE.setAnger(u, -25, pre, MAX_A);
    }
  };

  // Đóng băng áp lên chính người đang đánh: chờ hết lượt, nếu không consumeCtl sẽ xoá ngay
  const pend = (u, src, skill, stage) => { (u.pendingCtl = u.pendingCtl || []).push({ src, def: { kind: 'ctl', sub: 'freeze', id: BID.freeze, rounds: 1, max: 1, pos: false, src: src.index, skill, stage } }); };

  // khiên đỡ của Calyrex (chặn trọn 1 đòn trực tiếp) + Hắc Ám Cấm Cố của Origin Lugia (chỉ nhận ST từ Origin Lugia)
  function ward(t, eff, attacker) {
    if (attacker && (t.st || []).some(x => x.kind === 'ctl' && x.sub === 'prison' && x.rounds > 0)) {
      if (!(attacker.o4 && attacker.o4.hid === 302)) return true;
    }
    const s = (t.st || []).find(x => x.kind === 'ward' && x.rounds > 0);
    if (!s) return false;
    FXE.remove(t, s, eff); return true;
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
      if (ds.stacks <= 0) FXE.remove(t, ds, eff);
    }
    return mul;
  }

  // Calyrex bị đánh: EXC 25% đóng băng kẻ đánh; thiên phú nộ (防)
  function attacked(u, t, eff) {
    const o = t.o4; if (!o || o.hid !== 306 || t.hp <= 0 || u.camp === t.camp) return;
    if (R() < 0.25) pend(u, t, 418110);
    if (o.rage === 400030 || o.rage === 400060) {
      FXE.setAnger(t, 13, eff, MAX_A);                                   // +1/8 nộ
      if (o.rage === 400060 && R() < 0.5) FXE.setAnger(u, -13, eff, MAX_A);
    }
  }

  // ----- hiệu ứng sau khi chiêu trúng -----
  function after(a, st, U, r) {
    const { u, vu, sx, hits, eff, friends } = a;
    const landed = hits.filter(h => !h.res.dodge);
    // Origin Rayquaza (301) Bạo Lôi: mỗi khi đồng minh đang được Liên Kết Delta đánh Bạo Kích -> giáng sét tím xuống chính mục tiêu đó!
    const critTargets = landed.filter(h => h.res.crit && h.t.hp > 0);
    if (critTargets.length) {
      U.forEach(ray => {
        if (!ray.o4 || ray.o4.hid !== 301 || ray.hp <= 0 || ray.camp !== u.camp || ray.o4.deltaLinkIdx !== u.index) return;
        const ro = ray.o4, vray = FXE.view(ray);
        critTargets.forEach(h => {
          if (h.t.hp <= 0) return;
          let blDmg = vray.spatk * (ro.t4 >= 2 ? 0.50 : 0.30);
          if (ro.t4 >= 3) blDmg += Math.max(vu.atk, vu.spatk) * 0.30;
          const dealtBl = FXE.hurt(h.t, Math.max(1, Math.round(blDmg)), eff, 0, { stage: 2 });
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
      const n = FXE.hurt(t, amt, eff, 0, opt || {});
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
            kind: 'delta_stream', id: BUFF.deltaStream, rounds: 99,
            stacks: 2, max: o.ult >= 3 ? 3 : 2, pos: true, src: u.index, skill: sx.id,
            key: 'delta_stream:' + u.index, data: { pct: o.ult >= 2 ? 50 : 30 }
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
            pick.prisonMeta = { ultLev: o.ult, by: u.index };
            st.ctl++; u.statCtl += 1;
          }
        }
      } else if (kind === 'small') {
        if (o.small >= 2 && o.smallBonusStacks < 3) o.smallBonusStacks++;
        live.forEach(h => {
          if ((h.t.st || []).some(s => s.kind === 'ctl' && s.sub === 'prison' && s.rounds > 0)) {
            FXE.setAnger(h.t, o.small >= 3 ? -20 : -13, eff, MAX_A);
            buff(h.t, 'atk', -10, 2, 1, sx.id, u, eff);
            buff(h.t, 'spatk', -10, 2, 1, sx.id, u, eff);
          }
        });
      }
    } else if (o.hid === 303) {
      if (kind === 'ult') {
        o.ultCount++;
        live.forEach(h => { if (h.t.career === 2) dmg(h.t, h.t.hpMax * 0.12); });
        const cut = o.ult >= 2 && o.ultCount >= 2 ? 50 : 30, rounds = o.ult >= 3 ? 3 : 2, front = TG.col(foes, 'front');
        (front.length ? front : foes).forEach(t => { if (t.hp > 0) buff(t, 'healRecv', -cut, rounds, 1, 201303, u, eff, { id: BUFF.healCut }); });
        const alive = (front.length ? front : foes).filter(t => t.hp > 0);
        if (o.ult >= 3 && alive.length && R() < 0.5) buff(pick1(alive), 'healRecv', -100, 1, 1, 417860, u, eff, { id: BUFF.healBan });
        o.doubleSmall = true;
        if (o.exc >= 2 && o.gb < 3) { o.gb++; u.gb = (u.gb || 0) + 1000; }        // +10% phá giáp vĩnh viễn, tối đa 3 tầng
      } else {
        const main = landed[0];
        if (kind === 'small') o.doubleSmall = false;
        if (!main) return;
        if (kind === 'small') {
          const t = main.t;
          if (t.hp > 0) buff(t, 'healRecv', -100, 2, 1, sx.id, u, eff, { id: BUFF.healBan });   // cấm hồi máu 2 hiệp
          let extra = 0;
          if (o.small >= 2 && !main.res.block) extra += Math.min(t.hpMax * (o.small >= 3 ? 0.10 : 0.08), vu.spatk * (o.small >= 3 ? 1 : 0.8));
          if (o.small >= 2 && t.career === 2) extra += t.hpMax * (o.small >= 3 ? 0.15 : 0.12);
          main.real = (main.real || 0) + dmg(t, extra);
          if (t.hp > 0) {                                                          // thiên phú 4 暗影共鸣
            const v = o.t4 >= 3 ? 20 : 10;
            buff(t, 'vuln', v, 2, 1, 437010, u, eff, { pos: false, id: BID.vuln });
            if (o.t4 >= 2) { buff(t, 'block', -v, 2, 1, 437020, u, eff); buff(t, 'blockInt', -v, 2, 1, 437020, u, eff); }
          }
        }
        // tràn sát thương sang ô kề (không tính thủ, khiên không chặn)
        const rate = kind === 'small' ? (o.exc >= 3 ? 0.2 : 0.1) : O.splash[o.exc >= 3 ? 1 : 0];
        TG.crossOf(main.t, U.filter(x => x.camp === main.t.camp && x !== u)).forEach(t => dmg(t, (main.real || 0) * rate, { bypassShield: true }));
      }
    } else if (o.hid === 304) {
      if (kind === 'ult') { if (o.ult < 3) setLight(u, 0, eff); }
      else {
        setLight(u, u.lightStacks + (kind === 'normal' ? 3 : 2), eff);              // đánh thường: +1 (nội tại thẻ) +2 (EXC); tiểu kỹ: +2
        const ally = friends.filter(f => f !== u && f.hp > 0 && controlled(f).length);
        if (ally.length) {                                                          // giải khống chế 1 đồng đội
          const f = pick1(ally);
          controlled(f).forEach(s => FXE.remove(f, s, eff));
          if (o.small >= 3) FXE.dispel(f, 'debuff', 99, eff, 4);                    // cấp 3: xoá luôn mọi bất lợi
        }
      }
    } else if (o.hid === 305) {
      const broken = hits.some(h => defDown(h.t));                                  // tính trước khi đặt thêm tầng giáp vỡ
      if (kind === 'small') live.forEach(h => {
        const v = o.small >= 2 ? 20 : 10;
        buff(h.t, 'def', -v, 3, 3, sx.id, u, eff, { id: o.small >= 2 ? BUFF.break2 : BUFF.break1 });
        buff(h.t, 'spdef', -v, 3, 3, sx.id, u, eff);
      });
      if (kind === 'ult' && o.ult >= 2) live.forEach(h => { if (h.t.hp > 0 && R() < (o.ult >= 3 ? 1 : 0.7)) FXE.setAnger(h.t, -25, eff, MAX_A); });
      if (broken) { buff(u, 'atk', 20, 2, 1, 418010, u, eff); buff(u, 'spatk', 20, 2, 1, 418010, u, eff); }
    } else if (o.hid === 306) {
      if (kind === 'ult') live.forEach(h => {
        FXE.add(h.t, { kind: 'frostbite', id: BUFF.chill, rounds: o.ult >= 3 ? 2 : 1, max: 1, pos: false, src: u.index, skill: sx.id }, eff);
        if (o.ult >= 2) { buff(h.t, 'atk', -20, 1, 1, sx.id, u, eff); buff(h.t, 'spatk', -20, 1, 1, sx.id, u, eff); }
      });
      if (kind === 'small') {
        live.forEach(h => { if (h.t.hp > 0 && FXE.tryCtl(u, vu, h.t, FXE.view(h.t), { ctl: 'freeze', chance: 0.4, rounds: 1 }, sx.id, eff, false)) { st.ctl++; u.statCtl += 1; } });
        const low = friends.filter(f => f.hp > 0).sort((x, y) => x.hp / x.hpMax - y.hp / y.hpMax)[0];
        if (o.small >= 2 && low) {
          FXE.add(low, { kind: 'ward', id: BID.shield, rounds: 1, max: 1, pos: true, src: u.index, skill: sx.id }, eff);
          low.wardLive = { heal: o.small >= 3, by: u };
        }
      }
    }

    // hút máu từ nội tại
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
        linkDelta(z, U, eff);
      }
      if (z.o4.hid !== 305 || z.o4.exc < 2) return;
      const n = dead.filter(x => x !== z).length; if (!n) return;
      const big = z.o4.exc >= 3;
      heal(z, z.hpMax * (big ? 0.2 : 0.1) * n, eff);
      ['atk', 'spatk'].forEach(k => buff(z, k, big ? 30 : 20, 99, 99, 418020, z, eff, { noDispel: true, stacks: n }));
    });
    dropAuras(U);
  }
  // gọi sau mỗi lượt đánh; before = các đơn vị còn sống trước lượt
  function actionEnd(u, before, eff, st, U) {
    (u.pendingCtl || []).forEach(p => {
      if (u.hp <= 0 || FXE.has(u, 'immune_ctl')) return;
      FXE.add(u, p.def, eff);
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
      if (o.hid === 301 && r >= 2 && u.hp < u.hpMax) {
        heal(u, Math.round((u.hpMax - u.hp) * 0.25), eff);
      }
      if (o.hid === 304) {
        if (o.exc >= 3 && mates.some(a => a !== u && controlled(a).length)) setLight(u, u.lightStacks + 2, eff);
        if (o.tal.includes(463040)) buff(u, 'boost', 5, 99, 4, 463040, u, eff, { noDispel: true });             // 输出技IV
      }
      if (o.hid === 306) {
        const v = o.t4 >= 3 ? 8 : 5;                                                                             // thiên phú 4, cộng dồn 4 hiệp
        const aura = (a, prefix, sub, pct) => buff(a, sub, pct, 99, 4, 437310, u, eff, { noDispel: true, key: prefix + ':' + sub + ':' + u.index });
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

  return { init, onStart, info, pickSmall, turnStart, skipped, ward, directDmgMul, attacked, pend, after, angerBonus, actionEnd, roundStart, roundEnd, setLight, O };
}
module.exports = { make, HIDS };
