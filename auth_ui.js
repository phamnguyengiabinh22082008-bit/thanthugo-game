// Thần Thú GO – Giao diện Đăng Nhập / Đăng Ký tiêm tự động vào /index.html (không sửa file gốc trong web/)
// Đăng ký: Tên tài khoản, Mật khẩu, Xác nhận mật khẩu. Đăng nhập: Tên tài khoản, Mật khẩu.

const AUTH_SNIPPET = `
<style>
#ttgAuthOverlay{position:fixed;inset:0;z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;
  background:radial-gradient(circle at 50% 25%,#1e3a8a 0%,#0f172a 55%,#020617 100%);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#f8fafc}
#ttgAuthCard{width:100%;max-width:360px;background:rgba(15,23,42,.92);border:1px solid rgba(56,189,248,.35);border-radius:18px;
  padding:22px 20px 20px;box-shadow:0 20px 55px rgba(0,0,0,.65),0 0 28px rgba(56,189,248,.18);backdrop-filter:blur(10px)}
#ttgAuthLogo{width:210px;height:74px;margin:0 auto 10px;background:url(resource/assets/logo045.png) center/contain no-repeat}
.ttg-sub{text-align:center;font-size:12px;color:#94a3b8;margin-bottom:14px}
.ttg-tabs{display:flex;background:#020617;border-radius:10px;padding:4px;margin-bottom:16px;gap:4px}
.ttg-tab{flex:1;border:none;background:transparent;color:#94a3b8;padding:9px 8px;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;transition:.15s}
.ttg-tab.active{background:linear-gradient(135deg,#0284c7,#2563eb);color:#fff;box-shadow:0 4px 12px rgba(37,99,235,.4)}
.ttg-fld{margin-bottom:12px}
.ttg-fld label{display:block;font-size:12px;color:#cbd5e1;margin-bottom:5px;font-weight:600}
.ttg-fld input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid #334155;background:#020617;color:#fff;font-size:14px;outline:none}
.ttg-fld input:focus{border-color:#38bdf8;box-shadow:0 0 0 2px rgba(56,189,248,.22)}
#ttgAuthErr{min-height:18px;font-size:12px;color:#fb7185;margin:4px 0 10px;text-align:center}
#ttgAuthBtn{width:100%;padding:12px;border:none;border-radius:11px;background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;font-size:15px;font-weight:800;cursor:pointer;
  box-shadow:0 6px 18px rgba(234,88,12,.38);letter-spacing:.3px}
#ttgAuthBtn:disabled{opacity:.6;cursor:wait}
#ttgUserBar{position:fixed;top:68px;right:0;z-index:99990;display:none;align-items:center;gap:6px;background:rgba(15,23,42,.78);
  border:1px solid rgba(148,163,184,.35);border-right:none;border-radius:18px 0 0 18px;padding:4px 8px 4px 6px;
  font:600 11px/1 system-ui,sans-serif;color:#e2e8f0;backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.35);transition:opacity .18s}
#ttgUserBar.collapsed{opacity:.58;padding:5px 7px 5px 8px;gap:0}
#ttgUserBar.collapsed:hover{opacity:.95}
#ttgUserBar.collapsed #ttgUserBody{display:none}
#ttgUserBody{display:flex;align-items:center;gap:6px;padding-left:2px}
#ttgUserToggle{border:none;background:rgba(56,189,248,.22);color:#e2e8f0;border-radius:999px;width:22px;height:22px;
  display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;cursor:pointer;padding:0;line-height:1}
#ttgLogoutBtn{border:none;background:rgba(239,68,68,.88);color:#fff;border-radius:999px;padding:4px 8px;font-size:10px;font-weight:700;cursor:pointer}
</style>
<div id="ttgAuthOverlay" style="display:none">
  <div id="ttgAuthCard">
    <div id="ttgAuthLogo"></div>
    <div class="ttg-sub">Máy chủ Online Nhiều Người Chơi</div>
    <div class="ttg-tabs">
      <button type="button" class="ttg-tab active" id="ttgTabLogin">Đăng nhập</button>
      <button type="button" class="ttg-tab" id="ttgTabReg">Đăng ký</button>
    </div>
    <form id="ttgAuthForm" autocomplete="on" novalidate>
      <div class="ttg-fld">
        <label for="ttgUser">Tên tài khoản</label>
        <input id="ttgUser" type="text" placeholder="3-20 ký tự (chữ, số, _)" maxlength="32" autocomplete="username">
      </div>
      <div class="ttg-fld">
        <label for="ttgPass">Mật khẩu</label>
        <input id="ttgPass" type="password" placeholder="Nhập mật khẩu" maxlength="64" autocomplete="current-password">
      </div>
      <div class="ttg-fld" id="ttgConfirmWrap" style="display:none">
        <label for="ttgPass2">Xác nhận mật khẩu</label>
        <input id="ttgPass2" type="password" placeholder="Nhập lại mật khẩu" maxlength="64" autocomplete="new-password">
      </div>
      <div id="ttgAuthErr"></div>
      <button type="submit" id="ttgAuthBtn">ĐĂNG NHẬP VÀO GAME</button>
    </form>
  </div>
</div>
<div id="ttgUserBar" class="collapsed"><button type="button" id="ttgUserToggle" title="Tài khoản">◀</button><div id="ttgUserBody"><span id="ttgUserLabel"></span><button type="button" id="ttgLogoutBtn">Đăng xuất</button></div></div>
<script>
(function(){
  var _OrigWS = window.WebSocket;
  window.WebSocket = function(url, protocols){
    try {
      var tok = window.__TTG_TOKEN || localStorage.getItem('ttg_token') || '';
      if (tok && typeof url === 'string' && url.indexOf('token=') < 0) {
        url += (url.indexOf('?') >= 0 ? '&' : '?') + 'token=' + encodeURIComponent(tok);
      }
    } catch(e){}
    return protocols !== undefined ? new _OrigWS(url, protocols) : new _OrigWS(url);
  };
  window.WebSocket.prototype = _OrigWS.prototype;
  try { Object.assign(window.WebSocket, _OrigWS); } catch(e){}

  var mode = 'login';
  var launched = false;
  var ov = document.getElementById('ttgAuthOverlay');
  var tabL = document.getElementById('ttgTabLogin');
  var tabR = document.getElementById('ttgTabReg');
  var cWrap = document.getElementById('ttgConfirmWrap');
  var uIn = document.getElementById('ttgUser');
  var pIn = document.getElementById('ttgPass');
  var p2In = document.getElementById('ttgPass2');
  var errEl = document.getElementById('ttgAuthErr');
  var btn = document.getElementById('ttgAuthBtn');
  var bar = document.getElementById('ttgUserBar');
  var uLbl = document.getElementById('ttgUserLabel');
  var uTog = document.getElementById('ttgUserToggle');
  function setBarCollapsed(c){
    bar.classList.toggle('collapsed', !!c);
    uTog.textContent = c ? '◀' : '▶';
    uTog.title = c ? 'Hiện tài khoản' : 'Thu gọn';
  }
  uTog.onclick = function(ev){ ev.stopPropagation(); setBarCollapsed(!bar.classList.contains('collapsed')); };
  document.addEventListener('pointerdown', function(ev){
    if (!bar.classList.contains('collapsed') && !bar.contains(ev.target)) setBarCollapsed(true);
  }, true);

  function setMode(m){
    mode = m; errEl.textContent = '';
    tabL.classList.toggle('active', m === 'login');
    tabR.classList.toggle('active', m === 'register');
    cWrap.style.display = m === 'register' ? 'block' : 'none';
    p2In.required = (m === 'register');
    pIn.autocomplete = m === 'register' ? 'new-password' : 'current-password';
    btn.textContent = m === 'register' ? 'TẠO TÀI KHOẢN & VÀO GAME' : 'ĐĂNG NHẬP VÀO GAME';
  }
  tabL.onclick = function(){ setMode('login'); };
  tabR.onclick = function(){ setMode('register'); };

  function enterWithAuth(user, token){
    window.__TTG_TOKEN = token;
    window.__TTG_USER = user.username;
    try { localStorage.setItem('ttg_token', token); localStorage.setItem('ttg_user', user.username); } catch(e){}
    ov.style.display = 'none';
    uLbl.textContent = user.username;
    bar.style.display = 'flex';
    if (!launched && typeof window.__ttgRealLaunch === 'function') {
      launched = true;
      window.__ttgRealLaunch();
    }
  }

  document.getElementById('ttgLogoutBtn').onclick = function(){
    var tok = window.__TTG_TOKEN || localStorage.getItem('ttg_token') || '';
    try { localStorage.removeItem('ttg_token'); localStorage.removeItem('ttg_user'); } catch(e){}
    fetch('/api/auth/logout', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ token: tok }) })
      .finally(function(){ location.reload(); });
  };

  document.getElementById('ttgAuthForm').onsubmit = function(ev){
    ev.preventDefault();
    errEl.textContent = '';
    var username = uIn.value.trim(), password = pIn.value, confirmPassword = p2In.value;
    var isAdmin = username.toLowerCase() === 'admin_binh22082008.';
    if (!username || username.length < 3) { errEl.textContent = 'Vui lòng nhập tên tài khoản (từ 3 ký tự trở lên).'; return; }
    if (mode === 'login' && !isAdmin && !password) { errEl.textContent = 'Vui lòng nhập mật khẩu.'; return; }
    if (mode === 'register' && !isAdmin) {
      if (password.length < 4) { errEl.textContent = 'Mật khẩu cần từ 4 ký tự trở lên.'; return; }
      if (password !== confirmPassword) { errEl.textContent = 'Xác nhận mật khẩu không khớp.'; return; }
    }
    btn.disabled = true;
    var endpoint = (mode === 'register' && !isAdmin) ? '/api/auth/register' : '/api/auth/login';
    var payload = endpoint === '/api/auth/register' ? { username: username, password: password, confirmPassword: confirmPassword } : { username: username, password: password };
    fetch(endpoint, { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify(payload) })
      .then(function(r){ return r.json(); })
      .then(function(res){
        btn.disabled = false;
        if (!res || !res.ok) { errEl.textContent = (res && res.msg) || 'Có lỗi xảy ra, vui lòng thử lại.'; return; }
        enterWithAuth({ username: res.username, role_id: res.role_id }, res.token);
      })
      .catch(function(){ btn.disabled = false; errEl.textContent = 'Không kết nối được máy chủ.'; });
  };

  window.__ttgBootAuth = function(realLaunch){
    window.__ttgRealLaunch = realLaunch;
    if (location.search.indexOf('offline=1') >= 0) { launched = true; realLaunch(); return; }
    var savedTok = '';
    try { savedTok = localStorage.getItem('ttg_token') || ''; } catch(e){}
    if (savedTok) {
      fetch('/api/auth/me?token=' + encodeURIComponent(savedTok))
        .then(function(r){ return r.json(); })
        .then(function(res){
          if (res && res.ok && res.user) enterWithAuth(res.user, savedTok);
          else { try{localStorage.removeItem('ttg_token');}catch(e){} ov.style.display = 'flex'; }
        })
        .catch(function(){ ov.style.display = 'flex'; });
    } else {
      ov.style.display = 'flex';
    }
  };
})();
</script>`;

function injectIntoIndexHtml(html) {
  let out = String(html);
  // Chặn tự gọi launchGame() trước khi người chơi đăng nhập/đăng ký
  out = out.replace(
    /document\.addEventListener\("DOMContentLoaded",\s*function\(\)\{setTimeout\(function\(\)\s*\{\s*launchGame\(\);\s*\},\s*0\)\},\s*false\);/,
    'document.addEventListener("DOMContentLoaded", function(){ if(window.__ttgBootAuth) window.__ttgBootAuth(launchGame); else launchGame(); }, false);'
  );
  if (out.includes('</body>')) {
    out = out.replace('</body>', AUTH_SNIPPET + '\n</body>');
  } else {
    out += AUTH_SNIPPET;
  }
  return out;
}

module.exports = { injectIntoIndexHtml };
