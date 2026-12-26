// Thần Thú GO – D1c: HÀNG và PHẠM VI skill (chọn mục tiêu). Lưới đội hình 2 cột x 3 dòng (pos 1..6).
// Nguồn: fight_config_json (toạ độ client): pos 4,5,6 ở gần giữa sân = HÀNG TRƯỚC; pos 1,2,3 = HÀNG SAU; "横排" = cùng dòng (1-4, 2-5, 3-6). Đổi trong battle.json -> grid nếu thử thấy ngược.
// Kiểu phạm vi lấy từ mô tả skill (skillfx.parseTarget): all | col(front/back, n) | line | sym_line | sym_single | facing_front | prison_first | random(n) | lowhp | highhp | highatk | single.
function make(CFG, R) {
  // Quy tắc ưu tiên đánh H5 (nhìn theo màn hình): Hàng trước từ DƯỚI lên TRÊN (pos 6 -> 5 -> 4), hết hàng trước qua hàng sau từ DƯỚI lên TRÊN (pos 3 -> 2 -> 1).
  // (Trong fight_config_json: pos 6 là trước-dưới y=+282, pos 5 trước-giữa y=+90, pos 4 trước-trên y=-102; pos 3 sau-dưới y=+170, pos 2 sau-giữa y=-22, pos 1 sau-trên y=-214)
  const G = Object.assign({ frontPos: [4, 5, 6], targetPriority: [6, 5, 4, 3, 2, 1], linePairs: [[1, 4], [2, 5], [3, 6]] }, CFG.grid || {});
  const SYM_POS = { 1: 6, 2: 5, 3: 4, 4: 3, 5: 2, 6: 1 };
  const isFront = pos => G.frontPos.includes(pos);
  const lineOf = pos => G.linePairs.findIndex(p => p.includes(pos));
  const prioRank = pos => { const i = (G.targetPriority || [6, 5, 4, 3, 2, 1]).indexOf(pos); return i >= 0 ? i : 99 + pos; };
  const sortPrio = arr => arr.slice().sort((a, b) => prioRank(a.pos) - prioRank(b.pos));
  const rnd = (a, b) => a + Math.floor(R() * (b - a + 1));
  const alive = l => l.filter(u => u.hp > 0);
  const take = (arr, n) => { const bag = arr.slice(), out = []; while (out.length < n && bag.length) out.push(bag.splice(rnd(0, bag.length - 1), 1)[0]); return out; };
  const col = (list, c) => alive(list).filter(u => (c === 'front') === isFront(u.pos));
  const hasTaunt = u => (u.st || []).some(s => s.kind === 'taunt' && s.rounds > 0);
  const hasPrison = u => (u.st || []).some(s => s.kind === 'ctl' && s.sub === 'prison' && s.rounds > 0);

  // trả danh sách mục tiêu cho phe `foes`. sel: {k, col, n}, opt: { noTaunt, caster }
  function pick(sel, foes, opt) {
    const A = alive(foes); if (!A.length) return [];
    const caster = opt && opt.caster;
    let k = (sel && sel.k) || 'single';
    let wantCol = sel && sel.col;
    // Chuẩn hóa alias tránh rơi nhầm xuống default đơn thể
    if (k === 'front' || k === 'back') { wantCol = k; k = 'col'; }
    else if (k === 'max_atk') k = 'highatk';
    let out = [];
    switch (k) {
      case 'all':
        out = sortPrio(A);
        break;
      case 'col': {
        const c = wantCol === 'back' ? 'back' : 'front';
        let pool = col(A, c);
        if (!pool.length) pool = col(A, c === 'front' ? 'back' : 'front');
        pool = sortPrio(pool);
        out = (sel && sel.n) ? pool.slice(0, sel.n) : pool;
        break;
      }
      case 'line': {
        const f = col(A, 'front'), anchor = sortPrio(f.length ? f : A)[0], ln = lineOf(anchor.pos);
        out = sortPrio(A.filter(u => lineOf(u.pos) === ln));
        break;
      }
      case 'sym_line': {
        // Đối xứng tâm sân (hàng 0 <-> hàng 2, hàng 1 <-> hàng 1) — Zacian 201305
        const cLine = caster ? lineOf(caster.pos) : -1;
        const symLn = cLine >= 0 ? (G.linePairs.length - 1 - cLine) : -1;
        let pool = symLn >= 0 ? A.filter(u => lineOf(u.pos) === symLn) : [];
        if (!pool.length) {
          const f = col(A, 'front'), anchor = sortPrio(f.length ? f : A)[0], ln = lineOf(anchor.pos);
          pool = A.filter(u => lineOf(u.pos) === ln);
        }
        out = sortPrio(pool);
        break;
      }
      case 'sym_single': {
        // Đơn thể đối xứng tâm sân (1<->6, 2<->5, 3<->4) — Zacian 101305
        const sp = caster && SYM_POS[caster.pos];
        const exact = sp && A.find(u => u.pos === sp);
        if (exact) out = [exact];
        else {
          const cLine = caster ? lineOf(caster.pos) : -1;
          const symLn = cLine >= 0 ? (G.linePairs.length - 1 - cLine) : -1;
          const rowPool = symLn >= 0 ? sortPrio(A.filter(u => lineOf(u.pos) === symLn)) : [];
          out = [rowPool[0] || sortPrio(A)[0]];
        }
        break;
      }
      case 'facing_front': {
        // Ưu tiên hàng trước cùng dòng đối diện — Dark Mewtwo 101303
        const cLine = caster ? lineOf(caster.pos) : -1;
        const fSame = cLine >= 0 ? A.find(u => isFront(u.pos) && lineOf(u.pos) === cLine) : null;
        out = [fSame || sortPrio(A)[0]];
        break;
      }
      case 'prison_first': {
        // Ưu tiên mục tiêu đang dính 【黑暗禁锢】 — Origin Lugia 101302
        const pr = sortPrio(A.filter(hasPrison));
        out = [pr[0] || sortPrio(A)[0]];
        break;
      }
      case 'random':
        out = take(A, (sel && sel.n) || 1);
        break;
      case 'lowhp':
        out = [A.slice().sort((a, b) => (a.hp / a.hpMax - b.hp / b.hpMax) || (prioRank(a.pos) - prioRank(b.pos)))[0]];
        break;
      case 'highhp':
        out = [A.slice().sort((a, b) => (b.hp - a.hp) || (prioRank(a.pos) - prioRank(b.pos)))[0]];
        break;
      case 'highatk':
        out = [A.slice().sort((a, b) => (Math.max(b.atk, b.spatk) - Math.max(a.atk, a.spatk)) || (prioRank(a.pos) - prioRank(b.pos)))[0]];
        break;
      default:
        out = [sortPrio(A)[0]];   // đơn thể: ưu tiên cố định theo targetPriority (6->5->4->3->2->1)
    }
    // chế giễu: đòn chọn 1-2 mục tiêu đơn lẻ bị kéo về người đang chế giễu (đòn toàn thể / cả hàng / ngang thì không)
    const pullable = (k === 'single' || k === 'random' || k === 'facing_front' || k === 'sym_single' || k === 'prison_first' || (k === 'col' && sel && sel.n));
    if (pullable && !(opt && opt.noTaunt)) {
      const t = sortPrio(A.filter(hasTaunt));
      if (t.length && !out.includes(t[0])) out[0] = t[0];
    }
    return out;
  }
  // 4 ô liền kề theo hình chữ thập (trên/dưới cùng cột, cùng dòng khác cột)
  const crossOf = (u, list) => alive(list).filter(o => o !== u && ((isFront(o.pos) === isFront(u.pos) && Math.abs(lineOf(o.pos) - lineOf(u.pos)) === 1) || (lineOf(o.pos) === lineOf(u.pos) && isFront(o.pos) !== isFront(u.pos))));
  // ô "ngay phía trên" cùng cột (cho skill 守护 – chia sẻ sát thương)
  const aboveOf = (u, list) => alive(list).find(o => isFront(o.pos) === isFront(u.pos) && lineOf(o.pos) === lineOf(u.pos) - 1);
  return { pick, isFront, lineOf, crossOf, aboveOf, col, hasTaunt, G };
}
module.exports = { make };
