# CƠ CHẾ & GIỚI HẠN GỐC CỦA THẦN THÚ GO (COCHEGAME)

**Cập nhật:** 2026-12-18 · **Phạm vi:** video 001–040 (chưa có 041–100) · **Dùng cùng:** THANTHUGO_TIENTRINH.md (kế hoạch), video_lo_001-040.md, video_anh_dot1.md. **Vai trò file này:** là bản "game gốc có gì, giới hạn bao nhiêu". Chat làm code đọc file này để biết làm cho giống bản gốc; **số trong bảng config (cq\_\*.json) và main.min.js luôn thắng số trong file này.**

## 0. ĐỘ TIN CẬY (đọc trước)

| **Nguồn**              | **Đã làm gì**                                                                                                                       | **Độ tin**                 |
|------------------------|-------------------------------------------------------------------------------------------------------------------------------------|----------------------------|
| Phụ đề 40 video        | Chỉ **quét từ khóa** (cấp, tối đa, sao, bậc, đột phá, tầng, gacha…), chưa đọc hết ~800 KB chữ. Phụ đề tự dịch, sai chính tả, sai số | Thấp–vừa                   |
| Ảnh 12 video (48 bảng) | Đã xem **9/48 bảng**: 5 bảng ở video_anh_dot1.md + 4 bảng lần này (035/b02, 009/b02, 040/b02, 038/b02). **39 bảng chưa xem**        | Cao (chỗ nào đọc được chữ) |
| Config / client        | **Chưa đối chiếu** (không có cq\_\*.json, main.min.js trong lần này)                                                                | —                          |

**Nhãn dùng trong file:** \[ẢNH 009/b02/#5\] = video 009, bảng 02, ô thứ 5 (trái→phải, trên→dưới). \[PĐ 035 06:24\] = phụ đề. **CHƯA XÁC MINH** = chỉ nghe/suy ra, cần kiểm tra bằng config. Số đọc từ ảnh có thể lệch 1–2 chữ số.

### 0.1 CẬP NHẬT THEO CONFIG THẬT (từ THANTHUGO_TIENTRINH_UPDATE.md, các chat A2/B1/B2/B3/B4/B5 đã đọc cq\_\*.json và main.min.js)

Các dòng này **thay thế** mọi chỗ CHƯA XÁC MINH tương ứng trong file:

| **Mục**                                                                                                                                                                      | **Giá trị XÁC MINH bằng config/client**                                                                                                                                                         |
|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Mã thẻ                                                                                                                                                                       | card_id = hero_id×10000 + E×100 + sao (vd 1330312 = pet 133, E3, 12 sao)                                                                                                                        |
| Sao ↔ E                                                                                                                                                                      | Pet chuỗi 11 thẻ: **E1 = sao 5, E2 = sao 6–9, E3 = sao 10–15**                                                                                                                                  |
| **Cấp tối đa theo sao**                                                                                                                                                      | sao 5 = **100**, 6 = 140, 7 = 180, 8 = 220, 9 = 260, 10 = 300 … sao 15 = **500**                                                                                                                |
| Cấp nhân vật cần                                                                                                                                                             | tăng dần, sao 10 cần 65 … sao 14–15 cần **112**                                                                                                                                                 |
| Nâng sao / tiến hóa                                                                                                                                                          | cùng một gói **5005** (đơn) / **5006** (hàng loạt); nguyên liệu evolution_item = \[\[hero_id, sao, hệ, số lượng\],…\]; **pet nguyên liệu bị xóa thật**                                          |
| Mảnh pet                                                                                                                                                                     | 50 mảnh = 1 pet (Lv.1, thẻ đầu chuỗi); mảnh 5 sao theo hệ 50 = 1 pet 5 sao; ghép = gói 4028                                                                                                     |
| Lực chiến                                                                                                                                                                    | công thức gốc client (AttrData.powerCalculate): loại 1 cộng power_rate/10×giá trị; loại 2 ext += ext_rate/1e5×giá trị; lực chiến = floor(tổng1×(1+ext)+add)                                     |
| **Tiềm lực = thiên phú**                                                                                                                                                     | hero_talent\_\*, gói 5191 (mở tầng + chọn 1/3), 5193 (nâng Lv 1–6), 5192 (đặt lại); tầng 1 cần ≥7 sao … tầng 9 cần ≥15 sao                                                                      |
| Vòng tay                                                                                                                                                                     | hệ thống **tài khoản** (wristband\_\*): vòng tay cấp 1–200, tinh thể theo hệ 1–5 cấp 1–40; gói 4691–4694                                                                                        |
| Ngọc                                                                                                                                                                         | gói 5131–5137; bộ ngọc từ hero_orb_suit_json chỉ có **chỉ số** (attr 1006/1007/1009, 117, 125, 127), **không có** hiệu ứng theo lượt; config có ngọc cấp 3–5 (video nói tới cấp 6–7: chưa khớp) |
| Hộp ngọc                                                                                                                                                                     | 148 hộp item_eqm_compound_json, hộp 13001/13002/13005                                                                                                                                           |
| Quả                                                                                                                                                                          | 15 loại 70001–70015; 70004–70015 có kỹ năng, bón/đột phá/lên sao/tẩy luyện được; đột phá +1…+4, lên sao 1–5                                                                                     |
| Chỉ số trận hiện dùng                                                                                                                                                        | battle.js mới dùng HP, công, thủ, đặc công, đặc thủ (chưa bạo/né/đỡ/tốc độ thật…)                                                                                                               |
| **Sửa lại ở dưới:** "Cấp pet tối đa 500" đúng nhưng chỉ ở **sao 15**; "sao tối đa 15, tiến hóa tối đa E3" đã **XÁC MINH**; "Tiềm lực" trong video chính là hệ **thiên phú**. |                                                                                                                                                                                                 |

## 1. GAME LÀ GÌ

- **Thần Thú GO**: game di động sưu tầm và nuôi Pokémon (bản gốc nhiều server, có mùa **S11**, VIP tới ít nhất **V20** \[PĐ 001 14:44\]). Nhân vật người chơi là **Trainer** (cấp hiện thấy Lv.127–130) \[ẢNH 038/b01, 032/b02\].

- Người chơi sưu tầm **pet** (thường, **Flash**, **Mega**, **God**, **Origin**, thần thoại/Chí Tôn), nâng chỉ số bằng nhiều hệ thống chồng lên nhau (cấp, sao, tiến hóa E1–E3, ngọc, Soul Heart, quả, tiềm lực, thần khí, trang sức, skin…), rồi đánh ải/sự kiện/PvP.

- **Trận đấu tự động theo hiệp**, người chơi chỉ **xếp đội**, bấm **Thoát / Bỏ qua / Tăng tốc ×3** \[ẢNH 035/b02/#5–6\]. Nút Auto của game là chạy ải liên tục (CHƯA XÁC MINH).

- Cốt lõi hấp dẫn: **tích lực chiến** (một pet end-game cỡ 100M–575M; acc top ~9 tỉ).

## 2. CÁC MÀN HÌNH CHÍNH (menu dưới)

Thành · Thám · Pet · Đấu · Trainer · Túi \[ẢNH 035/b02, 009/b02\]

| **Menu**    | **Đã thấy**                                                                                                                                                                                                     | **Ghi chú cho bản offline** |
|-------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------|
| **Thành**   | Kho Tiến Hóa, Đấu Giá, Guild, Tiệm Rèn (tab Trang Bị / Ngọc / Bảo Vật \[ẢNH 038/b02/#2\]), Tiệm Hot, nút sự kiện (Gói siêu cấp, Điểm danh, EXP tích nạp ngày, Túi Phúc…)                                        | Bỏ Đấu Giá, Guild (online)  |
| **Thám**    | Ải/chương, boss thế giới, **Thám hiểm di tích** (xúc xắc), **Tầm bảo**, tháp sự kiện "Đường Rừng Nhiệt Đới" có **Tầng 101–104**, thưởng mốc **Tầng 50 / 100**, nút Tạo lại (3), BXH, Túi Bùa \[ẢNH 009/b02/#1\] | Làm PvE, bỏ BXH             |
| **Pet**     | Màn một pet (mục 4)                                                                                                                                                                                             | Cốt lõi                     |
| **Đấu**     | Đấu trường: danh sách hạng 5–11, lực chiến đối thủ 449M–889M, "Khiêu chiến 2/5", Quét, Tạo mới; nút Tiệm, BXH, Phần thưởng, Chiến báo, Điểm \[ẢNH 035/b02/#4\]                                                  | **Bỏ** (yêu cầu gốc)        |
| **Trainer** | Nhân vật trainer lên xe/mũ; ô trang bị trainer (Vòng tay 1291/1400, mũ, bộ…); **Thú cưỡi**; **Phòng danh vọng/Gym** (Hoenn) \[ẢNH 035/b02/#2, 032/b02\]                                                         | Làm sau (B11, E6)           |
| **Túi**     | Tab Nguyên liệu / Tiêu hao / Mảnh / Trang bị / Berry / Ngọc; Hộp Pet 5 Sao (3670 cái), Mảnh Pet, hộp chọn pet, Rương Soul Heart, Hộp Phân Bón Berry                                                             | C3                          |

**Sự kiện/thưởng thấy:** Điểm danh, quà VIP tuần, quà 7 ngày, giftcode (video nào cũng đọc code), Túi Phúc (Bingo), Đổi Thưởng Vui Vẻ, Kho báu thu cưng, Tiệm đạo cụ (Đá Tăng Bậc 300.000 vàng), tuần hành động nhận nhiều kim cương \[PĐ 021 11:29\].

## 3. BẢNG GIỚI HẠN GỐC (quan trọng nhất)

| **Mục**                    | **Giá trị**                                                                                                                                                                                                                    | **Nguồn**                                                   | **Trạng thái**                                                                                                                  |
|----------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| **Cấp pet tối đa**         | **500** (hiện "Lv.500 Mega Dialga"; pet trong trận đều ghi 500)                                                                                                                                                                | \[ẢNH 009/b02/#5, 040/b02/#2\], \[PĐ 001 04:37, 006 00:43\] | **ĐÃ THẤY**                                                                                                                     |
| **Sao pet tối đa**         | **15**                                                                                                                                                                                                                         | config (mục 0.1)                                            | **XÁC MINH**                                                                                                                    |
| **Tiến hóa tối đa**        | **E3** (E1=sao 5, E2=sao 6–9, E3=sao 10–15)                                                                                                                                                                                    | config (mục 0.1)                                            | **XÁC MINH**                                                                                                                    |
| **Đột phá cấp pet**        | Mốc "Level 100 mới cho đột phá tiếp"; thần khí **cấp 150** mới cho đột phá; tôi luyện thần khí mở ở **cấp 50**                                                                                                                 | \[PĐ 010 16:16, 003 12:42, 021 15:13\]                      | CHƯA XÁC MINH (có thể là các hệ khác nhau)                                                                                      |
| **Bậc kỹ năng (phiến đá)** | Có mốc **bậc 12, 17, 18**; bậc 18 thêm hiệu ứng cho skill cơ bản/ulti (hồi nộ khi liên sát…)                                                                                                                                   | \[PĐ 005 02:07, 011 06:55, 012 09:39, 014 10:33\]           | CHƯA XÁC MINH tên hệ thống ("bậc" ở màn Pet hiển thị "Bậc 4", "Bậc 9" gần nút Khai phá Tiềm Lực \[ẢNH 040/b02/#2, 009/b02/#5\]) |
| **Tiềm lực**               | **9 bậc**, mỗi bậc **3 lựa chọn**, mỗi lựa chọn **tối đa Lv 6**; tiền tệ **Mảnh Tiềm Lực**; có **Reset**                                                                                                                       | \[ẢNH 035/b01/004, 040/b02/#3\]                             | **ĐÃ THẤY**                                                                                                                     |
| Hiệu lực mỗi cấp tiềm lực  | Ví dụ "Áo Giáp Vỏ Cứng": 1/6→9%, 2/6→10%, 3/6→11%, 4/6→12% (≈ +1%/cấp) cho đồng đội hệ DEF                                                                                                                                     | \[ẢNH 040/b02/#3\]                                          | **ĐÃ THẤY** (cấp 5–6 chưa thấy)                                                                                                 |
| **Ngọc (orb)**             | Cấp ≥ **7** (thấy level 6, 7); **3 viên cấp thấp ghép thành 1 viên cấp cao** (ghép lên 7 cần thêm 12 viên cấp 5 hoặc 24 viên) ; tiệm bán ngọc cấp 5; mỗi ngọc có chỉ số chính + phụ (P.ATK, S.ATK, Block INT, BOSS DMG Boost…) | \[PĐ 011 19:12–19:36, 003 08:00\], \[ẢNH 038/b02/#1–2\]     | Vừa; cần bảng hero_orb\_\*                                                                                                      |
| **Soul Heart**             | **6 ô (I–VI)**, mỗi ô có sao; **bộ 2 món / 4 món**; "Tăng Sao", "Chọn Nhanh"; Soul Heart cao cấp dùng làm nguyên liệu                                                                                                          | \[ẢNH 035/b01/011, 035/b02/#1\]                             | **ĐÃ THẤY**                                                                                                                     |
| **Trang sức riêng**        | Có Lv, cần 2 loại nguyên liệu (ví dụ 1240/1240 và 12565/12565), cộng Crit INT, HP Pet, Pet tấn công, HP, S.ATK                                                                                                                 | \[ẢNH 009/b02/#3\]                                          | **ĐÃ THẤY**                                                                                                                     |
| **Berry (quả)**            | 4 tab: Bồi Dưỡng / Đột Phá / Tăng Sao / Tẩy Luyện; có sao quả; **kỹ năng bị động** từng loại; 5 chỉ số bồi dưỡng (HP, S.ATK, DMG Boost, Guard Break, DMG RDCT)                                                                 | \[ẢNH 035/b01/006, 040/b02/#4\]                             | **ĐÃ THẤY**                                                                                                                     |
| **Thần khí cổ**            | 5 tab: Cường hóa / Đột phá / Tăng sao / Tôi luyện / Cộng hưởng; phẩm **Chí Tôn**, **Thần Thoại**; sao vàng→đỏ (đỏ ≈ 9 sao)→trắng                                                                                               | \[ẢNH 019/b01\], \[PĐ 019 22:43\]                           | Vừa                                                                                                                             |
| **Số hiệp tối đa/trận**    | **15**                                                                                                                                                                                                                         | \[ẢNH 035/b02/#5–6, 040/b02/#5–6\]                          | **ĐÃ THẤY**                                                                                                                     |
| **Tốc độ trận**            | ×1, ×2, ×3 + Bỏ qua                                                                                                                                                                                                            | \[ẢNH\]                                                     | **ĐÃ THẤY**                                                                                                                     |
| **Đội hình**               | 6 pet / đội ("Team 6 Pokemon Origin"); có hàng **trước / giữa / sau**                                                                                                                                                          | tiêu đề 023, \[PĐ 001 05:42, 005 01:46\]                    | Gần chắc                                                                                                                        |
| **Cấp trainer**            | Thấy Lv.127, 130; VIP V12–V15 trên acc test; VIP tối đa ≥ **20**                                                                                                                                                               | \[ẢNH 032/b02, 038/b01\], \[PĐ 001 14:44\]                  | Gần chắc                                                                                                                        |
| Số bạn bè tối đa           | Có giới hạn (đã full)                                                                                                                                                                                                          | \[PĐ 016 25:16\]                                            | Bỏ (online)                                                                                                                     |
| Thang lực chiến            | 1 pet end-game **300M–575M**; test sát thương **40–50M/đòn**; acc top ~**9 tỉ**; đội hạng 5–11 đấu trường 449M–889M                                                                                                            | tiêu đề 001/002/005, \[ẢNH 035/b02/#4\]                     | Dùng cho D4                                                                                                                     |

## 4. PET

### 4.1 Loại pet

Thường · **Flash** (cần nhiều bản hơn để nâng sao) · **Mega** · **God** (vd God Pikachu E1) · **Origin** (đội Origin, cộng hưởng) · **Thần Thoại / Chí Tôn 5 sao** (hộp tự chọn: Keldeo, Victini, Shaymin…) \[ẢNH 009/b02/#4\]. Hệ có: Lửa, Nước, Cỏ, Điện, Ánh sáng, Bóng tối, Thép, Rồng… (hệ quyết định bộ kết hợp, cộng hưởng, tiềm lực theo hệ).

### 4.2 Màn một pet (các tab bên trái) \[ẢNH 009/b02/#3,5, 040/b02/#2\]

Tăng cấp · Trang Bị · Tiến hóa · **T.Sức Riêng** (trang sức riêng) · **Ngọc** · **Soul Heart** · Thần(khí). Có nút **Khai phá Tiềm Lực** (huy hiệu Bậc), **Bless**, **Đến tiến hóa** ("Nhấn giữ để tăng cấp liên tục"). Hàng kỹ năng: **Tuyệt Kỹ · Skills(cơ bản) · Thiên phú 1–4** \[ẢNH 009/b02/#5\]. Pet có **4 ô trang bị** hiển thị tên Lõi, Rubik, Trang Sức, Cánh (có sao) \[ẢNH 038/b02/#1\] (CHƯA XÁC MINH tên chính thức).

### 4.3 Chỉ số

HP · **P.ATK / S.ATK** (vật lý/đặc biệt) · **P.DEF / S.DEF** · Tốc độ · Crit · Crit INT (sát thương bạo) · Crit Res · Block · Block INT · Pierce (xuyên thủng) · DMG Boost · DMG RDCT · Guard Break · BOSS DMG Boost · PVP DMG Boost · hiệu quả trị liệu/hồi. **Mẫu thật (đọc từ ảnh):**

| **Pet**                                                                                                                  | **Lv** | **HP**     | **P.ATK** | **S.ATK** | **P.DEF** | **S.DEF** | **Tốc** | **Lực chiến** | **Nguồn**          |
|--------------------------------------------------------------------------------------------------------------------------|--------|------------|-----------|-----------|-----------|-----------|---------|---------------|--------------------|
| Mega Dialga (bậc 9)                                                                                                      | 500    | 14.211.862 | 2.334.830 | 1.743.325 | 50.000    | 25.000    | 24      | 100.856.494   | \[ẢNH 009/b02/#5\] |
| Mega Dialga (bậc 4)                                                                                                      | 500    | 8.445.077  | 1.576.729 | 1.143.365 | 50.000    | 25.000    | 24      | 39.791.262    | \[ẢNH 040/b02/#2\] |
| Nhận xét: P.DEF/S.DEF và tốc độ **không đổi** khi tăng bậc (50.000 / 25.000 / 24); HP, ATK tăng mạnh theo hệ thống nuôi. |        |            |           |           |           |           |         |               |                    |

## 5. NÂNG PET

| **Hệ thống**            | **Cơ chế thấy được**                                                                                                                                                | **Nguồn**                                  | **Trạng thái**                            |
|-------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------|-------------------------------------------|
| **Cấp**                 | 1→500, tăng cấp liên tục, tốn EXP/vàng                                                                                                                              | ảnh 009/040                                | Giới hạn ĐÃ THẤY, công thức CHƯA XÁC MINH |
| **Sao**                 | Nâng bằng **tiêu pet khác** (pet nguyên liệu, "làm phôi"; Flash cần nhiều hơn); 11 sao lên 12 cần thêm 2 con; ô nguyên liệu hiện "6 Sao 3/3" ở màn Tiến hóa Shaymin | \[PĐ 018 09:59–13:05\], \[ẢNH 009/b02/#6\] | Vừa; bảng nâng sao CHƯA XÁC MINH          |
| **Mảnh pet**            | Ghép mảnh ra pet; đổi bằng điểm chiêu mộ (vd 500 điểm/1 con, 200 điểm mua được ít) ; "mở 3500 mảnh PKM 5 sao"                                                       | \[PĐ 009 12:07\], tiêu đề 038              | CHƯA XÁC MINH số                          |
| **Tiến hóa E1–E3**      | Mỗi nấc cần nguyên liệu (pet cùng hệ, ngọc, trang sức, đá tiến bậc theo hệ); đổi hình/kỹ năng                                                                       | \[PĐ 035 05:18\]                           | Cần hero_evolution_json                   |
| **Tiềm lực**            | Mục 3                                                                                                                                                               | —                                          | ĐÃ THẤY                                   |
| **Origin / cộng hưởng** | Pet Origin cộng hưởng cấp tăng chỉ số cơ bản; "tiến hóa cộng hưởng"; giới hạn "hai hạng sao" (CHƯA XÁC MINH)                                                        | \[PĐ 023 03:57, 21:42\]                    | CHƯA XÁC MINH                             |

## 6. KỸ NĂNG

- Mỗi pet có: **Skill cơ bản** (đánh thường, có hiệu ứng phụ), **Tuyệt kỹ / Ulti** (tốn **nộ**, hồi chiêu vài hiệp, ví dụ 4 hiệp), **Thiên phú 1–4** (bị động, kích hoạt theo điều kiện: "HP \< 50%", "đầu trận", "mỗi lượt"), **Ấn ký** (một số pet: gieo ấn, nổ cuối hiệp).

- **Phạm vi đòn:** toàn thể / hàng trước / hàng giữa(ngang) / hàng sau / mục tiêu HP thấp nhất / ngẫu nhiên N mục tiêu / hình chữ thập (CHƯA XÁC MINH).

- **Hiệu ứng thấy:** cộng dồn "tối đa N tầng", "duy trì N hiệp", "không thể giải trừ/xóa", **trúng độc** (tối đa **25 tầng**, mỗi tầng 2% HP tối đa, 10 hiệp), **tê liệt**, **đóng băng**, **khống chế tâm trí** (đánh đồng đội), **DMG duy trì (DoT)**, **ấn ký**, **miễn khống chế**, **bất tử**, **khiên**, hồi nộ khi liên sát, đánh thêm 1 lần khi bạo (tối đa 1 lần/hiệp), bỏ qua % phòng thủ, bỏ qua khiên \[PĐ 002, 004, 005, 011, 017, 018, 019\].

- **Bậc kỹ năng 12 / 17 / 18** đổi hiệu ứng skill (vd chuyển đòn hàng ngang → toàn thể, tăng tỉ lệ tê liệt 60%) \[PĐ 008 05:49, 012 09:39, 017 11:12, 018 17:37\] (CHƯA XÁC MINH hệ thống nào).

- Tiêu chuẩn trận: 6 vs 6, tối đa **15 hiệp**, hết hiệp coi như thua (CHƯA XÁC MINH).

## 7. CÁC HỆ THỐNG CỘNG SỨC MẠNH

| **Hệ thống**           | **Cách hoạt động / dữ liệu thấy**                                                                                                                                                                                                                                                        | **Nguồn**                                                     |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|
| **Soul Heart**         | 6 ô I–VI, mỗi ô có sao, cộng HP/P.ATK/P.DEF/S.ATK/S.DEF; **hiệu quả bộ** ví dụ: Bộ Rồng (2): từ hiệp 3 ATK +15%; Bộ Ác (2): +7% DMG cho Pet ATK; Bộ Ác (4): đánh giảm 30% hồi HP địch 1 lượt                                                                                             | \[ẢNH 035/b01/011\]                                           |
| **Ngọc**               | Tab riêng ở màn pet và ở Tiệm Rèn; mỗi ngọc có tên (vd "Ngọc Nhân Nhã +3"), chỉ số chính/phụ, lực chiến, nút Đổi Ngọc / Tăng cấp ngọc; có **bộ ngọc** (kỳ tích, may mắn, phòng thủ, ưu tiên, uyên bác, xoa dịu…) kích 2/4/6 viên; "bộ này tăng khống chế 24%", "bộ đủ tăng 36% dam boss" | \[ẢNH 038/b02/#1–2\], \[PĐ 003 08:00–09:06, 026 09:05–13:21\] |
| **Trang sức riêng**    | Mỗi pet 1 trang sức, nâng cấp tốn 2 nguyên liệu                                                                                                                                                                                                                                          | \[ẢNH 009/b02/#3\]                                            |
| **Vòng tay / Trainer** | Vòng tay có tiến độ x/1400, tăng thuộc tính cho cả đội                                                                                                                                                                                                                                   | \[ẢNH 035/b02/#2\]                                            |
| **Tiềm lực**           | Mục 3; thêm cộng theo hệ ("Áo Giáp Vỏ Cứng… đồng đội hệ DEF")                                                                                                                                                                                                                            | \[ẢNH 040/b02/#3\]                                            |
| **Berry**              | Mỗi pet 1 quả; quả cao cấp có kỹ năng: (a) Cheri: tử vong → xóa debuff đội tấn công cao; (b) Pear: HP thấp → xóa & miễn debuff, tăng DMG RDCT; (c) Spelon: HP thấp → tăng Crit, Crit INT. Có **Hộp Phân Bón Berry** (4 phẩm chất)                                                        | \[ẢNH 040/b02/#1,4\]                                          |
| **Thần khí cổ**        | Phẩm Chí Tôn/Thần Thoại; kỹ năng chủ động đầu trận; **Hiệu quả kết hợp** theo số đơn vị cùng loại (thợ săn, bảo vệ, rồng nước…); **kết hợp vạn năng**; cộng hưởng cấp tăng thuộc tính cơ bản; Lực chiến thần khí có thể hàng chục triệu                                                  | \[ẢNH 019/b01\], \[PĐ 011 20:26, 019 03:47–05:54\]            |
| **Skin + dung hợp**    | Mua skin (vd skin Thép), dung hợp bật kỹ năng skin; thời trang                                                                                                                                                                                                                           | \[PĐ 023 03:57, 024 00:42\]                                   |
| **Thú cưỡi**           | Cấp hiện tại→kế (Miraidon 108→109, HP +946, ATK +140, tiêu hao 179/560), Tăng Cấp Nhanh, tăng bậc                                                                                                                                                                                        | \[ẢNH 032/b02/#2\] (từ video_anh_dot1.md)                     |
| **Bộ Trang Bị**        | Theo nhóm (vd Nhóm Y Tá: 4 hiệp đầu Pet Cỏ/Ánh sáng +6% trị liệu nhận mỗi hiệp)                                                                                                                                                                                                          | \[ẢNH 032/b02/#3\]                                            |

## 8. TRẬN ĐẤU

- **Hiệp x/15**; nút Thoát, Bỏ qua, Tăng tốc ×3; hiển thị **Tổng DMG**; hai bên "Ta / Địch" kèm avatar trainer; **"Skill N Cấp độ" với thanh 1/4** ở hai góc trên (CHƯA XÁC MINH là gì, có vẻ skill của trainer) \[ẢNH 035/b02/#5–6\].

- Thứ tự theo **Tốc độ**; có né, bạo, đỡ (**Block**), xuyên thủng, hút máu, phản kích, hồi máu, khiên; sát thương theo **% ATK** của skill (vd 250% S.ATK hàng HP thấp nhất, nếu hạ thì bắn tiếp tối đa 1 lần).

- **Boss thế giới** có miễn vài hiệu ứng (vd DoT vô hiệu với boss) \[PĐ 018 17:17\]; có **BOSS DMG Boost** riêng.

- Đối thủ PvP/đấu trường có lực chiến thật của người chơi (bỏ).

## 9. CHIÊU MỘ, KINH TẾ, PVE

- **Chiêu mộ:** dùng vé trước rồi kim cương; rút 1/10; có **vé giới hạn** (pool riêng), **chiêu mộ cao cấp**, **điểm** tích để đổi mảnh (vd 3.000 điểm/50 mảnh, 500 điểm/1 con, 9.000 điểm mở hũ điểm: CHƯA XÁC MINH); xả 100/200/1000 vé trong các video.

- **Tiền tệ:** Vàng, Kim cương, Mảnh Tiềm Lực, vé chiêu mộ, vé tầm bảo, mảnh thần khí, điểm các loại, đá tăng bậc.

- **Thưởng:** quà VIP tuần, quà 7 ngày, điểm danh, giftcode, tuần hành động, sự kiện tiêu kim cương (bỏ).

- **PvE:** ải/chương (Thám), tháp sự kiện (tầng 100+), boss thế giới, **Thám hiểm di tích** (bàn xúc xắc, ô thưởng, mảnh thần khí), **Tầm bảo** (mở ô theo vé, đồ lớn gần cuối, mốc 3 kiếm).

- **Chưa thấy đủ:** công thức EXP/vàng ải, treo máy, chương/ải tối đa, cây tiến hóa E, giao diện chiêu mộ chi tiết.

## 10. CHỨC NĂNG ONLINE (BỎ HOẶC LÀM GIẢ)

Đấu trường, bảng xếp hạng, Guild, Đấu giá, bạn bè, chat, chiến báo, mùa giải (S11), sự kiện tiêu kim cương/nạp. Giftcode giữ lại dạng cục bộ (E1).

## 11. KHÁC BIỆT SO VỚI KẾ HOẠCH V2 (đã sửa trong THANTHUGO_TIENTRINH.md)

1.  **Ngọc ≠ Soul Heart**: game có **cả hai** tab riêng (V2 B3 đã gộp nhầm) → tách B3a/B3b/B3c.

2.  Tiềm lực: mỗi lựa chọn **tối đa 6 cấp**, có đơn vị tiền tệ riêng, có Reset.

3.  Quả: có **5 chỉ số bồi dưỡng** + 4 tab + phân bón; không chỉ HP/ATK.

4.  Pet có **P/S (vật lý/đặc biệt)** ATK/DEF, không chỉ ATK/DEF.

5.  Mới: **Thú cưỡi**, **Bộ Trang Bị**, **Trainer/Gym**, **Túi Phúc**, **Kho báu thu cưng**, **Tiệm đạo cụ**, **tháp sự kiện**, **trang bị pet 4 ô**, **cấp pet 1→500 + đột phá**.

6.  Cấp pet tối đa **500** (V2 chưa ghi số).

## 12. CÒN PHẢI XÁC MINH (gửi file nào để chốt)

| **Câu hỏi**                               | **Cách chốt**                                                                   |
|-------------------------------------------|---------------------------------------------------------------------------------|
| Công thức EXP, cấp 1→500, mốc đột phá     | hero_level\_\* / hero_exp\_\* trong config.zip; tìm max_level trong main.min.js |
| Bảng nâng sao 1→15 (nguyên liệu, cộng gì) | hero_advanced_json / hero_upgrade_json                                          |
| "Bậc" 1–18 là gì (phiến đá? khai phá?)    | hero_stone\_\*, hero_slate\_\*, hero_potential\_\*                              |
| Ngọc: số cấp tối đa, bảng bộ (suit), giá  | hero_orb\_\*                                                                    |
| Soul Heart: số cấp, tăng sao, bộ          | hero_heart_soul\_\*                                                             |
| Thần khí: số phẩm/sao/cộng hưởng          | god\_\*, artifact\_\*                                                           |
| Công thức lực chiến                       | main.min.js, từ khóa power, fight_power                                         |
| 39 bảng ảnh chưa xem                      | Gửi lại zip ảnh cho chat phân tích (lệnh L1)                                    |
