# Đưa Thần Thú GO lên VPS chạy 24/7

Cần một VPS Ubuntu 22.04 hoặc 24.04, từ 1 GB RAM, mở cổng 22, 80, 443. Lệnh dưới đây chạy trong PowerShell, tại thư mục game.

## 1. Có một VPS

- **AWS, miễn phí tối đa 6 tháng:** đăng ký tại https://aws.amazon.com/free và chọn Free plan. Phần lớn tài khoản mới không bị đòi thẻ.
  Tạo máy EC2: Ubuntu Server 24.04, loại `t3.micro`, tạo khóa `.pem` rồi tải về, đánh dấu cho phép SSH, HTTP và HTTPS.
  Máy `t3.micro` hợp với khoảng 50 người online cùng lúc suốt ngày (ước tính từ đo tải trên laptop, chưa đo trên AWS). Đông hơn vẫn chạy, nhưng AWS trừ thêm $0.05 tiền tặng cho mỗi giờ CPU vượt mức.
  Hết 6 tháng hoặc hết tiền tặng thì máy bị khóa, nên tải bản sao lưu về trước (mục 5).
- **VPS Việt Nam:** chọn Ubuntu 24.04. Nhà cung cấp gửi IP và mật khẩu `root`.

## 2. Có tên miền (để có HTTPS)

Đăng nhập https://www.duckdns.org, tạo một tên (ví dụ `tengame`), dán IP của VPS vào ô *current ip* rồi bấm *update ip*.

## 3. Đẩy game lên

VPS dùng file khóa (AWS):

```powershell
powershell -ExecutionPolicy Bypass -File deploy\day-len-vps.ps1 -ServerIp 1.2.3.4 -KeyPath "C:\khoa.pem" -Domain tengame.duckdns.org
```

VPS dùng mật khẩu root:

```powershell
powershell -ExecutionPolicy Bypass -File deploy\day-len-vps.ps1 -ServerIp 1.2.3.4 -User root -Domain tengame.duckdns.org
```

Lần đầu, script hỏi mật khẩu admin. Mật khẩu này dùng cho acc admin trong game và trang `/admin`.
Cập nhật game về sau: chạy lại đúng lệnh đó. Dữ liệu người chơi trên VPS được giữ nguyên và được sao lưu trước khi cập nhật.

## 4. Chuyển người chơi từ Render sang

1. Mở `<link game trên Render>/health`, ghi lại `registeredUsers` và xem `cloudSave`.
2. `cloudSave` là `gist`: tạm dừng game trên Render trước, rồi khi script hỏi thì dán `TTG_GIST_ID` và `TTG_GITHUB_TOKEN` đang đặt ở Render.
3. `cloudSave` là `null`: dữ liệu chỉ nằm trên ổ tạm của Render, chưa có cách kéo về. Đừng khởi động lại hay đẩy code mới lên đó khi chưa đặt Gist.

## 5. Việc hay dùng

VPS dùng mật khẩu thì bỏ `-i "C:\khoa.pem"` và đổi `ubuntu` thành `root`.

Tải bản sao lưu mới nhất về máy (VPS tự sao lưu lúc 4 giờ sáng, giữ 14 bản):

```powershell
scp -i "C:\khoa.pem" ubuntu@1.2.3.4:/var/backups/thanthugo/moi-nhat.tar.gz .
```

Đưa bản sao lưu đó sang VPS mới, sau khi đã làm mục 3 cho VPS mới:

```powershell
scp -i "C:\khoa.pem" moi-nhat.tar.gz ubuntu@5.6.7.8:
```

```powershell
ssh -t -i "C:\khoa.pem" ubuntu@5.6.7.8 "sudo systemctl stop thanthugo && sudo tar -xzf moi-nhat.tar.gz -C /opt/thanthugo && sudo chown -R thanthugo: /opt/thanthugo && sudo systemctl start thanthugo"
```

Xem log khi có lỗi:

```powershell
ssh -t -i "C:\khoa.pem" ubuntu@1.2.3.4 "sudo journalctl -u thanthugo -n 50 --no-pager"
```
