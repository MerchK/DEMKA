@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo  Demo Clipper: чистая установка
echo ============================================
rem Новые версии Node.js шлют увеличенное TLS-приветствие, которое некоторые провайдеры и антивирусы режут (ошибка EPROTO / decode error).
rem Для установки включаем совместимый режим TLS 1.2.
set NODE_OPTIONS=--tls-max-v1.2
echo [1/4] Удаляю старые модули...
if exist node_modules rmdir /s /q node_modules
echo [2/4] Ставлю модули точных версий из package-lock.json...
call npm ci --ignore-scripts
if errorlevel 1 goto fail
echo [3/4] Скачиваю Electron (может занять несколько минут)...
node node_modules\electron\install.js
if errorlevel 1 (
  echo Не вышло с GitHub, пробую зеркало...
  set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
  node node_modules\electron\install.js
  if errorlevel 1 goto fail
)
echo [4/4] Скачиваю FFmpeg...
node node_modules\ffmpeg-static\install.js
if errorlevel 1 (
  echo Не вышло с GitHub, пробую зеркало...
  set FFMPEG_BINARIES_URL=https://npmmirror.com/mirrors/ffmpeg-static
  node node_modules\ffmpeg-static\install.js
  if errorlevel 1 goto fail
)
echo.
echo Готово. Запускайте программу файлом start.bat
pause
exit /b 0
:fail
echo.
echo Установка не удалась. Скопируйте текст ошибки выше и отправьте его мне.
echo Если ошибка снова про TLS или EPROTO, поставьте Node.js 22 LTS с nodejs.org и запустите setup.bat ещё раз.
pause
exit /b 1
