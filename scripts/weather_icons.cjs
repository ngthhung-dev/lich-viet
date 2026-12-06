// Vẽ hình thời tiết cho widget Android từ chính các SVG của bản Windows (src/weather.ts).
// Chạy: node --experimental-strip-types -e "import('./src/weather.ts').then(m=>...)" > svgs.json, rồi
//       npx electron scripts/weather_icons.cjs <svgs.json> <thư mục drawable-nodpi>
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const [svgFile, outDir] = process.argv.slice(-2);
  const svgs = JSON.parse(fs.readFileSync(svgFile, 'utf8'));
  const win = new BrowserWindow({ width: 160, height: 175, show: false, transparent: true, frame: false, webPreferences: { offscreen: true } });
  for (const [name, svg] of Object.entries(svgs)) {
    const html = `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', '<svg width="160" height="175" ')}</body></html>`;
    await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    await new Promise((r) => setTimeout(r, 150));
    const img = await win.webContents.capturePage({ x: 0, y: 0, width: 160, height: 175 });
    fs.writeFileSync(path.join(outDir, `${name}.png`), img.toPNG());
  }
  app.quit();
});
