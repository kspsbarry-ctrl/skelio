const { chromium, devices } = require('playwright');
const SAVE = { owned:{ '1000':2, 'SCP':3, 'BNY':1, '1100':1, 'RBB':1, 'RGR':1, '1601':1, 'JBF':1 }, seen:{}, tutorial:1, sumoTut:1, newsSeen:'20261216a', spores:1250, pulls:12, pity:6, lastDaily:'x', ach:{},
  quizDay:'', quizPlays:0, quizStreak:6, quizBest:6, sumo:{ clear:5, day:'', n:0, wins:9 },
  lg:{ wk:1, pts:20, peak:22 },
  breed:{ boxes:[null,null,null], eggs:[], raised:[{code:'1000',mm:52,pct:.8,date:'2026-12-01',sex:'f',fx:1,gen:1,days:3}], best:{}, count:0, free:1 } };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const n = process.argv[2] || 'ip13';
  const sz = { ip13:devices['iPhone 13'], '1440':{ viewport:{width:1440,height:900} } }[n];
  const ctx = await b.newContext(Object.assign({}, sz, { deviceScaleFactor:1 })); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => localStorage.setItem('skelio.dex.v1', s), JSON.stringify(SAVE));
  await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0);
  await p.waitForTimeout(4500);
  // quiz x6 (5 real + practice)
  for (let k = 0; k < 7; k++){
    if (k === 0) await p.evaluate(() => document.getElementById('quizBtn').click()); else await p.evaluate(() => document.getElementById('qNext').click());
    await p.waitForTimeout(3500);
    console.log('Q', k, await p.evaluate(() => document.getElementById('qSub').textContent), await p.evaluate(() => [...document.querySelectorAll('.q-opt')].map(b => b.textContent).join('|')));
    if (k === 1) await p.screenshot({ path:'tD-q-' + n + '.png' });
    await p.evaluate(() => { const o = document.querySelectorAll('.q-opt'); o[o.length - 1].click(); });
    await p.waitForTimeout(800);
    console.log('  ->', await p.evaluate(() => document.getElementById('qSub').textContent));
    if (k === 2) await p.screenshot({ path:'tD-ans-' + n + '.png' });
  }
  await p.evaluate(() => document.getElementById('qQuit').click()); await p.waitForTimeout(1000);
  await p.evaluate(() => document.getElementById('sumoBtn').click()); await p.waitForTimeout(6000);
  await p.evaluate(() => { const r = document.querySelector('.sm-pk.bred'); r && r.click(); }); await p.waitForTimeout(3000);
  await p.screenshot({ path:'tC-pick-' + n + '.png' });
  console.log('fade', await p.evaluate(() => [document.getElementById('smRoster').className, document.getElementById('smLadder').className]));
  await p.evaluate(() => document.getElementById('smStart').click()); await p.waitForTimeout(5000);
  for (let r = 0; r < 6; r++){
    await p.evaluate(() => { const b = document.querySelector('.sm-mv:not([disabled])'); b && b.click(); }); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('smTiming').dispatchEvent(new PointerEvent('pointerdown', { bubbles:true })));
    if (r === 0) await p.screenshot({ path:'tC-fight-' + n + '.png' });
    await p.waitForTimeout(3200);
    if (await p.evaluate(() => !document.getElementById('smEnd').hidden)) break;
  }
  await p.waitForTimeout(1500);
  await p.screenshot({ path:'tC-end-' + n + '.png' });
  console.log(errs); await b.close();
})();
