// Thần Thú GO – D1c: HÀNG và PHẠM VI skill (chọn mục tiêu). Lưới đội hình 2 cột x 3 dòng (pos 1..6).
// Nguồn: fight_config_json (toạ độ client): pos 4,5,6 ở gần giữa sân = HÀNG TRƯỚC; pos 1,2,3 = HÀNG SAU; "横排" = cùng dòng (1-4, 2-5, 3-6). Đổi trong battle.json -> grid nếu thử thấy ngược.
// Kiểu phạm vi lấy từ mô tả skill (skillfx.parseTarget): all | col(front/back, n) | line | random(n) | lowhp | highatk | single. "Hình chữ thập" CHƯA XÁC MINH (chỉ có hàm crossOf cho D1c+).
function make(CFG, R) {
  const G = Object.assign({ frontPos: [4, 5, 6], linePairs: [[1, 4], [2, 5], [3, 6]] }, CFG.grid || {});
  const isFront = pos => G.frontPos.includes(pos);
  const lineOf = pos => G.linePairs.findIndex(p => p.includes(pos));
  const rnd = (a, b) => a + Math.floor(R() * (b - a + 1));
  const alive = l => l.filter(u => u.hp > 0);
  const take = (arr, n) => { const bag = arr.slice(), out = []; while (out.length < n && bag.length) out.push(bag.splice(rnd(0, bag.length - 1), 1)[0]); return out; };
  const col = (list, c) => alive(list).filter(u => (c === 'front') === isFront(u.pos));
  const hasTaunt = u => (u.st || []).some(s => s.kind === 'taunt' && s.rounds > 0);
  // trả danh sách mục tiêu cho phe `foes`. sel: {k, col, n}
  function pick(sel, foes, opt) {
    const A = alive(foes); if (!A.length) return [];
    let out = [];
    switch (sel.k) {
      case 'all': out = A.slice(); break;
      case 'col': { let pool = col(A, sel.col); if (!pool.length) pool = col(A, sel.col === 'front' ? 'back' : 'front'); out = sel.n ? take(pool, sel.n) : pool; break; }
      case 'line': { const anchor = take(col(A, 'front').length ? col(A, 'front') : A, 1)[0], ln = lineOf(anchor.pos); out = A.filter(u => lineOf(u.pos) === ln); break; }
      case 'random': out = take(A, sel.n || 1); break;
      case 'lowhp': out = [A.slice().sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0]]; break;
      case 'highatk': out = [A.slice().sort((a, b) => Math.max(b.atk, b.spatk) - Math.max(a.atk, a.spatk))[0]]; break;
      default: { const f = col(A, 'front'); out = take(f.length ? f : A, 1); }   // đơn thể: ưu tiên hàng trước
    }
    // chế giễu: đòn chọn 1-2 mục tiêu bị kéo về người đang chế giễu (đòn toàn thể / cả hàng thì không)
    if ((sel.k === 'single' || sel.k === 'random' || (sel.k === 'col' && sel.n)) && !(opt && opt.noTaunt)) {
      const t = A.filter(hasTaunt); if (t.length && !out.includes(t[0])) out[0] = t[0];
    }
    return out;
  }
  // 4 ô liền kề theo hình chữ thập (trên/dưới cùng cột, cùng dòng khác cột) – CHƯA XÁC MINH có dùng trong gốc
  const crossOf = (u, list) => alive(list).filter(o => o !== u && ((isFront(o.pos) === isFront(u.pos) && Math.abs(lineOf(o.pos) - lineOf(u.pos)) === 1) || (lineOf(o.pos) === lineOf(u.pos) && isFront(o.pos) !== isFront(u.pos))));
  // ô "ngay phía trên" cùng cột (cho skill 守护 – chia sẻ sát thương)
  const aboveOf = (u, list) => alive(list).find(o => isFront(o.pos) === isFront(u.pos) && lineOf(o.pos) === lineOf(u.pos) - 1);
  return { pick, isFront, lineOf, crossOf, aboveOf, col, hasTaunt, G };
}
module.exports = { make };
