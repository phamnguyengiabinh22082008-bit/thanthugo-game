# THẦN THÚ GO – LỊCH SỬ CODE (KHUNG TRỐNG, CHƯA ĐIỀN)

> **Đây chỉ là khung.** Nội dung thật phải do chat **đang có code** điền (xem LỆNH ĐIỀN ở cuối file). Chat nào chưa có code thì đừng điền bằng suy đoán. **Mục đích file:** để chat mới biết code đang có gì, mỗi file làm gì, gói tin nào đã xử lý, đã sửa gì và vì sao, mà không phải đọc lại toàn bộ code. Cập nhật sau MỖI lần sửa code.

**Cập nhật lần cuối:** (ngày) · **Bản zip code mới nhất:** (tên zip)

## 1. Cách chạy

- Windows: (các bước) · Termux: (các bước) · Cổng: (số) · File lưu: (save.json…)

## 2. Danh sách file

| **File**       | **Công dụng**        | **Hàm/phần chính** | **Tạo ở chat** | **Ngày** |
|----------------|----------------------|--------------------|----------------|----------|
| server.js      |                      |                    |                |          |
| handlers.js    |                      |                    |                |          |
| growth.js      | hàm trung tâm chỉ số |                    |                |          |
| battle.js      | bộ tính trận         |                    |                |          |
| clientpatch.js | vá client            |                    |                |          |
| *(thêm dòng)*  |                      |                    |                |          |

## 3. Gói tin đã xử lý

| **Opcode**    | **Tên** | **File xử lý** | **Trạng thái (xong/tạm/rỗng)** | **Ghi chú** |
|---------------|---------|----------------|--------------------------------|-------------|
| 2001          |         |                |                                |             |
| *(thêm dòng)* |         |                |                                |             |

**Gói client gửi mà server chưa xử lý (trả {}):** (liệt kê)

## 4. Cấu trúc save.json

| **Trường** | **Kiểu** | **Ý nghĩa** | **File dùng** |
|------------|----------|-------------|---------------|
|            |          |             |               |

## 5. File cấu hình để Bình chỉnh (\*.json)

| **File**   | **Chỉnh được gì** | **Giá trị mặc định** |
|------------|-------------------|----------------------|
| gacha.json |                   |                      |
| berry.json |                   |                      |

## 6. Các chỗ vá client (clientpatch.js và server.js)

| **Vá gì** | **Vì sao** | **Nếu bỏ thì sao** |
|-----------|------------|--------------------|
|           |            |                    |

## 7. Lịch sử thay đổi (mới nhất ở trên)

| **Ngày** | **Chat** | **File sửa** | **Đã đổi gì** | **Lý do / lỗi liên quan** |
|----------|----------|--------------|---------------|---------------------------|
|          |          |              |               |                           |

## 8. Lỗi đã biết, việc còn dở

## 9. Quy ước viết code

- Mỗi tính năng một file riêng, chỉ nối vào handlers.js một dòng.

- Mọi chỉ số cộng cho pet đi qua hàm trung tâm trong growth.js.

- Hệ số, giá, tỉ lệ để ở file .json riêng; dữ liệu người chơi lưu save.json.

## LỆNH ĐIỀN (dán vào chat ĐANG CÓ CODE)

> Đính kèm bộ code ThanThuGo\_\*.zip mới nhất và file THANTHUGO_STATE.md mới nhất. Điền toàn bộ THANTHUGO_LICHSU_CODE.md từ **code thật**: đọc từng file, liệt kê công dụng và hàm chính (mục 2), mọi opcode có handler hoặc được vá (mục 3), cấu trúc save.json đọc từ code (mục 4), các file .json cấu hình và trường chỉnh được (mục 5), các chỗ vá client và lý do (mục 6). Mục 7 điền từ lịch sử trong THANTHUGO_STATE.md (mục 3 và 5 của file đó). Cái gì không chắc thì ghi **CHƯA XÁC MINH**. Xuất file đã điền; từ nay sau mỗi lần sửa code, cập nhật mục 7 và các mục liên quan, rồi xuất lại cùng zip code.
