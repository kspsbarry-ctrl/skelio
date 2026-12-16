// UX 稽核：每個畫面檢查 點擊目標太小、文字被截斷、字太小、對比太低、按鈕互相重疊
const { chromium, devices } = require('playwright');
const G = (M, R, W, Gl, q) => ({ M, R, W, G:Gl, q:Object.assign({ sz:.5, jw:.5, bd:.5, pw:.5, st:.5 }, q || {}) });
const src = require('fs').readFileSync(__dirname + '/geneui.js','utf8'); const SAVE = eval('(' + src.match(/const SAVE = (\{[\s\S]*?\});\n\(async/)[1] + ')');
SAVE.quizDay = null;
const sizes = { '1440':{ viewport:{width:1440,height:900} }, ip13:devices['iPhone 13'], se:devices['iPhone SE'] };
const AUDIT = (mobile) => {
  const W = innerWidth, H = innerHeight, R = { small:[], trunc:[], tiny:[], contrast:[], overlap:[] };
  const shown = e => { let p = e; while (p && p !== document.documentElement){ const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; p = p.parentElement; } return true; };
  const top = (e, r) => { const x = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(H - 1, Math.max(0, r.top + r.height / 2)); const h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h) || h.contains(e)); };
  const name = e => (e.id ? '#' + e.id : '') + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ')[0] + '「' + (e.textContent || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 12) + '」';
  const inView = r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
  const clk = [...document.querySelectorAll('button, a[href], [role=button], select, input:not([type=hidden]), summary, [data-pkind], .c-card, .card, .br-chip')].filter(e => { const r = e.getBoundingClientRect(); return inView(r) && shown(e) && top(e, r); });
  const MIN = mobile ? 32 : 24;
  clk.forEach(e => { const r = e.getBoundingClientRect(); if (r.width < MIN || r.height < MIN) R.small.push(name(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
  for (let i = 0; i < clk.length; i++) for (let j = i + 1; j < clk.length; j++){
    const a = clk[i], b = clk[j]; if (a.contains(b) || b.contains(a)) continue;
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    const ix = Math.min(p.right, q.right) - Math.max(p.left, q.left), iy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (ix > 6 && iy > 6 && ix * iy > 0.15 * Math.min(p.width * p.height, q.width * q.height)) R.overlap.push(name(a) + ' ⟂ ' + name(b));
  }
  const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b] = m.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return { L:0.2126 * r + 0.7152 * g + 0.0722 * b, a:m[3] === undefined ? 1 : +m[3] }; };
  const bgOf = e => { let p = e; while (p){ const c = getComputedStyle(p); if (c.backgroundImage !== 'none') return null; const l = lum(c.backgroundColor); if (l && l.a > 0.85) return l.L; p = p.parentElement; } return null; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seenEl = new Set(); let n;
  while ((n = walker.nextNode())){
    const t = n.textContent.trim(); if (!t) continue; const e = n.parentElement; if (!e || seenEl.has(e)) continue; seenEl.add(e);
    if (e.closest('svg, script, style, noscript, [aria-hidden=true]')) continue;
    const r = e.getBoundingClientRect(); if (!inView(r) || !shown(e) || !top(e, r)) continue;
    const c = getComputedStyle(e), fs = parseFloat(c.fontSize);
    if (fs < 11) R.tiny.push(name(e) + ' ' + fs + 'px');
    if ((e.scrollWidth > e.clientWidth + 2 && /hidden|clip/.test(c.overflowX + c.overflow) ) || (c.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1)) R.trunc.push(name(e) + ' ' + e.clientWidth + '<' + e.scrollWidth);
    const fg = lum(c.color), bg = bgOf(e);
    if (fg && bg != null && fg.a > 0.5){ const cr = (Math.max(fg.L, bg) + 0.05) / (Math.min(fg.L, bg) + 0.05); if (cr < (fs >= 18 ? 3 : 3.5)) R.contrast.push(name(e) + ' ' + cr.toFixed(2)); }
  }
  for (const k in R) R[k] = [...new Set(R[k])].slice(0, 14);
  return R;
};
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const szs = (process.argv[2] || 'ip13').split(',');
  const out = {};
  for (const n of szs){
    const ctx = await b.newContext(Object.assign({}, sizes[n], { deviceScaleFactor:1 })); const p = await ctx.newPage();
    const mobile = n !== '1440';
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
    await p.addInitScript(s => { if (!sessionStorage.getItem('x')){ localStorage.setItem('skelio.dex.v1', s); sessionStorage.setItem('x', 1); } }, JSON.stringify(SAVE));
    await p.goto('http://localhost:8123/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0); await p.waitForTimeout(2500);
    const res = out[n] = {};
    const shot = async k => { res[k] = await p.evaluate(AUDIT, mobile); await p.screenshot({ path:'ux2/' + n + '-' + k + '.png' }); };
    const click = async (sel, w = 1200) => { await p.evaluate(s => { const e = document.querySelector(s); e && e.click(); }, sel); await p.waitForTimeout(w); };
    const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelectorAll('.modal.on').forEach(m => { const c = m.querySelector('.m-close, [id$=Close]'); c && c.click(); })); await p.waitForTimeout(500); };
    await p.evaluate(() => { const t = document.querySelector('.toast'); }); await p.waitForTimeout(3000);
    await shot('home');
    await click('#infoMore', 900); await shot('info'); await click('#infoMore', 600);
    await click('#setBtn', 700); await shot('settings'); await esc();
    await click('#achBtn'); await shot('tasks'); await esc();
    await click('#ratesBtn'); await shot('rates'); for (const t of ['rar', 'more', 'goal', 'hist']){ await click('[data-rtab="' + t + '"]', 600); await shot('rates-' + t); } await esc();
    await click('#bkBtn'); await shot('backup'); await esc();
    await click('#buy'); await shot('buy'); await esc();
    await click('#wallet', 700); await shot('wallet'); await esc();
    await click('#exBtn', 1500); await shot('explore'); for (const t of ['league', 'museum', 'time']){ await click('[data-tab="' + t + '"]', 900); await shot('explore-' + t); } await esc();
    await click('#cabBtn', 3000); await shot('cabinet'); await click('.c-card, #cab .card', 1500); await shot('cabinet-card'); await esc(); await esc(); await click('#cabClose, .cab-close', 1200);
    await click('#quizBtn', 2500); await shot('quiz'); await click('.q-opt', 1500); await shot('quiz-answer'); await click('#qQuit', 1200); await esc();
    await click('#sumoBtn', 4000); await shot('sumo'); await click('#smStart', 4000); await shot('sumo-fight'); await esc(); await click('#smClose, .sm-close', 1500); await esc();
    await click('#pinBtn', 4000); await shot('pin'); await click('#pnStart', 4000); await shot('pin-work'); await esc(); await click('#pnClose', 1500); await esc();
    await click('#breedBtn', 8000); await shot('room');
    await click('.br-chip', 2500); await shot('room-box'); await click('[data-rt=panel]', 1500); await shot('room-panel'); await click('#brBack', 1500);
    await click('#brCards', 1500); await shot('notecards'); await esc();
    await click('#brPair', 7000); await shot('nest-pair'); await click('[data-ntab="lab"]', 1500); await shot('nest-lab'); await click('[data-ntab="dex"]', 1500); await shot('nest-dex');
    console.log(n, 'errs', errs.slice(0, 3)); await ctx.close();
  }
  require('fs').writeFileSync('ux2.json', JSON.stringify(out, null, 1));
  await b.close();
})();
