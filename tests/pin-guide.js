const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13'], { deviceScaleFactor:1 })); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('skelio.dex.v1', JSON.stringify({ owned:{ '1000':2 }, seen:{ '1000':1 }, tutorial:1, newsSeen:'20261216a', spores:300, pulls:5, lastDaily:'x', ach:{ first:1, dex3:1 } })));
  await p.goto('http://localhost:8123/?pindbg'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout:90000 }).catch(() => 0);
  await p.waitForTimeout(3000); await p.click('#pinBtn'); await p.waitForTimeout(500);
  await p.waitForFunction(() => document.getElementById('pnLoad').hidden, null, { timeout:90000 }); await p.waitForTimeout(800);
  await p.click('#pnStart'); await p.waitForFunction(() => window.__skPin.g().phase === 'body', null, { timeout:30000 }); await p.waitForTimeout(600);
  console.log(await p.evaluate(() => { const g = window.__skPin.g(); return { ph:g.phase, ring:g.gRing ? g.gRing.position.toArray() : null, vis:g.gRing && g.gRing.visible, sc:g.gRing.scale.x, op:g.gRing.material.opacity, par:!!g.gRing.parent, inSc:window.__skPin.board.sc.children.includes(g.gRing), lay:g.gRing.layers.mask, pin:window.__skPin.body(), scr:(() => { const v = g.gRing.position.clone().project(window.__skPin.board.cam); return [(v.x+1)/2*innerWidth, (1-v.y)/2*innerHeight, v.z]; })() }; }));
  await p.evaluate(() => { const g = window.__skPin.g(); const m = new THREE.Mesh(new THREE.RingGeometry(0.1,0.15,28), new THREE.MeshBasicMaterial({ color:0xff0000, side:THREE.DoubleSide })); m.rotation.x = -Math.PI/2; m.position.copy(g.gRing.position); m.position.x -= 0.4; window.__skPin.board.sc.add(m); const m2 = m.clone(); m2.material = new THREE.MeshBasicMaterial({ color:0x0000ff, depthTest:false, side:THREE.DoubleSide }); m2.renderOrder = 11; m2.position.x += 0.8; window.__skPin.board.sc.add(m2); window.__r = [g.gRing.matrixWorld.elements.slice(), g.gRing.visible, g.gRing.parent === window.__skPin.board.sc, g.gRing.material.opacity, g.gRing.material.transparent, g.gRing.frustumCulled]; }); await p.waitForTimeout(500); console.log(await p.evaluate(() => window.__r)); await p.screenshot({ path:'tE.png' });
  console.log(errs); await b.close();
})();
