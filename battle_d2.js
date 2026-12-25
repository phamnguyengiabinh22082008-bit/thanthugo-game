// Thần Thú GO – D2a–D2e: Thực thi hiệu ứng từ kho A4 (bộ ngọc, tiềm lực, quả bị động, thần khí, Soul Heart, ấn ký, Origin) trong trận.
// Được gọi trực tiếp bởi battle.js tại các mốc: start, roundStart, afterHurt, death, roundEnd.
const ST = require('./star_tables.json');

function make(FXE, CFG) {
  function onStart(U) {
    U.forEach(u => {
      (u.fx || []).forEach(x => {
        // D2a: bộ ngọc (stats chưa cộng qua calcHero)
        if (x.type === 'orb_suit' && Array.isArray(x.stats)) {
          x.stats.forEach(([a, v]) => {
            if (a === 117) u.boost += v;
            else if (a === 125) u.red += v;
            else if (a === 127) u.critInt += v;
          });
        }
        // D2c: kết hợp thần khí (guardian >= 3 -> phản kích)
        if (x.type === 'artifact_combo' && x.combo === 'guardian') {
          FXE.add(u, { kind: 'counter', rounds: 99, max: 1, pos: true, src: u.index, data: { pct: x.counter_atk_pct || 100, chance: 1, healPct: x.heal_of_counter_pct || 50 } }, null);
        }
        // D2d: Origin bonus
        if (x.type === 'origin_bonus') {
          const pct = (x.strengthen_lev || 0) * 1.5 + (x.break_lev || 0) * 3;
          if (pct > 0) u.boost += Math.round(pct * 100);
        }
        // D2e: Soul Heart 4-piece static DMG boost
        if (x.type === 'soul_heart_suit' && x.dmg_pct) {
          u.boost += Math.round(x.dmg_pct * 100);
        }
      });
    });
  }

  function onRoundStart(r, U, eff) {
    const aliveOf = camp => U.filter(x => x.camp === camp && x.hp > 0);
    U.forEach(u => {
      if (u.hp <= 0) return;
      const friends = aliveOf(u.camp), foes = aliveOf(u.camp === 1 ? 2 : 1);
      (u.fx || []).forEach(x => {
        // D2e: Soul Heart (từ hiệp 3 ATK +15%)
        if (x.type === 'soul_heart_suit' && x.cond === 'round_ge' && r === (x.n || 3) && x.atk_pct) {
          FXE.add(u, { kind: 'stat', sub: 'atk', rounds: 99, max: 1, pos: true, src: u.index, data: { pct: x.atk_pct } }, eff);
          FXE.add(u, { kind: 'stat', sub: 'spatk', rounds: 99, max: 1, pos: true, src: u.index, data: { pct: x.atk_pct } }, eff);
        }
        // D2c: Thần khí Thần Thoại kích hoạt đầu trận (2 hiệp, gây % HP/ATK sát thương)
        if (x.type === 'artifact_active' && r <= (x.turns || 2) && foes.length) {
          const dmg = Math.max(1, Math.round(Math.max(u.atk, u.spatk) * (x.dmg_pct || 26) / 100));
          foes.forEach(t => { if (t.hp > 0) FXE.hurt(t, dmg, eff, 0, { stage: 2 }); });
        }
        // D2a: Tiềm lực theo số đồng đội còn sống (alive_lt / alive_ge)
        if (x.type === 'potential' && !x._potApplied && x.cond) {
          const nAlive = friends.length;
          const hit = (x.cond === 'alive_lt' && nAlive <= (x.n || 3)) || (x.cond === 'alive_ge' && nAlive >= (x.n || 4));
          if (hit && Array.isArray(x.st)) {
            x._potApplied = true;
            x.st.forEach(([k, v]) => {
              if (k === 'atk') { FXE.add(u, { kind: 'stat', sub: 'atk', rounds: 1, max: 1, pos: true, src: u.index, data: { pct: v } }, null); }
              else if (k === 'heal') u.heal += Math.round(v * 100);
            });
          }
        }
      });
    });
  }

  function onAfterHurt(u, t, eff, friends) {
    // D2b: Quả bị động khi HP thấp (Pear/Spelon...)
    if (t.hp > 0 && t.hp / t.hpMax < 0.35) {
      (t.fx || []).forEach(x => {
        if (x.type === 'berry_passive' && !x._used) {
          x._used = true;
          FXE.dispel(t, 'debuff', 5, eff);
          FXE.add(t, { kind: 'stat', sub: 'red', rounds: 3, max: 1, pos: true, src: t.index, data: { pct: 35 } }, eff);
          FXE.add(t, { kind: 'stat', sub: 'crit', rounds: 3, max: 1, pos: true, src: t.index, data: { pct: 15 } }, eff);
        }
      });
    }
    // D2e: Soul Heart giảm 30% hồi HP địch 1 lượt
    if (t.hp > 0 && u.fx && u.fx.some(x => x.type === 'soul_heart_suit' && x.reduce_heal_pct)) {
      FXE.add(t, { kind: 'stat', sub: 'healRecv', rounds: 1, max: 1, pos: false, src: u.index, data: { pct: -30 } }, eff);
    }
    // D2d: Ấn ký Rayquaza (gieo dấu lên mục tiêu)
    if (t.hp > 0 && u.fx) {
      const mk = u.fx.find(x => x.type === 'imprint' && x.name === 'rayquaza_mark');
      if (mk) t._mark = { srcIdx: u.index, atk: Math.max(u.atk, u.spatk), pct: mk.end_round_atk_pct || 90, backBonus: mk.back_row_bonus_pct || 25, life: mk.lifesteal_pct || 10 };
    }
  }

  function onDeath(t, eff, friends) {
    // D2b: Quả Cheri khi tử vong -> xóa debuff cho đồng đội công cao nhất
    (t.fx || []).forEach(x => {
      if (x.type === 'berry_passive' && !x._deathUsed && friends.length) {
        x._deathUsed = true;
        const top = friends.filter(f => f.hp > 0).sort((a, b) => Math.max(b.atk, b.spatk) - Math.max(a.atk, a.spatk))[0];
        if (top) FXE.dispel(top, 'debuff', 5, eff);
      }
    });
  }

  function onRoundEnd(U, endEv) {
    U.forEach(t => {
      if (t.hp <= 0 || !t._mark) return;
      const m = t._mark; t._mark = null;
      const src = U.find(x => x.index === m.srcIdx && x.hp > 0);
      const isBack = t.pos <= 3;
      const dmg = Math.max(1, Math.round(m.atk * (m.pct / 100) * (isBack ? 1 + m.backBonus / 100 : 1)));
      const real = Math.min(dmg, t.hp); t.hp -= real;
      endEv.push({ index: t.index, buff_index: 0, buff_id: 24, remain_round: 0, attr_change: [{ index: t.index, attr_type: 27, change_flag: 0, value_change: -real, value: t.hp }], buff_change: [] });
      if (src && m.life > 0) {
        const hl = Math.min(Math.round(real * m.life / 100), src.hpMax - src.hp);
        if (hl > 0) { src.hp += hl; endEv.push({ index: src.index, buff_index: 0, buff_id: 1, remain_round: 0, attr_change: [{ index: src.index, attr_type: 27, change_flag: 0, value_change: hl, value: src.hp }], buff_change: [] }); }
      }
    });
  }

  // D1d: khắc chế hệ (1 Nước > 2 Lửa > 3 Cỏ > 1 Nước; 4 Ánh Sáng <-> 5 Bóng Tối)
  const COUNTER = { 1: 2, 2: 3, 3: 1 };
  const raceOfCard = card => { const c = Math.floor(card / 10000); return (ST.heroes[c] || {}).race || 0; };
  function raceMul(atkCard, defCard) {
    const a = raceOfCard(atkCard), d = raceOfCard(defCard);
    if (!a || !d) return { mul: 1, restrain: false };
    if (COUNTER[a] === d || (a === 4 && d === 5) || (a === 5 && d === 4)) return { mul: 1.15, restrain: true };
    return { mul: 1, restrain: false };
  }

  return { onStart, onRoundStart, onAfterHurt, onDeath, onRoundEnd, raceMul };
}
module.exports = { make };
