const { chromium, devices } = require('playwright');
const sizes = { '1440':{ viewport:{width:1440,height:900} }, ip13:devices['iPhone 13'], se:devices['iPhone SE'], land:{ viewport:{width:844,height:390}, isMobile:true, hasTouch:true, deviceScaleFactor:2 }, ipad:devices['iPad Mini'] };
const OV = () => { const W = innerWidth; const out = []; document.querySelectorAll('.breed-sheet *').forEach(e => { if (!e.offsetParent) return; const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) out.push((e.id||e.className||e.tagName)+' '+Math.round(r.left)+'-'+Math.round(r.right)); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible' && e.clientWidth) out.push('SCROLLX '+(e.className||e.tagName)+' '+e.scrollWidth+'/'+e.clientWidth); }); return [...new Set(out)].slice(0,15); };
const G = (M, R, W, Gl, q) => ({ M, R, W, G:Gl, q:Object.assign({ sz:.5, jw:.5, bd:.5, pw:.5, st:.5 }, q || {}) });
const SAVE = { owned:{ '1000':2, 'SCP':3, 'BNY':1, '1100':1, '1500':1 }, seen:{ '1000':1 }, tutorial:1, sumoTut:1, breedTut:1, breedHinted:1,
  breed:{ boxes:[{ code:'1000', grade:'g', start:Date.now()-3600e3, si:2, seen:2, prog:0.3, last:Date.now(), food:{ type:'wood', amt:100 }, temp:22, nutr:0, n:0, disturb:0, gen:1 },null,null],
  eggs:[{code:'1000',grade:'n'},{code:'1000',grade:'g',gn:G('mm','rr','Ww','GG',{jw:.9}),seq:1}],
  raised:[{code:'1000',mm:96.2,pct:.8,date:'2026-12-01',sex:'m',gen:1,days:3,gn:G('Mm','Rr','WW','Gg',{jw:.88,pw:.9}),seq:1},{code:'1000',mm:90.1,pct:.7,date:'2026-12-02',sex:'f',gen:2,days:4,gn:G('mm','rr','Ww','gg',{bd:.85})},
    {code:'1100',mm:61,pct:.6,date:'2026-12-03',sex:'m',gen:1,days:2,gn:G('mm','RR','ww','GG')},{code:'SCP',mm:70,pct:.7,date:'2026-12-04',sex:'m',gen:1}],
  best:{}, count:0, free:1, tools:{ books:1, radio:1, lens:1, mist:1, hygro:1, plants:1, feed:1, thermo:1, lamp:1 } }, newsSeen:'20261216a', spores:1750, pulls:12, lastDaily:'x', ach:{ first:1 } };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  for (const n of (process.argv[2] || '1440').split(',')){
    const ctx = await b.newContext(sizes[n]); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('C:' + m.text()); });
    await p.addInitScript(s => { if (!sessionStorage.getItem('x')){ localStorage.setItem('skelio.dex.v1', s); sessionStorage.setItem('x', 1); } }, JSON.stringify(SAVE));
    await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(1500);
    await p.evaluate(() => document.getElementById('breedBtn').click()); await p.waitForTimeout(9000);
    await p.evaluate(() => document.getElementById('brCards').click()); await p.waitForTimeout(1200);
    await p.evaluate(() => { const d = document.querySelector('.gene-dex'); if (d) d.open = true; }); await p.waitForTimeout(300);
    await p.screenshot({ path:'gui/' + n + '-cards.png' }); console.log(n,'cards',JSON.stringify(await p.evaluate(OV)));
    await p.evaluate(() => { const c = document.querySelector('[data-card]:not(.bc-big)'); c && c.click(); }); await p.waitForTimeout(800);
    await p.evaluate(() => { const d = document.querySelector('.bc-detail'); d && d.scrollIntoView(); }); await p.waitForTimeout(400);
    await p.screenshot({ path:'gui/' + n + '-detail.png' }); console.log(n,'detail',JSON.stringify(await p.evaluate(OV)));
    const seq = await p.evaluate(() => { const s = document.querySelector('[data-seq]'); if (s){ s.click(); return true; } return false; }); await p.waitForTimeout(800);
    await p.evaluate(() => { const g = document.querySelector('.gene-cross'); (g || document.querySelector('.bc-detail')).scrollIntoView(); }); await p.waitForTimeout(400);
    await p.screenshot({ path:'gui/' + n + '-detail2.png' }); console.log(n,'detail2',JSON.stringify(await p.evaluate(OV)));
    await p.evaluate(() => { const t = document.querySelector('[data-box="1"]'); t && t.click(); }); await p.waitForTimeout(800);
    await p.evaluate(() => { const t = document.querySelector('[data-labmode]'); t && t.click(); }); await p.waitForTimeout(500);
    await p.evaluate(() => { const t = document.querySelector('[data-egg="1"]'); t && t.click(); }); await p.waitForTimeout(600);
    await p.evaluate(() => { const t = document.querySelector('[data-lab="mut"]'); t && t.click(); }); await p.waitForTimeout(600);
    await p.evaluate(() => { const t = document.querySelector('.g-spl'); t && t.click(); }); await p.waitForTimeout(600);
    await p.evaluate(() => { const g = document.querySelector('.gene-lab'); g && g.scrollIntoView(); }); await p.waitForTimeout(300);
    await p.screenshot({ path:'gui/' + n + '-lab.png' }); console.log(n,'lab',JSON.stringify(await p.evaluate(OV)));
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('skelio.dex.v1')));
    console.log(n, 'seq', seq, 'spores', st.spores, 'genes', JSON.stringify(st.genes), 'egg1', JSON.stringify(st.breed.eggs[1]), 'errs', errs);
    // 展示缸
    await p.evaluate(() => document.querySelector('#breedClose') && document.querySelector('#breedClose').click()); await p.waitForTimeout(500);
    await p.evaluate(() => { const b = document.querySelector('.br-side'); if (b) b.click(); }); await p.waitForTimeout(7000); await p.screenshot({ path:'gui/' + n + '-tank.png' });
    console.log(n, 'errs2', errs); await ctx.close();
  }
  await b.close();
})();
