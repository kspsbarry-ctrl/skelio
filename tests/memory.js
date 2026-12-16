const { chromium, devices } = require('playwright');
const now = Date.now();
const SAVE = { owned:{ '1000':2, 'SCP':3, 'BNY':1, '1100':1, '1500':1, 'JWL':1 }, seen:{ '1000':1 }, tutorial:1, sumoTut:1, breedTut:1, breedHinted:1,
  breed:{ boxes:[
    { code:'1000', grade:'g', start:now-3600e3, si:4, seen:4, prog:0.999, last:now-60e3, food:{ type:'wood', amt:100 }, temp:22, nutr:20, n:25, disturb:0, gen:1, log:[{t:now-3e6,k:'p'},{t:now-2e6,k:'s1'},{t:now-1e6,k:'fwood'}] },
    { code:'BNY', grade:'n', start:now-3600e3, si:7, seen:7, prog:0, last:now, food:{ type:'wood', amt:100 }, temp:22, nutr:0, n:0, disturb:5, gen:1, sex:'m', mm:70, fx:0 },
    { code:'1100', grade:'n', start:now-3600e3, si:3, seen:3, prog:0.4, last:now, food:{ type:'wood', amt:100 }, temp:22, nutr:10, n:14, disturb:0, gen:1 }],
  eggs:[{code:'1000',grade:'g',par:[96.2,52.3],gen:2},{code:'BNY',grade:'n'}],
  raised:[{code:'1000',mm:96.2,pct:.8,date:'2026-12-01',sex:'m',gen:1,days:3},{code:'1000',mm:50,pct:.6,date:'2026-12-01',sex:'f',fx:1,gen:1,days:3},{code:'JWL',mm:60,pct:.6,date:'2026-12-01',sex:'m',gen:1,days:3},{code:'JWL',mm:70,pct:.6,date:'2026-12-01',sex:'f',fx:1,gen:1,days:3},{code:'BNY',mm:88.1,pct:.7,date:'2026-12-02',sex:'f',fx:1,gen:2,days:4},{code:'1100',mm:61,pct:.6,date:'2026-12-03',sex:'m',gen:1,days:2,bad:true}],
  best:{}, count:0, free:0, tools:{ books:1, lens:1, thermo:1 } }, newsSeen:'20261212a', spores:1750, pulls:12, lastDaily:'x', ach:{ first:1 } };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--js-flags=--expose-gc','--enable-precise-memory-info'] });
  const n = 'ip13';
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13'], { deviceScaleFactor:1 })); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => localStorage.setItem('skelio.dex.v1', s), JSON.stringify(SAVE));
  await p.goto('http://localhost:8123/?perfdbg'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(2500);
  const mem = () => p.evaluate(() => { gc(); gc(); return Math.round(performance.memory.usedJSHeapSize / 1e6) + 'MB canvases:' + document.querySelectorAll('canvas').length; });
  console.log('start', await mem());
  for (let k = 0; k < 4; k++){
    await p.evaluate(() => document.getElementById('breedBtn').click()); await p.waitForTimeout(6000);
    await p.evaluate(() => { const c = document.querySelectorAll('.br-chip')[0]; c && c.click(); }); await p.waitForTimeout(2500);
    await p.evaluate(() => { document.getElementById('brBack') && !document.getElementById('brBack').hidden && document.getElementById('brBack').click(); }); await p.waitForTimeout(1000);
    await p.evaluate(() => document.getElementById('brClose').click()); await p.waitForTimeout(2000);
    console.log('cycle', k, await mem());
  }
  // female models in pair room
  await p.evaluate(() => document.getElementById('breedBtn').click()); await p.waitForTimeout(5000);
  await p.evaluate(() => document.getElementById('brPair').click()); await p.waitForTimeout(6000);
  await p.evaluate(() => { const k = document.querySelector('[data-pkind="1000"]'); k && k.click(); }); await p.waitForTimeout(6000);
  await p.screenshot({ path:'tJ-pair.png' });
  console.log(n, errs);
  await b.close();
})();
