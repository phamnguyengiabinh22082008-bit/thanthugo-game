# THẦN THÚ GO – TIẾN TRÌNH & KẾ HOẠCH (THANTHUGO_TIENTRINH)

**Cập nhật:** 2026-12-18 (cập nhật tiếp 2026-12-19: K1 = B6a, B6b, D1a xong) · **Gộp trạng thái thật từ** THANTHUGO_TIENTRINH_UPDATE.md · **Đi kèm (đọc cùng):** THANTHUGO_LICHSU_CODE.md (= file UPDATE cũ giữ nguyên: lịch sử code, bộ file, biến môi trường, ghi chú từng mã đã làm), COCHEGAME.md, video_lo_001-040.md, video_anh_dot1.md. V2 gốc giữ ở **Phụ lục A**. **Cấu trúc file:** 1 Tổng quan dự án · 2 Yêu cầu chung cho mọi chat · 3 Tiến trình chi tiết (mã việc) · 4 Nhật ký bàn giao (cuối file) · Phụ lục A (V2 gốc).

## 1. TỔNG QUAN DỰ ÁN

### 1.1 Dự án là gì

- **Game:** *Thần Thú GO* (game di động sưu tầm/nuôi Pokémon, trận tự động theo hiệp). Xem cơ chế gốc trong COCHEGAME.md.

- **Việc đang làm:** dựng **server riêng chạy trên laptop (Node.js)** cho **client APK gốc**, chơi **offline**, dữ liệu lưu save.json. Đang test và sửa lỗi trên laptop; sau này đóng gói 1-click và chạy Termux/Android (mã E4, E5).

- **Cấu trúc code đã có (theo V2):** handlers.js (nối gói tin), growth.js (G.calcHero, registerSource/setSrc/recalc), battle.js (tính trận), packets.json (mã gói tin), config.zip (10 file cq\_\*.json, bảng gốc của game), main.min.js (code client, dùng để tra tên cột/hàm adapter\_\*), các file .json hệ số do Bình chỉnh.

- **Đã xong (đến 2026-12-18):** Z1–Z5 và **A2, B1, B2, B2c, B3, B4, B5**, E2 một phần (mục 3.0). Phần lớn **chờ Bình thử giao diện (A1)**. Kỹ thuật chi tiết: THANTHUGO_LICHSU_CODE.md.

### 1.2 Lý do làm *(suy ra từ kế hoạch; Bình sửa nếu sai)*

Chơi bản gốc offline không cần server/nạp, tự chỉnh số liệu (mod), tự thêm tướng, tự đặt giftcode.

### 1.3 Yêu cầu gốc (bất di bất dịch)

1.  **Giống bản gốc** về cơ chế, giới hạn, hình ảnh (client giữ nguyên APK; server phải trả đúng gói tin).

2.  **Bỏ online:** đấu trường, xếp hạng, guild, đấu giá, bạn bè, chat, nạp tiền, bảng xếp hạng sự kiện tiêu kim cương. Giữ lại dạng cục bộ: giftcode, điểm danh, nhiệm vụ.

3.  **Mọi số liệu dễ chỉnh:** hệ số, giá, tỉ lệ ở file .json riêng cho Bình.

4.  **Mọi chỉ số cộng cho pet đi qua một hàm trung tâm** (calcHero trong growth.js); không chỗ nào tự cộng riêng.

5.  **Số liệu ưu tiên:** bảng config cq\_\*.json \> code client main.min.js \> ảnh video \> phụ đề video. Ghi nguồn: config / main.min.js / ảnh 035/b01/#4 / phụ đề 035 \[06:24\] / CHƯA XÁC MINH.

6.  Mỗi tính năng viết vào **file riêng**, chỉ nối vào handlers.js **một dòng**.

### 1.4 Còn thiếu gì (so với game gốc) – tóm tắt

Soul Heart, trang sức riêng, trang bị 4 ô, quả hoàn chỉnh, thần khí, skill/ấn ký/Origin, skin, thú cưỡi; **chiến đấu chuẩn** (khống chế, hiệu ứng bộ/ngọc/quả/thần khí), **chiêu mộ chi tiết**, **thưởng ải/treo máy**, **sự kiện** (xúc xắc, tầm bảo, Túi Phúc…), **thú cưỡi/trainer**, công cụ mod, đóng gói. Chi tiết trong mục 3.

### 1.5 Giới hạn game cần nhớ (trích COCHEGAME.md)

Cấp pet tối đa **500** (ở sao 15; trần theo thẻ: sao 5=100 … sao 15=500, **config**) · sao tối đa **15** · E1=sao 5, E2=sao 6–9, E3=sao 10–15 (**config**) · trận tối đa **15 hiệp**, đội **6 pet** · tiềm lực = thiên phú **9 tầng × 3 dòng × Lv 6** · Soul Heart **6 ô (I–VI)**, bộ 2/4 món · Pet có P.ATK/S.ATK/P.DEF/S.DEF (Dialga mẫu: tốc độ 24, P.DEF 50.000, S.DEF 25.000) · lực chiến một pet end-game 100M–575M.

## 2. YÊU CẦU CHUNG CHO MỌI CHAT AI

### 2.1 Quy tắc trả lời (tiếng Việt, ngắn, không nói thừa)

1.  Không giải thích dài. Chỉ nói: đã làm gì, chưa làm gì, cách đưa vào game, cần gì để làm tiếp.

2.  Cần file nào thì **nói đúng tên file** (thường: ThanThuGo\_\*.zip mới nhất, main.min.js, config.zip). Zip không đọc được qua Drive nên nhờ Bình đính kèm. **Không đoán** tên cột, mã gói tin; tra packets.json, config, hàm adapter\_\* trong main.min.js.

3.  Chỉ làm **đúng các mã đã chọn**; làm **HẾT** từng mã (không làm lặt vặt, không bỏ dở). Hết sức thì ghi "đã xong…, còn thiếu…" ngay dưới mã.

4.  Số liệu không chắc: ghi **CHƯA XÁC MINH**, không bịa.

### 2.2 Cách chọn mã việc (bắt buộc)

1.  Đọc mục 3, bảng **THỨ TỰ GỢI Ý**. Mã đầu tiên = mã **(1)** chưa gạch, **(2)** không nằm trong dòng "**Các mã đang có chat khác làm**" ở đầu tin nhắn của Bình, **(3)** phụ thuộc đã xong.

2.  Lấy **2–3 mã liên tiếp** trong thứ tự (ưu tiên đúng một **Cụm** ở mục 3.1). Mã nào là điều kiện của mã sau thì làm chung một chat và nói rõ cần file gì.

3.  Không có mã nào thỏa: nói rõ lý do, **không tự làm mã khác**.

4.  Phụ thuộc chính: **A2 xong mới làm B\*** (cộng chỉ số); **A3** (kho) trước mọi mã tiêu/nhận vật phẩm; **D2x** cần **D1** và mã B tương ứng.

### 2.3 Cách trả lời mỗi chat (đúng thứ tự)

1.  Chat này làm mã: \[mã + tên\], thuộc đoạn/Cụm nào.

2.  Chat mới làm mã nào tiếp theo (để Bình đưa chat khác, không trùng).

3.  Cần file nào, gửi (ngắn).

4.  File xuất ra, đã làm xong gì, fix gì.

5.  Chưa làm gì, lỗi/không làm được gì, vì sao, cách fix.

6.  Cách đưa vào game (bỏ qua nếu chỉ giải nén chép đè; nếu cần thao tác khác thì ghi từng bước).

7.  Mã này phụ thuộc mã nào (chỉ nói khi ảnh hưởng chat khác).

### 2.4 Kết quả xuất (mỗi chat)

- **(a)** File kết quả: tên Ma1_Ma2_Ma3_ddmmyyyy (ví dụ A1_A2_B1a_18122026.zip). Kèm một đoạn ngắn "Bình thử trên giao diện bằng cách bấm…".

- **(b)** File THANTHUGO_TIENTRINH.md **cập nhật**, **đúng tên này** để Bình up đè lên Drive: gạch mã xong; mã làm dở ghi "đã xong…, còn thiếu…"; thêm mã mới nếu phát hiện; **không xóa, không lược nội dung cũ**; thêm 1 mục vào **mục 4 (Nhật ký bàn giao)**.

- Hai việc xong thì trả lời: "Tôi gửi file: \[tên 1\], \[tên 2\]". Hết.

### 2.5 Quy tắc gạch mã

- \[ \] \*\*B3a\*\* Soul Heart …

\- \[x\] \~~\*\*B3a\*\* Soul Heart …\~~ \*(xong 2026-12-20, chat 7, zip B3a_B3b_B3c_20122026.zip)\*



- Mã làm dở **không gạch**; ghi dưới mã: - làm dở: đã xong …, còn thiếu …, lỗi biết ….

- Mã mẹ (ví dụ B3) chỉ gạch khi **tất cả mã con** (B3a, B3b, B3c) đã gạch.

- Phát hiện việc mới: thêm mã mới cuối nhóm (ví dụ B3d), không đổi mã cũ.

- Chạy song song nhiều chat: Bình gộp các dòng đã gạch vào **một file chính**, đừng để 2 chat sửa cùng một mã.

### 2.6 Tiêu chuẩn code (mọi mã)

Mỗi tính năng một file riêng; nối handlers.js một dòng · chỉ số qua calcHero · dữ liệu lưu save.json (thêm khóa mới, không phá save cũ, có số phiên bản save) · hệ số/giá/tỉ lệ ở .json riêng · hiệu ứng trận (bộ ngọc, quả, thần khí…) **ghi thành dữ liệu** vào kho hiệu ứng (A4) cho D2 dùng · test bằng server thật + client giả lập gói nhị phân, rồi nói phần **Bình phải thử trên giao diện** (kèm các bước bấm).

### 2.7 LỆNH DÁN SẴN MỖI CHAT (bản đã bổ sung; thay lệnh cũ)

> Link Drive: [<u>https://drive.google.com/drive/folders/1AzXbQaTQ7KjjM0JUNM7-ncUrNLFWbuqc?usp=drive_link</u>](https://drive.google.com/drive/folders/1AzXbQaTQ7KjjM0JUNM7-ncUrNLFWbuqc?usp=drive_link) (có APK game, file tiến trình/tổng quan, file tiến trình đang làm game, playlist YouTube + phân tích video). **Các mã đang có chat khác làm:** \[điền hoặc "không có"\]
>
> Đọc THANTHUGO_TIENTRINH.md (mục 1, 2, 3 và mục 4 cuối file), THANTHUGO_LICHSU_CODE.md, COCHEGAME.md, video_lo_001-040.md. Làm tiếp tiến trình và xuất file để tôi đưa vào game test sửa lỗi trên laptop. Đọc kỹ, hiểu và làm đúng. Cần file gì thì nói rõ tên, tôi gửi. **Cách chọn mã (bắt buộc):** theo mục 2.2 (đầu tiên theo THỨ TỰ GỢI Ý mà chưa gạch, không nằm trong dòng "các mã đang có chat khác làm", phụ thuộc đã xong; làm 2–3 mã liên tiếp, làm **HẾT** từng mã; không có mã thỏa thì nói lý do, không tự làm mã khác). Làm theo KHỐI CHUNG (Phụ lục A) + mục 2.6 + đúng đoạn lệnh của mã. **Cách trả lời:** 7 mục ở mục 2.3. **Kết quả xuất:** mục 2.4(a) và 2.4(b), file tiến trình **giữ đúng tên** THANTHUGO_TIENTRINH.md, **ghi thêm vào mục 4 cuối file**. Trả lời ngắn, không giải thích dài.

**Gợi ý bổ sung so với lệnh cũ của Bình:** (1) thêm COCHEGAME.md vào danh sách đọc; (2) đổi "quy tắc mục 0" thành "mục 2"; (3) thêm yêu cầu ghi **mục 4** (nhật ký bàn giao) để chat sau biết việc; (4) thêm "làm HẾT từng mã" và chuẩn tên file kết quả; (5) nếu chat cần ảnh thì nhờ Bình gửi zip lô ảnh (39 bảng chưa xem).

## 3. TIẾN TRÌNH CHI TIẾT

### 3.0 TRẠNG THÁI THẬT (theo THANTHUGO_TIENTRINH_UPDATE.md, code mới nhất ThanThuGo_B4_2026-12-18.zip, 48 file)

**Đã xong (code có, chờ Bình thử giao diện):** Z1–Z5 · **A2** (calcHero, lực chiến = công thức gốc client) · **B1** (nâng sao 1→15 bằng 5005/5006, ghép mảnh 4028, hộp 4023–4025) · **B2** (tiến hóa E1→E3 theo thẻ gốc, 5200) · **B2c** (hình xương thiếu) · **B3** (ngọc: 5131–5137, bộ ngọc, hộp ngọc) · **B4** (vòng tay 4691–4694) · **B5** (tiềm lực = thiên phú 5191–5193, 9 tầng) · **E2 một phần** (icon) · **B6a, B6b, D1a** (K1, 2026-12-19, zip B6a_B6b_D1a_19122026.zip: quả hoàn chỉnh + hộp phân bón + bị động quả thành dữ liệu; trận có tốc độ thật, P/S, bạo/đỡ/phá giáp/hút máu). **Ghi chú API code hiện có (mọi chat dùng):** G.registerSource(tên, h=\>({attr_id:số})), G.setSrc(h, tên, map), G.recalc(h); mỗi module có battleData(h) (orb.js, potential.js…) trả dữ liệu hiệu ứng cho D2. **Chat làm code theo mẫu này**, không tạo kho riêng (xem A4).

### 3.1 THỨ TỰ GỢI Ý CÒN LẠI và CỤM (đi từ trên xuống)

| **\#** | **Mã**  | **Tên ngắn**                                                                                                      | **Phụ thuộc** | **Cụm** |
|--------|---------|-------------------------------------------------------------------------------------------------------------------|---------------|---------|
| 1      | A1      | Bình thử giao diện các mã đã xong, báo lỗi                                                                        | —             | (Bình)  |
| 2      | ~~B6a~~ | ~~Quả hoàn chỉnh (4 tab, 5 chỉ số, tẩy luyện)~~ *(xong 2026-12-19)*                                               | A2, Z5        | K1      |
| 3      | ~~B6b~~ | ~~Quả bị động + phân bón (ghi battleData)~~ *(xong 2026-12-19)*                                                   | B6a           | K1      |
| 4      | ~~D1a~~ | ~~Trận: tốc độ thật, bạo/đỡ/xuyên/hút máu/né, P vs S~~ *(xong 2026-12-19; né chỉ có cơ chế, nguồn né do D1b/D2b)* | A2            | K1      |
| 5      | ~~D1b~~ | ~~Trận: khống chế, DoT, hồi, phản kích~~ *(xong 2026-12-20)*                                                      | D1a           | K2      |
| 6      | ~~D1c~~ | ~~Trận: hàng, phạm vi skill, nộ~~ *(xong 2026-12-20; hình chữ thập CHƯA XÁC MINH)*                                | D1a           | K2      |
| 7      | ~~A4~~  | ~~Gom battleData các module thành một chỗ đọc cho D2~~ *(xong 2026-12-20)*                                        | D1a           | K2      |
| 8      | D2a     | Trận: bộ ngọc + tiềm lực (B3, B5)                                                                                 | D1, A4        | K3      |
| 9      | D2b     | Trận: quả bị động                                                                                                 | D1, B6b       | K3      |
| 10     | B4a     | Trang sức riêng (ảnh 009/b02/#3)                                                                                  | A2            | K3      |
| 11     | B4c     | Trang bị pet 4 ô                                                                                                  | A2            | K4      |
| 12     | B12     | Bộ Trang Bị theo nhóm                                                                                             | B4c           | K4      |
| 13     | B3e     | Soul Heart (6 ô I–VI, tăng sao)                                                                                   | A2            | K4      |
| 14     | B3f     | Hiệu quả bộ Soul Heart                                                                                            | B3e           | K5      |
| 15     | B7a     | Thần khí cổ: 5 tab chỉ số                                                                                         | A2            | K5      |
| 16     | B7b     | Thần khí: phẩm + kỹ năng chủ động                                                                                 | B7a           | K5      |
| 17     | B7c     | Thần khí: kết hợp + cộng hưởng                                                                                    | B7b           | K6      |
| 18     | D2c     | Trận: thần khí                                                                                                    | D1, B7c       | K6      |
| 19     | B8a     | Skill pet: tuyệt kỹ, cơ bản, thiên phú, bậc 12/17/18                                                              | D1c           | K6      |
| 20     | B8b     | Ấn ký                                                                                                             | B8a           | K7      |
| 21     | B8c     | Cộng hưởng, Origin                                                                                                | B8a           | K7      |
| 22     | D2d     | Trận: ấn ký, skill, Origin                                                                                        | D1, B8b, B8c  | K7      |
| 23     | D2e     | Trận: Soul Heart                                                                                                  | D1, B3f       | K8      |
| 24     | B0      | Cấp pet: EXP gốc, trần 500, mốc đột phá (phần còn lại)                                                            | B2            | K8      |
| 25     | B2a     | Công thức chỉ số theo cấp = growth × cấp                                                                          | B0            | K8      |
| 26     | A3      | Hàm kho chung giveItems/takeItems                                                                                 | —             | K9      |
| 27     | C3      | Túi, dùng/bán (4027), hộp random, VIP                                                                             | A3            | K9      |
| 28     | C1a     | Chiêu mộ: rút, vé, tỉ lệ                                                                                          | A3            | K9      |
| 29     | C1b     | Chiêu mộ: điểm, shop mảnh (= B1b)                                                                                 | C1a           | K10     |
| 30     | C2a     | Thưởng ải + nguồn rơi (= B1c)                                                                                     | A3            | K10     |
| 31     | C2b     | Quét ải, treo máy                                                                                                 | C2a           | K10     |
| 32     | B9      | Skin + dung hợp                                                                                                   | A2            | K11     |
| 33     | B11     | Thú cưỡi                                                                                                          | A2            | K11     |
| 34     | C4a     | Xúc xắc "Thám hiểm di tích"                                                                                       | A3, B7a       | K11     |
| 35     | C4b     | Tầm bảo + tháp sự kiện                                                                                            | A3            | K12     |
| 36     | C6a     | Túi Phúc + Đổi Thưởng Vui Vẻ                                                                                      | A3            | K12     |
| 37     | C6b     | Kho báu thu cưng + Tiệm đạo cụ                                                                                    | A3            | K12     |
| 38     | E6      | Trainer: Gym                                                                                                      | A3            | K13     |
| 39     | D3      | Auto và Nhanh                                                                                                     | D1            | K13     |
| 40     | D4      | Cân bằng theo video                                                                                               | D1            | K13     |
| 41     | E1      | Nhiệm vụ, điểm danh, giftcode                                                                                     | A3            | K14     |
| 42     | E2      | Icon/hiệu ứng còn thiếu (phần còn lại)                                                                            | —             | K14     |
| 43     | E3      | Công cụ mod                                                                                                       | —             | K14     |
| 44     | E4      | Log, sao lưu, đóng gói                                                                                            | —             | K15     |
| 45     | E5      | Termux / Android                                                                                                  | E4            | K15     |
| 46     | C5      | *(tùy chọn)* Đội đổi mỗi tuần                                                                                     | D1            | K15     |
| 47     | B10     | *(hạ)* Thạch bản, vũ khí, nhẫn, hero_origin_talent                                                                | B8a           | K16     |
| 48     | B1a     | Cộng chỉ số riêng theo nấc sao (cần ảnh/config)                                                                   | —             | K16     |

**Cụm** (giao một chat): K1 (B6a, B6b, D1a) · K2 (D1b, D1c, A4) · K3 (D2a, D2b, B4a) · K4 (B4c, B12, B3e) · K5 (B3f, B7a, B7b) · K6 (B7c, D2c, B8a) · K7 (B8b, B8c, D2d) · K8 (D2e, B0, B2a) · K9 (A3, C3, C1a) · K10 (C1b, C2a, C2b) · K11 (B9, B11, C4a) · K12 (C4b, C6a, C6b) · K13 (E6, D3, D4) · K14 (E1, E2, E3) · K15 (E4, E5, C5) · K16 (B10, B1a). **K1 ĐÃ XONG (2026-12-19). K2 ĐÃ XONG (2026-12-20).** Việc kế: **K3 (D2a, D2b, B4a)** (cần K2: đã xong). Song song được: K4 (B4c, B12, B3e) + K5 phần B7a, B7b.

### 3.2 DANH SÁCH MÃ VIỆC (chat gạch ở đây)

#### Đã xong

- ~~**Z1** Vào game, bỏ đăng nhập, mở khóa menu~~ *(2026-12-16)*

- ~~**Z2** Đánh ải vô hạn + thưởng + đội hình~~ *(2026-12-16/17)*

- ~~**Z3** Lên cấp pet, tiến hóa cơ bản, lưu save.json~~

- ~~**Z4** Cửa hàng; gacha 1/5/10~~ *(Bình xác nhận chạy tốt)*

- ~~**Z5** Trái cây 6.3a: code xong~~ *(chờ Bình thử → A1)*

- ~~**A2** Hàm trung tâm chỉ số + lực chiến~~ *(xong 2026-12-18, zip ThanThuGo_A2_2026-12-18.zip, chờ Bình thử giao diện)*

- ~~**B1** Sao 1→15 + mảnh + hộp pet~~ *(xong phần lõi 2026-12-18, zip ThanThuGo_B1_2026-12-18.zip, chờ thử; còn B1a/B1b/B1c ở dưới)*

- ~~**B2** Tiến hóa E1→E3~~ *(xong 2026-12-18, zip ThanThuGo_B2_2026-12-18.zip, chờ thử; còn B2a, B2b, B2d, B2e)*

  - ~~**B2c** Hình theo thẻ~~ *(xong 2026-12-18, zip ThanThuGo_B2c_2026-12-18.zip)*

- ~~**B3** Ngọc (5131–5137, bộ ngọc, hộp ngọc)~~ *(xong 2026-12-18, zip ThanThuGo_B3_2026-12-18.zip; B3a hộp ngọc, B3b dữ liệu bộ ngọc, B3c gộp zip: xong; B3d chưa làm: ràng buộc dòng chính/phụ CHƯA XÁC MINH)*

- ~~**B4** Vòng tay (4691–4694)~~ *(xong 2026-12-18, zip ThanThuGo_B4_2026-12-18.zip, chờ thử)*

- ~~**B5** Tiềm lực = thiên phú 9 tầng (5191–5193)~~ *(xong 2026-12-18, chờ thử; còn B5b, B5c, B5d)*

#### Việc mở còn dính từ các mã đã xong (giữ nguyên mã của file UPDATE; chi tiết ở THANTHUGO_LICHSU_CODE.md)

- **A1** Bình thử giao diện: Z5 quả, A2 lực chiến, B1, B2, B2c, B3, B4, B5, E2, **B6a/B6b/D1a (K1: bón quả nhiều lần rồi xem quả có hiện "đã bón"; mở Hộp Phân Bón; đánh ải xem số bạo/đỡ/né nhảy trên đầu pet)**; danh sách lỗi dưới đây *(chưa có lỗi nào được báo)*

- **B1a** Cộng chỉ số riêng theo nấc sao (cần ảnh nâng sao/config)

- **B1b** Điểm đổi mảnh + shop mảnh → làm cùng **C1b**

- **B1c** Nguồn rơi mảnh pet → làm cùng **C2a**

- **B2a** Công thức chỉ số theo cấp gốc (growth × cấp) → mã **B2a** trong K8

- **B2b** CHƯA XÁC MINH nguyên liệu E2/E3 pet 101–116 (cần ảnh)

- **B2d** 6 pet 301–306 không có chuỗi thẻ → E2

- **B2e** uplevel_skill/passitive_skill chưa dùng → B8/D1/D2

- **B3d** Ràng buộc dòng chính/phụ của ngọc (CHƯA XÁC MINH)

- **B5b** Loại theo số bạn còn sống + 102 bị động theo lượt (battleData có sẵn, battle.js chưa dùng) → D1/D2

- **B5c** CHƯA XÁC MINH nguyên liệu mở tầng bằng pet, career 1/2/3, hoàn phí reset

- **B5d** Nguồn rơi vật phẩm 10056 → C2/C3

#### B. Nuôi pet (chưa làm)

- **B0** Cấp pet 1→500: EXP gốc, trần theo thẻ (đã có ở B2, levCapMax mặc định 200; gốc = 500), mốc đột phá

- **B3e** Soul Heart: 6 ô I–VI, sao, tăng sao *(mới; hero_heart_soul\_\*; trước nằm trong B10)*

- **B3f** Hiệu quả bộ Soul Heart (2/4 món), ghi battleData *(mới)*

- **B4a** Trang sức riêng từng pet *(config chưa tìm ra gói; ảnh 009/b02/#3 có màn: dùng ảnh để tra từ khóa)*

- **B4c** Trang bị pet 4 ô (Lõi, Rubik, Trang Sức, Cánh) *(mới, ảnh 038/b02/#1)*

- **B12** Bộ Trang Bị theo nhóm *(ảnh 032/b02/#3)*

- ~~**B6a** Quả hoàn chỉnh (4 tab, 5 chỉ số, tẩy luyện)~~ *(xong 2026-12-19, zip B6a_B6b_D1a_19122026.zip: đối chiếu config + main.min.js; sửa lỗi cờ raise (client chỉ coi raise===1 là đã bón, server cũ tăng 2,3… làm sau lần bón thứ 2 client tưởng chưa bón); save cũ tự đổi; chờ Bình thử → A1)*

  - còn thiếu → B6c bên dưới

<!-- -->

- ~~**B6b** Quả bị động + phân bón~~ *(xong 2026-12-19, zip B6a_B6b_D1a_19122026.zip: berry_fx.js + berry_passive.json (15 quả x 5 sao từ skill_passivity_json), battleData của quả; Hộp Phân Bón 10153 mở/chọn bằng 4023/4025 có sẵn (B1) + tặng 20 hộp qua berry.json giftItems; chạy bị động trong trận = D2b)*

- **B6c** *(mới)* Lượng bón mỗi lần (hiện ceil(giới hạn/raiseSteps) mỗi dòng), cách chọn nguyên tố khi tẩy luyện và giá trị bậc/sao sau tái sinh: **CHƯA XÁC MINH** (logic nằm ở server gốc, client không có) – cần ảnh/video đối chiếu (video 035 \[04:16–04:57\], 021 \[03:29, 10:20\])

- **B7a** Thần khí cổ: 5 tab chỉ số

- **B7b** Thần khí: phẩm + kỹ năng chủ động

- **B7c** Thần khí: kết hợp (bộ, vạn năng) + cộng hưởng

- **B8a** Skill pet: tuyệt kỹ, cơ bản, thiên phú 1–4, bậc 12/17/18

- **B8b** Ấn ký

- **B8c** Cộng hưởng, Origin, tiến hóa cộng hưởng

- **B9** Skin + dung hợp

- **B10** *(hạ)* Thạch bản (5040–5041), vũ khí, nhẫn, hero_origin_talent, nguồn gốc *(thiên phú gốc đã làm ở B5; linh hồn Soul Heart tách ra B3e/B3f)*

- **B11** Thú cưỡi

- **A3** Hàm kho chung giveItems/takeItems *(tách từ C3)*

- ~~**A4** Gom battleData của các module thành một chỗ đọc cho D2~~ *(xong 2026-12-20, zip D1b_D1c_A4_20122026.zip: battle_data.js: A4.add(tên, h=\>module.battleData(h)), mỗi mục ra kho có src, type, hero_uid; A4.install(B,ctx) đăng ký registerFx('a4'); nguồn lỗi không làm hỏng trận; tắt nguồn khi thử: TTG_BOFF=orb. Ngọc/tiềm lực chỉ ra mục khi pet có bộ ngọc/tầng tiềm lực hợp lệ)*

#### C. Chiêu mộ, kinh tế, thưởng

- **C1a** Chiêu mộ: rút 1/10, vé trước kim cương, tỉ lệ, "thử rút"

- **C1b** Điểm chiêu mộ, shop mảnh, vé giới hạn *(gồm B1b)*

- **C2a** Thưởng ải, đồ rơi *(gồm B1c, B5d)*

- **C2b** Quét ải (10008), treo máy (10003, 10006, 10007, 10009)

- **C3** Túi: bán đồ 4027, hộp random, VIP

- **C4a** Bàn xúc xắc "Thám hiểm di tích"

- **C4b** Tầm bảo + tháp sự kiện

- **C5** *(tùy chọn)* Đội đổi mỗi tuần

- **C6a** Túi Phúc + Đổi Thưởng Vui Vẻ

- **C6b** Kho báu thu cưng + Tiệm đạo cụ

#### D. Trận đấu

- ~~**D1a** Tốc độ thật, bạo/kháng bạo/đỡ/xuyên/hút máu/né, P vs S~~ *(xong 2026-12-19, zip B6a_B6b_D1a_19122026.zip: battle.js mới + battle.json; xếp lượt theo attr 24, P/S theo atk_type, bạo/Crit INT/kháng bạo, đỡ + Block INT, phá giáp (attr 9), hút máu (29), DMG Boost/RDCT + tăng-giảm theo vật lý/đặc biệt, BOSS, nộ; trần 15 hiệp; cờ hiển thị 2 bạo, 4 đỡ, 64 né lấy từ client; kho hiệu ứng registerFx; chờ Bình thử → A1)*

  - còn thiếu → D1d bên dưới

- **D1d** *(mới)* Tăng/giảm sát thương theo hệ (attr 44–53) + khắc chế (cờ 256 Restrain), tốc độ gốc riêng từng pet (hiện mọi pet = 100, chỉ ngọc/vòng tay/… cộng thêm), nguồn **né** (buff; D1b/D2b), chỉ số phụ của địch (hiện = enemy.secondaryRatio x trung bình đội mình): công thức gốc **CHƯA XÁC MINH**

- ~~**D1b** Khống chế, DoT, hồi, phản kích~~ *(xong 2026-12-20, zip D1b_D1c_A4_20122026.zip: battle_fx.js (trạng thái trong trận) + skillfx.js (đọc mô tả skill config thành dữ liệu; 128/148 skill chơi được đọc hết, còn lại ghi ở skill_fx_report.txt, sửa tay ở skill_fx_override.json). Có: đóng băng/choáng/石化/沉睡/缠绕 (mất lượt), tê liệt (chỉ còn đại chiêu), câm (không đại chiêu), hỗn loạn (đánh đồng đội), chế giễu, độc/bỏng/chảy máu/寄生种子 (tick cuối đại hiệp, cộng tầng, BOSS miễn DoT theo %HP), hồi máu, hồi theo lượt, khiên, phản thương, phản kích, giải trừ/không thể giải trừ, miễn khống chế, bất tử, buff/debuff chỉ số có số hiệp + số tầng, 易伤, hút máu theo skill, chém tử, sát thương thật thêm, 力量代价. Gửi client đúng buff_change (1 hiện, 4 thêm tầng, 3 đổi hiệp, 2 xóa) và buff_event2 cho DoT/HoT. Hệ số: battle.json -\> fx)*

- ~~**D1c** Hàng, phạm vi, nộ đúng gốc~~ *(xong 2026-12-20, zip D1b_D1c_A4_20122026.zip: battle_target.js: lưới 2 cột x 3 dòng theo toạ độ fight_config_json (pos 4,5,6 = hàng TRƯỚC, 1,2,3 = hàng SAU; đổi ở battle.json -\> grid), phạm vi toàn thể/hàng trước/hàng sau/横排 (cùng dòng)/ngẫu nhiên N/HP thấp nhất/ATK cao nhất, đơn thể ưu tiên hàng trước; nộ +50 mỗi lượt, đại chiêu khi đủ, trừ nộ theo điểm (angerPointScale), anger_on_kill, hồi chiêu đại chiêu fx.ultCooldown (mặc định 0 = tắt), đánh thêm (额外攻击, giết xong ra đòn lại, crit_extra_attack tối đa 1/hiệp))*

- **D1e** *(mới)* Rà 20 skill pet chưa đọc hết mô tả (skill_fx_report.txt: tỉ lệ kích hoạt tiểu kỹ năng, 守护 chia sát thương, 暴击封印, 识破, 梦魇, 恶性创口, 破灭之愿, 标记逆鳞…), đối chiếu số liệu với video (độc: config 1%/tầng, ghi chú video 2%/tầng; hồi chiêu đại chiêu 4 hiệp) rồi chỉnh skill_fx_override.json/battle.json: **CHƯA XÁC MINH**

- **D2a** Bộ ngọc + tiềm lực trong trận

- **D2b** Quả bị động trong trận

- **D2c** Thần khí trong trận

- **D2d** Ấn ký, skill, Origin trong trận

- **D2e** Soul Heart trong trận *(mới)*

- **D3** Auto và Nhanh

- **D4** Cân bằng theo video

#### E. Phụ, mod, đóng gói

- **E1** Nhiệm vụ, điểm danh, giftcode cục bộ

- **E2** Icon/hiệu ứng còn thiếu *(làm dở: xong B2c hình xương + iconfix.js icon đầu pet; còn thiếu hiệu ứng h50702/hh0063/h51302, hình/icon thật của 22 pet 175–190, 301–306)*

- **E3** Công cụ mod

- **E4** Log, sao lưu, đóng gói 1-click

- **E5** Termux / Android

- **E6** Trainer: Gym, cấp bậc, bộ sưu tập

#### Bỏ (đã chốt)

Đấu trường, xếp hạng (kể cả BXH tiêu kim cương), PvP, guild, đấu giá, bạn bè, chat, nạp tiền.

### 3.3 LỆNH CHI TIẾT TỪNG MÃ (chỉ các mã chưa làm; mã đã xong xem THANTHUGO_LICHSU_CODE.md)

**Cách dùng:** dán **KHỐI CHUNG** (Phụ lục A, đã cập nhật ở mục 2.7) + lệnh bên dưới. Mỗi mã: **Cần gì · Làm · Xong khi**. Giới hạn gốc: COCHEGAME.md. **Mọi mã B phải theo mẫu đang có:** nguồn chỉ số qua G.registerSource/setSrc/recalc, hiệu ứng trận qua battleData(h) của module, lưu save.json, hệ số ở .json riêng, mã gói tra packets.json.

**A1 – Thử giao diện, sửa lỗi** *(Bình làm trước, ra danh sách lỗi)*

- Cần: ảnh chụp lỗi + dòng chữ trong cửa sổ đen.

- Làm: theo lệnh A1 ở Phụ lục A: tìm nguyên nhân (2 dòng), sửa ít file nhất, test lại, không đụng tính năng khác; gạch từng lỗi trong danh sách lỗi dưới A1.

- Xong khi: Bình báo hết lỗi. **Danh sách lỗi:** *(Bình/chat điền: - \[ \] lỗi 1: …)*

**A3 – Kho đồ và tiền tệ**

- Cần: bộ code; item\_\* trong config (item_use_json, item_sell_json, bảng vật phẩm).

- Làm: bag.js với giveItems(save, list), takeItems(save, list) (kiểm tra đủ, trả lỗi rõ), hasItems; đăng ký **tiền tệ**: vàng, kim cương, Mảnh Tiềm Lực, vé chiêu mộ, vé tầm bảo, mảnh thần khí, đá tăng bậc, điểm các loại; đồ khởi đầu ở bag.json; phát gói cập nhật túi/tiền cho client. **Mọi mã khác phải gọi các hàm này.**

- Xong khi: Túi hiện đúng số lượng sau mỗi thao tác, trừ thiếu bị chặn, lưu/đọc lại đúng.

**A4 – Gom battleData cho D2**

- Cần: code hiện có (orb.js, potential.js, bracelet.js… mỗi module có battleData(h)), battle.js.

- Làm: hàm collectBattleData(heroes) gom battleData của mọi module (ngọc, tiềm lực, quả, thần khí, Soul Heart, ấn ký…) thành danh sách hiệu ứng theo pet; D2a–D2e chỉ đọc từ đây. **Không đổi** G.calcHero. Module mới đăng ký battleData theo cùng mẫu.

- Xong khi: in thử danh sách hiệu ứng của một đội đã mặc ngọc + tiềm lực ra đủ các dòng.

**B0 – Cấp pet 1→500 (phần còn lại)**

- *Đã có (B2):* trần cấp theo thẻ (evo.json: levCap, levCapMax mặc định 200; max_lev gốc: sao 5=100, 6=140, 7=180, 8=220, 9=260, 10=300 … 15=500).

- Cần: hero_level\_\*/hero_exp\_\* (config), main.min.js. Nguồn: ảnh 009/b02/#5 (Lv.500).

- Làm: bảng EXP theo cấp, **trần 500**, nút "Nhấn giữ để tăng cấp liên tục", mốc **đột phá** (nguyên liệu, trần cấp theo bậc đột phá); hệ số ở level.json; chỉ số theo cấp qua calcHero.

- Xong khi: một pet lên 1→500 (có cheat EXP để thử), bị chặn đúng ở mốc đột phá, lưu lại đúng.

**B3e – Soul Heart**

- Cần: hero_heart_soul\_\* (đối chiếu client trước), ảnh 035/b01/#11 và 035/b02/#1; Rương Soul Heart trong Túi.

- Làm: 6 ô I–VI mỗi pet, mỗi ô có **sao**, "Tăng Sao", "Chọn Nhanh", "Tháo nhanh"; cộng HP/P.ATK/P.DEF/S.ATK/S.DEF qua calcHero; Soul Heart cao cấp làm nguyên liệu tiêu hao (có hộp xác nhận); mở Rương Soul Heart.

- Xong khi: lắp đủ 6 ô, chỉ số + lực chiến đổi, tăng sao được, lưu lại.

**B3f – Hiệu quả bộ Soul Heart**

- Cần: bảng bộ trong hero_heart_soul\_\*; ảnh 035/b01/#11 (Bộ Rồng 2 món: từ hiệp 3 ATK +15%; Bộ Ác 2 món: +7% DMG cho Pet ATK; Bộ Ác 4 món: đánh giảm 30% hồi HP địch 1 lượt).

- Làm: tính số món cùng bộ, hiện dòng "Hiệu quả bộ"; **ghi thành dữ liệu hiệu ứng** vào kho A4 (điều kiện hiệp, tác dụng); phần chỉ số tĩnh qua calcHero.

- Xong khi: mặc 2/4 món hiện đúng dòng bộ; dữ liệu có trong kho hiệu ứng.

**B4a – Trang sức riêng**

- Cần: bảng acc/jewel/ornament (tra packets.json), ảnh 009/b02/#3, video 035 \[06:03, 13:50\], 009 \[07:49\].

- Làm: mỗi pet 1 trang sức, nâng cấp tốn **2 loại nguyên liệu** (ví dụ 1240 và 12565), cộng Crit INT, HP Pet %, Pet tấn công %, HP, S.ATK (hiện "hiện tại ➚ sau khi nâng"); acc.json cho giá.

- Xong khi: nâng 1 trang sức làm lực chiến tăng đúng và lưu được.

**B4c – Trang bị pet 4 ô** *(CHƯA XÁC MINH tên chính thức)*

- Cần: ảnh 038/b02/#1 (Lõi, Rubik, Trang Sức, Cánh có sao), hero_equip\_\* hoặc bảng tương ứng; Túi tab Trang bị.

- Làm: 4 ô trang bị mỗi pet, mặc/tháo/đổi, sao trang bị, nâng cấp, cộng chỉ số qua calcHero; "Thao nhanh". Nếu bảng không có thì **liệt kê bảng ứng viên trước**, không tự bịa.

- Xong khi: mặc đủ 4 ô, chỉ số + lực chiến đổi, lưu lại.

**B12 – Bộ Trang Bị theo nhóm**

- Cần: B4c, ảnh 032/b02/#3 (Nhóm Y Tá: 4 hiệp đầu Pet Cỏ/Ánh sáng +6% trị liệu nhận mỗi hiệp; "Thuộc tính Bộ", "Đổi Hết T.Bị").

- Làm: tính bộ theo nhóm, hiện hiệu quả bộ, **ghi dữ liệu hiệu ứng** (kho A4), "Đổi Hết T.Bị".

- Xong khi: mặc đủ nhóm hiện đúng hiệu quả bộ và dữ liệu hiệu ứng.

**B6a – Quả hoàn chỉnh**

- Cần: Z5 đã được Bình thử (A1), ảnh 035/b01/#6, 040/b02/#4, video 035 \[04:16–04:57\], 021 \[03:29, 10:20\].

- Làm: màn **Berry** 4 tab (Bồi Dưỡng / Đột Phá / Tăng Sao / Tẩy Luyện); **5 chỉ số bồi dưỡng** (HP, S.ATK, DMG Boost, Guard Break, DMG RDCT) có giá trị hiện/tối đa; "Đổi Berry", "Bồi dưỡng 1 lần", "Bồi dưỡng nhanh", "Tháo nhanh"; **tẩy luyện** (khóa/reroll dòng); sao quả; quả đang dùng cho pet khác thì cảnh báo ("Hiện pet khác đã mang Berry"). berry.json.

- Xong khi: mọi tab hoạt động, chỉ số quả vào calcHero, lưu lại.

**B6b – Quả bị động + phân bón**

- Cần: B6a, ảnh 040/b02/#1,#4 (Hộp Phân Bón Berry; Cheri/Pear/Spelon).

- Làm: **Hộp Phân Bón** (chọn 1 trong 4 phẩm chất, +/−10), dùng phân bón; **kỹ năng bị động quả** ghi dữ liệu: Cheri (tử vong → xóa debuff đội tấn công cao), Pear (HP thấp → xóa và miễn debuff, tăng DMG RDCT), Spelon (HP thấp → tăng Crit và Crit INT); video: HP \< 20% xóa debuff, giảm 35% sát thương 3 hiệp (CHƯA XÁC MINH).

- Xong khi: quả bị động nằm đủ trong kho hiệu ứng, UI không lỗi.

**D1a – Trận: chỉ số thật cơ bản**

- Cần: battle.js, skill_initiative_json/skill_passivity_json (cột behavior, atk_type, skill_range), ảnh trận 035/b02/#5–6.

- Làm: xếp lượt theo **tốc độ thật**; **P vs S** (vật lý/đặc biệt dùng P.DEF/S.DEF đúng loại); bạo/kháng bạo/**Crit INT**, **đỡ (Block)**, xuyên thủng, hút máu, né; **DMG Boost/DMG RDCT/Guard Break/BOSS DMG Boost**; trần **15 hiệp**. Hệ số ở battle.json.

- Xong khi: 10 trận liên tiếp không lỗi, client phát lại không đơ, thấy bạo/đỡ/xuyên đúng.

**D1b – Khống chế, DoT, hồi, phản kích**

- Cần: D1a, video 002, 004, 017, 018, 019.

- Làm: **đóng băng, tê liệt, khống chế tâm trí** (đánh đồng đội), **trúng độc** (tối đa 25 tầng, 2% HP/tầng, 10 hiệp), **DMG duy trì**, hồi máu, **phản kích**, khiên, miễn khống chế, bất tử, **giải trừ/không thể giải trừ**, "duy trì N hiệp, tối đa N tầng"; phát đúng skill_event/buff cho client.

- Xong khi: mỗi hiệu ứng xuất hiện đúng trong ít nhất một trận thử và phát lại bình thường.

**D1c – Hàng, phạm vi, nộ**

- Cần: D1a; video 005, 011, 019.

- Làm: hàng **trước/giữa/sau**; phạm vi **toàn thể / hàng / HP thấp nhất / ngẫu nhiên N**; **hình chữ thập** (CHƯA XÁC MINH); **nộ** đúng gốc (nạp, hồi khi liên sát, ulti hồi chiêu 4 hiệp); đánh thêm khi bạo (tối đa 1/hiệp).

- Xong khi: các kiểu phạm vi chọn đúng mục tiêu, ulti tốn nộ + hồi chiêu đúng.

**D2a – Bộ ngọc + tiềm lực trong trận**

- Cần: D1, A4; battleData(h) của orb.js (bộ ngọc) và potential.js (tiềm lực; gồm loại theo số bạn còn sống và 102 bị động theo lượt = B5b).

- Làm: đọc dữ liệu từ A4, thực thi: chỉ số bộ ngọc mà battle.js chưa dùng (attr 117, 125, 127), bị động tiềm lực theo lượt; hiệu ứng "mỗi 4 lượt +10%", "từ hiệp 4 +15% bạo" của bộ ngọc là CHƯA XÁC MINH (config không có), chỉ làm khi có ảnh.

- Xong khi: mỗi hiệu ứng có dữ liệu thật xuất hiện đúng trong ≥1 trận thử.

**D2b – Quả trong trận** (cần D1, B6b): thực thi bị động quả theo điều kiện HP/tử vong; **Xong khi** mỗi bị động chạy đúng ≥1 trận.

**B7a – Thần khí cổ: 5 tab chỉ số**

- Cần: gói 5101, god\_\*/artifact\_\* (tra packets.json tên m chứa god, artifact), ảnh 019/b01/#2–3, video 019, 021 \[07:27–13:44\].

- Làm: tab **Cường hóa, Đột phá (mở ở cấp 150: CHƯA XÁC MINH), Tăng sao, Tôi luyện (mở ở cấp 50: CHƯA XÁC MINH), Cộng hưởng**; hiện **Lực chiến thần khí**, thuộc tính; mặc/tháo, pet dùng; chỉ số qua calcHero; artifact.json.

- Xong khi: mặc thần khí đổi chỉ số và lực chiến, mọi tab không lỗi.

**B7b – Phẩm + kỹ năng chủ động**

- Làm: phẩm **Chí Tôn/Thần Thoại** (huy hiệu); **chỉ phẩm thần thoại mới có kỹ năng**; kỹ năng chủ động đầu trận (ví dụ "hủy diệt toàn bộ trong 2 lượt, 26% sát thương") **ghi dữ liệu**; sao vàng→đỏ→trắng (CHƯA XÁC MINH).

- Xong khi: kỹ năng thần khí nằm trong kho hiệu ứng.

**B7c – Kết hợp (bộ) + cộng hưởng**

- Làm: **Hiệu quả Kết hợp** theo số đơn vị cùng loại (ví dụ "≥3 đơn vị bảo vệ → phản kích 100% ATK, hồi 50% sát thương phản kích"; "≥3 \[Thợ Săn\] đánh địch có \[DMG duy trì\] +12% DMG"), loại: thợ săn, bảo vệ, rồng nước…; **kết hợp vạn năng** thay ô nào cũng được; **cộng hưởng cấp** tăng thuộc tính cơ bản; **ghi dữ liệu**.

- Xong khi: đủ bộ kết hợp thì hiện đúng bộ, dữ liệu có trong kho.

**D2c – Thần khí trong trận** (cần D1, B7c): thực thi kết hợp + kỹ năng chủ động; **Xong khi** mỗi hiệu ứng chạy đúng ≥1 trận.

**B8a – Skill pet**

- Cần: bảng skill\_\* (config), D1c, ảnh 009/b02/#5 (Tuyệt Kỹ, Skills, Thiên phú 1–4), video 001, 005, 011, 012, 014, 017, 018.

- Làm: hiển thị và chạy **tuyệt kỹ, skill cơ bản, thiên phú 1–4** (điều kiện kích hoạt: HP%, đầu trận, mỗi lượt, tối đa tầng); **bậc 12/17/18** đổi hiệu ứng skill (CHƯA XÁC MINH hệ thống nào); skill theo E/sao.

- Xong khi: 3 pet mẫu (một tank, một sát thương, một khống chế) hiện đúng mô tả skill và chạy đúng trong trận.

**B8b – Ấn ký:** pet có ấn ký (đòn 1 gieo ấn, cuối hiệp nổ 90% ATK, +25% sát thương hàng sau, 10% sát thương hồi máu — ví dụ Rayquaza; Trừng Phạt: mỗi dấu +5% S.ATK, +2% sát thương bạo, không thể xóa, tối đa 2). **Xong khi** ấn ký ghi dữ liệu và chạy trong trận thử. **B8c – Cộng hưởng, Origin:** hero_origin\_\*; cấp cộng hưởng tăng thuộc tính; **tiến hóa cộng hưởng**; đội Origin (video 023 \[03:12\]); giới hạn "hai hạng sao" (CHƯA XÁC MINH). **Xong khi** cộng hưởng đổi chỉ số, dữ liệu hiệu ứng đủ. **D2d – Ấn ký/skill/Origin trong trận** (cần D1, B8b, B8c): thực thi từng loại. **Xong khi** mỗi loại xuất hiện đúng ≥1 trận.

**C3 – Túi, dùng/bán, VIP:** tab Túi (Nguyên liệu/Tiêu hao/Mảnh/Trang bị/Berry/Ngọc), dùng/bán (4021, 4024, 4027; item_use_json, item_sell_json), **VIP** (cấp, đặc quyền cơ bản; VIP tối đa ≥ 20, CHƯA XÁC MINH), quà VIP tuần. **Xong khi** Túi hiện đủ loại, dùng/bán đúng, VIP đúng cấp. **C1a – Chiêu mộ rút:** vé trước, hết vé dùng kim cương; rút 1/10; bảng tỉ lệ (chest\_\*/hero_box…, nếu chưa rõ tên bảng thì liệt kê ứng viên); chế độ **thử rút** miễn phí; gacha.json. **Xong khi** rút 100 lần ra phân bố hợp lý, trừ vé/kim cương đúng. **C1b – Điểm, shop, vé giới hạn:** điểm chiêu mộ (ví dụ 3.000 điểm = 50 mảnh; 500 điểm = 1 con: CHƯA XÁC MINH), cửa hàng đổi mảnh, **vé giới hạn** pool riêng, bảo hiểm (CHƯA XÁC MINH có không). **Xong khi** điểm và mảnh tích/đổi đúng.

**C2a – Thưởng ải:** xu, kim cương, EXP, đồ rơi (mảnh/ngọc/quả); reward.json. **C2b – Quét/treo máy:** quét ải (10008), treo máy (10003, 10006, 10007, 10009), danh sách chương/ải của tab Thám (dun_basic_json, dun_afk_json). **Xong khi** đánh/quét/treo ra thưởng thật vào túi, còn sau khi mở lại. **B9 – Skin + dung hợp:** mua, mặc, đổi hình; dung hợp bật kỹ năng skin; fashion/skin trong packets.json; thiếu ảnh ghi thieu_hinh.txt (chuyển E2). **Xong khi** mặc được skin có hình và lưu lại.

**B11 – Thú cưỡi:** ảnh 032/b02/#2 (Miraidon: cấp 108→109, HP +946, ATK +140, tiêu hao cấp kế 179/560, Tăng Cấp Nhanh, tăng bậc, đổi trang bị); chỉ số qua calcHero. **Xong khi** nâng cấp thú cưỡi đổi lực chiến. **C4a – Bàn xúc xắc:** ném xúc xắc trên bản đồ ô, ô thưởng (mảnh thần khí, tinh thạch thần bí, quả thần kỳ, phân bón quả), ô nhảy; event_dice.json; mở vô hạn (tham số); mảnh thần khí vào B7. **Xong khi** đi hết một vòng nhận đủ thưởng. **C4b – Tầm bảo + tháp sự kiện:** mở ô theo vé, đồ lớn **gần cuối**, mốc thưởng (mốc 3 kiếm), đổi điểm; tháp "Đường Rừng Nhiệt Đới" (tầng 101–104, thưởng mốc tầng 50/100, Tạo lại 3 lần, Túi Bùa). **Xong khi** mở ô nhận đủ thưởng, mốc đúng.

**C6a – Túi Phúc (Bingo 4×4):** 16 ô số, mở 1/5 lần, "Thay thế giải thưởng", "Làm mới"; **Đổi Thưởng Vui Vẻ** (đổi vật phẩm sự kiện, "Số lần còn"). **C6b – Kho báu thu cưng** (lật ô, lượt còn) + **Tiệm đạo cụ** (Đá Tăng Bậc **300.000 vàng**, "Lượt còn mua 1/1", Làm mới 98/20.000: giá từ ảnh 009/b01/#2). **E6 – Trainer/Gym:** Phòng danh vọng, Gym Hoenn, đội hình vượt ải, cấp bậc, bộ sưu tập. **Xong khi** mỗi mục mở được, nhận thưởng đúng, lưu lại.

**D3** nút Auto (đánh liên tục ải tiếp) và Nhanh (bỏ hoạt ảnh, nhận thưởng ngay; tìm cờ/gói client trong main.min.js). **D4** dùng số video (lực chiến 100–575M/pet, sát thương test 40–50M/đòn, acc top ~9 tỉ) chọn thang số trong battle.json/reward.json; ải 1 dễ, tăng đều; chế độ dễ/chuẩn/khó. **E1** nhiệm vụ hằng ngày, điểm danh, quà online (6020–6021), nhiệm vụ phiêu lưu (6030–6035), **giftcode cục bộ** (giftcode.json).

**E2** quét ảnh/xương client xin mà APK thiếu → thieu_hinh.txt + ảnh mặc định bật/tắt. **E3** đọc/ghi cq\_\*.json theo tên cột, thêm pet mới, trang quản lý localhost. **E4** unhandled.log/error.log, sao lưu save.json tự động (5 bản), nhiều save, zip 1-click. **E5** Termux/Android (gửi node -v + ảnh lỗi). **C5** đội đổi mỗi tuần (weekly.json). **B10** thạch bản (hero_stone_skill_json, hero_slate_skill_json, 5040–5041), vũ khí, nhẫn, linh hồn, thiên phú gốc, nguồn gốc — mỗi chat một cái, theo mẫu B3.

**D2e – Soul Heart trong trận** (cần D1, B3f): thực thi hiệu quả bộ Soul Heart (từ hiệp 3 ATK +15%, +7% DMG cho Pet ATK, đánh giảm 30% hồi HP địch 1 lượt). **Xong khi** mỗi hiệu ứng chạy đúng ≥1 trận.

### 3.4 VIỆC CÒN LẠI VỀ DỮ LIỆU VIDEO (không phải code)

- Xem nốt **39 bảng ảnh** (chat phân tích lệnh L1); cập nhật COCHEGAME.md.

- Phân tích video **041–100** (chọn video có chữ "ải", "hầm ngục", "thám hiểm", "Trainer", "hướng dẫn", "tân thủ", "update").

- Bình ghi lỗi từ A1 ngay dưới mã A1.

## 4. NHẬT KÝ BÀN GIAO (mỗi chat ghi thêm một mục ở CUỐI; không xóa mục cũ)

**Mẫu mục (sao chép và điền):**

### \[ddmmyyyy\] Chat số … – mã đã làm: Ma1, Ma2, Ma3

\- Đã xong: …

\- Thiếu/làm dở: … (vì sao, cách làm tiếp)

\- Lỗi biết: …

\- File xuất: Ma1_Ma2_Ma3_ddmmyyyy.zip (cách đưa vào game: chép đè / bước đặc biệt)

\- Yêu cầu chat sau: làm mã … (cần file: …)

\- Phát hiện mới: … (đã thêm mã … vào mục 3)

### \[18122026\] Chat lập kế hoạch + gộp trạng thái – mã đã làm: không code

- Đã xong: viết lại file tiến trình với **trạng thái thật** (A2, B1, B2, B2c, B3, B4, B5 đã xong), tách mã con cho phần chưa làm, tạo COCHEGAME.md; giữ V2 ở Phụ lục A; file UPDATE cũ giữ nguyên thành THANTHUGO_LICHSU_CODE.md.

- Thiếu: chưa xem 39/48 bảng ảnh; chưa đối chiếu config/main.min.js (không có file); công thức EXP/sao/lực chiến CHƯA XÁC MINH.

- Yêu cầu chat sau: **K1 (B6a, B6b, D1a)**, hoặc **K4 (B4c, B12, B3e)**, hoặc **K5 phần B7a, B7b** (chạy song song được). Cần file: ThanThuGo_B4_2026-12-18.zip (hoặc mới hơn), main.min.js, config.zip.

### \[19122026\] Chat K1 – mã đã làm: B6a, B6b, D1a

- Đã xong: **B6a** quả (đối chiếu berry\_\*\_json + main.min.js; sửa lỗi cờ raise làm client tưởng quả chưa bón; save cũ tự đổi; tặng 20 Hộp Phân Bón 10153 một lần). **B6b** kỹ năng bị động 15 quả x 5 sao thành dữ liệu (berry_passive.json, berry_fx.js, battleData của quả); quả 70001–70003 (+500 HP / +100 P.ATK / +100 S.ATK trong trận) chạy luôn trong trận. **D1a** battle.js mới: tốc độ thật, P/S, bạo/kháng bạo/Crit INT, đỡ/Block INT, phá giáp, hút máu, tăng-giảm sát thương, BOSS, trần 15 hiệp, registerFx (kho hiệu ứng theo module). Hệ số ở battle.json.

- Phát hiện từ client (main.min.js): cờ hiển thị trận FloatFlag = Back 1, Smash(bạo) 2, Defense(đỡ) 4, Athanasy 8, Invincible 16, Shield 32, Dodge(né) 64, Withstand 128, Restrain 256, Numbness(tê liệt) 2048, Silence 4096, Frozen 8192, Dizziness 16384, Rebound 32768, Firing 65536, Toxicosis 1\<\<17, Confusion 1\<\<18 → dùng cho D1b. Kỹ năng bị động: cột \[name, can_trigger_on_control, cd, lv, skill_type, ttype, basic_id, desc, id, icon\]; client KHÔNG có logic bị động (chỉ mô tả) nên số/điều kiện lấy từ mô tả config.

- Thiếu/làm dở: quả bị động CHƯA chạy trong trận (D2b). Né: có cơ chế dodge đếm lần, chưa có nguồn (quả 70007/70015, skill) → D1b/D2b. Hệ khắc chế/tăng giảm theo hệ, tốc độ gốc từng pet → D1d. Công thức sát thương gốc không có trong client nên mọi hệ số **CHƯA XÁC MINH** (cảm giác cũ giữ nguyên; chỉnh ở battle.json). Lượng bón/lần → B6c.

- Lỗi biết: đội mình hiện chưa có chỉ số phụ (bạo/đỡ/hút máu = 0) cho tới khi ngọc/vòng tay/quả/tiềm lực cộng; muốn thấy ngay hãy mặc ngọc có bạo/đỡ. Địch được tặng chỉ số phụ bằng 50% trung bình đội mình (enemy.secondaryRatio).

- File xuất: B6a_B6b_D1a_19122026.zip (chép đè; handlers.js chỉ thêm 1 dòng B.registerFx('berry',…) ngay sau BR=BRM.make(…), đã có trong zip).

- Yêu cầu chat sau: **K2 (D1b, D1c, A4)**. Cần file: ThanThuGo_B6a_B6b_D1a_19122026 (zip mới này chép đè lên bản B4) hoặc zip gộp mới nhất, main.min.js, config.zip, video 002, 004, 005, 011, 017, 018, 019 (phần phụ đề trong video_lo_001-040.md). A4 gom theo mẫu: B.registerFx(tên, (m,camp)=\>\[hiệu ứng\]) + battleData(h) của từng module (orb.js, potential.js, berry.js…). Song song được: K4 (B4c, B12, B3e), K5 phần B7a, B7b.

- Phát hiện mới: đã thêm **B6c** và **D1d** vào mục 3.2.

### \[20122026\] Chat K2 – mã đã làm: D1b, D1c, A4

- Đã xong: **D1b** trạng thái trong trận (xem mục D1b ở 3.2). **D1c** hàng/phạm vi/nộ/đòn thêm. **A4** kho battle_data.js. battle.js nối tất cả; K1 vẫn đạt (test_k1, test_k1_net, a2, b1, b3, b5).

- Phát hiện: lưới đội hình (từ fight_config_json): pos 1,2,3 x≈-240 (hàng sau), pos 4,5,6 x≈-110 (hàng trước), cùng dòng: (1,4) (2,5) (3,6). Bản K1 coi pos≤3 là hàng trước nên ĐÃ ĐỔI; nếu thử thấy ngược, sửa grid.frontPos trong battle.json. Mô tả skill trong config là chữ Trung (server gốc không có) nên skillfx.js đọc bằng mẫu câu: 128/148 skill chơi được đọc hết. buff_change.status (từ client): 1 SHOW, 2 HIDE, 3 CHANGE, 4 ADD.

- Thiếu/làm dở: tỉ lệ kích hoạt tiểu kỹ năng, 守护, 暴击封印… (mã **D1e** mới); type_bonus (đánh thêm theo hệ) → D1d; hình chữ thập chỉ có hàm crossOf, chưa skill nào dùng; né/khiên/bất tử/miễn khống chế/phản thương/phản kích đã có cơ chế, nguồn lấy từ module khác qua kho hiệu ứng: {type:'status'\|'immune_ctl'\|'undying'\|'thorns'\|'counter'\|'shield'\|'anger_on_kill'\|'crit_extra_attack'} (D2a/D2b cấp). Mọi hệ số **CHƯA XÁC MINH**.

- Lỗi biết: ThanThuGo_B5_2026-12-18.zip thiếu evo.js, bracelet.js, và growth.js trong đó cũ hơn bản Bình đính kèm (thiếu setCapFn); test chạy với growth/orb/potential Bình đính kèm + evo/bracelet giả, cần thử thêm trên game thật. Ngọc/tiềm lực chỉ ra mục trong kho A4 khi pet có bộ ngọc/tầng tiềm lực hợp lệ (kiểm bằng test_k2.js).

- File xuất: D1b_D1c_A4_20122026.zip (chép đè; handlers.js ĐỔI 1 DÒNG: xóa B.registerFx('berry',…), thêm dòng const A4=require('./battle_data');A4.add('berry',…);A4.add('orb',…);A4.add('potential',…);A4.install(B,{lineup:()=\>lineup,heroOf}); ngay sau if(sv&&sv.potential)POT.load(sv.potential);else POT.start();, đã có trong zip). Module mới sau này chỉ thêm A4.add('tên',h=\>…).

- Yêu cầu chat sau: **K3 (D2a, D2b, B4a)**, cần zip này, ThanThuGo_B4_2026-12-18.zip (đủ file), main.min.js, config.zip. **K4 (B4c, B12, B3e) do chat này làm tiếp.**

- Phát hiện mới: đã thêm **D1e** vào mục 3.2.

## PHỤ LỤC A – NỘI DUNG GỐC V2 (GIỮ NGUYÊN, KHÔNG XÓA)

*Các phần dưới đây copy nguyên từ THANTHUGO_KEHOACH_V2.md (ngày 2026-12-18). Mã mẹ (B1, B3, B4, B5…) vẫn theo lệnh gốc này; mục 3.3 thu hẹp thành mã con. Quy tắc gạch gốc đã được cập nhật ở mục 2.5; "mục 0" trong lệnh cũ nay là mục 2.*

### A.0 QUY TẮC (gốc V2) GẠCH MỤC (bắt buộc cho mọi chat)

1.  Mỗi chat chỉ làm **một mã** (ví dụ B3). Làm xong thì **xuất lại đúng file này** với mục đó được gạch: - \[ \] \*\*B3\*\* … → - \[x\] \~~\*\*B3\*\* …\~~ \*(xong 2026-12-20, chat 7, zip ThanThuGo_B3_2026-12-20.zip)\*

2.  Làm dở: **không gạch**, ghi ngay dưới mục: - làm dở: đã xong …, còn thiếu …, lỗi biết ….

3.  **Không xóa dòng cũ.** Phát hiện việc mới: thêm mục mới ở cuối nhóm với mã mới (ví dụ B3a).

4.  Cuối mỗi chat xuất: (a) file kế hoạch này đã cập nhật, (b) zip code có ngày, (c) đoạn ngắn để dán vào mục 3 của THANTHUGO_STATE.md (đã làm, chưa làm, lỗi biết, cách Bình thử).

5.  Chạy song song nhiều chat: Bình gộp các dòng đã gạch từ các bản vào **một file chính** (đừng để 2 chat cùng sửa 1 mã).

6.  Số liệu từ video chỉ là "nghe được" (phụ đề tự dịch, sai số). **Luôn ưu tiên bảng config gốc** (cq\_\*.json) và code client (main.min.js); số video dùng để kiểm tra và chọn khi bảng không rõ. Ghi nguồn số liệu: config / video 035 \[06:24\] / CHƯA XÁC MINH.

### A.1 KHỐI CHUNG (dán đầu MỌI lệnh)

> Đọc THANTHUGO_KEHOACH_V2.md (quy tắc mục 0 + mã việc của bạn), THANTHUGO_STATE.md (mục 5–7), video_lo_001-040.md, và bộ code ThanThuGo\_\*.zip mới nhất đính kèm; kèm config.zip (10 file cq\_\*.json, mỗi file là JSON riêng, gộp lại sau khi parse) và main.min.js. Làm **đúng một mã việc** bên dưới. Mã gói tin tra trong packets.json; tên cột bảng lấy từ các hàm adapter\_\* trong main.min.js; không đoán. Mỗi tính năng viết vào **file riêng**, chỉ nối vào handlers.js một dòng; mọi chỉ số cộng cho pet **đi qua hàm trung tâm trong growth.js**; dữ liệu lưu save.json; hệ số, giá, tỉ lệ để ở **file .json riêng** cho Bình chỉnh. Test bằng server thật + client giả lập gói nhị phân, rồi nói rõ phần nào **Bình cần thử trên giao diện** (kèm các bước bấm). Trả lời ngắn, không giải thích dài. Xong thì làm đúng mục 0 của kế hoạch (gạch mã, xuất kế hoạch + zip + đoạn ghi vào mục 3).

### A.2 BẢNG TIẾN ĐỘ (gốc V2, lỗi thời: xem mục 3)

### Đã xong

- ~~**Z1** Vào game, bỏ đăng nhập, mở khóa menu~~ *(2026-12-16)*

- ~~**Z2** Đánh ải vô hạn + thưởng sau trận + đội hình~~ *(2026-12-16/17)*

- ~~**Z3** Lên cấp pet, tiến hóa cơ bản, lưu save.json~~

- ~~**Z4** Cửa hàng; gacha rút 1/5/10 cơ bản~~

- ~~**Z5** Trái cây 6.3a: code xong~~ *(chờ Bình thử giao diện → mục A1)*

### A. Nền tảng (làm trước)

- **A1** Bình thử giao diện toàn bộ phần đã làm, báo lỗi để sửa

- **A2** Hàm trung tâm tính chỉ số + lực chiến (gom mọi nguồn)

### B. Nuôi pet (cốt lõi, theo video)

- **B1** Sao 1→15 (tiêu pet) + mảnh pet + hộp pet

- **B2** Tiến hóa E1→E3 (đối chiếu video)

- **B3** Soul Heart (6 ô I–VI, bộ 2/4 món) + tab Ngọc: **đối chiếu hero_heart_soul\_\* và hero_orb\_\* với client trước** *(sửa theo ảnh 2026-12-18; xem video_anh_dot1.md)*

- **B4** Trang sức riêng + vòng tay

- **B5** Tiềm lực 9 tầng (chọn 1/3) + cộng theo hệ

- **B6** Quả hoàn chỉnh (tẩy luyện, phân bón, bị động trong trận)

- **B7** Thần khí + Cổ thần khí (phẩm, kết hợp, cộng hưởng)

- **B8** Ấn ký / kỹ năng pet + cộng hưởng / tiến hóa cộng hưởng

- **B9** Skin + dung hợp

- **B10** *(hạ ưu tiên, chờ video lô sau)* Thạch bản, vũ khí, nhẫn, linh hồn, thiên phú gốc

- **B11** Thú cưỡi (mount): cấp, bậc, trang bị *(thêm 2026-12-18 từ ảnh video 032)*

- **B12** Bộ Trang Bị theo nhóm (hiệu quả bộ) *(thêm 2026-12-18 từ ảnh video 032)*

### C. Chiêu mộ, kinh tế, thưởng

- **C1** Chiêu mộ chi tiết (vé, kim cương, điểm đổi mảnh, bảo hiểm, tỉ lệ file json)

- **C2** Thưởng ải, quét ải, treo máy

- **C3** Túi đồ, VIP, tặng đồ khởi đầu, hàm giveItems/takeItems

- **C4** Sự kiện bàn xúc xắc "Thám hiểm di tích" + "Tầm bảo"

- **C5** *(tùy chọn)* Thử thách đội đổi mỗi tuần

- **C6** Túi Phúc (Bingo), Đổi Thưởng Vui Vẻ, Kho báu thu cưng, Tiệm đạo cụ *(thêm 2026-12-18 từ ảnh)*

### D. Trận đấu

- **D1** Chỉ số thật + hiệu ứng cơ bản (khống chế, xuyên thủng, bạo, đỡ, hồi, phản kích)

- **D2** Hiệu ứng của ngọc/quả/thần khí/tiềm lực/ấn ký trong trận

- **D3** Nút Auto và Nhanh

- **D4** Cân bằng độ khó theo số liệu video (battle.json)

### E. Phụ, mod, đóng gói

- **E1** Nhiệm vụ, điểm danh, giftcode cục bộ

- **E2** Icon 404 / pet thiếu hình

- **E3** Công cụ mod (sửa bảng theo tên cột, thêm tướng, trang quản lý)

- **E4** Log, sao lưu, đóng gói 1-click

- **E5** Termux / Android

- **E6** Trainer: Phòng danh vọng / Gym, cấp bậc, bộ sưu tập *(thêm 2026-12-18 từ ảnh video 032)*

**Thứ tự gợi ý:** A1 → A2 → (B1, B3, B5 song song) → B2, B4, B6, B7 → D1 → D2 → C1, C2, C3 → B8, B9 → C4 → D3, D4 → E. **Phụ thuộc:** B3–B9 cộng chỉ số **sau khi** A2 xong. D2 cần D1 và các mã B tương ứng.

### A.3 LỆNH TỪNG BƯỚC (gốc V2) (dán KHỐI CHUNG + đoạn bên dưới)

### A1 – Thử giao diện và sửa lỗi

**Đính kèm thêm:** ảnh chụp lỗi + dòng chữ trong cửa sổ đen.

> **Mã A1.** Sửa lỗi: \[mô tả: tính năng nào, bấm gì, thấy gì, mong gì\]. Tìm nguyên nhân trước (2 dòng), sửa ít file nhất, test lại, không đụng tính năng khác. Gạch từng lỗi đã sửa trong danh sách lỗi dưới mục A1, không gạch A1 cho tới khi Bình báo hết lỗi.

### A2 – Hàm trung tâm chỉ số và lực chiến

> **Mã A2.** Làm lại growth.js thành **một hàm duy nhất** calcHero(hero, save) trả về chỉ số cuối (HP, ATK, DEF, tốc độ, bạo, kháng bạo, đỡ, xuyên, né, hút máu...) và lực chiến. Mỗi nguồn là một hàm con có thể bật/tắt: cấp, sao, tiến hóa E, trang sức, tiềm lực, ngọc (kể cả bộ), quả, thần khí, vòng tay, skin, cộng hưởng. Hiện nguồn nào chưa làm thì để hàm rỗng trả 0. Tìm trong main.min.js công thức lực chiến gốc (từ khóa power, fight_power); không tìm được thì dùng công thức tạm và ghi CHƯA XÁC MINH. Gửi chỉ số ra mọi nơi cần (gói 3004, 5001, trận đấu). **Xong khi:** thay đổi 1 nguồn thì lực chiến và chỉ số trận đổi theo, không có chỗ nào tự cộng riêng.

### B1 – Sao 1→15, mảnh pet, hộp pet

**Video:** 009 \[03:59–07:02\], 038 \[01:04–02:30, 17:54\], 032 \[12:12\], 013.

> **Mã B1.** (1) **Nâng sao** từ 1 đến 15: tra bảng hero_advanced_json/hero_upgrade_json… (cột lấy từ adapter) để biết nguyên liệu mỗi nấc; theo video nâng sao **tiêu pet khác** (cùng loại/cùng hệ, Flash cần nhiều bản hơn). Làm giao diện chọn pet làm nguyên liệu, trừ pet và chỉ số tăng qua calcHero. Ghi rõ nấc sao nào cộng gì (video: 5 sao cộng Block, nấc khác cộng khống chế/bạo; CHƯA XÁC MINH). (2) **Mảnh pet**: gói tin mảnh, ghép mảnh thành pet, đổi mảnh bằng điểm. (3) **Hộp pet**: mở hộp pet theo sao (ví dụ 5 sao). Giá và số lượng để star.json. **Xong khi:** nâng được một pet lên 15 sao, pet nguyên liệu bị trừ, lực chiến đổi, thoát vào lại còn nguyên.

### B2 – Tiến hóa E1→E3

**Video:** 001–006, 013 \[09:28–10:16\], 040.

> **Mã B2.** Đối chiếu cơ chế "tiến hóa" đang có với video: pet thần thoại có 3 nấc **E1, E2, E3**; mỗi nấc cần nguyên liệu (pet cùng hệ, ngọc, trang sức, đá tiến bậc theo hệ — video 035 \[05:18\]). Đọc hero_evolution_json (next_card_id, nguyên liệu, cấp yêu cầu). Sửa/ bổ sung để nấc E đổi card_id, đổi hình, kỹ năng và chỉ số đúng. Làm evo.json cho Bình chỉnh nguyên liệu. **Xong khi:** một pet đi từ E0 đến E3, hình đổi đúng, heroes trong save cập nhật.

### B3 – Ngọc đầy đủ

**Video:** 035 \[06:24–10:00\], 026 \[09:05–10:35\], 038 \[04:36\], 013 \[22:21\], 015.

> **Mã B3.** Làm đầy đủ **ngọc (orb)**: gói 5131–5137, bảng hero_orb\_\*. (1) Cấp 1–5, nâng cấp, phân giải. (2) Mỗi ngọc có **loại** và **dòng chính/dòng phụ**; ràng buộc "dòng dưới HP thì dòng trên phải công" (video 013 \[22:21\], CHƯA XÁC MINH). (3) **Bộ ngọc kích 2/4/6 viên** theo bảng suit; mỗi bộ có hiệu ứng riêng (video: "mỗi 4 lượt +10% sát thương", "từ hiệp 4 +15% bạo", "tấn công giảm 30% hồi máu địch 1 lượt"). (4) Chỉ số ngọc cộng qua calcHero; hiệu ứng theo lượt **ghi thành dữ liệu** (để D2 dùng trong trận). (5) Mua/đổi ngọc (orb.json: giá, ví dụ 1750 × 3). **Xong khi:** mặc đủ bộ 4/6 viên thì hiện dòng bộ + chỉ số đổi + lực chiến đổi; hiệu ứng bộ nằm trong dữ liệu sẵn cho D2.

### B4 – Trang sức riêng và vòng tay

**Video:** 035 \[06:03, 13:50\], 009 \[07:49\].

> **Mã B4.** Làm **trang sức riêng của từng pet** (chỉ cần nâng cấp, tốn nguyên liệu) và **vòng tay** (nâng cấp tăng lực chiến, có "pet VIP"). Tra packets.json tên m chứa acc, jewel, bracelet, ornament; bảng tương ứng trong config (không đoán). acc.json cho giá. Cộng chỉ số qua calcHero. **Xong khi:** nâng cấp 1 trang sức riêng làm lực chiến tăng đúng và lưu được.

### B5 – Tiềm lực 9 tầng và cộng theo hệ

**Video:** 035 \[02:25–03:32, 05:18–06:03\].

> **Mã B5.** Làm **Khai phá tiềm lực**: **9 tầng, mỗi tầng chọn 1 trong 3 dòng**; có **tiềm lực theo hệ** (đồng đội cùng hệ ra trận nhận cộng HP/ATK; ví dụ video "đồng đội hệ skill, tỉ lệ HP tăng"). Tra packets.json (từ khóa potential, talent, qianli) và bảng config tương ứng. Lưu lựa chọn từng pet, cho phép đổi/ reset (giá trong potential.json). Chỉ số cộng qua calcHero; phần hiệu ứng theo hệ **ghi thành dữ liệu** để D2/đội hình dùng. **Xong khi:** chọn đủ 9 tầng, thoát/vào vẫn còn, lực chiến đổi, đồng đội cùng hệ cộng chỉ số khi vào trận.

### B6 – Quả hoàn chỉnh

**Video:** 035 \[04:16–04:57\], 021 \[03:29, 10:20\].

> **Mã B6.** Hoàn thiện **quả (berry)** sau khi Bình thử xong 6.3a (Z5): tẩy luyện dòng thuộc tính (lock/ reroll), phân bón quả, quả có **kỹ năng bị động** (ví dụ video: HP \< 20% thì xóa debuff, miễn debuff, giảm 35% sát thương 3 hiệp). Ghi kỹ năng bị động thành dữ liệu để D2 chạy trong trận. berry.json cho giá/tỉ lệ. **Xong khi:** quả bị động nằm đủ trong dữ liệu và UI quả không lỗi.

### B7 – Thần khí và Cổ thần khí

**Video:** 019, 021 \[07:27–13:44\].

> **Mã B7.** Làm **thần khí/cổ thần khí**: (1) Phẩm (Chí Tôn, Thần thoại) — **chỉ phẩm thần thoại mới có kỹ năng**. (2) **Kết hợp (bộ)**: ví dụ "≥3 đơn vị bảo vệ → phản kích 100% ATK, mỗi hiệp 1 lần hồi 50% sát thương phản kích"; loại kết hợp: thợ săn, bảo vệ, rồng nước...; **kết hợp vạn năng** thay thế ô nào cũng được. (3) **Cộng hưởng (cấp)** tăng thuộc tính cơ bản. (4) Kỹ năng chủ động đầu trận (ví dụ "hủy diệt toàn bộ trong 2 lượt, 26% sát thương"). (5) Mảnh thần khí (nguồn: C4). Tra packets.json gói 5101 và tên m chứa god, artifact. Chỉ số qua calcHero; **kỹ năng/kết hợp ghi thành dữ liệu** cho D2. **Xong khi:** mặc thần khí đổi chỉ số, bật đúng bộ kết hợp, hào quang hiện nếu client hỗ trợ.

### B8 – Ấn ký, kỹ năng pet, cộng hưởng

**Video:** 035 \[06:45–07:28\], 019 \[09:06\], 023 \[03:12\].

> **Mã B8.** Hoàn thiện **ấn ký** (pet có ấn ký: đòn 1 gieo ấn, cuối hiệp nổ 90% ATK, +25% sát thương hàng sau, 10% sát thương hồi máu — ví dụ Rayquaza) và **cộng hưởng/tiến hóa cộng hưởng** (cấp cộng hưởng tăng thuộc tính cơ bản; pet Origin). Tra skill\_\*, hero_origin\_\* trong config. Mỗi ấn ký/kỹ năng ghi thành dữ liệu trận cho D2. **Xong khi:** pet có ấn ký thể hiện đúng hiệu ứng trong trận thử.

### B9 – Skin và dung hợp

**Video:** 024.

> **Mã B9.** Làm **skin** (mua, mặc, đổi hình pet) và **dung hợp** (bật kỹ năng skin). Tra fashion, skin trong packets.json và config. Skin chỉ đổi hình nếu client có đủ ảnh; thiếu ảnh thì ghi vào thieu_hinh.txt (chuyển E2). **Xong khi:** mặc được skin có sẵn hình và lưu lại.

### B10 – Hệ thống chưa thấy trong video *(hạ ưu tiên)*

> **Mã B10.** Chỉ làm khi lô video sau xác nhận có. Thạch bản (hero_stone_skill_json, hero_slate_skill_json, 5040–5041), vũ khí (hero_weapon\_\*), nhẫn (hero_ring_json), linh hồn (hero_heart_soul\_\*), thiên phú gốc (hero_talent\_\*), nguồn gốc (hero_origin\_\*). Mỗi chat một cái, theo mẫu B3.

### C1 – Chiêu mộ chi tiết

**Video:** 012, 013, 033, 036, 032 \[12:12\], 009 \[05:08\].

> **Mã C1.** Hoàn thiện **chiêu mộ**: dùng **vé** trước, hết vé dùng kim cương; rút 1/10; **vé giới hạn** có pool riêng; **điểm chiêu mộ** (ví dụ 3.000 điểm đổi 50 mảnh) và cửa hàng đổi; **bảo hiểm** (CHƯA XÁC MINH có không). Bảng tỉ lệ từ config (chest\_\*/hero_box…), nếu không tìm được tên bảng thì liệt kê các bảng ứng viên trước khi làm. Tất cả giá/tỉ lệ ở gacha.json; có chế độ "thử rút" miễn phí cho Bình. **Xong khi:** rút 100 lần ra phân bố hợp lý, trừ vé/kim cương đúng, điểm và mảnh tích đúng.

### C2 – Thưởng ải, quét, treo máy

> **Mã C2.** Làm **thưởng ải** (xu, kim cương, kinh nghiệm, đồ rơi như mảnh/ngọc/quả), **quét ải** (10008), **treo máy** (10003, 10006, 10007, 10009) và danh sách chương/ải mà tab Thám cần. Bảng dun_basic_json, dun_afk_json. Hệ số thưởng ở reward.json. **Xong khi:** đánh/quét/treo ra thưởng thật, cộng vào túi, còn sau khi mở lại.

### C3 – Túi đồ, VIP, hàm giveItems

> **Mã C3.** Làm hàm chung giveItems/takeItems có kiểm tra đủ số lượng; tặng **đồ khởi đầu** hợp lý (bag.json); dùng/bán đồ (4021, 4024, 4027; item_use_json, item_sell_json); **VIP** (cấp VIP, đặc quyền cơ bản). Mọi mã khác phải gọi các hàm này. **Xong khi:** Túi hiện đủ loại vật phẩm, dùng/bán đúng, VIP hiện đúng cấp.

### C4 – Bàn xúc xắc "Thám hiểm di tích" và "Tầm bảo"

**Video:** 021 \[05:38–13:44\], 014, 015, 026.

> **Mã C4.** Làm sự kiện **bàn xúc xắc**: ném xúc xắc đi trên bản đồ ô, mỗi ô ra vật phẩm (mảnh thần khí, tinh thạch thần bí, quả thần kỳ, phân bón quả), có ô nhảy; và **Tầm Bảo**: mở ô theo vé, đồ lớn chỉ ở **gần cuối**, có mốc thưởng, đổi bằng điểm. Tra packets.json tên m chứa dice, treasure, explore, relic. Tách bản đồ/ô/thưởng/xác suất ra event_dice.json. Sự kiện có thể "mở vô hạn" cho chơi riêng (tham số). **Xong khi:** ném xúc xắc đi hết một vòng nhận đủ thưởng, mảnh thần khí đi vào B7.

### C5 – Đội đổi mỗi tuần *(tùy chọn)*

**Video:** 038 \[00:43\].

> **Mã C5.** Làm **thử thách đội đổi mỗi tuần** (mỗi tuần một đội địch khác để vượt). Dùng lại bộ tính trận, đội địch lấy từ heroes.json, đổi theo "tuần" (có nút đổi tuần thủ công để thử). weekly.json cho cấu hình.

### D1 – Chỉ số thật và hiệu ứng cơ bản

> **Mã D1.** Nâng battle.js: dùng tốc độ thật để xếp thứ tự; bạo kích/kháng bạo, **đỡ (Block)**, xuyên thủng, hút máu, **khống chế** (đóng băng...), hồi máu, **hàng trước/giữa/sau**, **kỹ năng hình chữ thập** (CHƯA XÁC MINH), nộ đúng bản gốc. Dùng bảng skill_initiative_json/skill_passivity_json (cột behavior, atk_type, skill_range). Tách hệ số ở battle.json. Mỗi thay đổi test 10 trận liên tiếp không lỗi và client phát lại không đơ. **Xong khi:** trận có các hiệu ứng trên hiện đúng và phát lại bình thường.

### D2 – Hiệu ứng của ngọc/quả/thần khí/tiềm lực/ấn ký trong trận

**Phụ thuộc:** D1 và các mã B tương ứng.

> **Mã D2.** Đọc dữ liệu hiệu ứng mà B3, B5, B6, B7, B8 đã ghi (bộ ngọc theo lượt, quả bị động, kết hợp thần khí, cộng theo hệ, ấn ký) và thực thi trong battle.js, phát đúng skill_event/buff cho client. Làm từng loại một, gạch từng loại trong danh sách dưới D2. **Xong khi:** mỗi hiệu ứng nêu trong B3/B5/B6/B7/B8 xuất hiện đúng trong ít nhất một trận thử.

### D3 – Auto và Nhanh

> **Mã D3.** Làm nút **Auto** (đánh liên tục ải tiếp) và **Nhanh** (bỏ hoạt ảnh, nhận thưởng ngay). Tìm cờ/gói client dùng trong main.min.js + packets.json. Giới hạn ở json.

### D4 – Cân bằng theo số video

> **Mã D4.** Dùng số liệu video (lực chiến 300–575 triệu/pet, sát thương test 40–50 triệu/đòn, acc top khoảng 9 tỉ) để chọn thang số trong battle.json/reward.json; ải 1 dễ, tăng đều; thêm chế độ "dễ/chuẩn/khó". Không đổi mã nguồn ngoài file cấu hình.

### E1 – Nhiệm vụ, điểm danh, giftcode cục bộ

> **Mã E1.** Làm nhiệm vụ hằng ngày, điểm danh, quà online (6020–6021), nhiệm vụ phiêu lưu (6030–6035) và **giftcode cục bộ** (giftcode.json, mã Bình tự tạo). Mỗi chat một cụm.

### E2 – Icon 404 / pet thiếu hình

> **Mã E2.** Quét toàn bộ ảnh/xương mà client xin nhưng APK không có, xuất thieu_hinh.txt; thêm cơ chế thay thế (ảnh mặc định hoặc ánh xạ sang pet có hình), bật/tắt được.

### E3 – Công cụ mod

> **Mã E3.** (1) Script đọc/ghi cq\_\*.json bằng **tên cột** (adapter); (2) lệnh thêm pet mới dùng hình/xương có sẵn (sửa hero_evolution_json, hero_basic_json, i18n, heroes.json, bảng gacha); (3) trang quản lý trên localhost (cấp pet/vật phẩm/tiền, đổi ải, chỉnh tỉ lệ). Mỗi bước test trên game thật.

### E4 – Log, sao lưu, đóng gói

> **Mã E4.** unhandled.log, error.log; sao lưu save.json tự động (5 bản gần nhất); nhiều save; zip 1-click kèm hướng dẫn ngắn; dọn code; ghi danh sách file vào STATE mục 5.

### E5 – Termux / Android

> **Mã E5.** Chạy trên Termux: gửi node -v + ảnh lỗi, tìm nguyên nhân (libcrypto…), cho các bước cài ngắn và ANDROID-CHAY.sh; giữ chung 1 bộ file với Windows.

### A.4 CÁCH DÙNG VỚI VIDEO LÔ SAU

1.  Chạy xong lô 041–100, gửi từng lô cho một chat với lệnh **A1 phân tích** trong LENH_CHO_CHAT.md, ra video_lo_041-0xx.md.

2.  Gửi lại tôi (hoặc chat gộp) tất cả video_lo\_\*.md + file kế hoạch này; chat đó cập nhật mục 1 (thêm/gạch mã, đổi mức ưu tiên B10) và đối chiếu số liệu.

3.  Nếu gửi thêm **ảnh** các màn hình quan trọng (tiềm lực, ngọc, thần khí, nâng sao, gacha) thì số liệu sẽ "xác minh" được, thay các chỗ ghi CHƯA XÁC MINH.
