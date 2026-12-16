const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13'], { deviceScaleFactor:1 })); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('skelio.lang', 'en'));
  await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => [document.documentElement.className, document.getElementById('pull').innerText, document.getElementById('name').innerText]));
  console.log(errs); await b.close();
})();
