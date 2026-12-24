@echo off
cd /d "%~dp0"
if exist web\index.html goto run
if exist *.apk goto apk
if not exist *.001 goto missing
for %%f in (*.001) do set "B=%%~nf"
for %%n in (001 002 003 004 005) do if not exist "%B%.%%n" goto missing
echo Dang ghep 5 phan, cho chut...
copy /b "%B%.001"+"%B%.002"+"%B%.003"+"%B%.004"+"%B%.005" game.zip >nul
tar -xf game.zip
if errorlevel 1 goto fail
del game.zip
:apk
echo Dang giai nen game, chi lam lan dau...
for %%f in (*.apk) do tar -xf "%%f" assets/game
if not exist assets\game\index.html goto fail
move assets\game web >nul
rmdir assets
:run
echo Dang chay. Giu cua so nay mo khi choi.
start "" /b cmd /c "timeout /t 3 >nul & start http://localhost:30001"
rem Muon THU TIEN HOA: xoa chu "rem" o dong duoi (moi pet bi ha 3 bac tien hoa luc vao game). Muon het: them rem lai.
rem set TTG_DEMOTE=3
rem Muon TAT 1 nguon chi so de thu (vd tat trai cay): xoa chu rem o dong duoi. Ten nguon: lev,evo,star,trinket,potential,orb,berry,artifact,bracelet,skin,resonance
rem set TTG_OFF=berry
rem Muon THU NHANH TIEN HOA E1->E3 khong ton nguyen lieu: xoa chu rem o dong duoi. Chinh them trong evo.json (statMode, levCapMax, roleLev, cost...)
rem set TTG_EVO_FREE=1
rem B2c: tat va hinh pet thieu (pet o tim): xoa chu rem o dong duoi
rem set TTG_NOBONESFIX=1
node.exe server.js
pause
exit /b
:missing
echo Thieu file game. Chep du 5 phan .001 den .005 (hoac file .apk) vao cung thu muc voi CHAY.bat
pause
exit /b
:fail
echo Giai nen bi loi. Chup man hinh cua so nay gui lai.
pause
