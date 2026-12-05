// Bỏ bớt file Electron app không dùng, cho bộ cài nhẹ hơn.
// dxcompiler.dll (~25 MB): trình biên dịch shader cho WebGPU/Direct3D 12. App tắt tăng tốc phần cứng và không dùng WebGPU.
const fs = require('node:fs');
const path = require('node:path');

exports.default = async (ctx) => {
  for (const f of ['dxcompiler.dll']) {
    const p = path.join(ctx.appOutDir, f);
    if (fs.existsSync(p)) { fs.rmSync(p); console.log('  • bỏ', f); }
  }
};
