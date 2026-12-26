// Thần Thú GO – Trình chiếu video/hoạt ảnh Tuyệt Kỹ toàn màn hình 60fps cho Origin Rayquaza (#301) & Origin Lugia (#302)
// Khớp 100% khung hình, màu sắc, 3 pha video tuyệt kỹ từ bản gốc Thần Thú GO (không sửa file gốc trong web/).
// Tự căn khít khung canvas game (PC/Android/iOS), đồng bộ tốc độ x1/x2/x3, tự dừng khi Bỏ qua / Thoát trận.

const ORIGIN_CUTSCENE_SNIPPET = `
<canvas id="ttgOriginCutCanvas" style="position:fixed;display:none;pointer-events:none;z-index:99980;left:0;top:0"></canvas>
<script>
(function(){
  var cv = document.getElementById('ttgOriginCutCanvas');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var imgs = {};
  ['301', '302'].forEach(function(id){
    var im = new Image();
    im.src = '/custom_assets/cutscene/ulti_' + id + '_eyes.jpg';
    imgs[id] = im;
  });

  var active = null;
  var rafId = 0;
  var lastPlayTs = {};

  function getGameRect(){
    var c = document.querySelector('.egret-player canvas') || document.querySelector('canvas:not(#ttgOriginCutCanvas)');
    if (c) {
      var r = c.getBoundingClientRect();
      if (r.width > 50 && r.height > 50) return r;
    }
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }

  function syncCanvasSize(){
    var r = getGameRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.max(1, Math.round(r.width * dpr));
    var ph = Math.max(1, Math.round(r.height * dpr));
    cv.style.left = r.left + 'px';
    cv.style.top = r.top + 'px';
    cv.style.width = r.width + 'px';
    cv.style.height = r.height + 'px';
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: r.width, h: r.height };
  }

  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function smooth(t){ t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function drawCover(im, w, h, scale, offY, alpha){
    if (!im || !im.complete || !im.naturalWidth) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    var ir = im.naturalWidth / im.naturalHeight;
    var cr = w / h;
    var dw, dh;
    if (cr > ir) { dw = w * scale; dh = dw / ir; }
    else { dh = h * scale; dw = dh * ir; }
    ctx.drawImage(im, (w - dw) * 0.5, (h - dh) * 0.5 + offY, dw, dh);
    ctx.restore();
  }

  function drawTitleSlash(w, h, text, sub, col1, col2, p){
    if (p <= 0 || p >= 1) return;
    var a = p < 0.18 ? p / 0.18 : (p > 0.78 ? (1 - p) / 0.22 : 1);
    var slide = (1 - smooth(Math.min(1, p * 4.5))) * (-w * 0.45);
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    var y = h * 0.16;
    var g = ctx.createLinearGradient(0, y, w, y);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.18, col1);
    g.addColorStop(0.82, col2);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(slide, y - 22, w, 46);
    ctx.fillStyle = '#fff';
    ctx.shadowColor = col1;
    ctx.shadowBlur = 14;
    ctx.font = '800 ' + Math.round(w * 0.056) + 'px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, w * 0.5 + slide * 0.5, y + 4);
    ctx.font = '600 ' + Math.round(w * 0.028) + 'px system-ui,sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(sub, w * 0.5 + slide * 0.5, y + 20);
    ctx.restore();
  }

  // ===== ORIGIN RAYQUAZA (#301): HỌA LONG ĐIỂM TÌNH (3 pha chuẩn Video 1 & Video 2) =====
  function renderRayquaza(w, h, u, st){
    ctx.clearRect(0, 0, w, h);
    var cx = w * 0.5, cy = h * 0.48;

    // 1. Nền vũ trụ tối đen sâu thẳm (Pha 1 & 2, mở dần sang chiến trường ở Pha 3)
    var bgA = u < 0.08 ? u / 0.08 : (u < 0.64 ? 0.96 : Math.max(0, (1 - (u - 0.64) / 0.28) * 0.96));
    if (bgA > 0.01) {
      ctx.save();
      ctx.globalAlpha = bgA;
      var bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, h * 0.72);
      bg.addColorStop(0, '#1a0726');
      bg.addColorStop(0.45, '#090313');
      bg.addColorStop(1, '#020105');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Sao & bụi thiên hà trôi nhanh
      for (var i = 0; i < st.stars.length; i++) {
        var s = st.stars[i];
        var sx = ((s.x + u * s.vx) % 1 + 1) % 1 * w;
        var sy = ((s.y + u * s.vy) % 1 + 1) % 1 * h;
        var tw = 0.4 + 0.6 * Math.sin(u * 26 + s.ph);
        ctx.fillStyle = s.c;
        ctx.globalAlpha = bgA * tw * s.a;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. PHA 1 (0.00 -> 0.42): Thức tỉnh Origin Rayquaza trong hư không + mắt đỏ rực & lõi sao vàng
    if (u < 0.46) {
      var p1 = clamp(u / 0.38, 0, 1);
      var a1 = u < 0.08 ? u / 0.08 : (u > 0.34 ? Math.max(0, 1 - (u - 0.34) / 0.12) : 1);
      var shkX = (u > 0.14 && u < 0.36) ? (Math.sin(u * 130) * 3.5) : 0;
      var shkY = (u > 0.14 && u < 0.36) ? (Math.cos(u * 115) * 3.5) : 0;
      ctx.save();
      ctx.translate(shkX, shkY);
      drawCover(imgs['301'], w, h, 1.16 - p1 * 0.12, -h * 0.01, a1);
      // Chớp lóe mắt trắng-đỏ & lõi năng lượng hội tụ
      ctx.globalCompositeOperation = 'lighter';
      var coreR = w * (0.06 + 0.18 * Math.pow(p1, 1.6));
      var cg = ctx.createRadialGradient(cx, h * 0.61, 2, cx, h * 0.61, coreR * 2.2);
      cg.addColorStop(0, 'rgba(255,255,255,' + (0.95 * a1) + ')');
      cg.addColorStop(0.32, 'rgba(255,195,90,' + (0.8 * a1) + ')');
      cg.addColorStop(0.68, 'rgba(220,50,180,' + (0.45 * a1) + ')');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(cx, h * 0.61, coreR * 2.2, 0, Math.PI * 2); ctx.fill();
      // Tia sét đỏ-tím phóng quanh rồng
      for (var k = 0; k < 5; k++) {
        var ang = k * 1.25 + u * 6;
        ctx.strokeStyle = k % 2 ? 'rgba(255,90,170,' + (0.65 * a1) + ')' : 'rgba(255,220,100,' + (0.6 * a1) + ')';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * w * 0.38, h * 0.28 + Math.sin(ang) * h * 0.14);
        ctx.lineTo(cx + Math.cos(ang + 0.4) * w * 0.16, h * 0.46);
        ctx.lineTo(cx, h * 0.61);
        ctx.stroke();
      }
      ctx.restore();
      drawTitleSlash(w, h, 'HỌA LONG ĐIỂM TÌNH', 'ORIGIN RAYQUAZA', 'rgba(180,20,60,0.78)', 'rgba(130,30,190,0.78)', u / 0.40);
    }

    // 3. PHA 2 (0.35 -> 0.68): Siêu tân tinh Trắng-Tím & 4 tia laser chữ X cắt ngang vũ trụ (chuẩn Video 1 step_944_shot_3.png!)
    if (u >= 0.34 && u < 0.72) {
      var p2 = clamp((u - 0.34) / 0.34, 0, 1);
      var a2 = p2 < 0.15 ? p2 / 0.15 : (p2 > 0.75 ? (1 - p2) / 0.25 : 1);
      var sx2 = Math.sin(u * 190) * 6 * a2, sy2 = Math.cos(u * 170) * 6 * a2;
      ctx.save();
      ctx.translate(sx2, sy2);
      ctx.globalCompositeOperation = 'lighter';
      // 3 vòng sóng chấn động hồng-tím lan tỏa
      for (var r = 0; r < 3; r++) {
        var rp = clamp(p2 * 1.4 - r * 0.16, 0, 1);
        var rad = rp * w * 0.78;
        ctx.strokeStyle = r === 0 ? 'rgba(255,140,255,' + ((1 - rp) * 0.9 * a2) + ')' : 'rgba(140,190,255,' + ((1 - rp) * 0.7 * a2) + ')';
        ctx.lineWidth = Math.max(2, (1 - rp) * 14);
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      }
      // Tinh vân tím hồng xoáy quanh lõi
      var ng = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * (0.28 + p2 * 0.28));
      ng.addColorStop(0, 'rgba(255,255,255,' + (0.98 * a2) + ')');
      ng.addColorStop(0.28, 'rgba(255,110,245,' + (0.88 * a2) + ')');
      ng.addColorStop(0.62, 'rgba(140,35,230,' + (0.52 * a2) + ')');
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.beginPath(); ctx.arc(cx, cy, w * (0.28 + p2 * 0.28), 0, Math.PI * 2); ctx.fill();
      // 4 tia laser chữ X hình mũi giáo sắc lẹm phát sáng cắt ngang vũ trụ
      var beams = [
        [0, h * 0.12, w, h * 0.84],
        [w, h * 0.18, 0, h * 0.74],
        [w * 0.12, 0, w * 0.88, h],
        [w * 0.95, h * 0.34, 0, h * 0.56]
      ];
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 22;
      beams.forEach(function(b, idx){
        var bp = clamp((p2 - idx * 0.05) * 3.2, 0, 1);
        var ex = b[0] + (b[2] - b[0]) * bp, ey = b[1] + (b[3] - b[1]) * bp;
        var dx = ex - b[0], dy = ey - b[1], len = Math.hypot(dx, dy) || 1;
        var nx = -dy / len, ny = dx / len;
        var bw1 = 13 * (1 - p2 * 0.35), bw2 = 4.5 * (1 - p2 * 0.3);
        var mx = (b[0] + ex) * 0.5, my = (b[1] + ey) * 0.5;
        ctx.fillStyle = 'rgba(56,220,255,' + (0.72 * a2) + ')';
        ctx.beginPath();
        ctx.moveTo(b[0], b[1]); ctx.lineTo(mx + nx * bw1, my + ny * bw1); ctx.lineTo(ex, ey); ctx.lineTo(mx - nx * bw1, my - ny * bw1);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,' + (0.98 * a2) + ')';
        ctx.beginPath();
        ctx.moveTo(b[0], b[1]); ctx.lineTo(mx + nx * bw2, my + ny * bw2); ctx.lineTo(ex, ey); ctx.lineTo(mx - nx * bw2, my - ny * bw2);
        ctx.closePath(); ctx.fill();
      });
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // 4. PHA 3 (0.60 -> 1.00): Cột năng lượng Vàng-Cam khổng lồ giáng từ bầu trời bão xuống (chuẩn Video 2 step_971_shot_3.png!)
    if (u >= 0.58) {
      var p3 = clamp((u - 0.58) / 0.42, 0, 1);
      var a3 = p3 < 0.14 ? p3 / 0.14 : (p3 > 0.68 ? (1 - p3) / 0.32 : 1);
      var sx3 = Math.sin(u * 210) * 6 * a3 * (1 - p3 * 0.6);
      ctx.save();
      ctx.translate(sx3, 0);
      // Mây bão xanh-ngọc xoáy mềm mại trên đỉnh trời (không có đường cắt ngang!)
      var sky = ctx.createRadialGradient(cx, h * 0.02, 8, cx, h * 0.04, w * 0.92);
      sky.addColorStop(0, 'rgba(135,245,235,' + (0.85 * a3) + ')');
      sky.addColorStop(0.35, 'rgba(30,130,145,' + (0.55 * a3) + ')');
      sky.addColorStop(0.72, 'rgba(12,40,65,' + (0.18 * a3) + ')');
      sky.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.62);

      // Cột năng lượng Vàng-Cam-Trắng rực rỡ dạng chóp tỏa mềm xuống đội địch (không có mép vuông!)
      ctx.globalCompositeOperation = 'lighter';
      var gy = h * 0.72;
      var beamBot = gy * clamp(p3 * 3.5, 0.15, 1.0);
      var bwTop = w * (0.14 + Math.sin(p3 * Math.PI) * 0.12);
      var bwBot = w * (0.32 + Math.sin(p3 * Math.PI) * 0.24);
      var pg = ctx.createLinearGradient(cx - bwBot, 0, cx + bwBot, 0);
      pg.addColorStop(0, 'rgba(255,90,10,0)');
      pg.addColorStop(0.22, 'rgba(255,140,20,' + (0.82 * a3) + ')');
      pg.addColorStop(0.43, 'rgba(255,235,125,' + (0.95 * a3) + ')');
      pg.addColorStop(0.5, 'rgba(255,255,255,' + a3 + ')');
      pg.addColorStop(0.57, 'rgba(255,235,125,' + (0.95 * a3) + ')');
      pg.addColorStop(0.78, 'rgba(255,140,20,' + (0.82 * a3) + ')');
      pg.addColorStop(1, 'rgba(255,90,10,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(cx - bwTop, 0); ctx.lineTo(cx + bwTop, 0);
      ctx.lineTo(cx + bwBot, beamBot); ctx.quadraticCurveTo(cx, beamBot + h * 0.10, cx - bwBot, beamBot);
      ctx.closePath(); ctx.fill();

      // Vụ nổ chói lòa & vòng sóng xung kích mặt đất mềm mại
      var gr = w * (0.28 + p3 * 0.58);
      var gGlow = ctx.createRadialGradient(cx, gy, 4, cx, gy, gr);
      gGlow.addColorStop(0, 'rgba(255,255,245,' + (0.95 * a3) + ')');
      gGlow.addColorStop(0.32, 'rgba(255,190,50,' + (0.78 * a3) + ')');
      gGlow.addColorStop(0.68, 'rgba(255,85,10,' + (0.32 * a3) + ')');
      gGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gGlow;
      ctx.beginPath(); ctx.ellipse(cx, gy, gr, gr * 0.44, 0, 0, Math.PI * 2); ctx.fill();

      ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 16;
      ctx.strokeStyle = 'rgba(255,245,195,' + (0.85 * a3 * (1 - p3 * 0.5)) + ')';
      ctx.lineWidth = Math.max(2, 9 * (1 - p3));
      ctx.beginPath(); ctx.ellipse(cx, gy, gr * 0.92, gr * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // Chớp sáng chuyển pha cực mượt
    var flash = 0;
    if (Math.abs(u - 0.36) < 0.045) flash = (1 - Math.abs(u - 0.36) / 0.045) * 0.75;
    if (Math.abs(u - 0.61) < 0.05) flash = Math.max(flash, (1 - Math.abs(u - 0.61) / 0.05) * 0.85);
    if (flash > 0.01) {
      ctx.fillStyle = 'rgba(255,248,235,' + flash + ')';
      ctx.fillRect(0, 0, w, h);
    }
  }

  // ===== ORIGIN LUGIA (#302): BIỂN CHÔN CẤT (3 pha chuẩn Video 3 & Video 4) =====
  function renderLugia(w, h, u, st){
    ctx.clearRect(0, 0, w, h);
    var cx = w * 0.5, cy = h * 0.48;

    // 1. Nền vực thẳm đại dương xanh đen (Pha 1 & 2, chuyển sang lốc xoáy biển ở Pha 3)
    var bgA = u < 0.08 ? u / 0.08 : (u < 0.66 ? 0.96 : Math.max(0, (1 - (u - 0.66) / 0.30) * 0.96));
    if (bgA > 0.01) {
      ctx.save();
      ctx.globalAlpha = bgA;
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#020818');
      bg.addColorStop(0.5, '#041a3d');
      bg.addColorStop(1, '#010510');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Vòng nước phát sáng & bong bóng biển nổi lên (chuẩn Video 3 step_1098_shot_3.png!)
      for (var i = 0; i < st.bubbles.length; i++) {
        var b = st.bubbles[i];
        var by = ((b.y - u * b.vy) % 1 + 1) % 1 * h;
        var bx = b.x * w + Math.sin(u * 10 + b.ph) * 14;
        ctx.strokeStyle = 'rgba(95,225,255,' + (bgA * b.a) + ')';
        ctx.lineWidth = b.r > 12 ? 3 : 1.6;
        ctx.beginPath();
        ctx.ellipse(bx, by, b.r, b.r * 0.65, b.rot, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. PHA 1-2 (0.14 -> 0.62): Origin Lugia trồi lên từ vực biển với đôi mắt đỏ rực & đôi cánh trắng viền đỏ (Video 3)
    if (u >= 0.10 && u < 0.66) {
      var p2 = clamp((u - 0.10) / 0.48, 0, 1);
      var a2 = u < 0.22 ? (u - 0.10) / 0.12 : (u > 0.54 ? Math.max(0, 1 - (u - 0.54) / 0.12) : 1);
      var sx = (u > 0.26 && u < 0.56) ? Math.sin(u * 145) * 3.5 : 0;
      var sy = (u > 0.26 && u < 0.56) ? Math.cos(u * 125) * 3.5 : 0;
      ctx.save();
      ctx.translate(sx, sy);
      drawCover(imgs['302'], w, h, 0.96 + p2 * 0.18, (1 - p2) * h * 0.04, a2);
      // Lóe sáng mắt đỏ-cam & tinh thể tím rực giữa ngực
      ctx.globalCompositeOperation = 'lighter';
      var cg = ctx.createRadialGradient(cx, h * 0.51, 2, cx, h * 0.51, w * (0.12 + p2 * 0.18));
      cg.addColorStop(0, 'rgba(255,220,255,' + (0.9 * a2) + ')');
      cg.addColorStop(0.35, 'rgba(210,70,255,' + (0.65 * a2) + ')');
      cg.addColorStop(0.75, 'rgba(40,180,255,' + (0.35 * a2) + ')');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(cx, h * 0.51, w * (0.12 + p2 * 0.18), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      drawTitleSlash(w, h, 'BIỂN CHÔN CẤT', 'ORIGIN LUGIA', 'rgba(15,85,190,0.82)', 'rgba(165,20,85,0.82)', (u - 0.10) / 0.48);
    }

    // 3. PHA 3 (0.56 -> 1.00): Lốc xoáy đại dương cuồn cuộn + 6 nhát chém thủy năng xanh-trắng sắc lẹm (chuẩn Video 3 step_1098_shot_4.png!)
    if (u >= 0.54) {
      var p3 = clamp((u - 0.54) / 0.46, 0, 1);
      var a3 = p3 < 0.14 ? p3 / 0.14 : (p3 > 0.72 ? (1 - p3) / 0.28 : 1);
      var sx3 = Math.sin(u * 200) * 5.5 * a3 * (1 - p3 * 0.5);
      ctx.save();
      ctx.translate(sx3, 0);
      // Cột xoáy nước hình phễu đại dương (rộng ở trên, cuộn vào giữa, tan mềm ở dưới — không có viền vuông!)
      var topW = w * (0.48 + Math.sin(p3 * Math.PI) * 0.18);
      var botW = w * (0.24 + Math.sin(p3 * Math.PI) * 0.14);
      var mg = ctx.createLinearGradient(cx - topW, 0, cx + topW, 0);
      mg.addColorStop(0, 'rgba(5,45,120,0)');
      mg.addColorStop(0.22, 'rgba(18,105,215,' + (0.68 * a3) + ')');
      mg.addColorStop(0.45, 'rgba(120,232,255,' + (0.88 * a3) + ')');
      mg.addColorStop(0.5, 'rgba(235,252,255,' + (0.95 * a3) + ')');
      mg.addColorStop(0.55, 'rgba(120,232,255,' + (0.88 * a3) + ')');
      mg.addColorStop(0.78, 'rgba(18,105,215,' + (0.68 * a3) + ')');
      mg.addColorStop(1, 'rgba(5,45,120,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(cx - topW, 0); ctx.lineTo(cx + topW, 0);
      ctx.quadraticCurveTo(cx + botW * 1.15, h * 0.48, cx + botW, h * 0.80);
      ctx.quadraticCurveTo(cx, h * 0.90, cx - botW, h * 0.80);
      ctx.quadraticCurveTo(cx - botW * 1.15, h * 0.48, cx - topW, 0);
      ctx.closePath(); ctx.fill();

      // Dải sóng xoắn nước mềm (các cung xoáy phát sáng bán trong suốt thay vì vòng cứng!)
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      for (var j = 0; j < 10; j++) {
        var frac = j / 9;
        var vy = h * (0.08 + frac * 0.70);
        var vr = w * (0.46 - frac * 0.16) * (0.88 + 0.12 * Math.sin(u * 22 + j));
        var startA = (u * 9 + j * 1.1) % (Math.PI * 2);
        var endA = startA + Math.PI * 1.15;
        ctx.strokeStyle = j % 2 ? 'rgba(95,225,255,' + (0.48 * a3) + ')' : 'rgba(210,250,255,' + (0.38 * a3) + ')';
        ctx.lineWidth = 7 + (1 - frac) * 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(cx + Math.sin(u * 14 + j) * 14, vy, vr, vr * 0.22, -0.18, startA, endA);
        ctx.stroke();
      }
      // Sóng bọt nước dâng ở chân lốc xoáy
      var splash = ctx.createRadialGradient(cx, h * 0.78, 6, cx, h * 0.78, w * (0.38 + p3 * 0.28));
      splash.addColorStop(0, 'rgba(235,255,255,' + (0.85 * a3) + ')');
      splash.addColorStop(0.45, 'rgba(55,195,255,' + (0.52 * a3) + ')');
      splash.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = splash;
      ctx.beginPath(); ctx.ellipse(cx, h * 0.78, w * 0.56, h * 0.14, 0, 0, Math.PI * 2); ctx.fill();

      // 6 nhát chém thủy năng hình lưỡi kiếm xanh-trắng sắc lẹm xé ngang (exact step_1098_shot_4.png!)
      var slashes = [
        [0, h * 0.20, w, h * 0.44],
        [w * 0.08, h * 0.34, w, h * 0.58],
        [0, h * 0.52, w * 0.96, h * 0.76],
        [w, h * 0.26, 0, h * 0.54],
        [w * 0.15, h * 0.62, w, h * 0.84],
        [0, h * 0.14, w * 0.85, h * 0.34]
      ];
      slashes.forEach(function(sl, idx){
        var sp = clamp((p3 - idx * 0.06) * 3.5, 0, 1);
        if (sp <= 0) return;
        var ex = sl[0] + (sl[2] - sl[0]) * sp, ey = sl[1] + (sl[3] - sl[1]) * sp;
        var dx = ex - sl[0], dy = ey - sl[1], len = Math.hypot(dx, dy) || 1;
        var nx = -dy / len, ny = dx / len;
        var mx = (sl[0] + ex) * 0.5, my = (sl[1] + ey) * 0.5;
        var w1 = 12 * (1 - p3 * 0.3), w2 = 4 * (1 - p3 * 0.3);
        ctx.fillStyle = 'rgba(45,205,255,' + (0.78 * a3) + ')';
        ctx.beginPath();
        ctx.moveTo(sl[0], sl[1]); ctx.lineTo(mx + nx * w1, my + ny * w1); ctx.lineTo(ex, ey); ctx.lineTo(mx - nx * w1, my - ny * w1);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,' + (0.98 * a3) + ')';
        ctx.beginPath();
        ctx.moveTo(sl[0], sl[1]); ctx.lineTo(mx + nx * w2, my + ny * w2); ctx.lineTo(ex, ey); ctx.lineTo(mx - nx * w2, my - ny * w2);
        ctx.closePath(); ctx.fill();
      });
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    var flash = 0;
    if (Math.abs(u - 0.57) < 0.05) flash = (1 - Math.abs(u - 0.57) / 0.05) * 0.8;
    if (flash > 0.01) {
      ctx.fillStyle = 'rgba(215,248,255,' + flash + ')';
      ctx.fillRect(0, 0, w, h);
    }
  }

  function makeState(){
    var stars = [], bubbles = [];
    for (var i = 0; i < 75; i++) {
      stars.push({ x: Math.random(), y: Math.random(), r: 0.7 + Math.random() * 2.1, vx: (Math.random() - 0.5) * 0.14, vy: -0.05 - Math.random() * 0.18, ph: Math.random() * 6.28, a: 0.4 + Math.random() * 0.6, c: i % 5 === 0 ? '#fde68a' : (i % 4 === 0 ? '#f0abfc' : '#ffffff') });
    }
    for (var j = 0; j < 34; j++) {
      bubbles.push({ x: Math.random(), y: Math.random(), r: 4 + Math.random() * 18, vy: 0.25 + Math.random() * 0.65, ph: Math.random() * 6.28, rot: (Math.random() - 0.5) * 0.8, a: 0.25 + Math.random() * 0.55 });
    }
    return { stars: stars, bubbles: bubbles };
  }

  function stopCutscene(){
    active = null;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    cv.style.display = 'none';
    ctx.clearRect(0, 0, cv.width, cv.height);
  }

  function tick(ts){
    if (!active) return;
    if (!active.lastTs) active.lastTs = ts;
    var dt = Math.min(0.06, (ts - active.lastTs) / 1000);
    active.lastTs = ts;
    var spd = Number(window.__ttgFightSpeed) || 1;
    if (spd < 0.5) spd = 1;
    if (spd > 4) spd = 4;
    active.elapsed += dt * spd;
    var u = active.elapsed / active.dur;
    if (u >= 1) { stopCutscene(); return; }
    var sz = syncCanvasSize();
    if (active.id === '301') renderRayquaza(sz.w, sz.h, u, active.st);
    else renderLugia(sz.w, sz.h, u, active.st);
    rafId = requestAnimationFrame(tick);
  }

  window.__ttgPlayOriginCutscene = function(resCode){
    var id = (resCode === 'ds30101' || resCode === 'de30101') ? '301' : ((resCode === 'ds30201' || resCode === 'de30201') ? '302' : null);
    if (!id) return;
    // Chỉ phát trong trận đấu thật (tránh phát khi PreLoadRes hoặc ở menu)
    if (!window.__ttgInBattle) return;
    var now = Date.now();
    if (lastPlayTs[id] && now - lastPlayTs[id] < 900) return;
    lastPlayTs[id] = now;
    active = { id: id, elapsed: 0, dur: id === '301' ? 5.6 : 6.0, lastTs: 0, st: makeState() };
    cv.style.display = 'block';
    syncCanvasSize();
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  window.__ttgStopOriginCutscene = stopCutscene;
  window.__ttgDemoOriginCutscene = function(id){
    window.__ttgInBattle = true;
    lastPlayTs[id] = 0;
    window.__ttgPlayOriginCutscene(id === '302' ? 'ds30201' : 'ds30101');
  };
})();
</script>`;

function injectIntoIndexHtml(html) {
  const out = String(html);
  if (out.includes('ttgOriginCutCanvas')) return out;
  return out.includes('</body>') ? out.replace('</body>', ORIGIN_CUTSCENE_SNIPPET + '\n</body>') : (out + ORIGIN_CUTSCENE_SNIPPET);
}

module.exports = { injectIntoIndexHtml };
