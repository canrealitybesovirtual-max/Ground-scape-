// Renders the world map and every site plan to docs/plans/*.png (needs Playwright and a local server):
//   python3 -m http.server 8642 & node tools/render_plans.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), out = path.join(__dirname, '..', 'docs', 'plans');
  fs.mkdirSync(out, { recursive: true });
  p.on('pageerror', e => console.log('error', e.message));
  await p.goto('http://localhost:8642/plans.html'); await p.waitForFunction(() => window.__plans);
  const keys = ['map', ...await p.evaluate(() => Object.keys(__plans.sites).map(Number))];
  for (const k of keys) {
    const d = await p.evaluate(k => (k === 'map' ? __plans.drawMap() : __plans.drawPlan(k)).toDataURL('image/jpeg', .9), k);
    const name = k === 'map' ? '00_blackpine.jpg' : `${String(k).padStart(2, '0')}_site.jpg`;
    fs.writeFileSync(path.join(out, name), Buffer.from(d.split(',')[1], 'base64')); console.log(name);
  }
  await b.close();
})();
