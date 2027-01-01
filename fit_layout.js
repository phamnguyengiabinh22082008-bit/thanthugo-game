// Thần Thú GO – chữ Việt dài không làm vỡ khung. Giao diện gốc vẽ cho chữ Hán (tên 2–4 chữ); thẻ trong danh sách không ghi bề ngang mà tự đo theo thứ rộng nhất bên trong,
// nên tên tiếng Việt dài gấp đôi làm thẻ rộng ra: nền tên lệch khỏi thẻ, danh sách 3 cột còn 2, khung bị đẩy ra ngoài màn (Thần Khí Cổ Đại, Pet Origin, 01/2027).
// Vá ở bộ dàn trang của eui nên mọi màn cùng được sửa:
//  1. Khung có ảnh nền: bề ngang tính theo ảnh nền, chữ nằm trong nền không được kéo khung rộng thêm.
//  2. Chữ dài hơn nền (hoặc hơn mặt nút) thì thu nhỏ cho vừa, tối đa còn 62%. Từ dài hơn ô chữ thì giảm cỡ, không cắt giữa từ.
//  3. Nhãn dài đè lên giá trị đứng sau: thu nhãn, chưa đủ thì đẩy giá trị sang phải.
// Đoạn dưới chạy trong trình duyệt nên viết kiểu cũ. Chỉ số của $UIComponent: 0 left, 1 right, 4 horizontalCenter, 6 percentWidth, 8 width tự đặt, 16 width đo được.
function run() {
  var S = eui.sys, m0 = S.measure, u0 = S.updateDisplayList, R = new egret.Rectangle(), N = isNaN, UI = 'eui.UIComponent', chg = 0;
  function ok(c) { return c.$UIComponent && c.$includeInLayout && egret.is(c, UI); }
  function free(c) { var u = c.$UIComponent; return N(u[8]) && N(u[6]) && (N(+u[0]) || N(+u[1])); }
  // mép phải của một thành phần, tính như sys.measure; w: bề ngang muốn dùng thay cho bề ngang thật
  function edge(c, w) { var u = c.$UIComponent, l = +u[0], r = +u[1], h = +u[4]; c.getPreferredBounds(R); var x = !N(l) && !N(r) ? l + r : !N(h) ? 2 * Math.abs(h) : N(l) && N(r) ? R.x : (N(l) ? 0 : l) + (N(r) ? 0 : r); return x + (w === undefined ? R.width : w); }
  // ảnh nền: ảnh ở góc trái trên, phủ quá nửa khung, không co giãn theo khung. Trả về mép phải của nền, 0 là không có
  function back(t, W, H) {
    var b = 0;
    for (var i = 0, n = t.numChildren; i < n; i++) {
      var c = t.getChildAt(i); if (!(c instanceof eui.Image) || !ok(c)) continue;
      var u = c.$UIComponent; if (!N(u[6]) || !N(+u[1])) continue;
      c.getPreferredBounds(R); if (R.width < 90 || R.width < W * .5 || R.height < H * .55) continue;
      if (N(+u[4]) && (R.x > 16 || R.y > 20)) continue;
      b = Math.max(b, N(+u[4]) ? R.x + R.width : R.width);
    }
    return b;
  }
  // ảnh nền chưa tải xong (bề ngang còn 0): danh sách nhớ luôn cỡ thẻ lớn nhất từng đo nên lúc này cũng không được tính chữ
  function wait(t) { for (var i = 0, n = t.numChildren; i < n; i++) { var c = t.getChildAt(i); if (c instanceof eui.Image && ok(c) && free(c) && c.source) { c.getPreferredBounds(R); if (!R.width && R.x <= 16 && R.y <= 20) return true; } } return false; }
  // bề ngang không kể chữ tự đo
  function hard(c, d) {
    if (c instanceof eui.Label) { if (free(c)) return 0; c.getPreferredBounds(R); return R.width; }
    if (d < 6 && free(c) && c.numChildren && (c instanceof eui.Group || c instanceof eui.Component) && !(c instanceof eui.Scroller)) {
      var L = c.layout, basic = !L || L instanceof eui.BasicLayout, m = 0, soft = 0;
      for (var i = 0, n = c.numChildren; i < n; i++) { var k = c.getChildAt(i); if (!ok(k)) continue; var w = hard(k, d + 1); k.getPreferredBounds(R); if (w < R.width - 1) soft = 1; m = Math.max(m, basic ? edge(k, w) : 0); }
      if (soft) return m * Math.abs(c.scaleX);
    }
    c.getPreferredBounds(R); return R.width;
  }
  S.measure = function (t) {
    m0(t); var u = t && t.$UIComponent; if (!u || !N(u[8]) || !(t.numChildren > 1)) return;
    if (t instanceof eui.Button) { var F = face(t); if (F > 60 && u[16] > F) { var q = 0; for (var z = 0; z < t.numChildren; z++) { var y = t.getChildAt(z); if (y instanceof eui.Label && ok(y) && free(y)) q = Math.max(q, (y.$UIComponent[16] || 0) * .74 / .88); } t.setMeasuredSize(Math.ceil(Math.max(F, q)), u[17]); } return; }
    // dòng chữ đang ẩn mà dài hơn mọi thứ khác thì bỏ qua (Tiệm bị đẩy lệch sang trái vì một dòng ghi chú ẩn)
    var hid = 0, rest = 0, q1; for (q1 = 0; q1 < t.numChildren; q1++) { var c1 = t.getChildAt(q1); if (!ok(c1)) continue; if (!c1.visible && c1 instanceof eui.Label && free(c1)) hid = Math.max(hid, edge(c1)); else rest = Math.max(rest, edge(c1)); }
    if (rest > 90 && hid > rest) t.setMeasuredSize(Math.ceil(rest), u[17]);
    var W = u[16], H = u[17], B = W > 90 ? back(t, W, H) : 0, P = !B && W > 90 && wait(t); if (!P && (!B || B >= W)) return;
    var m = B;
    for (var i = 0, n = t.numChildren; i < n; i++) {
      var c = t.getChildAt(i); if (!ok(c)) continue; var e = edge(c); if (e <= B || !P && !c.visible) continue; // thứ đang ẩn cũng không được kéo khung
      c.getPreferredBounds(R); var cen = !N(+c.$UIComponent[4]);
      m = Math.max(m, P || cen || R.x < B - 12 ? edge(c, hard(c, 0)) : e);
    }
    if (m > 0 && m < W) t.setMeasuredSize(Math.ceil(m), H);
  };
  // bề ngang gốc của ảnh nút (ảnh co giãn theo nút nên phải hỏi cỡ thật của ảnh)
  function face(t) { var b = 0; for (var i = 0, n = t.numChildren; i < n; i++) { var c = t.getChildAt(i); if (c instanceof eui.Image && c.visible && c.$UIComponent && c.$UIComponent[6] === 100) b = Math.max(b, c.$UIComponent[16] || 0); } return b; }
  function size(c, k) { var f = c.$fit || 1, b = c.scaleX / f; if (!(b > 0)) return; if (k > .97) k = 1; if (Math.abs(k - f) > .01) { c.$fit = k; c.scaleX = b * k; c.scaleY = c.scaleY / f * k; chg = 1; } }
  // từ dài nhất phải vừa bề ngang ô chữ, không thì egret cắt ngang giữa từ ("Bồi Dưỡn|g")
  function words(c) {
    var w = c.$UIComponent[8]; if (N(w) || w < 24 || !c.text || c._isRichText || c.textFlow && c.textFlow.length > 1) return;
    var t = c.$TextField, now = t[13] || c.text, z0 = c.$size0 || c.size, key = now + '|' + w + '|' + z0; if (c.$wkey === key) return;
    var l = String(now).split(/\s+/), m = 0; for (var i = 0; i < l.length; i++) if (l[i].length > 2) m = Math.max(m, egret.sys.measureText(l[i], c.fontFamily || 'Arial', z0, !!c.bold, false));
    var z = m > w ? Math.max(Math.ceil(z0 * .6), Math.floor(z0 * w / m)) : z0; c.$wkey = now + '|' + w + '|' + z0; if (c.size !== z) { c.$size0 = z0; c.size = z; }
  }
  // ảnh nhỏ nhất nằm ngay dưới chữ: chữ không được lòi ra ngoài ảnh đó
  function under(t, x, y, h, w) { var best = 0, A = 1e9, r = 0; for (var i = 0, n = t.numChildren; i < n; i++) { var c = t.getChildAt(i); if (!(c instanceof eui.Image) || !c.visible || !ok(c)) continue; c.getLayoutBounds(R); if (R.width < 44 || R.width < w * .6 || R.height < h * .8 || x < R.x || x > R.x + R.width || y < R.y || y > R.y + R.height) continue; if (R.width * R.height < A) { A = R.width * R.height; best = R.x; r = R.x + R.width; } } return r ? [best, r] : null; }
  function fit(t, W, H) {
    var i, n = t.numChildren, labs = [], btn = t instanceof eui.Button, B = btn ? W * .88 : back(t, W, H);
    for (i = 0; i < n; i++) {
      var c = t.getChildAt(i), L = c instanceof eui.Label; if (!(L || c instanceof eui.BitmapLabel) || !c.visible || !ok(c)) continue;
      if (L) words(c);
      labs.push(c); if (!L || !free(c)) continue;
      var u = c.$UIComponent, w = u[16], b = c.scaleX / (c.$fit || 1); if (!(w > 20) || !(b > 0)) continue;
      var l = +u[0], r = +u[1], h = +u[4], a; if (!N(l) && !N(r)) continue;
      if (btn) { if (N(h)) continue; a = B; } else {
        var p = N(l) ? c.x - (c.anchorOffsetX || 0) : l, cx = !N(h) ? W / 2 + h : !N(r) ? W - r - w * b / 2 : p + w * b / 2, im = under(t, N(h) && N(r) ? p + 3 : cx, c.y + (u[17] || 0) / 2, u[17] || 16, w * b), lo = 0, hi = B;
        if (im) { lo = im[0]; hi = B ? Math.min(B, im[1]) : im[1]; }
        if (!hi || hi - lo < 40) continue;
        if (!N(h)) a = 2 * Math.min(cx - lo, hi - cx) - 6; else if (!N(r)) a = W - r - lo - 4; else { if (p > hi - 24) continue; a = hi - p - 3; }
      }
      if (a < 24) continue; size(c, Math.max(.62, Math.min(1, a / (w * b))));
    }
    // nhãn và giá trị đứng cạnh nhau: nhãn dài quá thì thu lại, vẫn chạm thì đẩy giá trị sang phải
    if (labs.length < 2 || labs.length > 14 || btn || t.layout && !(t.layout instanceof eui.BasicLayout)) return;
    for (i = 0; i < labs.length; i++) for (var j = 0; j < labs.length; j++) {
      var A = labs[i], V = labs[j], ua = A.$UIComponent, uv = V.$UIComponent; if (i === j || !(A instanceof eui.Label)) continue;
      if (!N(+ua[1]) || !N(+ua[4]) || !N(ua[6]) || !N(+uv[1]) || !N(+uv[4]) || !N(uv[6])) continue;
      var ax = N(+ua[0]) ? A.x - (A.anchorOffsetX || 0) : +ua[0], x0 = V.$x0 === undefined || Math.abs(V.x - V.$x1) > 1 ? V.x : V.$x0, vx = (N(+uv[0]) ? x0 : +uv[0]) - (V.anchorOffsetX || 0);
      if (!(vx > ax + 20) || Math.abs(A.y + (ua[17] || 0) / 2 - V.y - (uv[17] || 0) * V.scaleY / 2) > 9 || !String(A.text || '').trim() || !String(V.text || '').trim()) continue;
      if (!N(ua[8]) && A.textAlign && A.textAlign !== 'left') continue;
      var aw = N(ua[8]) ? ua[16] : Math.min(ua[8], A.textWidth || ua[8]), bs = A.scaleX / (A.$fit || 1), room = vx - ax - 3; if (!(aw > 20)) continue;
      if (aw * bs <= room) { if (V.$x1 !== undefined && Math.abs(V.x - V.$x1) <= 1 && V.x !== V.$x0) { V.x = V.$x0; chg = 1; } continue; }
      var k = Math.max(.8, room / (aw * bs)); if (k < (A.$fit || 1)) size(A, k); var end = ax + aw * bs * Math.min(k, A.$fit || 1) + 4;
      if (end > vx + 1 && N(+uv[0])) { V.$x0 = x0; V.$x1 = Math.round(x0 + end - vx); if (Math.abs(V.x - V.$x1) > .5) { V.x = V.$x1; chg = 1; } }
    }
  }
  // Nút và nhãn loại thường (eui.Label) không đi qua bộ dịch của game: còn chữ Trung thì dịch ngay lúc đặt chữ
  var set0 = eui.Label.prototype.$setText;
  eui.Label.prototype.$setText = function (s) { if (typeof s === 'string' && !this._notToTranslate && /[\u4e00-\u9fff]/.test(s) && window.kdyg && kdyg.UserCfg && kdyg.UserCfg.getTranslateStr) try { s = kdyg.UserCfg.getTranslateStr(s).replace(/刷 新/g, 'Làm mới'); } catch (e) {} return set0.call(this, s); };
  // Bộ dàn trang gốc gặp một lỗi (một ô trong danh sách thiếu dữ liệu) là thôi không bao giờ dàn trang nữa: mọi màn mở sau đó dồn về góc, trông như đơ game.
  // Giờ báo lỗi ra console, bỏ qua đúng thứ bị lỗi rồi dàn tiếp
  var V = S.Validator && S.Validator.prototype;
  if (V) {
    var run0 = V.doPhasedInstantiation, one0 = V.validateClient;
    V.doPhasedInstantiation = function () { try { run0.call(this); } catch (e) { this.attachListeners(); setTimeout(function () { throw e; }, 0); } };
    V.validateClient = function (c) { var lv = this.targetLevel; try { one0.call(this, c); } catch (e) { this.targetLevel = lv; if (!this.listenersAttached) this.attachListeners(); throw e; } };
  }
  S.updateDisplayList = function (t, W, H) {
    var r = u0(t, W, H); if (!t || !(W > 40) || !t.numChildren) return r;
    var x = r.x, y = r.y; chg = 0; fit(t, W, H); return chg ? u0(t, W, H) : egret.$TempPoint.setTo(x, y); // xếp xong mới biết ảnh nền nằm đâu; có đổi cỡ chữ thì xếp lại
  };
}
module.exports = { code: ';(' + run + ')();' };
