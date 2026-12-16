// 全站 UI 稽核：大字開/關 × 多尺寸，打開每個畫面，回報超出畫面的元素
const { chromium, devices } = require('playwright');
const G = (M, R, W, Gl, q) => ({ M, R, W, G:Gl, q:Object.assign({ sz:.5, jw:.5, bd:.5, pw:.5, st:.5 }, q || {}) });
const src = require('fs').readFileSync(__dirname + '/geneui.js','utf8'); const SAVE = eval('(' + src.match(/const SAVE = (\{[\s\S]*?\});\n\(async/)[1] + ')');
SAVE.quizDay = null;
const sizes = { '1440':{ viewport:{width:1440,height:900} }, ip13:devices['iPhone 13'], se:devices['iPhone SE'], land:{ viewport:{width:844,height:390}, isMobile:true, hasTouch:true, deviceScaleFactor:1 }, ipad:devices['iPad Mini'] };
const OV = () => { const W = innerWidth, H = innerHeight, out = [];
  document.querySelectorAll('body *').forEach(e => { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity < 0.05) return;
    let p = e, hid = false; while (p && p !== document.body){ const c = getComputedStyle(p); if (+c.opacity < 0.05 || c.visibility === 'hidden') { hid = true; break; } p = p.parentElement; } if (hid) return;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
    // 被捲動容器裁掉的不算
    let q = e.parentElement, clip = false; while (q && q !== document.body){ const c = getComputedStyle(q); if (/(auto|scroll|hidden|clip)/.test(c.overflowX + c.overflow)){ const qr = q.getBoundingClientRect(); if (qr.right <= W + 1 && qr.left >= -1){ clip = true; break; } } q = q.parentElement; }
    if (clip) return;
    if (r.right > W + 2 || r.left < -2) out.push((e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ')[0] + ' ' + e.tagName + ' x' + Math.round(r.left) + '-' + Math.round(r.right));
  });
  return out.slice(0, 12); };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const [szs, bigs] = [(process.argv[2] || 'ip13').split(','), (process.argv[3] || '1,0').split(',')];
  for (const n of szs) for (const big of bigs){
    const tag = n + (big === '1' ? '-big' : '');
    const ctx = await b.newContext(sizes[n]); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(([s, big]) => { if (!sessionStorage.getItem('x')){ localStorage.setItem('skelio.dex.v1', s); localStorage.setItem('skelio.big', big); sessionStorage.setItem('x', 1); } }, [JSON.stringify(SAVE), big]);
    await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(2500);
    const res = {};
    const shot = async k => { res[k] = await p.evaluate(OV); await p.screenshot({ path:'ux/' + tag + '-' + k + '.png' }); };
    const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelectorAll('.modal.on').forEach(m => { const c = m.querySelector('.m-close, [id$=Close]'); if (c) c.click(); else m.classList.remove('on'); })); await p.waitForTimeout(400); };
    await shot('home');
    await p.evaluate(() => $('setBtn') ? 0 : 0).catch(() => 0);
    await p.evaluate(() => document.getElementById('setBtn').click()); await p.waitForTimeout(500); await shot('set'); await p.evaluate(() => document.getElementById('setBtn').click()); await p.waitForTimeout(300);
    for (const id of ['achBtn', 'ratesBtn', 'bkBtn', 'exBtn']){ await p.evaluate(i => { const e = document.getElementById(i); e && e.click(); }, id); await p.waitForTimeout(1200); await shot(id); await esc(); }
    await p.evaluate(() => document.getElementById('cabBtn').click()); await p.waitForTimeout(3000); await shot('cab'); await esc(); await p.evaluate(() => { const c = document.querySelector('#cabClose, .cab-close'); c && c.click(); }); await p.waitForTimeout(800);
    await p.evaluate(() => document.getElementById('quizBtn').click()); await p.waitForTimeout(2500); await shot('quiz'); await p.evaluate(() => { const q = document.getElementById('qQuit'); q && q.click(); }); await p.waitForTimeout(800); await esc();
    await p.evaluate(() => document.getElementById('sumoBtn').click()); await p.waitForTimeout(4000); await shot('sumo'); await esc(); await p.evaluate(() => { const c = document.querySelector('#smClose, .sm-close'); c && c.click(); }); await p.waitForTimeout(1000);
    await p.evaluate(() => document.getElementById('pinBtn').click()); await p.waitForTimeout(4000); await shot('pin'); await esc(); await p.evaluate(() => { const c = document.querySelector('#pnClose'); c && c.click(); }); await p.waitForTimeout(1000);
    await p.evaluate(() => document.getElementById('breedBtn').click()); await p.waitForTimeout(8000); await shot('room');
    await p.evaluate(() => document.getElementById('brCards').click()); await p.waitForTimeout(1500); await shot('notecards');
    await p.evaluate(() => { const t = document.querySelector('#breedModal [data-box="0"], #breedModal .bx-tabs button'); t && t.click(); }); await p.waitForTimeout(1500); await shot('notes');
    console.log(tag, JSON.stringify(res), 'errs', errs.slice(0, 3)); await ctx.close();
  }
  await b.close();
})();
