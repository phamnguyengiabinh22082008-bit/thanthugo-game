# Thần Thú GO – server offline (Node.js) cho client gốc, chơi riêng
Trả lời tiếng Việt, rất ngắn.

## Đọc trước khi làm
THANTHUGO_KEHOACH_NHANH.md (kế hoạch đang dùng). Khi cần chi tiết mã việc: THANTHUGO_TIENTRINH.md mục 3.3; cơ chế gốc: COCHEGAME.md, video_lo_001-040.md.

## Bản đồ code
server.js (HTTP/WebSocket, mã hóa gói theo packets.json, vá client) · handlers.js (nối gói tin) · growth.js (chỉ số) · battle*.js, skillfx.js (trận) · save.js → save.json
Client: web/js/main.min*.js (tra hàm adapter_* và chỗ gửi/nhận gói) · bảng gốc: web/resource/config/cq_*.json (335 bảng, gộp 10 file)
*_tables.json là bảng đã trích; <tên>.json là hệ số người dùng chỉnh.

## Quy tắc
- Mỗi tính năng một file, nối handlers.js một dòng. Chỉ số qua G.registerSource/setSrc/recalc; hiệu ứng trận qua battle_data.js (A4.add).
- Kho/tiền: chỉ dùng bag.js (A3) sau khi đã làm.
- Không đoán tên cột, mã gói: tra packets.json, config, main.min.js. Không chắc thì ghi CHƯA XÁC MINH.
- Không phá save cũ. Không sửa file trong web/ (vá client qua clientpatch.js).

## Vòng làm việc (tự chạy, không hỏi giữa chừng)
1. git commit trước khi sửa.
2. Làm từng mã; mỗi mã có test_<mã>.js gửi gói thật qua server. Test ghi save.json: sao lưu rồi trả lại.
3. Chạy lại toàn bộ test_*.js (test_b2c: <main.min.js> web; test_e2: web).
4. node test_ui.js, TỰ XEM ảnh trong ui_shots/ và bao_cao.txt. Với tính năng mới, mở rộng test_ui.js để bấm vào đúng màn đó và xem ảnh.
5. Lỗi thì sửa tiếp. Đạt thì commit "mã: tên", ghi một dòng vào mục NHẬT KÝ của kế hoạch, sang mã kế.
6. Kẹt một mã quá 3 lần thử: ghi lỗi vào kế hoạch, bỏ qua, làm mã khác.
