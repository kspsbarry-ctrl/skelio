const { chromium, devices } = require('playwright');
const SAVE = { owned:{ '1000':2, 'TLA':4, 'TLS':4, 'TDG':4 }, seen:{}, tutorial:1, sumoTut:1, breedTut:1, breedHinted:1, newsSeen:'20261216a', spores:1000, pulls:12, lastDaily:'x', ach:{ first:1 } };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const n = process.argv[2] || '1440', codes = (process.argv[3] || 'TLA,TLS').split(',');
  const sz = { ip13:devices['iPhone 13'], '1440':{ viewport:{width:1440,height:900} } }[n];
  const ctx = await b.newContext(Object.assign({}, sz, { deviceScaleFactor:1 })); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  await p.addInitScript(s => localStorage.setItem('skelio.dex.v1', s), JSON.stringify(SAVE));
  for (const c of codes){
    await p.goto('http://localhost:8123/#' + c); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(9000);
    await p.screenshot({ path:'tw-' + c + '-' + n + '.png' });
  }
  console.log(n, errs); await b.close();
})();
