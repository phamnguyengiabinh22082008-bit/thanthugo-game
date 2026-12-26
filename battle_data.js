// Thần Thú GO – A4: GOM battleData của mọi nguồn (quả, ngọc, tiềm lực, thần khí, vòng tay, trang bị...) thành kho hiệu ứng cho trận.
// Hỗ trợ createInstance() + setActive() để nhiều người chơi chạy độc lập tuyệt đối không trộn hiệu ứng của nhau.
const TYPE_OF = { orb: 'orb_suit', potential: 'potential', berry: 'berry_passive' };
const off = (process.env.TTG_BOFF || '').split(',').map(x => x.trim()).filter(Boolean);

let ACTIVE_INST = null;
let INSTALLED_B = null;

function createInstance() {
  const SRC = {};
  const warned = {};
  let boundCtx = null;

  function add(name, fn) { SRC[name] = fn; }
  function collect(h) {
    const out = []; if (!h) return out;
    Object.keys(SRC).forEach(n => {
      if (off.includes(n)) return;
      let l = [];
      try { l = SRC[n](h) || []; }
      catch (e) { if (!warned[n]) { warned[n] = 1; console.log('A4: nguồn', n, 'lỗi:', e.message); } }
      l.forEach(x => out.push(Object.assign({ type: TYPE_OF[n] || n }, x, { src: n, hero_uid: h.uid })));
    });
    return out;
  }
  function fxFor(m, camp) {
    if (camp !== 1 || !boundCtx) return [];
    const l = boundCtx.lineup().find(x => x.pos === m.pos);
    const h = l && boundCtx.heroOf(l.uid);
    return h ? collect(h) : [];
  }
  function install(B, ctx) {
    boundCtx = ctx;
    if (!ACTIVE_INST) ACTIVE_INST = inst;
    if (INSTALLED_B !== B) {
      INSTALLED_B = B;
      B.registerFx('a4', (m, camp) => ACTIVE_INST ? ACTIVE_INST.fxFor(m, camp) : []);
    }
  }
  const dump = (lineup, heroOf) => lineup.map(l => ({ uid: l.uid, pos: l.pos, fx: collect(heroOf(l.uid)) }));
  const names = () => Object.keys(SRC);
  const inst = { add, collect, install, dump, names, fxFor, createInstance, setActive };
  return inst;
}

function setActive(inst) {
  if (inst) ACTIVE_INST = inst;
}

const DEF = createInstance();
ACTIVE_INST = DEF;
module.exports = DEF;
