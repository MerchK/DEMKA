// Автообновление: проверяет новую версию на GitHub и ставит её только по кнопке пользователя.
const { app, ipcMain } = require('electron');

module.exports = function setupUpdater({ send, busy }) {
  let au = null, state = { state: 'idle' };
  const set = s => { state = s; send('update', s); };
  // Обновляется только установленная через setup.exe программа (при запуске из папки проверять нечего)
  if (app.isPackaged) {
    try {
      au = require('electron-updater').autoUpdater;
      au.autoDownload = false;
      au.autoInstallOnAppQuit = false;
      au.on('update-available', i => set({ state: 'available', version: i.version }));
      au.on('update-not-available', () => set({ state: 'latest' }));
      au.on('download-progress', p => set({ state: 'downloading', version: state.version, percent: Math.round(p.percent) }));
      au.on('update-downloaded', i => {
        set({ state: 'ready', version: i.version });
        if (!busy()) au.quitAndInstall(true, true); // пользователь уже нажал «Обновить»; если занято, останется кнопка «Установить»
      });
      au.on('error', e => set({ state: 'error', version: state.version, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }));
    } catch { au = null; }
  }
  const check = () => {
    if (!au) return set({ state: 'off' });
    if (['downloading', 'ready'].includes(state.state)) return send('update', state);
    au.checkForUpdates().catch(() => {}); // текст ошибки придёт событием 'error'
  };
  const install = () => {
    const why = busy();
    if (why) return { error: why };
    au.quitAndInstall(true, true);
    return {};
  };
  ipcMain.handle('update-state', () => state);
  ipcMain.handle('update-check', () => { check(); });
  ipcMain.handle('update-get', () => {
    if (!au) return {};
    if (state.state === 'ready') return install();
    set({ state: 'downloading', version: state.version, percent: 0 });
    au.downloadUpdate().catch(() => {});
    return {};
  });
  setTimeout(check, 4000);
  setInterval(() => { if (au && !busy()) check(); }, 6 * 3600 * 1000);
};
