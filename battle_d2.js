// Thần Thú GO – D2a–D2e: Thực thi hiệu ứng từ kho A4 (bộ ngọc, tiềm lực, quả bị động, thần khí, Soul Heart, ấn ký, Origin) trong trận.
// Được gọi trực tiếp bởi battle.js tại các mốc: start, roundStart, afterHurt, death, roundEnd.
const ST = require('./star_tables.json'), C = require('./cfg');

function findRings(cards) {
  let ringCfg;
  try { ringCfg = C.get('hero_ring_json'); } catch { return []; }
  const cnt = [0, 0, 0, 0, 0, 0];
  cards.forEach(c => { const r = (ST.heroes[Math.floor(c / 10000)] || {}).race || 0; if (r >= 1 && r <= 5) cnt[r]++; });
  const matchCond = (cond, used) => {
    if (!cond) return -1;
    const ty = cond[0], need = cond[1];
    if (ty === 3) return cnt[4] >= need ? 4 : -1;
    if (ty === 4) return cnt[5] >= need ? 5 : -1;
    for (const r of [1, 2, 3]) if (!used.includes(r) && cnt[r] >= need) return r;
    return -1;
  };
  const out = [];
  Object.keys(ringCfg || {}).forEach(g => {
    const grp = ringCfg[g], nMax = Object.keys(grp).length;
    if (+g === 1) {
      // Nhóm 1 (Nước/Lửa/Cỏ): lấy bậc cao nhất thỏa mãn
      for (let i = nMax; i >= 1; i--) {
        const s = grp[i]; if (!s || !s.condition_1) continue;
        const used = []; let ok = true;
        for (const c of s.condition_1) { const r = matchCond(c, used); if (r <= 0) { ok = false; break; } used.push(r); }
        if (ok) { out.push(s); break; }
      }
    } else {
      // Nhóm 2 (Ánh Sáng) & 3 (Bóng Tối): cộng dồn mọi mốc <= số lượng tướng hệ đó
      for (let i = 1; i <= nMax; i++) {
        const s = grp[i]; if (!s || !s.condition_1) continue;
        const used = []; let ok = true;
        for (const c of s.condition_1) { const r = matchCond(c, used); if (r <= 0) { ok = false; break; } used.push(r); }
        if (ok) out.push(s);
      }
    }
  });
  return out;
}

function make(FXE, CFG) {
  function onStart(U) {
    // Vòng Sáng Đội Hình (hero_ring_json): cộng % HP / ATK / Phá Giáp / Đỡ / Tăng-Giảm DMG / Bạo cho từng phe (bỏ qua unit giả lập test kỹ năng)
    [1, 2].forEach(camp => {
      const units = U.filter(u => u.camp === camp);
      if (!units.length || units.some(u => u._customSk)) return;
      const rings = findRings(units.map(u => u.card));
      if (!rings.length) return;
      const sum = {};
      rings.forEach(r => (r.add_attr || []).forEach(([k, v]) => { sum[k] = (sum[k] || 0) + v; }));
      units.forEach(u => {
        if (sum[57]) { const m = 1 + sum[57] / 10000; u.hpMax = Math.round(u.hpMax * m); u.hp = Math.round(u.hp * m); }
        if (sum[54]) u.atk = Math.round(u.atk * (1 + sum[54] / 10000));
        if (sum[55]) u.spatk = Math.round(u.spatk * (1 + sum[55] / 10000));
        if (sum[10]) u.boost = (u.boost || 0) + sum[10];
        if (sum[14]) u.red = (u.red || 0) + sum[14];
        if (sum[111]) u.crit = (u.crit || 0) + sum[111];
        if (sum[112]) u.critRes = (u.critRes || 0) + sum[112];
        if (sum[7]) u.block = (u.block || 0) + sum[7];
        if (sum[9]) u.pierce = (u.pierce || 0) + sum[9];
      });
    });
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
        // D2c: kết hợp Cổ Thần Khí Bảo Vệ (tối đa 1 lần phản kích mỗi hiệp)
        if (x.type === 'artifact_combo' && x.combo === 'guardian') {
          FXE.add(u, { kind: 'counter', rounds: 99, max: 1, pos: true, src: u.index, data: { pct: x.counter_atk_pct || 100, chance: 1, healPct: x.heal_of_counter_pct || 50, maxPerRound: 1 } }, null);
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
        // Vũ Khí Riêng (Lv.10/20/30/40) tăng sát thương
        if (x.type === 'weapon_skill' && x.dmg_pct) {
          u.boost += Math.round(x.dmg_pct * 100);
        }
        // Bộ Thời Trang Trainer đang gắn trên đội hình
        if (x.type === 'fashion_suit_buff' && x.skill_group_id) {
          const tier = Math.max(1, Math.min(5, x.skill_group_id % 10));
          u.boost += tier * 200;
          u.red += tier * 150;
          u.heal = (u.heal || 0) + tier * 200;
        }
      });
      // Nội tại đặc trưng 6 Pet Origin (301–306) đã gom chuẩn 100% theo cấp chiêu vào origin_skills.js (O4.onStart/roundStart/after)
    });
  }

  function onRoundStart(r, U, eff) {
    const aliveOf = camp => U.filter(x => x.camp === camp && x.hp > 0);
    // Bảo Vật Trainer (Quick Claw / Guardian Shield / Tree of Life / Leech Seed / Soul Pendant / Pressure Axe): kích hoạt 1 lần đầu hiệp 1 cho phe mình
    if (r === 1) {
      [1, 2].forEach(camp => {
        const friends = aliveOf(camp), foes = aliveOf(camp === 1 ? 2 : 1);
        const carrier = friends.find(f => (f.fx || []).some(x => x.type === 'trainer_treasure_skill'));
        if (!carrier || !foes.length) return;
        const tt = carrier.fx.find(x => x.type === 'trainer_treasure_skill');
        const lv = Math.max(1, tt.skill_lev || 1), qua = tt.qua || 0;
        const pct = Math.min(18, 6 + lv + qua);
        if (tt.tt_type === 1) {
          foes.forEach(t => { if (t.hp > 0) { const d = Math.max(1, Math.round(t.hp * pct / 100)); FXE.hurt(t, d, eff, 0, { stage: 2 }); } });
          friends.forEach(f => { f.ctlRes = (f.ctlRes || 0) + 2500; });
        } else if (tt.tt_type === 2) {
          const avgHp = friends.reduce((s, f) => s + f.hpMax, 0) / Math.max(1, friends.length);
          const sh = Math.max(1, Math.round(avgHp * (10 + lv * 2) / 100));
          friends.forEach(f => FXE.add(f, { kind: 'shield', rounds: 2, max: 1, pos: true, src: carrier.index, data: { val: sh } }, eff));
        } else if (tt.tt_type === 3) {
          friends.forEach(f => {
            FXE.add(f, { kind: 'stat', sub: 'healRecv', rounds: 3, max: 1, pos: true, src: carrier.index, data: { pct: 12 + lv * 2 } }, eff);
            f.red = (f.red || 0) + 400 + lv * 100;
          });
        } else if (tt.tt_type === 4) {
          const back = foes.filter(t => t.pos > 3);
          (back.length ? back : foes).forEach(t => {
            if (t.hp > 0) {
              FXE.hurt(t, Math.max(1, Math.round(t.hp * pct / 100)), eff, 0, { stage: 2 });
              FXE.add(t, { kind: 'stat', sub: 'atk', rounds: 2, max: 1, pos: false, src: carrier.index, data: { pct: -10 - lv } }, eff);
            }
          });
        } else if (tt.tt_type === 5) {
          friends.forEach(f => {
            FXE.add(f, { kind: 'stat', sub: 'atk', rounds: 2, max: 1, pos: true, src: carrier.index, data: { pct: 8 + lv * 2 } }, eff);
            FXE.add(f, { kind: 'stat', sub: 'spatk', rounds: 2, max: 1, pos: true, src: carrier.index, data: { pct: 8 + lv * 2 } }, eff);
            f.ctlRes = (f.ctlRes || 0) + 3000;
          });
        } else if (tt.tt_type === 6) {
          const front = foes.filter(t => t.pos <= 3);
          (front.length ? front : foes).forEach(t => {
            if (t.hp > 0) {
              FXE.hurt(t, Math.max(1, Math.round(t.hp * pct / 100)), eff, 0, { stage: 2 });
              FXE.add(t, { kind: 'stat', sub: 'vuln', rounds: 2, max: 1, pos: false, src: carrier.index, data: { pct: 10 + lv * 2 } }, eff);
            }
          });
        }
      });
    }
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
          foes.forEach(t => { if (t.hp > 0) { const r0 = FXE.hurt(t, dmg, eff, 0, { stage: 2 }); u.statDmg = (u.statDmg || 0) + r0; t.statTank = (t.statTank || 0) + r0; } });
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
        if (top) FXE.dispel(top, 'debuff', 5, eff, 4);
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
      t.statTank = (t.statTank || 0) + real; if (src) src.statDmg = (src.statDmg || 0) + real;
      endEv.push({ index: t.index, buff_index: 0, buff_id: 24, remain_round: 0, attr_change: [{ index: t.index, attr_type: 27, change_flag: 0, value_change: -real, value: t.hp }], buff_change: [] });
      if (src && m.life > 0) {
        const hl = Math.min(Math.round(real * m.life / 100), src.hpMax - src.hp);
        if (hl > 0) { src.hp += hl; src.statHeal = (src.statHeal || 0) + hl; endEv.push({ index: src.index, buff_index: 0, buff_id: 1, remain_round: 0, attr_change: [{ index: src.index, attr_type: 27, change_flag: 0, value_change: hl, value: src.hp }], buff_change: [] }); }
      }
    });
  }

  // D1d: khắc chế hệ chuẩn bản gốc (+25% DMG: 1 Nước > 2 Lửa > 3 Cỏ > 1 Nước; 4 Ánh Sáng <-> 5 Bóng Tối)
  const COUNTER = { 1: 2, 2: 3, 3: 1 };
  const raceOfCard = card => { const c = Math.floor(card / 10000); return (ST.heroes[c] || {}).race || 0; };
  function raceMul(atkCard, defCard) {
    const a = raceOfCard(atkCard), d = raceOfCard(defCard);
    if (!a || !d) return { mul: 1, restrain: false };
    if (COUNTER[a] === d || (a === 4 && d === 5) || (a === 5 && d === 4)) return { mul: 1.25, restrain: true };
    return { mul: 1, restrain: false };
  }

  return { onStart, onRoundStart, onAfterHurt, onDeath, onRoundEnd, raceMul, findRings };
}
module.exports = { make, findRings };
