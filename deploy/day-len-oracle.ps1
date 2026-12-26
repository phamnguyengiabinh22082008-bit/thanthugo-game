# Script 1 lệnh đẩy toàn bộ Thần Thú GO (~212 MB) từ máy Windows lên Oracle Cloud Free VPS và tự chạy 24/7!
# Cách dùng:
#   .\deploy\day-len-oracle.ps1 -ServerIp "129.xxx.xxx.xxx" -KeyPath "C:\Users\...\ssh-key.key" -AdminPass "MatKhauAdminCuaBan"
param(
  [Parameter(Mandatory=$true)][string]$ServerIp,
  [Parameter(Mandatory=$true)][string]$KeyPath,
  [string]$User = "ubuntu",
  [string]$AdminPass = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Bundle = Join-Path $env:TEMP "thanthugo_deploy.tar.gz"

Write-Host "=== 1. Đóng gói bản chạy gọn (bỏ APK, node_modules, test, ảnh chụp) ===" -ForegroundColor Cyan
if (Test-Path $Bundle) { Remove-Item $Bundle -Force }
Push-Location $Root
try {
  & tar -czf $Bundle `
    --exclude=".git" `
    --exclude="node_modules" `
    --exclude="node.exe" `
    --exclude="*.apk" `
    --exclude="*.00*" `
    --exclude="*.zip" `
    --exclude="ui_shots" `
    --exclude="test_*.js" `
    --exclude="save.bak.*" `
    --exclude="*.bak" `
    --exclude="*.before_fullkit_bak" `
    --exclude="error.log" `
    --exclude="unhandled.log" `
    .
} finally { Pop-Location }

$sizeMB = [math]::Round((Get-Item $Bundle).Length / 1MB, 1)
Write-Host "Đã nén xong: $Bundle ($sizeMB MB)" -ForegroundColor Green

Write-Host "=== 2. Tải gói game lên VPS $User@$ServerIp ===" -ForegroundColor Cyan
& ssh -i $KeyPath -o StrictHostKeyChecking=accept-new "$User@$ServerIp" "mkdir -p ~/thanthugo"
& scp -i $KeyPath "$Bundle" "${User}@${ServerIp}:~/thanthugo_deploy.tar.gz"

Write-Host "=== 3. Giải nén và chạy cài đặt 24/7 tự động trên VPS ===" -ForegroundColor Cyan
$remoteCmd = "tar -xzf ~/thanthugo_deploy.tar.gz -C ~/thanthugo && rm -f ~/thanthugo_deploy.tar.gz && sed -i 's/\r$//' ~/thanthugo/deploy/oracle-setup.sh && chmod +x ~/thanthugo/deploy/oracle-setup.sh && ADMIN_PASS='$AdminPass' bash ~/thanthugo/deploy/oracle-setup.sh"
& ssh -i $KeyPath "$User@$ServerIp" $remoteCmd

Remove-Item $Bundle -Force -ErrorAction SilentlyContinue
Write-Host "`nHOÀN TẤT! Server Thần Thú GO đã chạy 24/7 trên Oracle Cloud!" -ForegroundColor Green
