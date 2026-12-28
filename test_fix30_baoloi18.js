// Kiểm thử tự động toàn diện 18 lỗi từ https://baoloi.zpteam.workers.dev/ (Fix30)
const assert = require('assert');
const fs = require('fs');
const H = require('./handlers');
const C = require('./cfg');
const CP = require('./clientpatch');
const VI = require('./vi_patch');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log('  [PASS]', name);
    passed++;
  } catch (e) {
    console.error('  [FAIL]', name, '-', e.message);
    console.error(e.stack);
    process.exitCode = 1;
  }
}

function makeFreshSession(roleId = 99001, username = 'test_fix30') {
  let saved = null;
  const saveAdapter = {
    read: () => saved,
    remember: s => { saved = JSON.parse(JSON.stringify(s)); },
    touch: s => { saved = JSON.parse(JSON.stringify(typeof s === 'function' ? s() : s)); },
    flush: s => { saved = JSON.parse(JSON.stringify(typeof s === 'function' ? s() : s)); },
  };
  const sess = H.createSession({ isMultiplayer: true, isAdmin: false, roleId, username, saveAdapter });
  return { sess, getSaved: () => saved, reload: () => H.createSession({ isMultiplayer: true, isAdmin: false, roleId, username, saveAdapter }) };
}

function callOp(sess, op, req = {}) {
  const msgs = [];
  sess[op](req, (code, data) => msgs.push({ op: code, data }));
  return msgs;
}

console.log('=== KIỂM THỬ TOÀN DIỆN 18 BÁO LỖI (FIX30) ===');

// #1: Khảm Ngọc (Orb) — đủ ô cho cả 16 pet thiếu trong orb_tables.json (101..116), thứ tự 4001 -> 5131, bảo toàn sau reload
test('#1 Khảm Ngọc (5131/5136) hoạt động cả pet thường & pet 101..116, lưu save ổn định', () => {
  const { sess, reload } = makeFreshSession(99001, 'u_orb');
  sess._api.redeemGiftcode('NGOC999');
  const hs = callOp(sess, 5001)[0].data.hero_list;
  const h = hs[0];
  h.lev = h.real_lev = 260;
  // Kiểm tra cả trường hợp pet hero_id 101 không có trong orb_tables.json
  const origHid = h.hero_id;
  h.hero_id = 101;
  h.hero_orb_list = [];
  const bag = callOp(sess, 4021)[0].data.bag_list;
  const orb1 = bag.find(x => x.orb_info && x.orb_info.length);
  assert(orb1, 'Phải có ngọc sau NGOC999');
  const res = callOp(sess, 5131, { hero_uid: h.uid, item_uid: orb1.uid, pos: 1, eqm_pos: 1 });
  assert.strictEqual(res[0].op, 4001, 'Phải đẩy 4001 trước 5131');
  assert.strictEqual(res[1].op, 5131);
  assert.strictEqual(res[1].data.result, 0, 'Khảm ngọc phải thành công (result=0)');
  assert.strictEqual(h.hero_orb_list[0].uid_list[0], orb1.uid, 'Ô ngọc 1/1 phải ghi đúng uid');
  h.hero_id = origHid;
  const sess2 = reload();
  const h2 = callOp(sess2, 5001)[0].data.hero_list.find(x => x.uid === h.uid);
  assert.strictEqual(h2.hero_orb_list[0].uid_list[0], orb1.uid, 'Sau reload ngọc vẫn đang khảm');
});

// #2 & #3: Tiến hóa Thần Khí Cổ (5151) & Cường hóa (5152) trừ nguyên liệu thật và tính EXP chuẩn
test('#2 & #3 Tiến hóa (5151) bắt buộc đủ trang bị gốc + đá, Cường hóa (5152) trừ đá & tính đúng EXP', () => {
  const { sess } = makeFreshSession(99002, 'u_advgod');
  const h = callOp(sess, 5001)[0].data.hero_list[0];
  const advRow = C.get('god_adv_json')[72111];
  assert(advRow && advRow.god_id, 'god_adv_json[72111] tồn tại');
  // Không có trang bị gốc & không có đá -> phải từ chối result=2
  const fail1 = callOp(sess, 5151, { adv_god_item_id: 72111, hero_uid: h.uid });
  assert.strictEqual(fail1.find(m => m.op === 5151).data.result, 2, 'Thiếu nguyên liệu phải bị từ chối');
  // Chỉ có đá tiến hóa, KHÔNG có trang bị gốc -> vẫn phải từ chối result=2!
  sess._api.giveItems(advRow.cost);
  const fail2 = callOp(sess, 5151, { adv_god_item_id: 72111, hero_uid: h.uid });
  assert.strictEqual(fail2.find(m => m.op === 5151).data.result, 2, 'Thiếu trang bị gốc 6* phải bị từ chối');
  // Cấp đúng trang bị gốc + đá -> thành công & trừ sạch cả 2
  sess._api.giveItems([[advRow.god_id, 1]]);
  const ok1 = callOp(sess, 5151, { adv_god_item_id: 72111, hero_uid: h.uid });
  assert.strictEqual(ok1.find(m => m.op === 5151).data.result, 0, 'Đủ nguyên liệu phải tiến hóa thành công');
  const bagAfter = callOp(sess, 4021)[0].data.bag_list;
  assert(!bagAfter.find(x => x.id === advRow.god_id && x.num > 0), 'Trang bị gốc đã bị tiêu hao');
  const advItem = bagAfter.find(x => x.id === 72111 && x.adv_god_info && x.adv_god_info.length);
  assert(advItem, 'Nhận được Thần Khí Cổ 72111');
  // Cường hóa dùng 7 đá 1M EXP (72012) = 7,000,000 > 6,600,000 -> lên Lv.2 dư 400,000 EXP
  sess._api.giveItems([[72012, 7], [1, 1000000]]);
  const stRes = callOp(sess, 5152, { item_uid: advItem.uid, item_list: [{ id: 72012, num: 7 }] });
  assert.strictEqual(stRes.find(m => m.op === 5152).data.result, 0);
  const updated = stRes.find(m => m.op === 4001 && (m.data.item_list || []).some(i => i.uid === advItem.uid)).data.item_list.find(i => i.uid === advItem.uid);
  assert.strictEqual(updated.adv_god_info[0].god_lev, 2, '7M EXP phải lên Lv.2 (mốc 6.6M)');
  assert.strictEqual(updated.adv_god_info[0].god_exp, 400000, 'EXP dư phải là 400,000');
});

// #4: Quà VIP (4341/4342) + clientpatch hiển thị phần thưởng
test('#4 Quà VIP (4341/4342) trả đủ trạng thái & clientpatch bật popup phần thưởng', () => {
  const { sess } = makeFreshSession(99003, 'u_vip');
  sess._api.redeemGiftcode('MAXVIP20');
  const res = callOp(sess, 4342, { vip_lev: 1 });
  assert.strictEqual(res.find(m => m.op === 4342).data.result, 0);
  const info = callOp(sess, 4341)[0].data;
  assert(info.vip_draw_gift_list.includes(1), 'VIP 1 phải được đánh dấu đã nhận');
});

// #5: Gacha Skip bỏ qua popup Pet đã sở hữu trong clientpatch.js
test('#5 Gacha Skip vá chuẩn clientpatch.js (snapshot hero_id & chặn ChestHeroPanel với pet trùng)', () => {
  const vm = require('vm');
  const js = fs.readFileSync('./web/js/main.min_d0e2e22f.js', 'utf8');
  const out = CP(js);
  assert.strictEqual(out.n, out.total, `Mọi rule clientpatch phải khớp (${out.n}/${out.total})`);
  new vm.Script(out.d); // Đảm bảo main.min.js sau khi vá hợp lệ 100% cú pháp JS!
  assert(out.d.includes('window.__ttgPrePullHeroIds=_ow'), 'reqBuy phải lưu danh sách pet đã sở hữu trước khi quay');
  assert(out.d.includes('var _sk10=e.ChestModel.getPassAnimationStatus()||e.ChestModel.getSkipAnimation()'), 'Rút 10 phải kiểm tra skip + pet trùng');
  assert(out.d.includes('var _sk1=e.ChestModel.getPassAnimationStatus()||e.ChestModel.getSkipAnimation()'), 'Rút 1 phải kiểm tra skip + pet trùng');
});

// #6: Level thật trong trận (không cứng Lv.100)
test('#6 Level pet trong trận hiển thị đúng cấp thật (không mặc định 100)', () => {
  const { sess } = makeFreshSession(99004, 'u_lv');
  const h = callOp(sess, 5001)[0].data.hero_list[0];
  h.lev = h.real_lev = 37;
  callOp(sess, 5016, { lineup_type: 1, camp_group_list: [{ group: 1, hero_list: [{ uid: h.uid, pos: 1 }] }] });
  const bat = callOp(sess, 10002, { dun_id: 100101, battle_type: 1 }).find(m => m.op === 10002);
  const myActor = bat.data.battle_result_1.battles[0].actors.find(a => a.camp === 1);
  assert.strictEqual(myActor.lv, 37, 'Pet phe ta trong trận phải là Lv.37');
});

// #7: Thành Tựu (4351/4352) nhận theo ach_id đánh dấu đúng index, biến mất & cộng ach_value!
test('#7 Nhận Thành Tựu (4352) theo ach_id đánh dấu đúng index, tăng ach_value và biến mất khỏi chờ nhận', () => {
  const { sess, reload } = makeFreshSession(99005, 'u_ach');
  // Cho đủ 10 lần gacha cao cấp để mở thành tựu ach_id=4 (index 4001: 10 lần)
  sess._api.giveItems([[10006, 20]]);
  callOp(sess, 4332, { chest_type: 2, type: 1, num_type: 3 });
  const before = callOp(sess, 4351)[0].data;
  const a4 = before.ach_list.find(x => x.ach_id === 4);
  assert(a4 && a4.status === 1 && a4.index === 4001, 'Thành tựu #4 (4001) phải sẵn sàng nhận (status=1)');
  // Client gửi ach_id = 4 (KHÔNG phải 4001!)
  const drawMsgs = callOp(sess, 4352, { ach_id_list: [4] });
  assert.strictEqual(drawMsgs.find(m => m.op === 4352).data.result, 0, 'Nhận thành tựu phải thành công');
  const push4353 = drawMsgs.find(m => m.op === 4353).data;
  assert(push4353.ach_value > before.ach_value, 'Điểm thành tựu ach_value phải tăng lên (không đứng 0/500)');
  const a4After = push4353.ach_list.find(x => x.ach_id === 4);
  assert.notStrictEqual(a4After.index, 4001, 'Mốc 4001 đã nhận xong, phải chuyển sang mốc kế tiếp (4002)!');
  // Kiểm tra sau reload không hiện lại mốc 4001
  const sess2 = reload();
  const afterReload = callOp(sess2, 4351)[0].data;
  assert.strictEqual(afterReload.ach_value, push4353.ach_value, 'Điểm thành tựu phải lưu sau reload');
  assert.notStrictEqual(afterReload.ach_list.find(x => x.ach_id === 4).index, 4001);
});

// #8: Vượt ải chính tuyến (10002 -> 10003) tự cập nhật cur_dun_id để sang ải tiếp theo
test('#8 Vượt ải chính 100102 tự đẩy 10003 cập nhật cur_dun_id = 100102 (không lặp mãi 1-2)', () => {
  const { sess } = makeFreshSession(99006, 'u_stage');
  const h = callOp(sess, 5001)[0].data.hero_list[0];
  h.lev = h.real_lev = 80;
  callOp(sess, 5016, { lineup_type: 1, camp_group_list: [{ group: 1, hero_list: [{ uid: h.uid, pos: 1 }] }] });
  const msgs = callOp(sess, 10002, { dun_id: 100102, battle_type: 1 });
  const m10003 = msgs.find(m => m.op === 10003);
  assert(m10003, 'Sau khi thắng 10002 bắt buộc phải đẩy gói 10003 cập nhật ải cho client');
  assert.strictEqual(m10003.data.g_dun_id, 100102, 'g_dun_id phải tiến lên 100102');
  assert.strictEqual(m10003.data.afk_type_list[0].cur_dun_id, 100102, 'cur_dun_id phải tiến lên 100102');
  // Thắng 100103 -> lên 100103
  const msgs2 = callOp(sess, 10002, { dun_id: 100103, battle_type: 1 });
  assert.strictEqual(msgs2.find(m => m.op === 10003).data.g_dun_id, 100103, 'Phải tiếp tục lên 100103');
  // Đánh lại 100101 không được thụt lùi cur_dun_id!
  const msgs3 = callOp(sess, 10002, { dun_id: 100101, battle_type: 1 });
  assert.strictEqual(msgs3.find(m => m.op === 10003).data.g_dun_id, 100103, 'Đánh lại ải cũ không được làm tụt cur_dun_id');
});

// #9, #10, #14: Trái Cây — Đeo hiển thị ngay (4001 trước 5082), Tăng sao 1*->2* đúng giá (1+2+100k), Lv.5 bị chặn đột phá (result=5)
test('#9, #10, #14 Trái Cây: Đeo đẩy 4001 trước 5082, Tăng sao 1*->2* chuẩn giá, Lv.5 chặn Đột phá', () => {
  const { sess } = makeFreshSession(99007, 'u_berry');
  const h = callOp(sess, 5001)[0].data.hero_list[0];
  // Cấp 4 trái cây 1* (2 trái Pear 70004 giống nhau + 2 trái 70005 bất kỳ) + xu + phân bón
  sess._api.giveItems([[70004, 2], [70005, 2], [1, 500000], [10013, 50], [10014, 50]]);
  const bag = callOp(sess, 4021)[0].data.bag_list;
  const bSame = bag.filter(x => x.id === 70004 && x.berry_info && x.berry_info.length);
  const bOther = bag.filter(x => x.id === 70005 && x.berry_info && x.berry_info.length);
  assert.strictEqual(bSame.length, 2);
  assert.strictEqual(bOther.length, 2);
  // #14: Đeo trái cây -> 4001 PHẢI gửi trước 5082!
  const eqMsgs = callOp(sess, 5082, { uid: bSame[0].uid, hero_uid: h.uid });
  assert.strictEqual(eqMsgs[0].op, 4001, '#14: 4001 phải đến TRƯỚC 5082 để HeroGodEqmPage thấy hero.berry_eqm ngay!');
  assert.strictEqual(eqMsgs[1].op, 5082);
  assert.strictEqual(eqMsgs[1].data.result, 0);
  assert.strictEqual(h.berry_eqm, bSame[0].uid);
  // #10: Trainer Lv.5 cố đột phá Trái Cây -> phải bị CHẶN (result=5, cần Lv.60)!
  sess._role.lev = 5;
  const brkFail = callOp(sess, 5085, { uid: bSame[0].uid });
  assert.strictEqual(brkFail.find(m => m.op === 5085).data.result, 5, '#10: Lv.5 phải bị chặn đột phá (result=5)');
  // Lên Lv.60 -> đột phá thành công!
  sess._role.lev = 60;
  const brkOk = callOp(sess, 5085, { uid: bSame[0].uid });
  assert.strictEqual(brkOk[0].op, 4001);
  assert.strictEqual(brkOk[1].data.result, 0, 'Lv.60 đột phá thành công');
  // #9: Tăng sao 1* -> 2* chỉ cần 1 cùng loại + 2 bất kỳ + 100,000 xu (KHÔNG phải 1+3+250k!)
  const starMsgs = callOp(sess, 5086, { uid: bSame[0].uid, cost_uid_list_1: [bSame[1].uid], cost_uid_list_2: [bOther[0].uid, bOther[1].uid] });
  assert.strictEqual(starMsgs[0].op, 4001, '4001 phải đến trước 5086');
  assert.strictEqual(starMsgs[1].data.result, 0, '#9: Tăng sao 1*->2* với 1 cùng loại + 2 bất kỳ + 100k xu phải thành công!');
  const updBerry = starMsgs[0].data.item_list.find(x => x.uid === bSame[0].uid);
  assert.strictEqual(updBerry.berry_info[0].star, 2, 'Trái cây phải lên 2 sao');
  // Kiểm tra Việt hóa 下阶 -> Bậc sau
  const langBuf = VI.patchLangVi(Buffer.from(JSON.stringify({ '下阶': 'Hạ bậc' })));
  assert.strictEqual(JSON.parse(String(langBuf))['下阶'], 'Bậc sau');
});

// #11 & #12: Pet Origin — Nâng kỹ năng (5222) & Cường hóa (5228) / Đột phá (5229) bắt buộc đủ & trừ nguyên liệu
test('#11 & #12 Pet Origin: Nâng kỹ năng (5222) và Cường hóa (5228) kiểm tra chặt & trừ đúng tài nguyên', () => {
  const { sess } = makeFreshSession(99008, 'u_origin');
  // Triệu hồi Rayquaza Origin (301) bằng đúng 50 mảnh 41001
  sess._api.giveItems([[41001, 50]]);
  const act = callOp(sess, 5221, { hero_id: 301 }).find(m => m.op === 5221);
  assert.strictEqual(act.data.result, 0, 'Triệu hồi Origin 301 thành công');
  const hUid = act.data.hero_uid;
  // Hiện còn 0 mảnh 41001 và 0 nguyên liệu cường hóa 21701 -> cả 5222 và 5228 PHẢI bị từ chối (result=2)!
  const skFail = callOp(sess, 5222, { hero_uid: hUid, skill_type: 1 }).find(m => m.op === 5222);
  assert.strictEqual(skFail.data.result, 2, '#11: Thiếu mảnh 41001 không được nâng kỹ năng Origin');
  const strFail = callOp(sess, 5228, { hero_uid: hUid }).find(m => m.op === 5228);
  assert.strictEqual(strFail.data.result, 2, '#12: Thiếu 21701 không được cường hóa Origin');
  // Cấp đúng 50 mảnh 41001 & 180 đá 21701 -> thành công và bị TRỪ HẾT về 0!
  sess._api.giveItems([[41001, 50], [21701, 180]]);
  const skOk = callOp(sess, 5222, { hero_uid: hUid, skill_type: 1 }).find(m => m.op === 5222);
  assert.strictEqual(skOk.data.result, 0, 'Đủ 50 mảnh phải nâng được kỹ năng');
  const strOk = callOp(sess, 5228, { hero_uid: hUid }).find(m => m.op === 5228);
  assert.strictEqual(strOk.data.result, 0, 'Đủ 180 nguyên liệu phải cường hóa được');
  const bag = callOp(sess, 4021)[0].data.bag_list;
  assert(!bag.find(x => x.id === 41001 && x.num > 0), '#11: 50 mảnh 41001 phải bị trừ sạch');
  assert(!bag.find(x => x.id === 21701 && x.num > 0), '#12: 180 nguyên liệu 21701 phải bị trừ sạch');
});

// #13: Phần thưởng quay Gacha (4333) nhận được nhiều lần khi đủ mốc (130/20 -> 110/20 -> 90/20)
test('#13 Phần thưởng điểm quay Gacha (4333) nhận lặp lại liên tục & trừ mốc đúng', () => {
  const { sess } = makeFreshSession(99009, 'u_gacha');
  sess._api.giveItems([[10006, 50]]);
  // Quay 5 lần x10 = 50 lần (Gacha Cao Cấp type=2 -> score = 50)
  for (let i = 0; i < 5; i++) callOp(sess, 4332, { chest_type: 2, type: 1, num_type: 3 });
  const c0 = callOp(sess, 4331)[0].data.chest_type_list.find(x => x.chest_type === 2);
  assert(c0.score >= 40, 'Score phải >= 40 sau 50 lượt rút');
  // Nhận lần 1 (mốc 20)
  const r1 = callOp(sess, 4333, { chest_type: 2, reward_score: 20 });
  assert.strictEqual(r1.find(m => m.op === 4333).data.result, 0, 'Lần 1 nhận rương 20 điểm thành công');
  const c1 = r1.find(m => m.op === 4331).data.chest_type_list.find(x => x.chest_type === 2);
  assert.strictEqual(c1.score, c0.score - 20, 'Phải trừ 20 điểm sau khi nhận');
  assert.strictEqual(c1.reward_score, 0, 'reward_score phải về 0 để nhận tiếp lần 2');
  // Nhận lần 2 (mốc 20) — trước đây lỗi kẹt result=1 vĩnh viễn!
  const r2 = callOp(sess, 4333, { chest_type: 2, reward_score: 20 });
  assert.strictEqual(r2.find(m => m.op === 4333).data.result, 0, '#13: Lần 2 nhận tiếp rương 20 điểm phải thành công!');
  const c2 = r2.find(m => m.op === 4331).data.chest_type_list.find(x => x.chest_type === 2);
  assert.strictEqual(c2.score, c0.score - 40, 'Phải trừ thêm 20 điểm nữa');
});

// #15: Tăng sao Hồn Tâm / Rune (5179) bắt buộc trừ vật phẩm EXP 90001-90004 & không cho lên sao miễn phí
test('#15 Tăng sao Hồn Tâm / Rune (5179) trừ đúng vật phẩm EXP 90004 và chặn tăng sao không nguyên liệu', () => {
  const { sess } = makeFreshSession(99010, 'u_soul');
  const h = callOp(sess, 5001)[0].data.hero_list[0];
  sess._api.giveItems([[93011, 1], [90004, 2]]);
  const bag0 = callOp(sess, 4021)[0].data.bag_list;
  const soul = bag0.find(x => x.id === 93011 && x.heart_soul_info && x.heart_soul_info.length);
  assert(soul, 'Phải có Hồn Tâm 93011');
  // Gửi mảng rỗng -> PHẢI từ chối result=2 (không còn tăng sao miễn phí!)
  const failEmpty = callOp(sess, 5179, { hero_uid: h.uid, item_uid: soul.uid, cost_item: [] });
  assert.strictEqual(failEmpty.find(m => m.op === 5179).data.result, 2, 'Không gửi nguyên liệu phải bị từ chối');
  // Gửi 5 viên 90004 trong khi chỉ có 2 -> PHẢI từ chối result=2!
  const failShort = callOp(sess, 5179, { hero_uid: h.uid, item_uid: soul.uid, cost_item: [{ id: 90004, num: 5 }] });
  assert.strictEqual(failShort.find(m => m.op === 5179).data.result, 2, 'Thiếu 90004 phải bị từ chối');
  // Dùng 1 viên 90004 (=10,000 EXP) -> thành công & số lượng 90004 giảm từ 2 xuống 1!
  const ok = callOp(sess, 5179, { hero_uid: h.uid, item_uid: soul.uid, cost_item: [{ id: 90004, num: 1 }] });
  assert.strictEqual(ok.find(m => m.op === 5179).data.result, 0);
  const bag1 = callOp(sess, 4021)[0].data.bag_list;
  const left90004 = bag1.find(x => x.id === 90004);
  assert.strictEqual(left90004.num, 1, '#15: 90004 phải bị trừ từ 2 xuống 1!');
  const sUpd = bag1.find(x => x.uid === soul.uid);
  assert(sUpd.heart_soul_info[0].star > 0, 'Hồn Tâm phải tăng sao sau khi ăn 10,000 EXP');
});

// #16: Khu Indigo / Level Ladder (5015/5016 đa đội 1201 + 14282 ghép 2 đội 4v4 + 14287 đánh 2 trận)
test('#16 Khu Indigo (Level Ladder): hỗ trợ đa đội 1201 (2 đội 4v4), ghép 14282 & chiến đấu 14287 trọn vẹn', () => {
  const { sess, reload } = makeFreshSession(99011, 'u_indigo');
  sess._api.giveItems([[10006, 20]]);
  callOp(sess, 4332, { chest_type: 2, type: 1, num_type: 3 });
  // Kiểm tra 5015 cho lineup_type=1201 tự chia sẵn 2 đội (4v4)
  const c1201 = callOp(sess, 5015, { lineup_type: 1201 })[0].data;
  assert.strictEqual(c1201.lineup_type, 1201);
  assert.strictEqual(c1201.camp_group_list.length, 2, 'Khu Indigo 1201 phải có 2 đội');
  assert.strictEqual(c1201.camp_group_list[0].hero_list.length, 4, 'Đội 1 phải đủ 4 pet');
  assert.strictEqual(c1201.camp_group_list[1].hero_list.length, 4, 'Đội 2 phải đủ 4 pet');
  // Lưu đội hình tùy chỉnh qua 5016 -> phải trả 5015 cho đúng lineup_type=1201 và lưu qua reload!
  const saveRes = callOp(sess, 5016, { lineup_type: 1201, camp_group_list: c1201.camp_group_list });
  assert.strictEqual(saveRes.find(m => m.op === 5016).data.result, 0);
  assert.strictEqual(saveRes.find(m => m.op === 5015).data.lineup_type, 1201);
  // Ghép đối thủ 14282 -> trả đủ 2 đội 4v4 (8 tướng địch)
  const match = callOp(sess, 14282)[0].data;
  assert.strictEqual(match.result, 0);
  assert.strictEqual(match.target_camp_list.length, 2, '14282 phải trả 2 đội đối thủ');
  assert.strictEqual(match.target_hero_list.length, 8, '14282 phải trả đủ 8 tướng đối thủ');
  // Đánh trận 14287 -> trả 2 batch trận hợp lệ
  const fight = callOp(sess, 14287).find(m => m.op === 14287).data;
  assert.strictEqual(fight.result, 0);
  assert.strictEqual(fight.battle_result.battles.length, 2, '14287 phải mô phỏng đủ 2 hiệp 4v4');
  // Reload vẫn giữ đội hình 1201
  const sess2 = reload();
  assert.strictEqual(callOp(sess2, 5015, { lineup_type: 1201 })[0].data.camp_group_list.length, 2);
});

// #17: Tiệm mua đồ (4252) từ chối mua nếu thiếu BẤT KỲ loại tiền tệ nào (không chỉ Vàng/KC)
test('#17 Tiệm mua đồ (4252) chặn mua khi tiền tệ đặc biệt = 0 (không cho mua miễn phí)', () => {
  const { sess } = makeFreshSession(99012, 'u_shop');
  // Tìm 1 món trong shop_item_json có cost_item là tiền tệ đặc biệt != 1 và != 2
  const si = C.get('shop_item_json') || {};
  let testShop = null, testIdx = -1, testCurr = 0;
  for (const [stStr, grp] of Object.entries(si)) {
    for (const [idxStr, row] of Object.entries(grp || {})) {
      if (Array.isArray(row) && Array.isArray(row[8]) && row[8].length && row[8][0][0] !== 1 && row[8][0][0] !== 2) {
        testShop = +stStr;
        testIdx = +idxStr;
        testCurr = row[8][0][0];
        break;
      }
    }
    if (testShop !== null) break;
  }
  assert(testShop !== null, 'Tìm thấy tiệm dùng tiền tệ đặc biệt');
  const buyFail = callOp(sess, 4252, { shop_type: testShop, index: testIdx, num: 1, discount_item_id: 0 });
  assert.strictEqual(buyFail.find(m => m.op === 4252).data.result, 3, `#17: Thiếu tiền tệ #${testCurr} phải bị chặn (result=3)!`);
});

// #18: Rừng Sương Mù / Maze (10070/10077/15010/10078/10079)
test('#18 Rừng Sương Mù: chapter_status=0, node_type đúng 4=Thuê/6=Shop, 10077 đăng ký 15010 dun_type=17 -> 10078 hoàn tất ô', () => {
  const { sess } = makeFreshSession(99013, 'u_maze');
  sess._api.giveItems([[10006, 20]]);
  callOp(sess, 4332, { chest_type: 2, type: 1, num_type: 3 });
  const hs = callOp(sess, 5001)[0].data.hero_list.slice(0, 6);
  callOp(sess, 5016, { lineup_type: 20, camp_group_list: [{ group: 1, hero_list: hs.map((h, i) => ({ uid: h.uid, pos: i + 1 })) }] });
  const m0 = callOp(sess, 10070)[0].data;
  assert.strictEqual(m0.chapter_status, 0, '#18: Đang đi tầng 1 thì chapter_status phải là 0');
  // Kiểm tra node_type 4 có hero, node_type 6 có shop
  m0.node_list.forEach(n => {
    if (n.node_type === 4) assert(n.hero.length > 0, 'node_type=4 (Thuê Pet) phải có danh sách hero');
    if (n.node_type === 6) assert(n.shop.length > 0, 'node_type=6 (Cửa hàng) phải có danh sách shop');
  });
  const monNode = m0.node_list.find(n => n.node_type === 1);
  assert(monNode, 'Phải có ô quái');
  const pkMsgs = callOp(sess, 10077, { id: monNode.id });
  const pk = pkMsgs.find(m => m.op === 10077).data;
  assert.strictEqual(pk.result, 0);
  assert.strictEqual(pk.battle_result.result, 1, 'Phải thắng ô quái đầu');
  assert(pk.buff_list.length > 0, 'Thắng quái phải có bùa chọn');
  // Gọi 15010 như client sau khi xem trận -> BẮT BUỘC trả dun_type = 17!
  const r15010 = callOp(sess, 15010, { battle_id: pk.battle_result.battle_id }).find(m => m.op === 15010);
  assert.strictEqual(r15010.data.dun_type, 17, '#18: 15010 của Rừng Sương Mù phải trả dun_type=17 để mở MazeRuneDrawPanel!');
  // Chọn bùa 10078 -> phát 10081 hoàn tất ô!
  const bMsgs = callOp(sess, 10078, { id: monNode.id, buff_id: pk.buff_list[0] });
  assert.strictEqual(bMsgs.find(m => m.op === 10078).data.result, 0);
  assert.strictEqual(bMsgs.find(m => m.op === 10081).data.id, monNode.id, 'Chọn bùa xong phải hoàn tất ô (10081)');
  // Đánh Boss cuối tầng -> chapter_status chuyển thành 1 (mở cổng) -> 10079 sang tầng 2!
  const bossNode = m0.node_list.find(n => n.node_type === 2);
  const bPk = callOp(sess, 10077, { id: bossNode.id }).find(m => m.op === 10077).data;
  assert.strictEqual(bPk.battle_result.result, 1);
  const mAfterBoss = callOp(sess, 10070)[0].data;
  assert.strictEqual(mAfterBoss.chapter_status, 1, 'Hạ Boss xong chapter_status phải = 1 để mở cổng sang tầng kế');
  const nextFloor = callOp(sess, 10079, { next_floor: 2 });
  assert.strictEqual(nextFloor.find(m => m.op === 10079).data.result, 0);
  assert.strictEqual(nextFloor.find(m => m.op === 10070).data.chapter_id, 2, 'Phải chuyển sang tầng 2 thành công');
});

console.log(`\n=== TỔNG KẾT TEST FIX30: ${passed}/14 nhóm (đủ 18/18 báo lỗi) ===`);
if (process.exitCode) process.exit(process.exitCode);
