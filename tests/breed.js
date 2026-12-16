const { chromium, devices } = require('playwright');
const now = Date.now();
const SAVE = { owned:{ '1000':2, 'SCP':3, 'BNY':1, '1100':1, '1500':1, 'JWL':1 }, seen:{ '1000':1 }, tutorial:1, sumoTut:1, breedTut:1, breedHinted:1,
  breed:{ boxes:[
    { code:'1000', grade:'g', start:now-3600e3, si:4, seen:4, prog:0.999, last:now-60e3, food:{ type:'wood', amt:100 }, temp:22, nutr:20, n:25, disturb:0, gen:1, log:[{t:now-3e6,k:'p'},{t:now-2e6,k:'s1'},{t:now-1e6,k:'fwood'}] },
    { code:'BNY', grade:'n', start:now-3600e3, si:7, seen:7, prog:0, last:now, food:{ type:'wood', amt:100 }, temp:22, nutr:0, n:0, disturb:5, gen:1, sex:'m', mm:70, fx:0 },
    { code:'1100', grade:'n', start:now-3600e3, si:3, seen:3, prog:0.4, last:now, food:{ type:'wood', amt:100 }, temp:22, nutr:10, n:14, disturb:0, gen:1 }],
  eggs:[{code:'1000',grade:'g',par:[96.2,52.3],gen:2},{code:'BNY',grade:'n'}],
  raised:[{code:'1000',mm:96.2,pct:.8,date:'2026-12-01',sex:'m',gen:1,days:3},{code:'1000',mm:50,pct:.6,date:'2026-12-01',sex:'f',fx:1,gen:1,days:3},{code:'JWL',mm:60,pct:.6,date:'2026-12-01',sex:'m',gen:1,days:3},{code:'JWL',mm:70,pct:.6,date:'2026-12-01',sex:'f',fx:1,gen:1,days:3},{code:'BNY',mm:88.1,pct:.7,date:'2026-12-02',sex:'f',fx:1,gen:2,days:4},{code:'1100',mm:61,pct:.6,date:'2026-12-03',sex:'m',gen:1,days:2,bad:true}],
  best:{}, count:0, free:0, tools:{ books:1, lens:1, thermo:1 } }, newsSeen:'20261216a', spores:1750, pulls:12, lastDaily:'x', ach:{ first:1 } };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const n = process.argv[2] || 'ip13';
  const sz = { ip13:devices['iPhone 13'], se:devices['iPhone SE'], '1440':{ viewport:{width:1440,height:900} } }[n];
  const ctx = await b.newContext(Object.assign({}, sz, { deviceScaleFactor:1 })); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => localStorage.setItem('skelio.dex.v1', s), JSON.stringify(SAVE));
  await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(1500);
  await p.evaluate(() => document.getElementById('breedBtn').click()); await p.waitForTimeout(7000);
  const toasts = await p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent));
  console.log('toast', toasts, await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('skelio.dex.v1')); return s.breed.boxes.map(b => b && [b.si, b.sex, b.pw]); })); await p.waitForTimeout(3000); console.log(await p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent)));
  await p.screenshot({ path:'tA-room-' + n + '.png' });
  // 打開第一瓶的筆記
  await p.evaluate(() => { const c = document.querySelectorAll('.br-chip')[0]; c && c.click(); }); await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = document.querySelector('[data-rt=panel]'); if (b) b.click(); }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const d = document.querySelector('.bx-log'); if (d){ d.open = true; d.scrollIntoView(); } });
  console.log('log', await p.evaluate(() => { const d = document.querySelector('.bx-log'); return d ? d.textContent : null; }));
  await p.screenshot({ path:'tA-notes-' + n + '.png' });
  // 第二瓶：羽化不全
  await p.evaluate(() => { document.getElementById('brBack') && document.getElementById('brBack').click(); }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const c = document.querySelectorAll('.br-chip')[1]; c && c.click(); }); await p.waitForTimeout(3500);
  await p.screenshot({ path:'tA-bad-' + n + '.png' });
  // 培育室配對
  await p.evaluate(() => document.getElementById('brPair').click()); await p.waitForTimeout(6000);
  await p.evaluate(() => { const k = document.querySelector('[data-pkind="BNY"]'); k && k.click(); }); await p.waitForTimeout(800);
  console.log('kinds', await p.evaluate(() => [...document.querySelectorAll('[data-pkind]')].map(x => x.textContent)));
  console.log('none', await p.evaluate(() => [...document.querySelectorAll('.pr-none')].map(x => x.textContent)));
  await p.screenshot({ path:'tA-pair-' + n + '.png' });
  await p.evaluate(() => { const k = document.querySelector('[data-pkind="JWL"]'); k && k.click(); }); await p.waitForTimeout(9000);
  await p.screenshot({ path:'tA-jwl-' + n + '.png' });
  await p.evaluate(() => { const k = document.querySelector('[data-ntab="lab"]'); k && k.click(); }); await p.waitForTimeout(1500);
  console.log('lab', await p.evaluate(() => [...document.querySelectorAll('.ns-eggs button')].map(x => x.textContent)));
  await p.evaluate(() => { const k = document.querySelector('[data-ntab="dex"]'); k && k.click(); }); await p.waitForTimeout(1000);
  await p.evaluate(() => { const d = document.querySelector('.gene-dex'); if (d) d.scrollIntoView(); });
  await p.screenshot({ path:'tA-dex-' + n + '.png' });
  console.log(n, errs);
  await b.close();
})();
