// Thần Thú GO – B6b: kỹ năng BỊ ĐỘNG của quả (berry) ghi thành DỮ LIỆU cho trận (D2b dùng). Số lấy từ skill_passivity_json (config), sinh bởi gen_passive.py -> berry_passive.json.
// Mỗi quả theo sao: trigger {type: always|round_from|round_every|hp_below|on_death, ...} + effect {type: stat|stat_stack|hot|heal_allies|dodge_buff|lifesteal_open|thorns|shield_allies|heal_self|dispel_immune|dispel_atk_buff|crit_buff, ...}.
// Quy ước đơn vị: pct* là phần trăm (5 = 5%); crit/critInt trong crit_buff là % (50 = +50% = 5000 theo thang x100 của chỉ số).
// battleData(berry) trả [{type:'berry_passive', berryId, star, skill_id, name, desc, trigger, effect}] + quả thường (70001-70003) trả {type:'stat'} (cộng cố định trong trận, D1a dùng luôn).
const PD = require('./berry_passive.json').berry;
const levelOf = (id, star) => { const L = (PD[id] || {}).levels; if (!L) return null; const ks = Object.keys(L).map(Number).sort((a, b) => a - b); let k = ks[0]; ks.forEach(x => { if (x <= star) k = x; }); return L[k]; };
function fxOfBerry(id, star, heroUid) {
  const lv = levelOf(id, star); if (!lv) return [];
  if (lv.effect.type === 'stat') return [{ type: 'stat', stat: lv.effect.stat, value: lv.effect.value, berryId: id, star, skill_id: lv.skill_id, name: lv.name, desc: lv.desc, hero_uid: heroUid }];
  return [{ type: 'berry_passive', berryId: id, star, skill_id: lv.skill_id, name: lv.name, desc: lv.desc, trigger: lv.trigger, effect: lv.effect, hero_uid: heroUid }];
}
module.exports = { fxOfBerry, levelOf, PD };
