const { chromium, devices } = require('playwright');
const SAVE = { owned:{ '1000':2, 'SCP':3, 'BNY':1, '1100':1, '1500':1 }, seen:{ '1000':1, 'SCP':1, 'BNY':1 }, tutorial:1, sumoTut:1, breedTut:1, breed:{ boxes:[{ code:'1000', grade:'g', start:Date.now()-3600e3, si:2, seen:2, prog:0.3, last:Date.now(), food:{ type:'wood', amt:100 }, temp:22, nutr:0, n:0, disturb:0, gen:1 },null,null], eggs:[{code:'1000',grade:'n'}], raised:[{code:'1000',mm:96.2,pct:.8,date:'2026-12-01',sex:'m',gen:1,days:3},{code:'BNY',mm:88.1,pct:.7,date:'2026-12-02',sex:'f',gen:2,days:4},{code:'1100',mm:61,pct:.6,date:'2026-12-03',sex:'m',gen:1,days:2,sh:2},{code:'0800',mm:110,pct:.7,date:'2026-12-04',sex:'m',gen:1}], best:{}, count:0, free:0, tools:{ books:1, radio:1, lens:1, mist:1, hygro:1, plants:1, feed:1, thermo:1, lamp:1 } }, newsSeen:'20261212a', spores:1750, pulls:12, lastDaily:'x', ach:{ first:1 } };
const sizes = { '1440':{ viewport:{width:1440,height:900} }, ip13:devices['iPhone 13'] };
const click = (p, id) => p.evaluate(id => { const e = document.getElementById(id); if (e) e.click(); return !!e; }, id);
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const which = (process.argv[3] || 'dig,room,sumo').split(',');
  for (const n of (process.argv[2] || '1440').split(',')){
    const ctx = await b.newContext(Object.assign({ deviceScaleFactor:1 }, sizes[n])); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => localStorage.setItem('skelio.dex.v1', s), JSON.stringify(SAVE));
    await p.goto('http://localhost:8123/' + (process.env.Q || '')); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(1500);
    if (which.includes('dig')){ await click(p, 'pull'); await p.waitForTimeout(4500); await p.screenshot({ path:'sc-' + n + '-dig.png' }); await p.reload(); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(1500); }
    if (which.includes('room')){ await click(p, 'breedBtn'); await p.waitForTimeout(10000); await p.screenshot({ path:'sc-' + n + '-room.png' });
      await p.evaluate(() => { const b = document.querySelector('.br-side'); if (b) b.click(); }); await p.waitForTimeout(6000); await p.screenshot({ path:'sc-' + n + '-show.png' });
      await p.evaluate(() => { const b = document.querySelector('[data-rt=jelly]'); if (b) b.click(); }); await p.waitForTimeout(9000); await p.screenshot({ path:'sc-' + n + '-show2.png' });
      await p.keyboard.press('Escape'); await p.waitForTimeout(1500); }
    if (which.includes('sumo')){ await click(p, 'sumoBtn'); await p.waitForTimeout(1500); await p.screenshot({ path:'sc-' + n + '-sumo0.png' }); await click(p, 'smStart'); await p.waitForTimeout(5000); await p.screenshot({ path:'sc-' + n + '-sumo.png' }); }
    console.log(n, errs); await ctx.close();
  }
  await b.close();
})();
