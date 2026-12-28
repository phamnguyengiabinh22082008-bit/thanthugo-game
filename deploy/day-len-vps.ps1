# Đẩy Thần Thú GO từ máy Windows lên một VPS Ubuntu (AWS, Azure, VPS Việt Nam…) và cho chạy 24/7.
# Lần đầu và mỗi lần cập nhật game đều dùng lệnh này. Dữ liệu người chơi trên VPS không bị đụng tới. Xem HUONG-DAN-VPS.md.
#   VPS dùng file khóa (AWS, Azure):
#     powershell -ExecutionPolicy Bypass -File deploy\day-len-vps.ps1 -ServerIp 1.2.3.4 -KeyPath "C:\khoa.pem" -Domain tengame.duckdns.org
#   VPS dùng mật khẩu root:
#     powershell -ExecutionPolicy Bypass -File deploy\day-len-vps.ps1 -ServerIp 1.2.3.4 -User root -Domain tengame.duckdns.org
param(
  [Parameter(Mandatory=$true)][ValidatePattern('^[A-Za-z0-9.:-]+$')][string]$ServerIp,
  [string]$KeyPath = "",
  [ValidatePattern('^[A-Za-z0-9_-]+$')][string]$User = "ubuntu",
  [ValidatePattern('^$|^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$')][string]$Domain = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Bundle = Join-Path $env:TEMP "thanthugo.tar.gz"
$Setup = Join-Path $env:TEMP "vps-setup.sh"
$Ssh = @("-o", "StrictHostKeyChecking=accept-new", "-o", "ServerAliveInterval=30")
if ($KeyPath) {
  if (-not (Test-Path -LiteralPath $KeyPath)) { throw "Không thấy file khóa: $KeyPath" }
  $Ssh += @("-i", $KeyPath)
}
# PowerShell 5 không tự dừng khi tar/scp/ssh báo lỗi, nên phải xem mã trả về sau từng lệnh
function Assert-Ok([string]$Viec) { if ($LASTEXITCODE -ne 0) { throw "$Viec không được (mã lỗi $LASTEXITCODE). Xem dòng báo lỗi phía trên, sửa rồi chạy lại đúng lệnh này." } }

try {
  Write-Host "=== 1. Đóng gói game (bỏ APK, test, ảnh chụp và dữ liệu người chơi trên máy này) ===" -ForegroundColor Cyan
  if (Test-Path $Bundle) { Remove-Item $Bundle -Force }
  Push-Location $Root
  try {
    # Dấu ^ nghĩa là chỉ bỏ ở thư mục gốc, không bỏ nhầm file cùng tên trong web/
    & "$env:SystemRoot\System32\tar.exe" -czf $Bundle --exclude="^./data" --exclude="^./.git" --exclude="^./.claude" --exclude="^./node_modules" `
      --exclude="^./node.exe" --exclude="^./ui_shots" --exclude="^./test_*.js" --exclude="^./save.bak*" --exclude="^./save.json.*" --exclude="^./*.bak" `
      --exclude="^./*.apk" --exclude="^./*.00*" --exclude="^./*.zip" --exclude="^./*.log" .
    Assert-Ok "Đóng gói"
  } finally { Pop-Location }
  Write-Host ("Đã nén xong: {0:N0} MB" -f ((Get-Item $Bundle).Length / 1MB)) -ForegroundColor Green
  # Linux không chạy được file .sh có kiểu xuống dòng của Windows
  $text = [IO.File]::ReadAllText((Join-Path $PSScriptRoot "vps-setup.sh")).Replace("`r`n", "`n")
  [IO.File]::WriteAllText($Setup, $text, (New-Object Text.UTF8Encoding $false))

  Write-Host "=== 2. Tải lên $User@$ServerIp (vài phút, tùy mạng) ===" -ForegroundColor Cyan
  & scp @Ssh $Bundle $Setup "${User}@${ServerIp}:"
  if ($LASTEXITCODE -ne 0 -and $KeyPath) {
    Write-Host "Nếu phía trên có chữ UNPROTECTED PRIVATE KEY FILE, chạy lệnh này rồi thử lại:" -ForegroundColor Yellow
    Write-Host "  icacls `"$KeyPath`" /inheritance:r /grant:r `"$($env:USERNAME):R`"" -ForegroundColor Yellow
  }
  Assert-Ok "Tải lên VPS"

  Write-Host "=== 3. Cài đặt trên VPS (lần đầu sẽ hỏi mật khẩu admin) ===" -ForegroundColor Cyan
  & ssh -t @Ssh "$User@$ServerIp" "bash vps-setup.sh thanthugo.tar.gz $($Domain.ToLower())"
  Assert-Ok "Cài đặt trên VPS"
  Write-Host "HOÀN TẤT! Game đang chạy 24/7 trên VPS, tắt máy này vẫn chơi được." -ForegroundColor Green
} finally {
  Remove-Item $Bundle, $Setup -Force -ErrorAction SilentlyContinue
}
