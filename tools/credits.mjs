// tools/credits.mjs <folder>: writes credits.html there from assets/CREDITS.*.md and vendor/LICENSES.md
import fs from 'node:fs';
const D = process.argv[2], esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
let h = ''; for (const f of [...fs.readdirSync('assets').filter((f) => /^CREDITS/.test(f)).sort().map((f) => 'assets/' + f), 'vendor/LICENSES.md']) h += '<pre>' + esc(fs.readFileSync(f, 'utf8')) + '</pre>';
fs.writeFileSync(D+'/credits.html','<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Life on Mars: credits</title><style>body{background:#0b0706;color:#f3e9df;font:15px/1.5 system-ui;max-width:900px;margin:40px auto;padding:0 20px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}a{color:#ffbd8d}</style></head><body><p><a href="index.html">Back to the game</a></p>'+h+'</body></html>');
