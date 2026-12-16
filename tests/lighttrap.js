const { chromium, devices } = require('playwright');
const SAVE = { owned:{ '1000':2, 'SCP':3, 'BNY':1 }, seen:{}, tutorial:1, sumoTut:1, newsSeen:'20261212a', spores:1250, pulls:12, pity:6, lastDaily:'x', ach:{}, lt:{ day:'', n:0, best:120, total:9 } };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const n = process.argv[2] || 'ip13';
  const sz = { ip13:devices['iPhone 13'], '1440':{ viewport:{width:1440,height:900} }, se:{ viewport:{width:320,height:568}, isMobile:true, hasTouch:true } }[n];
  const ctx = await b.newContext(Object.assign({}, sz, { deviceScaleFactor:1 })); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => localStorage.setItem('skelio.dex.v1', s), JSON.stringify(SAVE));
  await p.goto('http://localhost:8123/?ltdbg'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0);
  await p.waitForTimeout(1500); await p.click('#exBtn'); await p.waitForTimeout(600); await p.click('#ltGo'); await p.waitForTimeout(400);
  await p.waitForFunction(() => !document.getElementById('ltStart').disabled, null, { timeout:120000 });
  await p.evaluate(() => document.querySelector('[data-lamp="u"]').click()); await p.waitForTimeout(500);
  await p.screenshot({ path:'tB-pick-' + n + '.png' });
  await p.click('#ltStart'); await p.waitForTimeout(7000);
  // 撈幾隻：點每一隻停在布上的
  for (let k = 0; k < 8; k++){
    const bugs = await p.evaluate(() => window.__ltDbg.bugs().filter(b => b.st === 'land'));
    if (bugs.length){ await p.mouse.click(bugs[0].p.x, bugs[0].p.y); }
    await p.waitForTimeout(700);
  }
  await p.screenshot({ path:'tB-play-' + n + '.png' });
  await p.click('#ltPause'); await p.waitForTimeout(1500);
  const t1 = await p.evaluate(() => window.__ltDbg.g().el); await p.waitForTimeout(1500); const t2 = await p.evaluate(() => window.__ltDbg.g().el);
  console.log('paused el', t1, t2);
  await p.screenshot({ path:'tB-pause-' + n + '.png' });
  await p.click('#ltResume'); await p.waitForTimeout(500);
  await p.evaluate(() => { const g = window.__ltDbg.g(); g.el = 44.5; }); await p.waitForTimeout(2500);
  await p.screenshot({ path:'tB-end-' + n + '.png' });
  console.log(await p.evaluate(() => document.getElementById('ltRes').textContent));
  console.log(errs); await b.close();
})();
