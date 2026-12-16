// 畫面與資訊介面的佔比：在畫面上取格點，看最上層是 3D 畫面（canvas）還是介面，算出 3D 看得到的比例
const { chromium, devices } = require('playwright');
const G = (M, R, W, Gl, q) => ({ M, R, W, G:Gl, q:Object.assign({ sz:.5, jw:.5, bd:.5, pw:.5, st:.5 }, q || {}) });
const src = require('fs').readFileSync(__dirname + '/geneui.js','utf8'); const SAVE = eval('(' + src.match(/const SAVE = (\{[\s\S]*?\});\n\(async/)[1] + ')');
SAVE.quizDay = null;
const sizes = { ip13:devices['iPhone 13'], se:devices['iPhone SE'], land:{ viewport:{width:844,height:390}, isMobile:true, hasTouch:true }, ipad:devices['iPad (gen 7)'], '1440':{ viewport:{width:1440,height:900} } };
const MEASURE = () => {
  const W = innerWidth, H = innerHeight, N = 40; let scene = 0, tot = 0; const ui = {};
  const transparent = e => { const c = getComputedStyle(e); return (c.backgroundColor === 'rgba(0, 0, 0, 0)' || /,\s*0(\.0\d*)?\)$/.test(c.backgroundColor)) && c.backgroundImage === 'none' && !c.boxShadow.includes('inset') ; };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++){
    const x = (i + .5) / N * W, y = (j + .5) / N * H; tot++;
    let e = document.elementFromPoint(x, y);
    if (!e){ scene++; continue; }
    if (e.tagName === 'CANVAS'){ scene++; continue; }
    // 透明的容器（沒有底色的 div、純文字）往下看是不是 canvas
    const stack = document.elementsFromPoint(x, y); let k = 0, hit = 'ui';
    while (k < stack.length){ const s = stack[k]; if (s.tagName === 'CANVAS'){ hit = 'scene'; break; } if (s === document.body || s === document.documentElement){ hit = 'scene'; break; } if (!transparent(s) || s.matches('button, img, svg, input, b, span, small, p, h1, h2, h3, li, em, strong, i') && s.textContent.trim()) break; k++; }
    if (hit === 'scene') scene++; else { const top = stack[k] || e; const key = (top.closest('[id]') || top).id || top.className; ui[key] = (ui[key] || 0) + 1; }
  }
  const top = Object.entries(ui).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ' ' + Math.round(v / tot * 100) + '%');
  return { scene:Math.round(scene / tot * 100), top };
};
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  for (const n of (process.argv[2] || 'ip13').split(',')){
    const ctx = await b.newContext(Object.assign({}, sizes[n], { deviceScaleFactor:1 })); const p = await ctx.newPage();
    p.on('dialog', d => d.dismiss());
    await p.addInitScript(s => { if (!sessionStorage.getItem('x')){ localStorage.setItem('skelio.dex.v1', s); sessionStorage.setItem('x', 1); } }, JSON.stringify(SAVE));
    await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(6000);
    const click = async (sel, w = 1200) => { await p.evaluate(s => { const e = document.querySelector(s); e && e.click(); }, sel); await p.waitForTimeout(w); };
    const res = [];
    const m = async k => { const r = await p.evaluate(MEASURE); res.push(k.padEnd(11) + ' 3D ' + String(r.scene).padStart(3) + '%  ' + r.top.join(' · ')); await p.screenshot({ path:'ratio/' + n + '-' + k + '.png' }); };
    await m('home'); await click('#infoMore', 900); await m('home-info'); await click('#infoMore', 600);
    await click('#sumoBtn', 4500); await m('sumo'); await click('#smStart', 4500); await m('sumo-fight'); await p.keyboard.press('Escape'); await click('#smQuit', 1500); await click('#smQuit', 1500);
    await click('#pinBtn', 4500); await m('pin'); await click('#pnStart', 4500); await m('pin-work'); await p.keyboard.press('Escape'); await click('#pnQuit', 1500); await click('#pnQuit', 1500);
    await click('#quizBtn', 2500); await m('quiz'); await click('#qQuit', 1500);
    await click('#breedBtn', 8000); await m('room'); await click('.br-chip', 2500); await m('room-box'); await click('[data-rt=panel]', 1500); await m('room-panel'); await click('#brBack', 1500);
    await click('#brPair', 7000); await m('nest-pair'); await click('[data-ntab="lab"]', 1500); await m('nest-lab'); await click('[data-ntab="dex"]', 1500); await m('nest-dex'); await click('#nsFold', 1500); await m('nest-fold');
    console.log('== ' + n + ' ' + JSON.stringify(sizes[n].viewport || {}) + '\n' + res.join('\n')); await ctx.close();
  }
  await b.close();
})();
