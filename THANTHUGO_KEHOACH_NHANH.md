# KẾ HOẠCH NHANH (24/12/2026) – thay THỨ TỰ và CỤM của THANTHUGO_TIENTRINH.md (file cũ giữ nguyên để tra lệnh từng mã)

## Hiện trạng đã kiểm trên bản laptop
- 20/20 test cũ đạt. Game mở được trong trình duyệt, vào Thành/Thám/Pet/Trainer/Túi.
- Server có 60 handler; packets.json có 957 mã (gồm cả gói server đẩy và phần online đã bỏ).
- Đã xong: Z1–Z5, A2, A4, B1–B5, B2c, B6a, B6b, D1a–D1c.

## Lỗi thấy được (sửa đầu tiên, Đợt 0)
- [x] L1 Thanh trên hiện "Lực Chiến: 0" *(xong 2026-12-24: clientpatch.js, TopResourcePanel dùng getPowerShow khi shareLev=0)*
- [x] L2 Túi: nhiều vật phẩm không có icon (ô màu trơn: phân bón, tinh hoa...) *(xong 2026-12-24: iconfix.js ánh xạ fallback icon/item)*
- [x] L3 Lỗi JS "null" khi chuyển menu *(xong 2026-12-24: sửa find(f) cho Windows + patch assetsmanager Promise.resolve(null) + /log 204 + iconfix gameui/jpg)*
- [x] L4 Console báo Chest thiếu loại 3, 4 *(xong 2026-12-24: handlers.js CHESTS=[1,2,5])*
- [x] L5 Gói 3017 (đổi ngôn ngữ) chưa xử lý *(xong 2026-12-24: handlers.js 3017)*

## Đợt (mỗi đợt một phiên Claude Code; làm theo thứ tự)
| Đợt | Mã | Kết quả nhìn thấy |
|---|---|---|
| 0 | L1–L5 | hết lỗi ở màn chính |
| 1 | A3, C3, C1a, C1b, C2a, C2b, E1 | chơi thành vòng: đánh ải → nhận đồ → chiêu mộ → nhiệm vụ |
| 2 | B0, B2a, B3e, B3f, B4a, B4c, B12 | nuôi pet: cấp 500, Soul Heart, trang sức, trang bị |
| 3 | B7a, B7b, B7c, B8a, B8b, B8c, B9, B11 | thần khí, skill, Origin, skin, thú cưỡi |
| 4 | D2a, D2b, D2c, D2d, D2e, D1d, D1e, D3 | trận đấu đủ hiệu ứng |
| 5 | E6, C4a, C4b, C6a, C6b, N1–N6 | phụ bản và sự kiện |
| 6 | E2, E3, E4, E5, D4, B10, B1a, B6c, C5 | cân bằng, mod, đóng gói |

## Gói tin đã tra được
- B4a trang sức riêng: 5120 (trước đây ghi "chưa tìm ra gói")
- B3e Soul Heart: 5176–5179, 5201; bảng hero_heart_soul_*
- B7: 5101, 5152; bảng god_*
- B8c Origin: 5221–5229; bảng hero_origin_*
- B9 skin: 4551, 4553–4555; bảng fashion_*
- B10 thạch bản: 5040, 5041

## Mã mới (kế hoạch cũ chưa có; tra gói theo mô tả trong packets.json trước khi làm)
- [ ] N1 Trainer: Châu báu quý giá (训练师宝物, 46xx; trainer_treasure_*)
- [ ] N2 Tháp (阵营塔, 爬塔; 100xx–101xx)
- [ ] N3 Tứ Thiên Vương, Đạo quán (100xx; dun_elite_four_*, dun_gymchallenge_*; gộp với E6)
- [ ] N4 Phó bản Hàng Ngày, đánh nhanh (100xx)
- [ ] N5 Rừng Sương Mù, Địa lao, Hang Cuối (100xx–101xx)
- [ ] N6 Thí Luyện Thần Thánh (102xx; celestica_*)
Chưa xếp đợt: Boss TG, Võ Đài Thời Không, Tranh Đoạt Đảo (bản gốc là online; chỉ làm bản đánh máy nếu muốn), trứng vàng, nhà pet, đồ giám, thành tựu.

## NHẬT KÝ
- 2026-12-25 Đợt 6 (B10, C5, D4, E2–E5): stone.js (5040/5041 thạch bản), weekly.js/json (C5 đội đổi theo tuần), admin.js (E3 trang mod /admin + API tặng đồ/giftcode), save.js (E4 backup xoay vòng 5 bản save.bak.1..5 + error.log/unhandled.log trong server.js), ANDROID-CHAY.sh (E5 Termux). test_d6 (8/8) đạt.
- 2026-12-25 Đợt 5 (N1–N6, E6, C4a–b, C6a–b): trainer_treasure.js/json (N1: 4671-4679), pve.js/json (N2 tháp, N3/E6 Gym/Tứ Thiên Vương, N4 PB ngày, N5 Rừng Sương Mù/Địa lao/Hang cuối/Cột Trụ Trời, N6 Thí Luyện Thần Thánh), events.js/event_dice.json (C4a xúc xắc, C4b tầm bảo, C6a Bingo 4x4, C6b Happy Egg). test_d5 (16/16) đạt.
- 2026-12-25 Đợt 4 (D2a–e, D1d–e, D3): battle_d2.js (thực thi bộ ngọc, tiềm lực, quả bị động, thần khí, Soul Heart, ấn ký Rayquaza, Origin trong trận + khắc chế hệ cờ 256), skill_fx_override.json (nâng độ phủ 128->138/148 skill), quick_afk.js/json (D3: 10060/10061/10063 chiến đấu nhanh). test_d4 + test_k1 + test_k2 + test_k2_a4 tất cả đạt.
- 2026-12-25 Đợt 3 (B7a–c, B8a–c, B9, B11): adv_god.js/json (5151-5152, nguồn adv_god + A4 mythic/combo), origin.js/json (5161-5162 cộng hưởng, 5221-5229 Origin + B8b ấn ký -> A4), fashion.js/json (4551-4555, 4571-4573 gồm Skin & Thú cưỡi type 4 -> nguồn skin). test_d3 (12/12) đạt.
- 2026-12-24 Đợt 2 (B0, B2a, B3e, B3f, B4a, B4c, B12): level.js/json (trần cấp 500 + hero_upgrade_json), soul_heart.js/json (6 ô I-VI, 5176-5179, 5201, bộ 2/4/6 -> A4), weapon.js/json (trang sức riêng 5120 -> nguồn trinket), god_eqm.js/json (4 ô Lõi/Rubik/Trang Sức/Cánh 5101-5107 + bộ trang bị -> nguồn artifact + A4). test_d2 + test_b2 + test_a2 tất cả đạt.
- 2026-12-24 Đợt 1 (A3, C3, C1a, C1b, C2a, C2b, E1): thêm cfg.js (lazy theo cfg_index.json), bag.js/bag.json (A3), bag_ext.js/vip.json (C3: 4024 item_use, 4027 bán đồ, 4341/4342 VIP & key 6 -> hiện V15), gacha_ext.js (C1a/C1b: vé trước kim cương, chest_reward_json, wish boost, pity 10, chest_score_json), afk.js/reward.json (C2a/C2b: thưởng ải thật, đồ rơi, 10003-10009 treo máy/quét/rương), tasks.js/giftcode.json (E1: điểm danh 4301-4304, nhiệm vụ ngày 4361-4364, quà online 6020-6021, phiêu lưu 6030-6035, giftcode cục bộ). test_d1_e1 (24/24) + test_b1 + test_b3_box + test_k1_net + test_ui đạt (hiện V15).
- 2026-12-24 Đợt 0 (L1–L5): L1 clientpatch.js hiển thị Lực Chiến 4.2M thay vì 0; L2 iconfix.js thay icon thiếu (phân bón, tinh hoa...); L3 sửa find(f) Windows + assetsmanager Promise.resolve(null) + /log 204 + ảnh gameui thiếu; L4 bỏ chest 3,4; L5 xử lý gói 3017. test_d0 + test_ui sạch lỗi, tất cả test cũ đạt.
