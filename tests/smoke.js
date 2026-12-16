const { chromium, devices } = require('playwright');
const sizes = { '1024':{ viewport:{width:1024,height:700} }, '1440':{ viewport:{width:1440,height:900} }, ipad:devices['iPad (gen 7)'], land:{ viewport:{width:844,height:390}, isMobile:true, hasTouch:true }, ip13:devices['iPhone 13'] };
const SAVE = { owned:{ '1000':2, 'SCP':3 }, seen:{}, tutorial:1, sumoTut:1, newsSeen:'20261212a', spores:1250, pulls:12, pity:6, lastDaily:'x', ach:{} };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  for (const n of (process.argv[2]||'land').split(',')){
    const ctx = await b.newContext(Object.assign({ deviceScaleFactor:1 }, sizes[n])); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => localStorage.setItem('skelio.dex.v1', s), JSON.stringify(SAVE));
    await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(3000);
    await p.screenshot({ path:'q-' + n + '.png' });
    if (process.argv[3]){ await p.click('#setBtn'); await p.waitForTimeout(600); await p.screenshot({ path:'q-' + n + '-set.png' }); }
    console.log(n, errs); await ctx.close();
  }
  await b.close();
})();
