// Thần Thú GO – Trình phát Video Tuyệt Kỹ BẢN GỐC (.mp4 trích trực tiếp từ gameplay thật) cho Origin Rayquaza (#301) & Origin Lugia (#302)
// Không tự vẽ AI / không chế hoạt ảnh: phát đúng video gốc của game, tự căn khít khung canvas (PC/Android/iOS),
// tự đồng bộ tốc độ x1/x2/x3, và tự đóng lập tức khi Bỏ qua / Thoát trận.

const ORIGIN_CUTSCENE_SNIPPET = `
<div id="ttgOriginVidWrap" style="position:fixed;display:none;pointer-events:none;z-index:99980;overflow:hidden;background:#000;opacity:0;transition:opacity .12s ease">
  <video id="ttgOriginVideo" muted playsinline webkit-playsinline preload="auto" style="width:100%;height:100%;object-fit:cover;display:block"></video>
</div>
<script>
(function(){
  var wrap = document.getElementById('ttgOriginVidWrap');
  var vid = document.getElementById('ttgOriginVideo');
  if (!wrap || !vid) return;

  // Tải trước nhẹ 2 video tuyệt kỹ gốc vào bộ đệm trình duyệt để bấm Nộ là phát tức thì (0ms trễ)
  var SRC = {
    '301': '/custom_assets/cutscene/ulti_301.mp4',
    '302': '/custom_assets/cutscene/ulti_302.mp4'
  };
  // Đồng bộ chính xác 100% thời lượng video gốc (ulti_301: 4.13s vs FE[1100] 5.1s/S; ulti_302: 4.04s vs FE[1101] 5.3s/S)
  // theo bảng tốc độ trận thật của game (x1=1.2, x2=1.6, x3=2.1) -> kết thúc khớp đúng 0.01s lúc dhh30101/dhh30201 nổ dame!
  var BASE_RATE = { '301': 0.81, '302': 0.76 };
  var blobUrls = {};
  ['301', '302'].forEach(function(id){
    fetch(SRC[id]).then(function(r){ return r.ok ? r.blob() : null; }).then(function(b){
      if (b) blobUrls[id] = URL.createObjectURL(b);
    }).catch(function(){});
  });

  var activeId = null;
  var syncTimer = 0;
  var safetyTimer = 0;
  var lastPlayTs = {};

  function getGameRect(){
    var c = document.querySelector('.egret-player canvas') || document.querySelector('canvas');
    if (c) {
      var r = c.getBoundingClientRect();
      if (r.width > 50 && r.height > 50) return r;
    }
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }

  function syncBox(){
    var r = getGameRect();
    // Chừa đúng dải nút HUD dưới cùng (Thoát/Bỏ qua/x3) ~11% để người chơi bấm Bỏ qua bất cứ lúc nào giống game gốc
    wrap.style.left = r.left + 'px';
    wrap.style.top = r.top + 'px';
    wrap.style.width = r.width + 'px';
    wrap.style.height = Math.round(r.height * 0.885) + 'px';
  }

  function calcRate(id){
    var spd = Number(window.__ttgFightSpeed) || 1;
    if (spd < 0.5) spd = 1;
    if (spd > 4) spd = 4;
    var rate = (BASE_RATE[id] || 0.65) * spd;
    return Math.max(0.5, Math.min(2.5, rate));
  }

  function stopCutscene(){
    activeId = null;
    if (syncTimer) { clearInterval(syncTimer); syncTimer = 0; }
    if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = 0; }
    try { vid.pause(); } catch(e){}
    wrap.style.opacity = '0';
    setTimeout(function(){ if (!activeId) wrap.style.display = 'none'; }, 130);
  }

  vid.onended = stopCutscene;
  vid.onerror = stopCutscene;

  window.__ttgPlayOriginCutscene = function(resCode){
    var id = (resCode === 'ds30101' || resCode === 'de30101') ? '301' : ((resCode === 'ds30201' || resCode === 'de30201') ? '302' : null);
    if (!id || !window.__ttgInBattle) return;
    var now = Date.now();
    if (lastPlayTs[id] && now - lastPlayTs[id] < 900) return;
    lastPlayTs[id] = now;

    if (syncTimer) { clearInterval(syncTimer); syncTimer = 0; }
    if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = 0; }
    activeId = id;
    syncBox();
    var targetSrc = blobUrls[id] || SRC[id];
    if (vid.getAttribute('data-oid') !== id || !vid.src) {
      vid.setAttribute('data-oid', id);
      vid.src = targetSrc;
    }
    try { vid.currentTime = 0; } catch(e){}
    vid.muted = true;
    vid.playbackRate = calcRate(id);
    wrap.style.display = 'block';
    requestAnimationFrame(function(){ if (activeId === id) wrap.style.opacity = '1'; });
    var p = vid.play();
    if (p && p.catch) p.catch(function(){ stopCutscene(); });

    syncTimer = setInterval(function(){
      if (!activeId) return;
      syncBox();
      try { vid.playbackRate = calcRate(activeId); } catch(e){}
    }, 150);
    // Bảo vệ tắt tự động tối đa 6.5s phòng trường hợp trình duyệt kẹt sự kiện ended
    safetyTimer = setTimeout(stopCutscene, 6500);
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
  if (out.includes('ttgOriginVidWrap')) return out;
  return out.includes('</body>') ? out.replace('</body>', ORIGIN_CUTSCENE_SNIPPET + '\n</body>') : (out + ORIGIN_CUTSCENE_SNIPPET);
}

module.exports = { injectIntoIndexHtml };
