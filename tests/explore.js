const { chromium, devices } = require('playwright');
const now = Date.now();
const SAVE = { owned:{ '1000':2, 'SCP':3, 'BNY':1, '1100':1, 'RBB':1 }, seen:{}, tutorial:1, sumoTut:1, newsSeen:'20261212a', spores:1250, pulls:12, pity:6, lastDaily:'x', ach:{ first:1 }, xp:150,
  ex:{ trips:[{ site:'rain', code:'1000', start:now - 3 * 36e5, end:now + 36e5 }, null, null], sent:1 } };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const n = process.argv[2] || 'ip13';
  const sz = { ip13:devices['iPhone 13'], '1440':{ viewport:{width:1440,height:900} } }[n];
  const ctx = await b.newContext(Object.assign({}, sz, { deviceScaleFactor:1 })); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => localStorage.setItem('skelio.dex.v1', s), JSON.stringify(SAVE));
  await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0);
  await p.waitForTimeout(4000); await p.click('#exBtn'); await p.waitForTimeout(800);
  await p.evaluate(() => { const b = document.querySelector('[data-new="1"]'); b && b.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const b = document.querySelector('[data-site="lamp"]'); b && b.click(); }); await p.waitForTimeout(400);
  await p.screenshot({ path:'tF-trip-' + n + '.png', fullPage:false });
  console.log(await p.evaluate(() => document.getElementById('exBody').innerText.slice(0, 600)));
  for (const t of ['museum', 'time']){ await p.evaluate(t => { const b = document.querySelector('#exTabs [data-tab="' + t + '"]'); b && b.click(); }, t); await p.waitForTimeout(500); await p.screenshot({ path:'tF-' + t + '-' + n + '.png' }); }
  console.log(errs); await b.close();
})();
