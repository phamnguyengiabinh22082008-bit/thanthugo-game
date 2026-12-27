// Thần Thú GO – Hiệu ứng Rung Màn Hình (Camera Shake) cho Tuyệt Kỹ Origin (đặc biệt từng nhát chém Cự Thú Trảm của Zacian 305)
// + Nút "Bỏ qua hướng dẫn" gọn gàng luôn sẵn sàng ngay từ bước 1 cho người chơi mới đã biết cách chơi!
// (Hoạt ảnh Tuyệt Kỹ cả 6 Origin 301-306 chạy 100% nguyên bản DragonBones WebGL từ studio_assets, KHÔNG dùng MP4 cắt ghép!)

const ORIGIN_FX_AND_GUIDE_SNIPPET = `
<style>
#ttgSkipGuideBtn{position:fixed;top:14px;right:12px;z-index:99995;display:none;align-items:center;gap:6px;
  padding:8px 14px;border:1px solid rgba(255,214,102,.85);border-radius:999px;
  background:linear-gradient(135deg,rgba(15,23,42,.92),rgba(30,41,59,.92));color:#fde68a;
  font:700 12px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;cursor:pointer;
  box-shadow:0 6px 18px rgba(0,0,0,.55),0 0 12px rgba(251,191,36,.25);backdrop-filter:blur(6px)}
#ttgSkipGuideBtn:hover{background:linear-gradient(135deg,#b45309,#d97706);color:#fff}
</style>
<button type="button" id="ttgSkipGuideBtn" title="Bỏ qua toàn bộ hướng dẫn tân thủ">⏭ Bỏ qua hướng dẫn</button>
<script>
(function(){
  // ===== 1. Rung màn hình đồng bộ tốc độ trận (x1/x2/x3) cho các nhát chém Nộ của Zacian (305) & vụ nổ Nộ 301/302 =====
  var activeShakes = [];
  var rafId = 0;

  function getSpeed(){
    var s = Number(window.__ttgFightSpeed) || 1;
    if (s < 0.5) s = 1;
    if (s > 4) s = 4;
    return s;
  }

  // Lịch rung chuẩn theo từng nhát chém đã kiểm chứng khung hình trên bản DragonBones gốc
  var SHAKE_PRESETS = {
    ds30501: [
      { delay: 950, dur: 320, amp: 11, freq: 56 },  // Nhát chém 1
      { delay: 1350, dur: 360, amp: 13, freq: 60 }  // Nhát chém 2
    ],
    de30501: [
      { delay: 80, dur: 360, amp: 9, freq: 50 }     // Bùng nổ mưa kiếm
    ],
    bg016: [
      { delay: 40, dur: 400, amp: 12, freq: 54 },   // Vỡ không gian triệu hồi đại kiếm
      { delay: 1120, dur: 320, amp: 10, freq: 54 }  // Vung kiếm
    ],
    dhh30501: [
      { delay: 140, dur: 480, amp: 16, freq: 64 },  // Nhát chém vòng cung vàng lớn
      { delay: 1180, dur: 420, amp: 18, freq: 68 }, // Tụ nổ tâm kiếm
      { delay: 1580, dur: 460, amp: 16, freq: 62 }  // Chém chữ X kết liễu
    ],
    dhh30101: [
      { delay: 120, dur: 480, amp: 12, freq: 52 }   // Cột năng lượng Họa Long Điểm Tình
    ],
    dhh30201: [
      { delay: 120, dur: 560, amp: 12, freq: 48 }   // Cơn lốc Hải Táng
    ]
  };

  function getStageEl(){
    return document.querySelector('.egret-player') || document.querySelector('canvas');
  }

  function clearShake(){
    activeShakes = [];
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    var el = getStageEl();
    if (el) el.style.transform = '';
  }

  function tickShake(){
    var now = performance.now();
    var el = getStageEl();
    if (!el || !window.__ttgInBattle) { clearShake(); return; }
    var sx = 0, sy = 0, sc = 1, alive = false;
    for (var i = 0; i < activeShakes.length; i++) {
      var sh = activeShakes[i];
      if (now < sh.t0) { alive = true; continue; }
      if (now < sh.t1) {
        alive = true;
        var dt = (now - sh.t0) / 1000;
        var decay = 1 - (now - sh.t0) / Math.max(1, sh.t1 - sh.t0);
        sx += Math.sin(dt * sh.freq * 1.17) * sh.amp * decay;
        sy += Math.cos(dt * sh.freq * 0.93) * sh.amp * 0.72 * decay;
        sc = Math.max(sc, 1 + 0.032 * decay);
      }
    }
    if (!alive) { clearShake(); return; }
    el.style.transform = (sx !== 0 || sy !== 0)
      ? ('translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) scale(' + sc.toFixed(4) + ')')
      : '';
    rafId = requestAnimationFrame(tickShake);
  }

  var lastTrigger = {};
  window.__ttgTriggerFxShake = function(resCode){
    if (!window.__ttgInBattle) return;
    var list = SHAKE_PRESETS[resCode];
    if (!list) return;
    var now = performance.now();
    if (lastTrigger[resCode] && now - lastTrigger[resCode] < 500) return;
    lastTrigger[resCode] = now;
    var spd = getSpeed();
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var d = p.delay / spd, du = Math.max(140, p.dur / spd);
      activeShakes.push({ t0: now + d, t1: now + d + du, amp: p.amp, freq: p.freq });
    }
    if (!rafId) rafId = requestAnimationFrame(tickShake);
  };
  window.__ttgStopOriginCutscene = clearShake;

  // ===== 2. Nút "Bỏ qua hướng dẫn" cho người chơi mới (tự hiện khi GuideManager đang chạy) =====
  var skipBtn = document.getElementById('ttgSkipGuideBtn');
  var skippedLocal = false;

  function isGuideRunning(){
    if (skippedLocal) return false;
    try {
      var k = window.kdyg;
      if (!k || !k.guide || !k.guide.GuideManager || !k.ViewMgr || !k.Panel) return false;
      var gm = k.guide.GuideManager.getInstance();
      if (!gm || gm.isFinished()) return false;
      var openForce = k.ViewMgr.isOpen && k.ViewMgr.isOpen(k.Panel.GuideForcePanel);
      var openView = k.ViewMgr.isOpen && k.ViewMgr.isOpen(k.Panel.GuideViewPanel);
      return !!(openForce || openView || (gm.hasTask && gm.hasTask()));
    } catch(e) { return false; }
  }

  function doSkipGuide(){
    skippedLocal = true;
    if (skipBtn) skipBtn.style.display = 'none';
    try {
      var k = window.kdyg;
      if (k && k.GuideCfg && k.GuideProxyNew) {
        var conds = k.GuideCfg.getConditionsCfg() || {};
        var ids = Object.keys(conds).map(Number).filter(Boolean);
        if (k.guide && k.guide.GuideManager) {
          var gm = k.guide.GuideManager.getInstance();
          if (gm.updateCompleteGuide) gm.updateCompleteGuide(ids);
          gm._isFinished = true;
          gm._curTask = null;
          if (gm.resetGuide) gm.resetGuide();
        }
        if (k.guide && k.guide.Finger && k.guide.Finger.getParent && k.guide.Finger.getParent()) {
          k.guide.Finger.removeParent();
        }
        if (k.ViewMgr && k.Panel) {
          ['GuideForcePanel', 'GuideViewPanel', 'GuideQuitPanel'].forEach(function(pn){
            try { if (k.Panel[pn] && k.ViewMgr.isOpen(k.Panel[pn])) k.ViewMgr.close(k.Panel[pn]); } catch(e){}
          });
        }
        for (var i = 0; i < ids.length; i++) {
          try { k.GuideProxyNew.reqGuideGroupSet(ids[i]); } catch(e){}
        }
      }
    } catch(e){}
    try {
      var tok = window.__TTG_TOKEN || (window.localStorage && localStorage.getItem('ttg_token')) || '';
      fetch('/api/skip_guide', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: tok })
      }).catch(function(){});
    } catch(e){}
  }

  if (skipBtn) {
    skipBtn.onclick = function(ev){ ev.stopPropagation(); doSkipGuide(); };
    setInterval(function(){
      skipBtn.style.display = isGuideRunning() ? 'flex' : 'none';
    }, 350);
  }
  window.__ttgSkipGuide = doSkipGuide;
})();
</script>`;

function injectIntoIndexHtml(html) {
  const out = String(html);
  if (out.includes('ttgSkipGuideBtn')) return out;
  return out.includes('</body>') ? out.replace('</body>', ORIGIN_FX_AND_GUIDE_SNIPPET + '\n</body>') : (out + ORIGIN_FX_AND_GUIDE_SNIPPET);
}

module.exports = { injectIntoIndexHtml };
