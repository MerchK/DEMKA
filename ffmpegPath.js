// Путь к FFmpeg. В установленной программе файл лежит рядом с архивом app.asar, а не внутри него.
module.exports = () => { try { return require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked'); } catch { return 'ffmpeg'; } };
