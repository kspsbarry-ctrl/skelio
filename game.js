/* 素樞 SKELIO 的遊戲程式（從 index.html 拆出來）。改了之後，記得把 index.html 裡 game.js?v= 的版本號換新 */
window.SKELIO_STARTED = true;
/* ── English 介面：設定裡切換，存在這台裝置上。用字典把畫面上的中文換成英文（主要按鈕、標題、常見句子），沒收錄的句子會維持中文 ── */
const LANG_EN = (() => { try { return localStorage.getItem('skelio.lang') === 'en'; } catch (e){ return false; } })();
// 錯誤紀錄：只存在這台裝置（最多 30 筆），回報問題時可以在「存檔備份」匯出，不會自動傳到任何地方
(function(){
  const KEY = 'skelio.errs', ver = (document.currentScript && (document.currentScript.src.match(/v=([\w]+)/) || [])[1]) || '';
  const add = (msg, where) => { try {
    const a = JSON.parse(localStorage.getItem(KEY) || '[]'), t = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const m = String(msg || '').slice(0, 300);
    if (a.length && a[a.length - 1].m === m){ a[a.length - 1].n = (a[a.length - 1].n || 1) + 1; a[a.length - 1].t = t; }
    else a.push({ t, m, w:String(where || '').slice(0, 300), v:ver });
    localStorage.setItem(KEY, JSON.stringify(a.slice(-30))); } catch (e){} };
  window.addEventListener('error', e => { if (e.message) add(e.message, (e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno + (e.error && e.error.stack ? ' ' + e.error.stack.split('\n').slice(1, 3).join(' | ') : '')); });
  window.addEventListener('unhandledrejection', e => { const r = e.reason; if (r && /abort/i.test(r.name || '')) return; add('Promise: ' + (r && r.message || r), r && r.stack ? r.stack.split('\n').slice(1, 3).join(' | ') : ''); });
})();
if (LANG_EN){ document.documentElement.classList.add('en'); document.documentElement.lang = 'en'; const sc = document.createElement('script'); sc.src = 'i18n.min.js?v=2'; document.head.appendChild(sc); }   // 英文字典另外放：中文玩家不用下載
(function(){
const statusEl = document.getElementById('status');
function bootFail(title, tip){
  setStatus(title);
  const bm = document.getElementById('bootMsg'), bt = document.getElementById('boot');
  if (!bm || !bt) return;
  bt.classList.add('fail');
  bm.innerHTML = '';
  const b = document.createElement('b'); b.textContent = title;
  const s = document.createElement('span'); s.textContent = tip;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn go'; btn.textContent = '重新整理';
  btn.addEventListener('click', () => location.reload());
  bm.append(b, s, btn);
}
function setStatus(text){
  const ld = text === 'LOADING';
  statusEl.classList.toggle('loading', ld);
  if (ld) statusEl.innerHTML = '<svg viewBox="0 0 160 230" aria-hidden="true"><use href="#pupaArt"/></svg><span>整理標本中…</span>';
  else statusEl.textContent = text || '';
  statusEl.classList.toggle('off', !text);
  // 開場載入畫面還在時，把錯誤訊息也寫在上面
  const bm = document.getElementById('bootMsg');
  if (bm && text && text !== 'LOADING') bm.textContent = text;
}
if (location.protocol === 'file:'){
  setStatus('請以 Live Server 開啟，否則無法載入模型');
  return;
}
if (!window.THREE || !THREE.GLTFLoader){ bootFail('3D 程式庫載入失敗', '可能是網路不穩，重新整理再試一次。'); return; }
if (!window.SKELIO || !Array.isArray(SKELIO.specimens)){ bootFail('標本資料載入失敗', '可能是網路不穩，重新整理再試一次。'); return; }

/* ── 標本清單（來自 specimens.js） ── */
const specimens = SKELIO.specimens.filter(s => s && typeof s.model === 'string' && s.model && !s.retired);
const N = specimens.length;
if (!N){ setStatus('沒有標本'); return; }

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// ── 印刷顆粒（一次性畫成小圖鋪滿） ──
(function(){
  const c = document.createElement('canvas'); c.width = c.height = 180;
  const g = c.getContext('2d'), d = g.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4){
    const v = Math.random(), dark = v > 0.55;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = dark ? 60 : 255;
    d.data[i + 3] = dark ? Math.round((v - 0.55) * 60) : 0;
  }
  g.putImageData(d, 0, 0);
  document.getElementById('grain').style.backgroundImage = 'url(' + c.toDataURL() + ')';
})();
// ── 墨漬暈開轉場 ──
(function(){
  let px = innerWidth / 2, py = innerHeight / 2;
  addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; }, true);
  addEventListener('keydown', () => { const a = document.activeElement; if (a && a !== document.body){ const b = a.getBoundingClientRect(); px = b.left + b.width / 2; py = b.top + b.height / 2; } }, true);
  const ink = document.getElementById('ink');
  const watch = ['gacha', 'achModal', 'result', 'doneModal', 'breedModal'].map(id => document.getElementById(id)).filter(Boolean);
  watch.forEach(el => {
    let was = el.classList.contains('on');
    new MutationObserver(() => {
      const now = el.classList.contains('on');
      if (now && !was){
        el.style.setProperty('--ox', px + 'px'); el.style.setProperty('--oy', py + 'px');
        if (!reduce){
          ink.style.left = px + 'px'; ink.style.top = py + 'px';
          ink.classList.remove('go'); void ink.getBoundingClientRect(); ink.classList.add('go');
        }
      }
      was = now;
    }).observe(el, { attributes:true, attributeFilter:['class'] });
  });
})();
const rootStyle = getComputedStyle(document.documentElement);

/* ── 遊戲規則：稀有度與機率 ──
   specimens.js 裡可以寫 rarity:'SSR' 指定；沒寫就依價格判斷。 */
const RARITY = {
  R:   { stars:3, rate:0.60, color:rootStyle.getPropertyValue('--r').trim()   || '#6fa8dc' },
  SR:  { stars:4, rate:0.32, color:rootStyle.getPropertyValue('--sr').trim()  || '#b58cf2' },
  SSR: { stars:5, rate:0.08, color:rootStyle.getPropertyValue('--ssr').trim() || '#f2c45a' }
};
const PITY = 10; // 每 10 抽保底一隻 SR 以上
/* ── 遊戲數值：改這裡就能調整難易度 ── */
const PULL_COST = 100;                         // 開箱一次花費的孢子
const START_SPORES = 500;                      // 新玩家一開始的孢子（5 抽）
const MAX_LV = 5;                              // 標本最高等級（抽到重複就升一級）
const DUP_SPORES = { R:20, SR:50, SSR:150 };   // 滿級後再抽到，換成的孢子
const DAILY_BASE = 200, DAILY_STEP = 50;       // 每日簽到：第 1 天 200，之後每天多 50（最多到第 7 天）
const QUIZ_DAILY = 5, QUIZ_REWARD = 40;        // 猜剪影：每天 5 次，答對 +40
const MULTI = 10;                              // 十連抽一次抽幾隻（花費 = PULL_COST × MULTI）

/* ── 購買實體標本：填入商店或 IG 連結（例如 https://www.instagram.com/你的帳號/）
   留空的話，按鈕會複製一段詢問訊息，讓玩家貼到私訊。 ── */
const SHOP_URL = 'https://www.instagram.com/skelio_atelier_tw/';
// 其他詢問管道（有填才會出現按鈕）：LINE 官方帳號網址（例如 https://lin.ee/xxxx）、Email
const SHOP_LINE = '';
const SHOP_EMAIL = '';
// 實體標本照片：在 specimens.js 該標本加上 photo:'assets/photos/xxx.jpg'，購買視窗就會放實物照片（沒有的話用 3D 畫面）
// 設定選單裡的「素樞 IG」和購買按鈕用同一個網址
if (document.getElementById('igLink') && /instagram\.com/.test(SHOP_URL)) document.getElementById('igLink').href = SHOP_URL;
// 羽化時機：光圈縮到虛線圈時點下去；越準越容易出現異色個體
const RING_MS = 1300;                          // 光圈縮一次的時間
const SHINY_RATE = { miss:0.03, good:0.06, perfect:0.15 };   // 每隻標本出現異色的機率
const JUDGE_SPORES = { miss:0, good:5, perfect:20 };
// 異色個體的色調（依標本輪流分配）：萊姆、金、天藍、玫瑰
const SHINY_TINTS = [['萊姆', 0x9be15d], ['金', 0xe8c25a], ['天藍', 0x7cc6e0], ['玫瑰', 0xe39ab0], ['月光', 0xb6a6ff]];   // 月光：只在夜裡出現

/* ── 系列收集：收齊一個系列就送孢子 ── */
const SERIES = [
  { id:'stag',  name:'鍬形蟲系列', codes:['1000', 'JBF', '1601', 'HXM', '1100', 'RBB', 'RGR'], reward:250, was:4 },
  { id:'rhino', name:'兜蟲系列',   codes:['BNY', '0800', '1500', 'REX', 'SAG'],  reward:250 },
  { id:'odd',   name:'奇珍異蟲',   codes:['LLC', '1200', 'SCP', 'JWL', 'GRB'], reward:200 },
  { id:'tw',    name:'台灣特有種', codes:['TLA', 'TLS'], reward:300 }
];
/* ── 每日任務：每天換新，完成自動發孢子；全部完成再送寶箱 ── */
const TASKS = [
  { id:'view',  icon:'44', name:'查看 3 隻收集的標本', goal:3, reward:30 },
  { id:'quiz',  icon:'28', name:'玩 1 次猜剪影',         goal:1, reward:30 },
  { id:'share', icon:'56', name:'分享 1 次圖卡',         goal:1, reward:50 },
  { id:'ig',    icon:'50', name:'點「購買」逛素樞 IG', goal:1, reward:50 }
];
const TASK_BONUS = 100;
/* ── 孢子菇：展台上隨機長出來，點一下採收 ── */
const SHROOM_EVERY = [45, 90];                 // 每隔幾秒長一朵（隨機）
const SHROOM_LIFE = 25;                        // 沒採的話幾秒後消失
const SHROOM_MIN = 10, SHROOM_MAX = 30;        // 一般菇 +10～30
const SHROOM_GOLD = 100, SHROOM_GOLD_RATE = 0.06;   // 金色菇 +100，機率 6%
const SHROOM_DAILY = 10;                       // 每天最多採幾朵
/* ── 每個等級解鎖的內容 ── */
const UNLOCKS = { 2:'體長與產地', 3:'標本介紹', 4:'金框圖鑑卡', 5:'滿級光效' };
/* ── 蛹的顏色：一般琥珀、SR 苔綠、SSR 木紋紅、圖鑑完成後的金色蛹 ── */
const PUPA = {
  R:    ['#f6e3ad', '#d7a65a', '#7d5020', '#efd28e', '#9a6a2c'],
  SR:   ['#e4efbf', '#8fa346', '#34451a', '#cfe09a', '#55681f'],
  SSR:  ['#ffe0c2', '#d0603a', '#5a1a0e', '#f4b48c', '#8a2f1c'],
  GOLD: ['#fff6cf', '#e8c25a', '#7a5812', '#ffe9a0', '#b08a2a']
};
function rarityOf(spec){
  if (spec.rarity && RARITY[spec.rarity]) return spec.rarity;
  const p = spec.price || 0;
  return p >= 2500 ? 'SSR' : p >= 1000 ? 'SR' : 'R';
}
function keyOf(spec){ return spec.code || spec.name; }
const noOf = spec => spec.no || spec.code || '';

/* ── 存檔（瀏覽器 localStorage） ── */
const SAVE_KEY = 'skelio.dex.v1';
function freshSave(){ return { owned:{}, seen:{}, pulls:0, pity:0, spores:START_SPORES, lastDaily:'', streak:0, quizDay:'', quizPlays:0, quizRight:0, ssr:0, ach:{}, series:{}, tutorial:0, complete:0, shiny:{}, shinyOff:{}, perfects:0, taskDay:'', task:null, shroomDay:'', shroomN:0, shrooms:0, big:{}, shinyT:{}, shinyPick:{}, xp:0, wood:'walnut', breed:{ boxes:[null, null, null], eggs:[], raised:[], best:{}, count:0, free:0 } }; }
let save = freshSave();
try {
  const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (raw && typeof raw === 'object') save = Object.assign(freshSave(), raw);
  if (save.breed && !save.breed.boxes){ save.breed.boxes = [save.breed.box || null, null, null]; delete save.breed.box; }
} catch (e){}
// 下架的種類（台灣大鍬形蟲 TDG）：從存檔拿掉，收過的每一張退 60 孢子；飼育中、卵、成蟲卡也一起清掉，免得找不到資料出錯
const RETIRED = { TDG:60 };
try { for (const c in RETIRED){
  const n = save.owned[c] || 0; if (n) save.spores = (save.spores || 0) + n * RETIRED[c];
  ['owned', 'seen', 'shiny', 'shinyOff', 'shinyT', 'shinyPick', 'big'].forEach(k => { if (save[k]) delete save[k][c]; });
  const B = save.breed; if (B){
    if (B.raised) B.raised = B.raised.filter(r => r && r.code !== c);
    if (B.eggs) B.eggs = B.eggs.filter(e => e && e.code !== c);
    if (B.boxes) B.boxes = B.boxes.map(x => x && x.code === c ? null : x);
    if (B.best) delete B.best[c];
  }
} } catch (e){}
// saveLocked：匯入備份後要重新整理，這段時間不能再寫入舊存檔（否則切到背景時會把剛匯入的蓋掉）
let saveLocked = false;
function persist(){ if (saveLocked) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e){} autoBk(); }
// 自動備份：每天第一次存檔時，把前一份完整存檔另外留一份（同一台裝置；萬一存檔壞掉或誤按重置，可以在「存檔備份」還原）
let autoBkDay = '';
function autoBk(){ const d = new Date().toDateString(); if (autoBkDay === d) return; autoBkDay = d;
  try { const old = JSON.parse(localStorage.getItem('skelio.auto') || 'null'); if (old && old.d === d) return;
    if (!save.owned || !Object.keys(save.owned).length) return;   // 空的存檔不要蓋掉之前的備份
    localStorage.setItem('skelio.auto', JSON.stringify({ d, t:Date.now(), s:save })); } catch (e){} }
const owned = i => (save.owned[keyOf(specimens[i])] || 0) > 0;
const ownedCount = () => specimens.filter((s, i) => owned(i)).length;
const level = i => Math.min(save.owned[keyOf(specimens[i])] || 0, MAX_LV);
function dayStr(offset){
  const d = new Date(); d.setDate(d.getDate() + (offset || 0));
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function shuffle(a){ for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ── 音效（用 Web Audio 合成，不需要音檔） ── */
let muted = false;
try { muted = localStorage.getItem('skelio.mute') === '1'; } catch (e){}
let actx = null;
// 總音量：所有音效、配樂、環境音都先接到這一個音量節點，設定選單的滑桿調它
let masterVol = 0.8, masterGain = null;
try { const v = parseFloat(localStorage.getItem('skelio.vol')); if (v >= 0 && v <= 1) masterVol = v; } catch (e){}
// 輸出鏈：所有聲音 → 總音量 → 壓縮限幅（大聲時不破音）→ 喇叭；另有一條共用的殘響（房間的空間感）
let revIn = null;
// 分段合成殘響：每次只做一小段，做完再交給 cb，不會一次卡住畫面
function makeIRLater(sec, decay, cb){
  const sr = actx.sampleRate, n = Math.floor(sr * sec), b = actx.createBuffer(2, n, sr), fade = sr * 0.012, lp = [0, 0], STEP = 24576;
  let k0 = 0;
  const run = () => {
    const end = Math.min(n, k0 + STEP);
    for (let c = 0; c < 2; c++){ const d = b.getChannelData(c); let l = lp[c];
      for (let j = k0; j < end; j += 128){
        const j1 = Math.min(end, j + 128), e0 = Math.pow(1 - j / n, decay), e1 = Math.pow(1 - j1 / n, decay);
        for (let k = j; k < j1; k++){ const t = k / n, cut = 0.9 - t * 0.75; l += (Math.random() * 2 - 1 - l) * cut; d[k] = l * (e0 + (e1 - e0) * (k - j) / 128) * (k < fade ? k / fade : 1); }
      }
      lp[c] = l; }
    k0 = end;
    if (k0 < n) setTimeout(run, 16); else { try { cb(b); } catch (e){} }
  };
  setTimeout(run, 40);
}
function audioOut(){
  if (!masterGain || masterGain._c !== actx){
    masterGain = actx.createGain(); masterGain._c = actx; masterGain.gain.value = masterVol;
    const lim = actx.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.25;
    masterGain.connect(lim); lim.connect(actx.destination);
    try { const cv = actx.createConvolver(); makeIRLater(2.6, 3.2, b => { cv.buffer = b; }); revIn = actx.createGain(); const ret = actx.createGain(); ret.gain.value = 0.55; revIn.connect(cv); cv.connect(ret); ret.connect(masterGain); } catch (e){ revIn = null; }
  }
  return masterGain;
}
function revSend(){ audioOut(); return revIn; }
function setVolume(v){ masterVol = v; if (masterGain) masterGain.gain.setTargetAtTime(v, masterGain.context.currentTime, 0.03); try { localStorage.setItem('skelio.vol', String(v)); } catch (e){} }
function ac(){
  if (muted) return null;
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e){ return null; }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
// 一般的提示音：方波、鋸齒波先過低通濾掉刺耳的高頻，再送一點到殘響
function tone(freq, at, dur, type, vol, rev){
  if (!ac()) return;
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + (at || 0);
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); o.detune.value = (Math.random() - 0.5) * 8;
  let src = o;
  if (o.type === 'square' || o.type === 'sawtooth'){ const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(6500, freq * 5); f.Q.value = 0.4; o.connect(f); src = f; vol = (vol || 0.07) * 0.85; }
  g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol || 0.07, t + (dur < 0.1 ? 0.004 : 0.012));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(g); g.connect(audioOut());
  const r = revSend(); if (r){ const s = actx.createGain(); s.gain.value = rev == null ? 0.18 : rev; g.connect(s); s.connect(r); }
  o.start(t); o.stop(t + dur + 0.03);
}
let noiseBuf = null;
function noiseB(){ if (!noiseBuf || noiseBuf.ctx !== actx){ const n = actx.sampleRate, b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); for (let k = 0; k < n; k++) d[k] = Math.random() * 2 - 1; noiseBuf = b; b.ctx = actx; } return noiseBuf; }
// 一小段濾過的雜訊：木頭敲擊、沙沙聲、嘶嘶聲都用它
function nz(at, dur, vol, ftype, freq, q, rev, dest){
  if (!ac()) return;
  const t = actx.currentTime + (at || 0), s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseB(); f.type = ftype || 'bandpass'; f.frequency.value = freq || 2000; f.Q.value = q || 1;
  vol *= f.type === 'bandpass' ? 2.5 + (q || 1) * 0.3 : 1.6;   // 濾過的雜訊能量少很多，補回來，數字才跟一般音量差不多
  g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.004, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || audioOut());
  if (rev){ const r = revSend(); if (r){ const sg = actx.createGain(); sg.gain.value = rev; g.connect(sg); sg.connect(r); } }
  s.start(t, Math.random() * 0.7); s.stop(t + dur + 0.02);
}
// 鈴聲：FM 合成，調變越來越弱，聽起來像金屬片敲完慢慢變純
function bell(freq, at, dur, vol, rev, ratio){
  if (!ac()) return;
  const t = actx.currentTime + (at || 0), c = actx.createOscillator(), m = actx.createOscillator(), mg = actx.createGain(), g = actx.createGain();
  c.frequency.value = freq; m.frequency.value = freq * (ratio || 3.5);
  mg.gain.setValueAtTime(freq * 1.6, t); mg.gain.exponentialRampToValueAtTime(freq * 0.02, t + dur * 0.6);
  m.connect(mg); mg.connect(c.frequency);
  g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  c.connect(g); g.connect(audioOut());
  const r = revSend(); if (r){ const s = actx.createGain(); s.gain.value = rev == null ? 0.35 : rev; g.connect(s); s.connect(r); }
  c.start(t); m.start(t); c.stop(t + dur + 0.05); m.stop(t + dur + 0.05);
}
// 撥弦：Karplus-Strong（一小段雜訊在延遲線裡來回、每次平均一下，就會變成像吉他／豎琴的弦聲）；每個音高算一次存起來
const pluckCache = {};
function pluckBuf(freq, bright){
  const key = Math.round(freq * 4) + ':' + (bright || 0);
  if (pluckCache[key] && pluckCache[key].ctx === actx) return pluckCache[key];
  const sr = actx.sampleRate, n = Math.floor(sr * 1.8), b = actx.createBuffer(1, n, sr), d = b.getChannelData(0), N = Math.max(2, Math.round(sr / freq));
  const loss = freq > 900 ? 0.992 : 0.996, mix = bright ? 0.7 : 0.5;
  let lp = 0; for (let k = 0; k < N; k++){ lp += (Math.random() * 2 - 1 - lp) * (bright ? 0.8 : 0.45); d[k] = lp; }
  for (let k = N; k < n; k++) d[k] = loss * (mix * d[k - N] + (1 - mix) * d[k - N - 1 < 0 ? 0 : k - N - 1]);
  let pk = 0; for (let k = 0; k < N * 4; k++) pk = Math.max(pk, Math.abs(d[k])); if (pk > 0) for (let k = 0; k < n; k++) d[k] /= pk;
  b.ctx = actx; pluckCache[key] = b; return b;
}
function pluck(freq, at, vol, dest, pan, bright, rev){
  if (!ac()) return;
  const t = actx.currentTime + (at || 0), s = actx.createBufferSource(), g = actx.createGain();
  s.buffer = pluckBuf(freq, bright); g.gain.value = vol;
  let out = g;
  if (pan && actx.createStereoPanner){ const p = actx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
  s.connect(g); out.connect(dest || audioOut());
  const r = revSend(); if (r){ const sg = actx.createGain(); sg.gain.value = rev == null ? 0.25 : rev; out.connect(sg); sg.connect(r); }
  s.start(t); s.stop(t + 1.8);
}
const sfx = {
  tap(){ nz(0, 0.025, 0.08, 'bandpass', 2600, 2.5, 0.08); tone(880, 0, 0.06, 'sine', 0.04, 0.05); },   // 輕輕的木頭「篤」
  rattle(){ nz(0, 0.05, 0.03, 'bandpass', 900 + Math.random() * 600, 3); nz(0.02, 0.04, 0.02, 'bandpass', 2400, 4); },
  up(){ bell(1047, 0, 0.7, 0.045); bell(1568, 0.07, 0.9, 0.04); },
  coin(){ bell(1976, 0, 0.45, 0.035, 0.3, 2.76); bell(2637, 0.07, 0.7, 0.035, 0.35, 2.76); },
  tick(){ nz(0, 0.018, 0.02, 'bandpass', 3800, 5); },
  dig(){ for (let k = 0; k < 7; k++) nz(k * 0.035 + Math.random() * 0.02, 0.07 + Math.random() * 0.05, 0.05, 'lowpass', 500 + Math.random() * 700, 0.7); tone(90, 0.03, 0.22, 'sine', 0.07, 0.05); },   // 鏟進木屑的沙沙聲
  wrong(){ tone(311, 0, 0.18, 'triangle', 0.04, 0.1); tone(233, 0.13, 0.32, 'triangle', 0.04, 0.12); },
  open(r){
    // 開箱：豎琴往上撥一串，稀有度越高越長；SR 加鈴聲，SSR 再加低沉的一聲和往上灑的亮音
    const notes = r === 'SSR' ? [523, 659, 784, 1047, 1319, 1568, 2093] : r === 'SR' ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
    notes.forEach((f, k) => pluck(f, k * 0.06, 0.09, null, (k / notes.length - 0.5) * 0.8, 1, 0.35));
    const end = notes.length * 0.06;
    if (r !== 'SSR' && r !== 'SR'){ bell(1568, end, 0.8, 0.03); return; }
    [1047, 1319, 1568].forEach((f, k) => bell(f, end + k * 0.015, 1.6, 0.03, 0.5));
    if (r === 'SSR'){
      tone(55, 0, 1.2, 'sine', 0.14, 0.2); tone(82, 0.02, 0.9, 'sine', 0.07, 0.2);
      nz(0, 0.5, 0.025, 'highpass', 5000, 0.5, 0.6);
      [2093, 2349, 2637, 3136, 3520, 4186, 4699].forEach((f, k) => bell(f, end + 0.3 + k * 0.05, 0.6, 0.012, 0.7, 2));
      [523, 784, 1047, 1319, 1976].forEach((f, k) => bell(f, end + 0.7 + k * 0.02, 2.6, 0.024, 0.6));
    }
  }
};
// 甲蟲自己的聲音（配音）：都照真實的發聲方式做
//   大顎：硬殼互敲的短「喀」；犀角金龜：腹部摩擦翅鞘的嘶嘶聲（一連串很密的摩擦脈衝）；天牛：前胸摩擦發出的「吱吱」聲；
//   腳：跗節刮過木頭的細碎聲；抖身體：翅膀微微振動的嗡聲
const bugVoice = {
  click(at, v){ nz(at, 0.012, 0.06 * (v || 1), 'bandpass', 2600 + Math.random() * 600, 7, 0.1); nz(at + 0.004, 0.02, 0.02 * (v || 1), 'bandpass', 1200, 4); },
  clap(at, n, gap){ for (let k = 0; k < n; k++) this.click(at + k * gap, 1); },
  hiss(at, dur, v){ const n = Math.floor(dur / 0.028); for (let k = 0; k < n; k++){ const e = Math.sin(Math.PI * k / n); nz(at + k * 0.028 + Math.random() * 0.006, 0.02, (0.006 + 0.03 * e) * (v || 1), 'bandpass', 4200 + Math.random() * 1600, 2.5, 0.05); } },
  squeak(at, n, v){ for (let k = 0; k < n; k++){ const s = at + k * 0.12; nz(s, 0.06, 0.03 * (v || 1), 'bandpass', 3000 + (k % 2) * 400, 12, 0.1); tone(2900 + (k % 2) * 380, s, 0.05, 'triangle', 0.006 * (v || 1), 0.1); } },
  scratch(at, n){ for (let k = 0; k < n; k++) nz(at + k * (0.09 + Math.random() * 0.08), 0.018, 0.012, 'highpass', 3500, 0.8); },
  buzz(at, dur){
    if (!ac()) return;
    const t = actx.currentTime + at, o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain(), am = actx.createOscillator(), ag = actx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 118; f.type = 'lowpass'; f.frequency.value = 900; am.frequency.value = 23; ag.gain.value = 0.008;
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.016, t + 0.05); g.gain.setValueAtTime(0.016, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    am.connect(ag); ag.connect(g.gain); o.connect(f); f.connect(g); g.connect(audioOut()); o.start(t); am.start(t); o.stop(t + dur + 0.05); am.stop(t + dur + 0.05);
  },
  thud(at){ if (!ac()) return; const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12); g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(audioOut()); o.start(t); o.stop(t + 0.25); nz(at, 0.05, 0.03, 'lowpass', 700, 1); }
};
// 被點時：先一聲小小的驚動，再配合動作發聲（時間對準 homeActPet 的動作：驚動 0.35 秒後才開始）
function petVoice(line, angry, grp){
  const A = 0.35, V = bugVoice;
  nz(0, 0.03, 0.02, 'highpass', 3000, 0.7);   // 腳在木頭上一縮的「刷」
  if (angry){
    if (grp === 'rhino') V.hiss(A, 1.6, 1.4); else if (grp === 'longhorn') V.squeak(A, 10, 1.3); else { V.hiss(A, 0.9, 0.7); V.clap(A + 0.9, 3, 0.15); }
    return;
  }
  switch (PET_ACT[line]){
    case 'jawOpen': V.click(A + 0.22, 0.5); break;
    case 'jawClap': V.clap(A + 0.3, 2, 0.6); break;
    case 'back': case 'walk': case 'look': V.scratch(A, 6); break;
    case 'leg': V.scratch(A + 0.2, 1); break;
    case 'hornUp': V.scratch(A, 2); V.hiss(A + 0.4, 0.6, 0.4); break;
    case 'butt': V.scratch(A, 2); V.thud(A + 0.42); break;
    case 'hiss': V.hiss(A, 1.3, 1); break;
    case 'antWave': case 'antTrem': if (grp === 'longhorn') V.squeak(A + 0.2, 4, 0.6); break;
    case 'shake': V.buzz(A, 0.6); break;
  }
}

/* ── 環境音：很輕的林間風聲 + 偶爾的蟲鳴鳥叫（合成，不需要音檔） ── */
const ambient = {
  on:false, nodes:null, timer:0,
  start(){
    if (muted || this.on) return;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e){ return; }
    if (actx.state === 'suspended') actx.resume();
    this.on = true;
    const len = actx.sampleRate * 4, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
    let lastV = 0;
    for (let k = 0; k < len; k++){ lastV = (lastV + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[k] = lastV * 3.5; }
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = actx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 650;
    const g = actx.createGain();
    g.gain.value = 0; g.gain.setValueAtTime(0, actx.currentTime);
    g.gain.linearRampToValueAtTime(0.045, actx.currentTime + 2.5);
    const lfo = actx.createOscillator(), lg = actx.createGain();
    lfo.frequency.value = 0.07; lg.gain.value = 0.02;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(filter); filter.connect(g); g.connect(audioOut());
    src.start(); lfo.start();
    this.nodes = { src, lfo, g };
    const chirp = () => { if (!this.on) return; chirpOnce(); this.timer = setTimeout(chirp, 3500 + Math.random() * 7000); };
    this.timer = setTimeout(chirp, 3000);
  },
  stop(){
    if (!this.on) return;
    this.on = false;
    clearTimeout(this.timer);
    const n = this.nodes; this.nodes = null;
    if (!n) return;
    try {
      n.g.gain.cancelScheduledValues(actx.currentTime);
      n.g.gain.setTargetAtTime(0, actx.currentTime, 0.25);
      setTimeout(() => { try { n.src.stop(); n.lfo.stop(); } catch (e){} }, 1500);
    } catch (e){}
  }
};
/* ── 配樂：用 Web Audio 即時生成，不需要音檔
   旋律：先做一個一小節的動機，再重複、移到下一個和弦、變化，最後落在和弦音上收尾（A A B A），聽起來才像有主題的曲子
   樂器：撥弦（Karplus-Strong）、電鋼琴（FM）、溫暖的鋪底和弦、撥奏貝斯、輕的沙鈴和刷鼓，全部進共用的殘響
   標本室、飼育室、森林台：空靈（長音、玻璃鈴、大廳殘響）；爵士、雨天台：撥弦＋電鋼琴；開箱：加快、加鼓 ── */
let bgmOff = false, radioSt = 'room';
try { radioSt = localStorage.getItem('skelio.radio') || 'room'; } catch (e){}
try { bgmOff = localStorage.getItem('skelio.bgm') === '0'; } catch (e){}
// keys：用哪種樂器彈和弦（ep 電鋼琴／pad 鋪底）；lead：旋律用撥弦（pluck）或鈴（bell）；swing：搖擺的程度；bass：貝斯型態
const BGM = {
  // 空靈：慢、大和弦（大七、九、升十一）、長長的殘響尾巴、玻璃般的鈴聲旋律、低音持續音、偶爾像風鈴的亮點
  home:{ bpm:54, root:60, prog:[[0,4,11,14],[9,12,16,23],[5,9,16,18],[7,11,14,21]], scale:[0,2,4,7,9], dens:0.22, vol:0.5, keys:'air', lead:'glass', swing:0, bass:'drone', ether:1 },
  room:{ bpm:50, root:57, prog:[[0,3,10,14],[5,9,12,19],[8,12,15,22],[7,10,14,19]], scale:[0,3,5,7,10], dens:0.2, vol:0.45, keys:'air', lead:'glass', swing:0, bass:'drone', ether:1 },
  jazz:{ bpm:92, root:55, prog:[[2,5,9,12],[7,11,14,17],[0,4,7,11],[9,12,16,19]], scale:[0,2,3,5,7,9,10], dens:0.55, vol:0.45, keys:'ep', lead:'pluck', swing:0.3, bass:'walk', brush:1 },
  rain:{ bpm:58, root:57, prog:[[0,3,7,10],[5,8,12,15],[3,7,10,14],[7,10,14,17]], scale:[0,3,5,7,10], dens:0.28, vol:0.38, keys:'ep', lead:'bell', swing:0, bass:'long' },
  forest:{ bpm:48, root:55, prog:[[0,7,11,16],[5,9,14,19],[9,12,16,23],[7,11,14,21]], scale:[0,2,4,7,9], dens:0.18, vol:0.4, keys:'air', lead:'glass', swing:0, bass:'drone', ether:1 },
  off:{ bpm:60, root:60, prog:[[0],[0],[0],[0]], scale:[0], dens:0, vol:0 },
  pull:{ bpm:116, root:62, prog:[[0,5,7,12],[2,7,9,14],[4,7,11,16],[7,12,14,19]], scale:[0,2,4,7,9], dens:0.8, vol:0.55, keys:'ep', lead:'bell', swing:0, bass:'pulse', shaker:1, kick:1 }
};
// 一小節的節奏型（8 個八分音符，1 = 這格有音）
const RHY = [[1,0,1,0,1,1,0,0],[1,0,0,1,0,0,1,0],[1,1,0,1,0,1,0,0],[1,0,1,1,0,0,1,0],[0,0,1,0,1,0,1,1],[1,0,0,0,1,0,1,1]];
const bgm = {
  on:false, bus:null, iv:0, next:0, step:0, bar:0, phrase:null, phraseB:null, sc:'home',
  scene(){ return document.body.classList.contains('room-on') ? (hasTool('radio') && BGM[radioSt] ? radioSt : 'room') : (typeof pulling !== 'undefined' && pulling) ? 'pull' : 'home'; },
  start(){
    if (muted || bgmOff || this.on || !ac()) return;
    this.on = true;
    this.bus = actx.createGain(); this.bus.gain.setValueAtTime(0, actx.currentTime); this.bus.gain.linearRampToValueAtTime(0.66, actx.currentTime + 3);
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    this.bus.connect(lp); lp.connect(audioOut());
    // 殘響送出：曲子進共用殘響，另加一點點節拍回音
    this.verb = actx.createGain(); const r = revSend(); if (r) this.verb.connect(r);
    // 空靈用的大廳殘響（5 秒多的尾巴）＋慢的回音，聲音像飄在很大的空間裡
    this.hall = actx.createGain();
    try { const cv = actx.createConvolver(); makeIRLater(5.5, 1.9, b => { cv.buffer = b; }); const ret = actx.createGain(); ret.gain.value = 0.9; this.hall.connect(cv); cv.connect(ret); ret.connect(this.bus);
      const d2 = actx.createDelay(2), f2 = actx.createGain(), w2 = actx.createGain(), lp2 = actx.createBiquadFilter(); d2.delayTime.value = 0.82; f2.gain.value = 0.42; w2.gain.value = 0.35; lp2.type = 'lowpass'; lp2.frequency.value = 2800;
      this.hall.connect(d2); d2.connect(lp2); lp2.connect(f2); f2.connect(d2); lp2.connect(w2); w2.connect(cv); } catch (e){}
    const dl = actx.createDelay(1), fb = actx.createGain(), wet = actx.createGain();
    dl.delayTime.value = 0.36; fb.gain.value = 0.22; wet.gain.value = 0.12;
    this.verb.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.bus);
    this.next = actx.currentTime + 0.15; this.step = 0; this.bar = 0; this.phrase = null; this.prevVoicing = null;
    this.iv = setInterval(() => this.pump(), 90);
  },
  stop(){
    if (!this.on) return;
    this.on = false; clearInterval(this.iv);
    const b = this.bus; this.bus = null;
    try { b.gain.cancelScheduledValues(actx.currentTime); b.gain.setTargetAtTime(0, actx.currentTime, 0.3); setTimeout(() => { try { b.disconnect(); } catch (e){} }, 2000); } catch (e){}
  },
  midi(S, deg){ const sc = S.scale, o = Math.floor(deg / sc.length); return S.root + 12 * o + sc[((deg % sc.length) + sc.length) % sc.length]; },
  hz(m){ return 440 * Math.pow(2, (m - 69) / 12); },
  isChordTone(S, deg, ch){ const pc = ((this.midi(S, deg) - S.root) % 12 + 12) % 12; return ch.some(i => ((i % 12) + 12) % 12 === pc); },
  snap(S, deg, ch){ for (let d = 0; d < 4; d++){ if (this.isChordTone(S, deg + d, ch)) return deg + d; if (this.isChordTone(S, deg - d, ch)) return deg - d; } return deg; },
  makePhrase(S){
    // 4 小節：動機 → 變化（節奏一樣、音反向）→ 動機移到新和弦（模進）→ 收尾（長音落在和弦音）
    const R = RHY[Math.floor(Math.random() * RHY.length)].map(x => x && Math.random() < 0.4 + S.dens * 0.7 ? 1 : x && 0);
    R[0] = 1;
    const moves = []; for (let k = 0; k < 8; k++) moves.push([-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]);
    const out = []; let deg = 5 + Math.floor(Math.random() * 3);
    for (let b = 0; b < 4; b++){
      const ch = S.prog[b], rh = b === 3 ? [1, 0, 1, 0, 1, 0, 0, 0] : R, sign = b === 1 ? -1 : 1;
      if (b === 2) deg = this.snap(S, deg + 2, ch);
      for (let s = 0; s < 8; s++){
        if (!rh[s]){ out.push(null); continue; }
        if (s > 0 || b > 0) deg += moves[s] * sign;
        deg = Math.max(3, Math.min(12, deg));
        if (s % 4 === 0 || (b === 3 && s === 4)) deg = this.snap(S, deg, ch);   // 重拍和收尾落在和弦音
        let len = 1; while (s + len < 8 && !rh[s + len]) len++;
        out.push({ deg, len, acc:s % 4 === 0 });
      }
    }
    return out;
  },
  out(dest, pan){ if (pan && actx.createStereoPanner){ const p = actx.createStereoPanner(); p.pan.value = pan; p.connect(dest); return p; } return dest; },
  voice(type, f, t, dur, vol, att, verb, pan){
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (att || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const d = this.out(this.bus, pan); o.connect(g); g.connect(d); if (verb){ const s = actx.createGain(); s.gain.value = verb; g.connect(s); s.connect(this.verb); }
    o.start(t); o.stop(t + dur + 0.05);
  },
  // 旋律：撥弦或鈴
  // 玻璃鈴：FM 調變比 2、很輕，尾巴很長；八度上方再輕輕回一聲
  glass(m, t, vol, pan){
    const f = this.hz(m);
    [[f, vol, 0], [f * 2, vol * 0.25, 0.42]].forEach(([fq, vv, dt]) => {
      const c = actx.createOscillator(), mo = actx.createOscillator(), mg = actx.createGain(), g = actx.createGain(), s0 = t + dt;
      c.frequency.value = fq; mo.frequency.value = fq * 2; mg.gain.setValueAtTime(fq * 0.5, s0); mg.gain.exponentialRampToValueAtTime(fq * 0.01, s0 + 1.2);
      mo.connect(mg); mg.connect(c.frequency);
      g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, s0); g.gain.exponentialRampToValueAtTime(vv, s0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s0 + 4.5);
      const d = this.out(this.bus, pan); c.connect(g); g.connect(d); const hs = actx.createGain(); hs.gain.value = 0.9; g.connect(hs); hs.connect(this.hall);
      c.start(s0); mo.start(s0); c.stop(s0 + 4.6); mo.stop(s0 + 4.6);
    });
  },
  lead(S, m, t, v){
    const f = this.hz(m);
    if (S.lead === 'glass'){ this.glass(m, t, 0.05 * v, (Math.random() - 0.5) * 0.6); return; }
    if (S.lead === 'bell'){ this.ep(m + 12, t, 1.6, 0.05 * v, 0.25, 0.6); return; }
    const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = pluckBuf(f, 0); g.gain.value = 0.12 * v;
    const d = this.out(this.bus, 0.18); s.connect(g); g.connect(d); const sg = actx.createGain(); sg.gain.value = 0.45; g.connect(sg); sg.connect(this.verb);
    s.start(t); s.stop(t + 1.8);
    this.voice('sine', f, t, 0.9, 0.035 * v, 0.004, 0, 0.18);   // 一點純音讓撥弦圓潤
  },
  // 電鋼琴：FM，調變比 1:1、調變量很快衰減，起音有「叮」的音頭，後面是溫暖的長音
  ep(m, t, dur, vol, pan, verb){
    const f = this.hz(m), c = actx.createOscillator(), mo = actx.createOscillator(), mg = actx.createGain(), g = actx.createGain();
    c.frequency.value = f; mo.frequency.value = f; mg.gain.setValueAtTime(f * 0.75, t); mg.gain.exponentialRampToValueAtTime(f * 0.04, t + 0.35);
    mo.connect(mg); mg.connect(c.frequency);
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const d = this.out(this.bus, pan); c.connect(g); g.connect(d); const s = actx.createGain(); s.gain.value = verb == null ? 0.3 : verb; g.connect(s); s.connect(this.verb);
    c.start(t); mo.start(t); c.stop(t + dur + 0.05); mo.stop(t + dur + 0.05);
  },
  // 和弦配置：每個音選離上一個和弦最近的八度（聲部進行平順，不會整組跳來跳去）
  voicing(S, ch){
    const base = S.root - 12, prev = this.prevVoicing, out = ch.slice(0, 4).map((iv, k) => {
      let m = base + iv; if (prev && prev[k] != null){ while (m - prev[k] > 6) m -= 12; while (prev[k] - m > 6) m += 12; }
      return Math.max(S.root - 17, Math.min(S.root + 7, m));
    });
    this.prevVoicing = out; return out;
  },
  chord(S, ch, t, beat, v){
    const vo = this.voicing(S, ch);
    if (S.keys === 'air'){   // 空氣般的長音：每個和弦音加上高八度的泛音，慢慢浮上來、和下一個和弦交疊著淡出，帶一點點顫音
      const len = beat * 8;
      vo.concat(vo.slice(1, 3).map(m => m + 12)).forEach((m, k) => {
        const o = actx.createOscillator(), o2 = actx.createOscillator(), g = actx.createGain(), lfo = actx.createOscillator(), lg = actx.createGain();
        o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = this.hz(m); o2.frequency.value = this.hz(m); o2.detune.value = 5;
        lfo.frequency.value = 0.2 + Math.random() * 0.3; lg.gain.value = 4; lfo.connect(lg); lg.connect(o.detune); lg.connect(o2.detune);
        const vol = (k >= 4 ? 0.005 : 0.009) * v;
        g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.35);
        const d = this.out(this.bus, ((k % 4) - 1.5) * 0.4); o.connect(g); o2.connect(g); g.connect(d); const hs = actx.createGain(); hs.gain.value = 0.7; g.connect(hs); hs.connect(this.hall);
        [o, o2, lfo].forEach(x => { x.start(t); x.stop(t + len * 1.4); });
      });
      return;
    }
    if (S.keys === 'ep'){
      vo.forEach((m, k) => this.ep(m, t + k * 0.012, beat * 6, 0.022 * v, (k - 1.5) * 0.25));
      if (S.swing) vo.slice(1).forEach((m, k) => this.ep(m, t + beat * 3 + S.swing * beat, beat * 2, 0.012 * v, (k - 1) * 0.25));   // 反拍再輕輕補一下
    } else vo.forEach((m, k) => {   // 鋪底：兩個微微走音的鋸齒波過低通，濾波慢慢打開再收起
      [-7, 7].forEach(dt => {
        const o = actx.createOscillator(), g = actx.createGain(), f = actx.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = this.hz(m); o.detune.value = dt;
        f.type = 'lowpass'; f.Q.value = 0.6; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1100, t + beat * 4); f.frequency.linearRampToValueAtTime(500, t + beat * 8.4);
        g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.008 * v, t + beat * 3); g.gain.linearRampToValueAtTime(0.0001, t + beat * 8.6);
        const d = this.out(this.bus, (k - 1.5) * 0.35); o.connect(f); f.connect(g); g.connect(d); const s = actx.createGain(); s.gain.value = 0.4; g.connect(s); s.connect(this.verb);
        o.start(t); o.stop(t + beat * 8.8);
      });
    });
  },
  bassNote(m, t, dur, v){ this.voice('sine', this.hz(m), t, dur, 0.075 * v, 0.008); this.voice('triangle', this.hz(m + 12), t, 0.12, 0.012 * v, 0.004); },
  noiseHit(t, hp, dur, vol, pan){
    const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
    s.buffer = noiseB(); f.type = 'highpass'; f.frequency.value = hp;
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.out(this.bus, pan)); s.start(t, Math.random() * 0.7); s.stop(t + dur + 0.02);
  },
  kick(t, v){ const o = actx.createOscillator(), g = actx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.26); },
  cricket(t){
    const f = 4300 + Math.random() * 500;
    for (let k = 0; k < 4; k++){
      const s = t + k * 0.045, o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, s);
      g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.004, s + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.03);
      o.connect(g); g.connect(this.out(this.bus, 0.6)); o.start(s); o.stop(s + 0.04);
    }
  },
  frog(t){
    for (let k = 0; k < 2; k++){
      const s = t + k * 0.16, o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(210, s); o.frequency.exponentialRampToValueAtTime(150, s + 0.11);
      f.type = 'lowpass'; f.frequency.value = 520;
      g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.02, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.13);
      o.connect(f); f.connect(g); g.connect(this.out(this.bus, -0.5)); o.start(s); o.stop(s + 0.15);
    }
  },
  owl(t){
    [0, 0.55].forEach((d, k) => {
      const s = t + d, o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(k ? 400 : 380, s); o.frequency.linearRampToValueAtTime(k ? 340 : 350, s + 0.4);
      g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.026, s + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.45);
      o.connect(g); g.connect(this.out(this.bus, 0.4)); g.connect(this.verb); o.start(s); o.stop(s + 0.5);
    });
  },
  pump(){
    if (!this.on || !actx) return;
    if (document.hidden){ this.next = actx.currentTime + 0.1; return; }
    while (this.next < actx.currentTime + 0.35){
      const sc = this.scene();
      if (this.step === 0 && this.bar % 4 === 0){
        if (sc !== this.sc){ this.sc = sc; this.phrase = null; this.bar = 0; this.prevVoicing = null; }
        if (!this.phrase || this.bar % 16 === 0){ this.phrase = this.makePhrase(BGM[sc]); this.phraseB = this.makePhrase(BGM[sc]); }
      }
      const S = this.cur = BGM[this.sc], beat = 60 / S.bpm / 2, v = S.vol / 0.5;
      const t = this.next + (this.step % 2 ? (S.swing || 0) * beat : 0) + (Math.random() - 0.5) * 0.008;   // 搖擺＋一點人味的時間誤差
      const bar16 = this.bar % 16, ch = S.prog[this.bar % 4], ph = bar16 >= 8 && bar16 < 12 ? this.phraseB : this.phrase;
      const n = ph[(this.bar % 4) * 8 + this.step], rest = bar16 === 15 && this.step >= 4;   // 每 16 小節最後半小節留白換氣
      if (this.sc === 'off'){ this.next += beat; if (++this.step >= 8){ this.step = 0; this.bar++; } continue; }
      if (this.sc === 'rain' && this.step % 2 === 0) this.noiseHit(t, 1800 + Math.random() * 1500, beat * 2.2, 0.012, (Math.random() - 0.5) * 1.4);   // 雨聲
      if (this.sc === 'forest'){
        if (this.step % 2 === 0 && Math.random() < 0.55) this.cricket(t);
        if (this.step === 3 && Math.random() < 0.18) this.frog(t);
        if (this.step === 0 && this.bar % 4 === 2 && Math.random() < 0.35) this.owl(t);
      }
      if (S.ether && this.step === 0 && this.bar % 4 === 0){   // 低音持續音：根音和五度，四小節慢慢起伏
        [0, 7].forEach((iv, k) => { const o = actx.createOscillator(), g = actx.createGain(), len = beat * 32;
          o.frequency.value = this.hz(S.root - 24 + iv); g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((k ? 0.012 : 0.022) * v, t + len * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.05);
          o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + len * 1.1); });
      }
      if (S.ether && Math.random() < 0.05) this.glass(this.midi(S, 10 + Math.floor(Math.random() * 5)), t + Math.random() * beat, 0.012 * v, (Math.random() - 0.5) * 1.6);   // 遠處的風鈴
      if (this.step === 0){
        this.chord(S, ch, t, beat, v * (bar16 < 4 && this.bar < 16 ? 0.8 : 1));
        if (S.bass !== 'drone') this.bassNote(S.root - 24 + ch[0], t, beat * (S.bass === 'long' ? 7 : 3), v);
      }
      if (S.bass === 'pulse' && this.step === 4) this.bassNote(S.root - 24 + ch[(this.bar & 1) ? 2 : 0], t, beat * 2.5, v * 0.8);
      if (S.bass === 'pulse' && this.step === 7 && Math.random() < 0.4) this.bassNote(S.root - 24 + ch[1], t, beat * 0.9, v * 0.5);
      if (S.bass === 'walk' && this.step % 2 === 0 && this.step){ const nx = S.prog[(this.bar + 1) % 4][0], tgt = [ch[1], ch[2], nx + (Math.random() < 0.5 ? 1 : -1)][this.step / 2 - 1]; this.bassNote(S.root - 24 + tgt, t, beat * 1.8, v * 0.85); }
      if (n && !rest) this.lead(S, this.midi(S, n.deg), t, v * (n.acc ? 1 : 0.72) * (0.9 + Math.random() * 0.2));
      if (S.shaker && !rest) this.noiseHit(t, 7500, this.step % 2 ? 0.035 : 0.05, (this.step % 2 ? 0.006 : 0.011) * v, 0.3);
      if (S.brush && (this.step === 2 || this.step === 6)) this.noiseHit(t, 5000, 0.12, 0.012 * v, -0.2);
      if (S.brush && (this.step === 3 || this.step === 7)) this.noiseHit(t, 8000, 0.04, 0.006 * v, 0.2);
      if (S.kick && this.step % 4 === 0) this.kick(t, v);
      if (S.kick && (this.step === 4)) this.noiseHit(t, 1500, 0.12, 0.02 * v);   // 拍手
      this.next += beat;
      if (++this.step >= 8){ this.step = 0; this.bar++; }
    }
  }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && bgm.on && actx && actx.state === 'suspended') actx.resume(); });
function chirpOnce(){
  if (muted || !actx) return;
  const t = actx.currentTime, n = 2 + Math.floor(Math.random() * 3), base = 2200 + Math.random() * 1500;
  for (let k = 0; k < n; k++){
    const o = actx.createOscillator(), g = actx.createGain(), s = t + k * 0.13;
    o.type = 'sine';
    o.frequency.setValueAtTime(base, s);
    o.frequency.exponentialRampToValueAtTime(base * 1.35, s + 0.07);
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.016, s + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.1);
    o.connect(g); g.connect(audioOut());
    o.start(s); o.stop(s + 0.12);
  }
}
// 瀏覽器規定要有互動才能出聲：第一次點擊或按鍵時開始
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { ambient.start(); bgm.start(); }, { passive:true }));

/* ── 像素模式：3D 先用低解析度算圖，再做色階、抖色和描邊，最後用不柔化的方式放大 ── */
// px：一顆像素佔幾個 CSS 像素。手機畫面窄，大像素會只剩一兩百顆寬、又糊又花，所以手機用 1（只保留色階和描邊的像素感）
const pixelSizeFor = () => (Math.min(window.innerWidth, window.innerHeight) < 600 ? 1 : 3);
// 介面和場景一律是像素風；設定裡的「甲蟲像素」只切換首頁那隻標本模型要不要像素化（bug）
const PIXEL = { on:true, bug:true, px:pixelSizeFor() };
try { PIXEL.bug = localStorage.getItem('skelio.pixel') !== '0'; } catch (e){}
document.documentElement.classList.add('pixel');
const pixelHooks = [];
window.addEventListener('resize', () => {
  const p = pixelSizeFor();
  if (p === PIXEL.px) return;
  PIXEL.px = p;
  if (PIXEL.on) pixelHooks.forEach(f => f(true));
});
function pixelRatioFor(max, px){ return PIXEL.on ? 1 / (px || PIXEL.px) : Math.min(window.devicePixelRatio || 1, max); }
function pixelPass(r, o){
  const soft = !!(o && o.soft), crisp = !!(o && o.crisp), outl = !!(o && o.outline);
  const pxOf = () => o && (o.px === 'auto' ? PIXEL.px : o.px);
  const litOK = new WeakSet();
  // crisp：圖層 1 的物件（有字的）不參與像素化，最後用畫布的原生解析度畫在最上面
  const crispPass = (scene, cam) => {
    if (!litOK.has(scene)){ scene.traverse(x => { if (x.isLight) x.layers.enable(1); }); litOK.add(scene); }
    const ac = r.autoClear; r.autoClear = false; r.clearDepth();
    const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null;
    cam.layers.set(1); r.render(scene, cam); cam.layers.set(0);
    scene.background = bg; scene.fog = fog;
    r.autoClear = ac;
  };
  const rt = new THREE.WebGLRenderTarget(2, 2, { minFilter:THREE.NearestFilter, magFilter:THREE.NearestFilter });
  rt.texture.encoding = THREE.sRGBEncoding;
  const mat = new THREE.ShaderMaterial({
    uniforms:{ t:{ value:rt.texture }, res:{ value:new THREE.Vector2(2, 2) }, ink:{ value:new THREE.Vector3(0.17, 0.24, 0.12) }, mk:{ value:null } },
    vertexShader:'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader:[
      'uniform sampler2D t; uniform vec2 res; uniform vec3 ink; varying vec2 v;' + (outl ? ' uniform sampler2D mk;' : ''),
      'float bayer(vec2 p){ p = mod(floor(p), 4.0);',
      '  float b = mod(p.x, 2.0) * 2.0 + mod(p.y, 2.0) * 3.0 - 4.0 * mod(p.x, 2.0) * mod(p.y, 2.0);',
      '  float c = mod(floor(p.x / 2.0), 2.0) * 2.0 + mod(floor(p.y / 2.0), 2.0) * 3.0 - 4.0 * mod(floor(p.x / 2.0), 2.0) * mod(floor(p.y / 2.0), 2.0);',
      '  return (b * 4.0 + c + 0.5) / 16.0; }',
      'void main(){',
      '  vec2 px = 1.0 / res; vec4 c = texture2D(t, v);',
      '  float aL = texture2D(t, v - vec2(px.x, 0.0)).a, aR = texture2D(t, v + vec2(px.x, 0.0)).a;',
      '  float aD = texture2D(t, v - vec2(0.0, px.y)).a, aU = texture2D(t, v + vec2(0.0, px.y)).a;',
      '  float d = bayer(v * res);',
      // 透明處用抖色決定有沒有這顆像素（影子、光暈會變成點狀網點）
      '  if (c.a < 0.5 && max(max(aL, aR), max(aD, aU)) > 0.85){ gl_FragColor = vec4(ink, 1.0); return; }',   // 外框：一圈深色描邊
      '  if (c.a < 0.16 + d * 0.6){ gl_FragColor = vec4(0.0); return; }',   // 太淡的影子、光暈直接去掉，其餘用抖色
      '  vec3 col = c.rgb / max(c.a, 0.001);',
      // 內部的明暗交界加深一點，像手繪的線
      '  vec3 n = texture2D(t, v + vec2(px.x, 0.0)).rgb + texture2D(t, v + vec2(0.0, px.y)).rgb;',
      '  float edge = abs(dot(col * 2.0 - n, vec3(0.3, 0.59, 0.11)));',
      soft ? '' : '  col *= 1.0 - smoothstep(0.22, 0.45, edge) * 0.35;',
      // 色階 + 抖色
      soft ? '  float L = 16.0; col = floor(col * L + 0.5 + (d - 0.5) * 0.45) / L;' : '  float L = 7.0; col = floor(col * L + d) / L;',
      // 可以互動的東西外面描一圈：平常白色，滑鼠指著的那個變金色（遮罩圖：紅＝一般、綠＝指著）
      outl ? '  vec4 m0 = texture2D(mk, v); if (m0.a < 0.5){ vec4 m1 = max(max(texture2D(mk, v - vec2(px.x, 0.0)), texture2D(mk, v + vec2(px.x, 0.0))), max(texture2D(mk, v - vec2(0.0, px.y)), texture2D(mk, v + vec2(0.0, px.y))));' + ' m1 = max(m1, max(max(texture2D(mk, v - vec2(2.0 * px.x, 0.0)), texture2D(mk, v + vec2(2.0 * px.x, 0.0))), max(texture2D(mk, v - vec2(0.0, 2.0 * px.y)), texture2D(mk, v + vec2(0.0, 2.0 * px.y)))));'
        + ' if (m1.a > 0.5) col = m1.g > 0.5 ? vec3(1.0, 0.82, 0.25) : vec3(0.98, 0.98, 0.92); }' : '',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'].join('\n'),
    depthTest:false, depthWrite:false
  });
  const qs = new THREE.Scene(), qc = new THREE.Camera(), size = new THREE.Vector2();
  qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  let mrt = null; const mNorm = new THREE.MeshBasicMaterial({ color:0xff0000 }), mHov = new THREE.MeshBasicMaterial({ color:0x00ff00 });
  if (outl){ mrt = new THREE.WebGLRenderTarget(2, 2, { minFilter:THREE.NearestFilter, magFilter:THREE.NearestFilter }); mat.uniforms.mk.value = mrt.texture; }
  // 遮罩：圖層 2 是要描邊的東西，圖層 3 是滑鼠指著的那個
  const maskPass = (scene, cam) => {
    if (mrt.width !== size.x || mrt.height !== size.y) mrt.setSize(size.x, size.y);
    const bg = scene.background, fog = scene.fog, ov = scene.overrideMaterial, cc = r.getClearAlpha(), ccol = r.getClearColor(new THREE.Color());
    scene.background = null; scene.fog = null; r.setClearColor(0, 0);
    const ac = r.autoClear; r.autoClear = false;   // 第二次畫（指著的那個）不能把第一次清掉
    r.setRenderTarget(mrt); r.clear();
    scene.overrideMaterial = mNorm; cam.layers.set(2); r.render(scene, cam);
    scene.overrideMaterial = mHov; cam.layers.set(3); r.render(scene, cam);
    r.autoClear = ac;
    cam.layers.set(0); scene.overrideMaterial = ov; scene.background = bg; scene.fog = fog; r.setClearColor(ccol, cc);
  };
  return (scene, cam) => {
    if (!PIXEL.on){ r.render(scene, cam); if (crisp) crispPass(scene, cam); return; }
    const pxs = pxOf();
    if (pxs){ r.getSize(size); size.set(Math.max(2, Math.round(size.x / pxs)), Math.max(2, Math.round(size.y / pxs))); }
    else r.getDrawingBufferSize(size);
    if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y);
    mat.uniforms.res.value.copy(size);
    r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
    if (outl) maskPass(scene, cam);
    r.setRenderTarget(null); r.render(qs, qc);
    if (crisp) crispPass(scene, cam);
  };
}
function setPixel(on){
  PIXEL.bug = on;
  try { localStorage.setItem('skelio.pixel', on ? '1' : '0'); } catch (e){}
  bugHooks.forEach(fn => fn(on));
}
const bugHooks = [];
// 首頁標本放在圖層 1：甲蟲像素關掉時，場景照樣像素化，標本另外用原生解析度畫在上面
function bugLayer(obj){ if (obj) obj.traverse(x => x.layers.set(PIXEL.bug ? 0 : 1)); }

/* ── 場景 ── */
const stage = document.getElementById('stage');
// 關掉 three.js 每個新材質的著色器錯誤檢查：檢查會逼瀏覽器當場等著色器編譯完（換標本、開新畫面時卡 0.1～0.5 秒）；網址加 ?glcheck 可以打開除錯
{ const WR = THREE.WebGLRenderer, chk = /[?&]glcheck/.test(location.search);
  THREE.WebGLRenderer = function(p){ const r = new WR(p); r.debug.checkShaderErrors = chk; return r; };
  THREE.WebGLRenderer.prototype = WR.prototype; }
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
} catch (err){ bootFail('3D 畫面開不起來', '請關掉其他分頁再重新整理；若還是不行，到瀏覽器設定開啟「硬體加速」，或改用 Chrome、Safari。'); return; }
let lowPerf = false;   // 開場量到畫面很卡：寫實模式解析度降到 1 倍，比較順
const mainRatio = () => PIXEL.bug ? 1 / PIXEL.px : Math.min(window.devicePixelRatio || 1, lowPerf ? 1 : 1.75);
renderer.setPixelRatio(mainRatio());
const renderPx = pixelPass(renderer), renderMix = pixelPass(renderer, { px:'auto', crisp:true });
const renderMain = (s, c) => (PIXEL.bug ? renderPx : renderMix)(s, c);
pixelHooks.push(() => { renderer.setPixelRatio(mainRatio()); resize(); });
// 一直量畫面更新速度（每 4 秒一段）：不管在首頁還是相撲、燈誘、培育室，連續兩段平均低於每秒 22 張，就自動降低解析度（只會降一次）
// 降了之後繼續量：之後一直很順（連續 5 段都超過每秒 55 張，例如開場那陣子只是在載東西），就把解析度調回來；回升只做一次，免得忽高忽低
setTimeout(() => { let n = 0, t0 = 0, slow = 0, fast = 0, back = false;
  const f = t => {
    if (/[?&]perf=hi/.test(location.search) || (lowPerf && back)) return;
    if (document.hidden){ n = 0; t0 = 0; requestAnimationFrame(f); return; }
    if (!t0) t0 = t; n++;
    if (t - t0 >= 4000){ const fps = n / ((t - t0) / 1000); n = 0; t0 = t;
      if (!lowPerf){ slow = fps < 22 ? slow + 1 : 0;
        if (slow >= (booted ? 2 : 1)){ lowPerf = true; fast = 0; renderer.setPixelRatio(mainRatio()); resize(); if (back) return; } }
      else if (!back){ fast = fps > 55 ? fast + 1 : 0;
        if (fast >= 5){ lowPerf = false; back = true; slow = 0; renderer.setPixelRatio(mainRatio()); resize(); } } }
    requestAnimationFrame(f); };
  requestAnimationFrame(f); }, 9000);
bugHooks.push(() => { renderer.setPixelRatio(mainRatio()); bugLayer(current); resize(); });
renderer.outputEncoding = THREE.sRGBEncoding;
if (/[?&]perfdbg/.test(location.search)) window.__r = renderer;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
// 透明背景，讓網頁的主視覺圖樣透出來
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);

// 攝影棚環境反射：讓甲殼、鞘翅有漆面與金屬的光澤
function studioEnv(r){
  if (!THREE.RoomEnvironment) return null;
  const pm = new THREE.PMREMGenerator(r);
  const tex = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
  pm.dispose();
  return tex;
}
scene.environment = studioEnv(renderer);
const envOn = !!scene.environment;
scene.add(new THREE.HemisphereLight(0xfff8ee, 0x2a2822, envOn ? 0.55 : 0.75));
const keyLight = new THREE.DirectionalLight(0xfff1d8, envOn ? 1.2 : 1.25);
keyLight.position.set(3, 5, 4);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0xffe3b0, 0.9);
rimLight.position.set(-4, 3, -4);
scene.add(rimLight);
const fillLight = new THREE.DirectionalLight(0xc8d2bc, envOn ? 0.3 : 0.35);
fillLight.position.set(-3, 1, 4);
scene.add(fillLight);
// 打光：從鏡頭方向補一盞燈，深色標本才看得清楚細節
const headLight = new THREE.DirectionalLight(0xfffaf0, 0);
headLight.position.set(0.6, 0.8, 0); headLight.target.position.set(0, 0, -1);
camera.add(headLight, headLight.target); scene.add(camera);

function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
function radialTexture(stops){
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(s => grd.addColorStop(s[0], s[1]));
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
function flatDisc(size, mat, y){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  scene.add(m);
  return m;
}
/* ── 年輪展台：標本擺在一片綠色年輪木切片上（assets/elements/tree-ring.webp） ── */
const SLAB_W = 3.5, SLAB_D = SLAB_W * 421 / 333, SLAB_T = 0.14;   // 寬、深（依圖片比例）、厚度
const GROUND_Y = -0.92;   // 草地的高度：木片放在一截樹樁展台上，比草地高一截
const ringTex = new THREE.TextureLoader().load('assets/elements/tree-ring.webp');
ringTex.encoding = THREE.sRGBEncoding;
ringTex.anisotropy = 4;
function slabLayer(y, mat){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SLAB_W, SLAB_D), mat);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = 0.35;
  m.position.y = y;
  scene.add(m);
}
// 側面：同一張圖疊幾層深色，做出木片的厚度
// 鏤空（alphaTest）過關的像素一律輸出不透明：不然邊緣會帶著 0.6 之類的透明度寫進畫布，合成時變成白點、藍點
function solidCutout(m){ m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n\tdiffuseColor.a = 1.0;'); }; return m; }
const slabSide = solidCutout(new THREE.MeshBasicMaterial({ map:ringTex, color:0x3a5220, alphaTest:0.5, toneMapped:false, side:THREE.DoubleSide }));
for (let k = 1; k <= 9; k++) slabLayer(-SLAB_T * k / 9, slabSide);
slabLayer(0, solidCutout(new THREE.MeshBasicMaterial({ map:ringTex, alphaTest:0.5, toneMapped:false })));

/* ── 樹樁展台與周圍的小東西（AI 產生的 3D 模型，assets/props/） ── */
const propCache = {};
const propsGo = Promise.resolve();
// 首頁用不到的造景（挖掘、相撲、飼育室…）等首頁的造景載完才開始下載，不跟開場搶網路
let propsHomeOpen; const propsHome = new Promise(r => { propsHomeOpen = r; });
// 開場時把所有造景模型一次載好（加載畫面的進度條跟著跑），之後切換畫面就不會再等
const PROP_ALL = ['ped2','leaves','rocks','shrooms','acorns','branch','diglog','fernstump','mound','root','trophy','arenalog','eggwood','jelly','potplant','sack','board','flags','fern','tree_a','tree_b',
  'rock1','palm','bamboo','bracket','rosette','creek','buttress','lamp','cabinet','backpack'];
// 飼育室的裝備模型不擋開場：首頁載好之後，閒下來再慢慢下載（進飼育室時多半已經好了）
const PROP_LATER = ['g_books','g_radio','g_lens','g_mist','g_hygro','g_plants','g_feed'];
// 開場只等首頁看得到的（展台、四周小東西、背景樹、展台造景）；開箱、相撲、飼育室、探險插圖用的等開場收起後再下載，開場快將近一半
const PROP_HOME = ['ped2','leaves','rocks','shrooms','acorns','branch','tree_a','tree_b','fern','fernstump','arenalog','rock1','palm','bamboo','bracket','rosette','lt_grass'];
const propLoad = { done:0, total:PROP_HOME.length, ready:false };
setTimeout(() => { Promise.all(PROP_HOME.map(n => loadProp(n).catch(() => {}).then(() => { propLoad.done++; }))).then(() => { propLoad.ready = true; propsHomeOpen();
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1500));
  setTimeout(() => Promise.all(PROP_ALL.filter(n => !PROP_HOME.includes(n)).map(n => loadProp(n).catch(() => {}))), 1500);
  setTimeout(() => PROP_LATER.reduce((p, n) => p.then(() => new Promise(r => idle(() => loadProp(n).catch(() => {}).then(r)))), Promise.resolve()), 4000); }); }, 0);
function loadProp(name){
  if (!propCache[name]) propCache[name] = (PROP_HOME.includes(name) ? propsGo : propsHome).then(() => new Promise((res, rej) => gltfLoader.load('assets/props/' + name + '.glb?v=2', g => {
    g.scene.traverse(o => { if (o.isMesh){ o.material.roughness = 0.9; o.material.metalness = 0; if (o.material.map) o.material.map.anisotropy = 2; } });
    res(g.scene);
  }, undefined, rej)));
  return propCache[name].then(o => o.clone());
}
// 把模型縮放到指定寬度（或高度），底部貼齊 y
function fitProp(o, w, y, h){
  const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
  const k = h ? h / sz.y : w / Math.max(sz.x, sz.z);
  o.scale.multiplyScalar(k);
  const c = b.getCenter(new THREE.Vector3()).multiplyScalar(k);
  o.position.set(-c.x, y - b.min.y * k, -c.z);
  const g = new THREE.Group(); g.add(o); return g;
}
// 把 AI 模型擺到任一場景：寬度 w（或高度 h）、底部貼齊 y、轉 ry
function propAt(parent, name, w, x, y, z, ry, h){
  return loadProp(name).then(o => { const g = fitProp(o, w, y, h); g.position.x = x; g.position.z = z; g.rotation.y = ry || 0; parent.add(g); return g; }).catch(() => {});
}
const standDecor = new THREE.Group(); scene.add(standDecor);
setTimeout(() => {   // gltfLoader 在後面才建立，等整支程式跑完再載
loadProp('ped2').then(o => {
  // 樹樁：橫向撐到木片大小的 82%，高度從草地到木片底下
  const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), H = -SLAB_T - GROUND_Y + 0.04;
  o.scale.set(SLAB_W * 0.84 / sz.x, H / sz.y, SLAB_D * 0.8 / sz.z);
  const c = b.getCenter(new THREE.Vector3());
  o.position.set(-c.x * o.scale.x, GROUND_Y - b.min.y * o.scale.y - 0.02, -c.z * o.scale.z);
  const g = new THREE.Group(); g.add(o); g.rotation.y = 0.35; standDecor.add(g);
}).catch(() => {});
// 樹樁腳邊：落葉、石頭、菇、橡實、斷枝，散在草地上（貼在樹樁旁、木片底下，鏡頭轉到哪都不會擋到畫面下方）
[['leaves', 0.7, 0.4, 1.45], ['rocks', 0.5, 1.6, 1.5], ['shrooms', 0.4, 2.6, 1.3], ['acorns', 0.32, 3.6, 1.4], ['branch', 0.75, 4.6, 1.5], ['leaves', 0.55, 5.5, 1.4]].forEach(([n, w, a, r]) => {
  loadProp(n).then(o => { const g = fitProp(o, w, GROUND_Y); g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.rotation.y = a * 1.7; standDecor.add(g); }).catch(() => {});
});
}, 0);

// 模型底下的柔和陰影（落在木片上）
flatDisc(3.4, new THREE.MeshBasicMaterial({ map:radialTexture([[0, 'rgba(30,45,15,0.45)'], [1, 'rgba(30,45,15,0)']]), transparent:true, depthWrite:false }), 0.01);

/* ── 背景：跟開箱同一片森林的遠景。天空圓頂、淡入地平線的草地、遠方一圈霧中樹影。
   不開全場的霧（不然標本也會變淡），樹影的顏色直接先混好天空色 ── */
function bakeGroup(root){
  root.updateMatrixWorld(true);
  const buckets = new Map(), out = new THREE.Group();
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); g.applyMatrix4(o.matrixWorld);
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g);
  });
  buckets.forEach((gs, m) => {
    let n = 0; gs.forEach(g => { n += g.attributes.position.count; });
    const pos = new Float32Array(n * 3); let k = 0;
    gs.forEach(g => { pos.set(g.attributes.position.array, k * 3); k += g.attributes.position.count; g.dispose(); });
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.add(new THREE.Mesh(bg, m));
  });
  return out;
}
const backdrop = (function(){
  const g = new THREE.Group(), HZ = new THREE.Color(0xe4e9d0);
  const C = h => new THREE.Color(h);
  // 天空
  const sky = new THREE.SphereGeometry(70, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), sp = sky.attributes.position, sc = [];
  const top = C(0xb2d2bb), mid = C(0xd4e3c9), c = new THREE.Color();
  for (let k = 0; k < sp.count; k++){ const h = Math.max(0, sp.getY(k) / 70); if (h < 0.1) c.copy(HZ).lerp(mid, h / 0.1); else c.copy(mid).lerp(top, Math.min(1, (h - 0.1) / 0.6)); sc.push(c.r, c.g, c.b); }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  const skyM = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.BackSide, depthWrite:false, toneMapped:false }));
  skyM.renderOrder = -10; g.add(skyM);
  // 地面：木片周圍是柔和的草地，越遠越淡，最後融進地平線
  const gr = new THREE.CircleGeometry(68, 64, 0, Math.PI * 2); gr.rotateX(-Math.PI / 2);
  const gp = gr.attributes.position, gc = [], near = C(0xbfd29c), far = C(0xd3dfb8);
  for (let k = 0; k < gp.count; k++){ const r = Math.hypot(gp.getX(k), gp.getZ(k)); if (r < 18) c.copy(near).lerp(far, r / 18); else c.copy(far).lerp(HZ, Math.min(1, (r - 18) / 30)); gc.push(c.r, c.g, c.b); }
  gr.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
  const ground = new THREE.Mesh(gr, new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false }));
  ground.position.y = GROUND_Y - 0.03; g.add(ground);
  // 遠方的樹影：兩圈，越遠越淡
  const trees = new THREE.Group();
  const crown = new THREE.IcosahedronGeometry(1, 1), cp = crown.attributes.position;
  for (let k = 0; k < cp.count; k++){ const x = cp.getX(k), y = cp.getY(k), z = cp.getZ(k), n = 1 + 0.12 * Math.sin(x * 5.3 + z * 3.1) * Math.cos(y * 4.7 - x * 2.3); cp.setXYZ(k, x * n, y * n, z * n); }
  const trunkG = new THREE.CylinderGeometry(0.35, 0.55, 1, 6);
  [[42, 0.6, 40], [56, 0.76, 52]].forEach(([R, fog, n]) => {
    const mk = h => new THREE.MeshBasicMaterial({ color:C(h).lerp(HZ, fog), toneMapped:false });
    const leaf = [mk(0x5f8a45), mk(0x77a055), mk(0x4f7a3a)], bark = mk(0x6e5a40);
    for (let k = 0; k < n; k++){
      const a = k / n * Math.PI * 2 + Math.sin(k * 7.1) * 0.08, r = R + Math.sin(k * 3.3) * 3, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = 1.6 + (Math.sin(k * 5.7) + 1) * 1.2, s = 3 + (Math.cos(k * 2.9) + 1) * 1.3;   // 樹幹短、樹冠大，遠看是一整排林線
      const t = new THREE.Mesh(trunkG, bark); t.scale.set(1, h, 1); t.position.set(x, h / 2 + GROUND_Y, z); trees.add(t);
      for (let b = 0; b < 3; b++){
        const cm = new THREE.Mesh(crown, leaf[(k + b) % 3]); cm.scale.setScalar(s * (1 - b * 0.22));
        cm.position.set(x + Math.sin(k + b * 2) * s * 0.55, h + s * 0.5 + b * s * 0.6 + GROUND_Y, z + Math.cos(k * 1.3 + b) * s * 0.4); trees.add(cm);
      }
    }
  });
  g.add(bakeGroup(trees));
  // 中景：一圈 AI 樹木，比遠方的樹影近、顏色淡淡地融進霧色（等模型載入程式跑完才載）
  setTimeout(() => {
    for (let k = 0; k < 9; k++){
      const a = k / 9 * Math.PI * 2 + 0.3, r = 15 + (k % 3) * 3.2, n = k % 2 ? 'tree_b' : 'tree_a';
      propAt(g, n, 0, Math.cos(a) * r, GROUND_Y, Math.sin(a) * r, k * 1.9, n === 'tree_a' ? 5.2 + (k % 3) : 6.5 + (k % 3)).then(t => {
        if (t) t.traverse(m => { if (m.isMesh){ m.material = m.material.clone(); m.material.emissive = HZ.clone().multiplyScalar(0.38); m.material.color.lerp(HZ, 0.25); } });
      });
    }
  }, 0);
  // 原本那隻展翅的大蟲：用跟草地同一種材質（一樣會被像素化、打網點），顏色深一點，像印在背景上的圖案。
  // 放在原本浮水印的位置，畫在地面之上、小島之下
  const emb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), solidCutout(new THREE.MeshBasicMaterial({ color:0xadc28c, alphaTest:0.5, depthTest:false, depthWrite:false, toneMapped:false, fog:false })));
  new THREE.TextureLoader().load('assets/kv/beetle-grey-px.png', t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; emb.material.map = null; emb.material.alphaMap = null;
    const im = t.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cg = cv.getContext('2d', { willReadFrequently:true }); cg.drawImage(im, 0, 0);
    const d = cg.getImageData(0, 0, cv.width, cv.height); for (let k = 0; k < d.data.length; k += 4){ const v = d.data[k + 3] > 100 ? 255 : 0; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; } cg.putImageData(d, 0, 0);
    const ct = new THREE.CanvasTexture(cv); ct.magFilter = ct.minFilter = THREE.NearestFilter; ct.generateMipmaps = false;
    emb.material.alphaMap = ct; emb.material.needsUpdate = true; emb.visible = true; });
  emb.visible = false; emb.renderOrder = -8; emb.frustumCulled = false; ground.renderOrder = -9;
  g.add(emb); g.userData.emb = emb;
  scene.add(g);
  return g;
})();
const _ea = new THREE.Vector3(), _eb = new THREE.Vector3();
function placeEmblem(){
  const e = backdrop.userData.emb; if (!e.visible) return;
  e.material.visible = !quiz;   // 猜剪影時藏起來，背景的大蟲剪影會跟題目搞混
  const W = vpW, H = vpH, phone = W / H < 0.9;
  const ny = 1 - 2 * (phone ? 0.24 : 0.47), hw = Math.min(phone ? 0.92 : 0.78, 760 / W, 0.72 * H * 174 / 137 / W);   // 橫放手機不要比畫面高   // 跟原本浮水印一樣的位置、大小
  camera.updateMatrixWorld();
  _ea.set(0, 0, 0).project(camera); const nx = isFinite(_ea.x) ? Math.max(-0.6, Math.min(0.6, _ea.x)) : 0;   // 左右對齊小島（橫放手機的小島在左半邊）
  _ea.set(nx - hw, ny, 0.5).unproject(camera); _eb.set(nx + hw, ny, 0.5).unproject(camera);
  const w = _ea.distanceTo(_eb);
  e.position.copy(_ea).add(_eb).multiplyScalar(0.5); e.quaternion.copy(camera.quaternion);
  const br = reduce ? 0 : Math.sin(performance.now() / 1000 * 0.9);   // 很慢地一張一合，像在呼吸
  e.scale.set(w * (1 + br * 0.03), w * 137 / 174 * (1 - br * 0.01), 1);
  e.material.color.copy(EMB_BASE).lerp(fx.color, 0.14);   // 帶一點目前標本稀有度的顏色
}
const EMB_BASE = new THREE.Color(0xadc28c);

/* ── 稀有度光效：木片周圍的地面光暈、光圈、上升光點 ── */
const fx = { color:new THREE.Color(RARITY.R.color), burst:0, level:0.4, hex:0 };
const glowMat = new THREE.MeshBasicMaterial({ map:radialTexture([[0, 'rgba(255,255,255,0.55)'], [0.55, 'rgba(255,255,255,0.12)'], [1, 'rgba(255,255,255,0)']]),
  color:fx.color, transparent:true, depthWrite:false, opacity:0.5 });
flatDisc(6.4, glowMat, GROUND_Y - 0.01);
const ringMat = new THREE.MeshBasicMaterial({ color:fx.color, transparent:true, opacity:0.75, depthWrite:false, side:THREE.DoubleSide });
const ring = new THREE.Mesh(new THREE.RingGeometry(2.53, 2.63, 128), ringMat);
ring.rotation.x = -Math.PI / 2; ring.position.y = GROUND_Y;
scene.add(ring);
const ring2Mat = ringMat.clone();
const ring2 = new THREE.Mesh(new THREE.RingGeometry(2.76, 2.83, 6, 1), ring2Mat);
ring2.rotation.x = -Math.PI / 2; ring2.position.y = GROUND_Y;
scene.add(ring2);

const P = 90;
const pPos = new Float32Array(P * 3), pSpeed = new Float32Array(P);
function seedParticle(k, randomY){
  const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 1.6;
  pPos[k * 3] = Math.cos(a) * r;
  pPos[k * 3 + 1] = randomY ? Math.random() * 3.2 : 0;
  pPos[k * 3 + 2] = Math.sin(a) * r;
  pSpeed[k] = 0.15 + Math.random() * 0.45;
}
for (let k = 0; k < P; k++) seedParticle(k, true);
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pMat = new THREE.PointsMaterial({ color:fx.color, size:0.045, transparent:true, opacity:0.6, depthWrite:false });
scene.add(new THREE.Points(pGeo, pMat));

function setFx(rar, isOwned, lv){
  fx.color.set(RARITY[rar].color);
  // 未收集的顯示偏暗，越稀有光效越強；滿級再加強
  fx.level = (isOwned ? 1 : 0.35) * (rar === 'SSR' ? 1 : rar === 'SR' ? 0.75 : 0.5) * (isOwned && lv >= MAX_LV ? 1.3 : 1);
  fx.hex = isOwned && (rar === 'SSR' || lv >= MAX_LV) ? 1 : 0;
}

/* ── 孢子菇：長在年輪展台邊緣、菌褶會發光的野菇（每次長出來的種類和形狀都不一樣） ── */
const lin = c => new THREE.Color(c).convertSRGBToLinear();
const shroom = new THREE.Group();
// 菌褶貼圖：一條條放射狀的褶；牛肝菌類改成海綿狀的小孔
function gillTex(pores){
  const c = document.createElement('canvas'); c.width = 512; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 64);
  if (pores){
    for (let k = 0; k < 900; k++){ g.fillStyle = 'rgba(0,0,0,' + (0.25 + Math.random() * 0.3) + ')'; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 64, 1 + Math.random() * 1.4, 0, 7); g.fill(); }
  } else {
    for (let k = 0; k < 96; k++){
      const x = k * 512 / 96 + Math.random() * 1.5, long = k % 2 === 0;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x, long ? 0 : 22 + Math.random() * 14, 1.6, 64);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}
const texGills = gillTex(false), texPores = gillTex(true);
const capMat  = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.5, emissiveIntensity:0.03 });
const gillMat = new THREE.MeshStandardMaterial({ map:texGills, emissiveMap:texGills, roughness:0.8, side:THREE.DoubleSide, emissiveIntensity:1.1 });
const poreMat = new THREE.MeshStandardMaterial({ map:texPores, emissiveMap:texPores, roughness:0.9, side:THREE.DoubleSide, emissiveIntensity:0.9 });
const stemMat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.75 });
const wartMat = new THREE.MeshStandardMaterial({ roughness:0.7 });
const annMat = new THREE.MeshStandardMaterial({ roughness:0.8, side:THREE.DoubleSide });
const mossMat = new THREE.MeshStandardMaterial({ vertexColors:false, color:lin(0x48702a), roughness:1 });
const mossMat2 = new THREE.MeshStandardMaterial({ color:lin(0x6c9a38), roughness:1 });
const crumbMat = new THREE.MeshStandardMaterial({ color:lin(0x4a3420), roughness:1, flatShading:true });
const bodyGeo = { sph:new THREE.SphereGeometry(1, 14, 10), ico:new THREE.IcosahedronGeometry(1, 0) };

// 菇傘輪廓（半徑 R、高度 H 的比例）：圓頂、鐘形、中央凸起的平傘、還沒張開的幼菇
const CAP_PROFILES = {
  convex: [[0, 1], [0.35, 0.96], [0.7, 0.8], [0.92, 0.52], [1, 0.24], [0.97, 0.09], [0.9, 0.05]],
  bell:   [[0, 1], [0.4, 0.9], [0.72, 0.62], [0.92, 0.3], [1, 0.04], [0.96, 0]],
  parasol:[[0, 1], [0.16, 0.97], [0.3, 0.72], [0.62, 0.5], [0.9, 0.3], [1, 0.16], [0.97, 0.08]],
  button: [[0, 1], [0.55, 0.9], [0.9, 0.6], [1, 0.32], [0.86, 0.08], [0.55, 0]]
};
const PALETTES = [
  { top:0x4e2c16, rim:0xb88a5a, stem:0xe6d6b4, wart:0xf3ead8 },   // 深褐
  { top:0x8a6234, rim:0xd9b98a, stem:0xece0c4, wart:0xfaf3e2 },   // 茶色
  { top:0x4f4a2a, rim:0xa8a070, stem:0xdcd5b0, wart:0xeee8cc },   // 橄欖
  { top:0x7a2e18, rim:0xc9784a, stem:0xeedcc0, wart:0xfff2e0 },   // 紅褐
  { top:0x6e665a, rim:0xc9c2b2, stem:0xeae6dc, wart:0xffffff }    // 灰褐
];
const GOLD_PALETTE = { top:0x8a5a06, rim:0xf2c94c, stem:0xfff1c4, wart:0xfff6d8 };
const rnd = (a, b) => a + Math.random() * (b - a);

function makeCap(kind, R, H, pal){
  const pts = CAP_PROFILES[kind].map(p => new THREE.Vector2(Math.max(0.0005, p[0] * R), p[1] * H)).reverse();   // 由下往上排，法線才會朝外
  const geo = new THREE.LatheGeometry(pts, 40);
  const pos = geo.attributes.position, col = [], cTop = lin(pal.top), cRim = lin(pal.rim), tmp = new THREE.Color();
  const ph = [rnd(0, 6), rnd(0, 6), rnd(0, 6)];
  for (let k = 0; k < pos.count; k++){
    const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), a = Math.atan2(z, x), r = Math.hypot(x, z) / R;
    // 邊緣不規則地起伏、有點波浪，傘頂顏色深、往邊緣變淺，帶一點斑駁
    const n = 1 + 0.06 * Math.sin(a * 3 + ph[0]) * r + 0.035 * Math.sin(a * 7 + ph[1]) * r * r;
    pos.setXYZ(k, x * n, y + 0.05 * H * Math.sin(a * 5 + ph[2]) * r * r, z * n);
    const t = Math.max(0, Math.min(1, Math.pow(r, 3.2) + 0.1 * Math.sin(a * 11 + y * 40) * r));
    tmp.copy(cTop).lerp(cRim, t);
    col.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, capMat);
}
function makeUnder(kind, R, H, stemR, pores){
  const lip = CAP_PROFILES[kind][CAP_PROFILES[kind].length - 1];
  const rimR = lip[0] * R * 0.98, rimY = lip[1] * H + 0.002;
  const pts = [new THREE.Vector2(rimR, rimY), new THREE.Vector2(rimR * 0.6, rimY + H * 0.12), new THREE.Vector2(stemR * 1.05, rimY + H * 0.26)];
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 40), pores ? poreMat : gillMat);
}
function makeStem(h, rTop, rBase, bend, pal, bulb){
  const top = new THREE.Vector3(bend.x, h, bend.z);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend.x * 0.15, h * 0.45, bend.z * 0.15), top]);
  const TS = 14, RS = 10, geo = new THREE.TubeGeometry(curve, TS, 1, RS, false);
  const pos = geo.attributes.position, col = [], c0 = lin(pal.stem), c1 = lin(0x8a7458), tmp = new THREE.Color(), cp = new THREE.Vector3();
  for (let k = 0; k < pos.count; k++){
    const i = Math.floor(k / (RS + 1)), t = i / TS;
    curve.getPointAt(t, cp);
    const r = rTop + (rBase - rTop) * Math.pow(1 - t, 1.5) + (bulb ? rBase * 0.7 * Math.pow(Math.max(0, 1 - t / 0.16), 2) : 0);   // 基部膨大成球根
    pos.setXYZ(k, cp.x + (pos.getX(k) - cp.x) * r, cp.y + (pos.getY(k) - cp.y) * r, cp.z + (pos.getZ(k) - cp.z) * r);
    tmp.copy(c0).lerp(c1, Math.max(0, 0.25 - t) * 1.6);   // 根部沾了土，顏色深一點
    col.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, stemMat);
  m.userData.top = top; m.userData.dir = curve.getTangentAt(1);
  return m;
}
// 一朵菇：基部在原點，傘跟著菇柄末端的方向歪一點
function makeOne(o){
  const g = new THREE.Group();
  const stem = makeStem(o.h, o.stemR, o.stemR * (o.thick || 1.3), o.bend, o.pal, o.bulb);
  g.add(stem);
  const capG = new THREE.Group();
  capG.position.copy(stem.userData.top);
  capG.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), stem.userData.dir);
  capG.rotateX(rnd(-0.12, 0.12)); capG.rotateZ(rnd(-0.12, 0.12));
  const lift = o.kind === 'button' ? -o.H * 0.25 : -o.H * 0.08;
  const cap = makeCap(o.kind, o.R, o.H, o.pal); cap.position.y = lift; capG.add(cap);
  if (o.kind !== 'button'){ const u = makeUnder(o.kind, o.R, o.H, o.stemR, o.pores); u.position.y = lift; capG.add(u); }
  if (o.warts){
    // 菌傘上的鱗片／疣：取傘面朝上的點，貼著表面放扁扁的小塊
    const pos = cap.geometry.attributes.position, nor = cap.geometry.attributes.normal, n = o.warts;
    for (let k = 0, tries = 0; k < n && tries < 400; tries++){
      const v = Math.floor(Math.random() * pos.count);
      if (nor.getY(v) < 0.35) continue;
      const w = new THREE.Mesh(bodyGeo.sph, wartMat);
      const s = o.R * rnd(0.035, 0.075);
      w.scale.set(s * rnd(0.8, 1.3), s * 0.35, s * rnd(0.8, 1.3));
      w.position.set(pos.getX(v), pos.getY(v) + lift, pos.getZ(v));
      w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nor.getX(v), nor.getY(v), nor.getZ(v)));
      capG.add(w); k++;
    }
  }
  if (o.ring){
    // 菌環：菇柄上半部垂下來的一圈薄裙
    const rr = new THREE.Mesh(new THREE.CylinderGeometry(o.stemR * 1.1, o.stemR * 2.4, o.h * 0.08, 18, 1, true), annMat);
    const p = new THREE.Vector3(); new THREE.CatmullRomCurve3([new THREE.Vector3(), stem.userData.top.clone().multiplyScalar(0.5), stem.userData.top]).getPointAt(0.78, p);
    rr.position.copy(p); g.add(rr);
  }
  g.add(capG);
  g.userData = { capTop:new THREE.Vector3().copy(stem.userData.top), ph:rnd(0, 6), amp:o.amp || 1 };
  return g;
}

const shroomBody = new THREE.Group(); shroom.add(shroomBody);
let shroomParts = [], shroomSpores = null, shroomKind = '';
const SHROOM_KINDS = ['single', 'cluster', 'parasol', 'family', 'cluster', 'single'];
let myceliumMat = null, leafMat3 = null, bladeGeo3 = null;
function buildShroom(gold){
  shroomBody.traverse(o => { if (o.geometry && !Object.values(bodyGeo).includes(o.geometry)) o.geometry.dispose(); });
  while (shroomBody.children.length) shroomBody.remove(shroomBody.children[0]);
  shroomParts = [];
  const pal = gold ? GOLD_PALETTE : PALETTES[Math.floor(Math.random() * PALETTES.length)];
  const glow = lin(gold ? 0xf2c94c : 0x9be15d);
  stemMat.color.set(0xffffff); wartMat.color.copy(lin(pal.wart)); annMat.color.copy(lin(pal.stem));
  gillMat.color.copy(lin(gold ? 0xfff0c0 : 0xf2f0dc)); gillMat.emissive.copy(glow);
  poreMat.color.copy(lin(gold ? 0xffe08a : 0xd9c46a)); poreMat.emissive.copy(glow);
  capMat.emissive.copy(glow);
  const kind = shroomKind = SHROOM_KINDS[Math.floor(Math.random() * SHROOM_KINDS.length)];
  const add = (o, x, z, ry) => { const m = makeOne(Object.assign({ pal }, o)); m.position.set(x, 0, z); m.rotation.y = ry || 0; shroomBody.add(m); shroomParts.push(m); };
  const lean = (s) => ({ x:rnd(-s, s), z:rnd(-s, s) });
  if (kind === 'single'){          // 一朵帶白色疣點和菌環的圓頂菇，旁邊常有一顆剛冒頭的幼菇
    add({ kind:'convex', R:rnd(0.15, 0.19), H:rnd(0.12, 0.15), h:rnd(0.18, 0.24), stemR:0.03, thick:1.5, bend:lean(0.03), warts:Math.floor(rnd(14, 26)), ring:true, bulb:true }, 0, 0);
    if (Math.random() < 0.7) add({ kind:'button', R:0.05, H:0.07, h:0.03, stemR:0.022, bend:lean(0.01), warts:4, amp:0.4 }, rnd(0.1, 0.14), rnd(-0.06, 0.08));
  } else if (kind === 'cluster'){  // 一叢細長的鐘形小菇（像會發光的小菇屬）
    const n = 3 + Math.floor(Math.random() * 4);
    for (let k = 0; k < n; k++){
      const a = k / n * Math.PI * 2 + rnd(-0.3, 0.3), d = k === 0 ? 0 : rnd(0.03, 0.09);
      const out = new THREE.Vector2(Math.cos(a), Math.sin(a)).multiplyScalar(rnd(0.03, 0.08));
      add({ kind:'bell', R:rnd(0.045, 0.075), H:rnd(0.05, 0.08), h:rnd(0.12, 0.3), stemR:rnd(0.008, 0.012), thick:1.2, bend:{ x:out.x, z:out.y }, amp:1.6 }, Math.cos(a) * d, Math.sin(a) * d);
    }
  } else if (kind === 'parasol'){  // 高瘦、傘面平開、中央凸起，有褐色鱗片
    add({ kind:'parasol', R:rnd(0.19, 0.23), H:rnd(0.07, 0.09), h:rnd(0.3, 0.36), stemR:0.016, thick:1.6, bend:lean(0.04), warts:Math.floor(rnd(16, 26)), ring:true, bulb:true }, 0, 0);
    wartMat.color.copy(lin(pal.top)).multiplyScalar(0.8);
    if (Math.random() < 0.6) add({ kind:'button', R:0.05, H:0.09, h:0.1, stemR:0.014, bend:lean(0.02), warts:5, amp:0.6 }, rnd(-0.14, -0.1), rnd(-0.05, 0.06));
  } else {                         // 一家子：粗短菇柄、傘底是海綿狀的孔（牛肝菌類），大小不一
    const n = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++){
      const s = k === 0 ? 1 : rnd(0.45, 0.7), a = rnd(0, 6.28), d = k === 0 ? 0 : 0.13;
      add({ kind:'convex', R:0.15 * s, H:0.1 * s, h:0.14 * s, stemR:0.04 * s, thick:1.4, bend:lean(0.02), pores:true, bulb:true, amp:0.5 }, Math.cos(a) * d, Math.sin(a) * d, rnd(0, 6));
    }
  }
  // 根部的青苔和土屑
  for (let k = 0; k < 30; k++){
    const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * 0.16, moss = k < 22;
    const m = new THREE.Mesh(moss ? bodyGeo.sph : bodyGeo.ico, moss ? (k % 3 ? mossMat : mossMat2) : crumbMat);
    const s = moss ? rnd(0.012, 0.024) : rnd(0.006, 0.012);
    m.scale.set(s * rnd(1, 1.6), s * (moss ? 0.5 : 0.8), s * rnd(1, 1.6));
    m.position.set(Math.cos(a) * d, s * 0.2, Math.sin(a) * d); m.rotation.y = rnd(0, 6);
    shroomBody.add(m);
  }
  // 根部往外爬的白色菌絲、一片落葉、幾根小草
  const hyM = myceliumMat || (myceliumMat = new THREE.MeshStandardMaterial({ color:lin(0xf3efe2), roughness:0.9 }));
  for (let k = 0; k < 9; k++){
    const a = k / 9 * 6.28 + rnd(-0.3, 0.3), L = rnd(0.12, 0.22), pts = [];
    for (let t = 0; t <= 4; t++){ const u = t / 4; pts.push(new THREE.Vector3(Math.cos(a + Math.sin(u * 5 + k) * 0.25) * (0.03 + L * u), 0.004, Math.sin(a + Math.sin(u * 5 + k) * 0.25) * (0.03 + L * u))); }
    shroomBody.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0028 * (1 - k % 3 * 0.2), 4), hyM));
  }
  const lf = new THREE.Mesh(new THREE.CircleGeometry(0.05, 7), leafMat3 || (leafMat3 = new THREE.MeshStandardMaterial({ color:lin(0xb9803e), roughness:1, side:THREE.DoubleSide })));
  lf.scale.set(1, 0.5, 1); lf.rotation.set(-Math.PI / 2 + 0.15, 0, rnd(0, 6)); lf.position.set(rnd(-0.18, -0.12), 0.006, rnd(0.04, 0.14)); shroomBody.add(lf);
  for (let k = 0; k < 6; k++){
    const b = new THREE.Mesh(bladeGeo3 || (bladeGeo3 = new THREE.ConeGeometry(0.004, 0.09, 3).translate(0, 0.045, 0)), mossMat);
    const a = rnd(0, 6.28), d = rnd(0.12, 0.19); b.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); b.rotation.set(rnd(-0.4, 0.4), 0, rnd(-0.4, 0.4)); b.scale.y = rnd(0.7, 1.4);
    shroomBody.add(b);
  }
  // 從傘底慢慢飄出來的孢子
  const N = 26, sp = new Float32Array(N * 3);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  shroomSpores = new THREE.Points(pg, new THREE.PointsMaterial({ size:0.035, map:radialTexture([[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.4)'], [1, 'rgba(255,255,255,0)']]), color:glow, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }));
  shroomSpores.userData.seed = Array.from({ length:N }, () => ({ p:Math.random(), part:Math.floor(Math.random() * shroomParts.length), a:rnd(0, 6.28), s:rnd(0.6, 1.2) }));
  shroomBody.add(shroomSpores);
  let top = 0; shroomParts.forEach(p => top = Math.max(top, p.userData.capTop.y));
  shroomHit.position.y = Math.max(0.18, top * 0.6);
}
function tickShroom(now){
  const t = now / 1000;
  shroomParts.forEach(p => {
    const u = p.userData, w = reduce ? 0 : 0.05 * u.amp;
    p.rotation.x = Math.sin(t * 1.3 + u.ph) * w; p.rotation.z = Math.cos(t * 1.1 + u.ph * 1.7) * w;
  });
  if (shroomSpores && !reduce){
    const pos = shroomSpores.geometry.attributes.position;
    shroomSpores.userData.seed.forEach((s, k) => {
      const part = shroomParts[s.part], c = part.userData.capTop, f = (s.p + t * 0.12 * s.s) % 1;
      pos.setXYZ(k, part.position.x + c.x + Math.cos(s.a + f * 3) * (0.04 + f * 0.18), c.y * 0.9 + f * 0.45, part.position.z + c.z + Math.sin(s.a + f * 3) * (0.04 + f * 0.18));
    });
    pos.needsUpdate = true;
    shroomSpores.material.opacity = 0.9;
  }
}
const shroomHalo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map:radialTexture([[0, 'rgba(255,255,255,0.9)'], [0.4, 'rgba(255,255,255,0.25)'], [1, 'rgba(255,255,255,0)']]), transparent:true, depthWrite:false, opacity:0.5 }));
shroomHalo.rotation.x = -Math.PI / 2; shroomHalo.position.y = 0.01; shroomHalo.scale.setScalar(0.75);   // 貼著地面的一圈微光
shroom.add(shroomHalo);
const shroomHit = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ visible:false }));
shroomHit.position.y = 0.18;
shroom.add(shroomHit);
shroom.visible = false;
scene.add(shroom);

/* 羽化光柱：開箱揭曉時從木片中央往上的光 */
const beamTex = (() => {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const g = c.getContext('2d'), grd = g.createLinearGradient(0, 128, 0, 0);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
})();
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 5, 40, 1, true),
  new THREE.MeshBasicMaterial({ map:beamTex, transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide }));
beam.position.y = 2.5; beam.visible = false; scene.add(beam);

/* 未收集的標本：用主視覺那種平塗灰色墨漬剪影顯示 */
// 剪影：純色、不吃光，打光或反光都不會照出甲殼紋路（猜剪影才不會洩題）
const shadowMat = new THREE.MeshBasicMaterial({ color:new THREE.Color(0x2f3638).convertSRGBToLinear() });
function setSilhouette(group, on){
  group.traverse(o => {
    if (!o.isMesh) return;
    if (!o.userData.realMat) o.userData.realMat = o.material;
    o.material = on ? shadowMat : o.userData.realMat;
  });
}

/* 異色個體：把甲殼染上色調，帶一點珍珠光 */
// 每一種都有 5 種異色（第 5 種「月光」只在夜裡出現）可以收；收過的顏色記成位元
function shinyMask(i){
  const k = keyOf(specimens[i]);
  if (save.shiny[k] && !save.shinyT[k]) save.shinyT[k] = 1 << (i % SHINY_TINTS.length);   // 舊存檔：原本那一色
  return save.shinyT[k] || 0;
}
const shinyN = i => { const m = shinyMask(i); let c = 0; for (let t = 0; t < SHINY_TINTS.length; t++) if (m & (1 << t)) c++; return c; };
const tintOf = i => {
  const m = shinyMask(i), p = save.shinyPick[keyOf(specimens[i])];
  if (p != null && m & (1 << p)) return SHINY_TINTS[p];
  for (let t = 0; t < SHINY_TINTS.length; t++) if (m & (1 << t)) return SHINY_TINTS[t];
  return SHINY_TINTS[i % SHINY_TINTS.length];
};
function setShiny(group, hex){
  group.traverse(o => {
    if (!o.isMesh || o.material === shadowMat) return;
    if (!o.userData.realMat) o.userData.realMat = o.material;
    if (hex == null){ o.material = o.userData.realMat; return; }
    if (!o.userData.shinyMat || o.userData.shinyHex !== hex){
      const tint = new THREE.Color(hex).convertSRGBToLinear();
      const make = m => {
        const c = m.clone();
        delete c.userData.em0;
        if (c.color) c.color.lerp(tint, 0.55).multiplyScalar(1.35);
        if (c.emissive) c.emissive.copy(tint).multiplyScalar(0.12);
        if (typeof c.metalness === 'number') c.metalness = Math.max(c.metalness, 0.45);
        c.envMapIntensity = 0.6;
        return c;
      };
      const r = o.userData.realMat;
      o.userData.shinyMat = Array.isArray(r) ? r.map(make) : make(r);
      o.userData.shinyHex = hex;
    }
    o.material = o.userData.shinyMat;
  });
}
const shinyHas = i => !!save.shiny[keyOf(specimens[i])];
const shinyShown = i => shinyHas(i) && !save.shinyOff[keyOf(specimens[i])];

/* ── 模型載入（沿用原本的 LOD / brotli / gzip 流程） ── */
const MODEL_BASE = 'models/';
const FIT_SIZE = 3.2; // 模型最長邊縮放成這個長度
const fitRef = {
  '巨扁.glb': { min:[-0.489777,0,-0.237427], center:[-0.000015,0.1092,0.000137], size:[0.979523,0.218399,0.475128] },
  '婆羅洲南洋大兜蟲.glb': { min:[-0.2995,0,-0.489349], center:[0.000336,0.175018,0.000061], size:[0.59967,0.350037,0.978821] },
  '龍荔天牛.glb': { min:[-0.490387,0,-0.343842], center:[0.000381,0.115757,0.000137], size:[0.981537,0.231514,0.687958] }
};
// 有高細節檔的大模型；數字是高細節 .br 檔的大小（MB），顯示在 HD 按鈕的說明裡
const packedModel = { '巨扁.glb':21, '婆羅洲南洋大兜蟲.glb':20, '龍荔天牛.glb':20, '巴拉望.glb':9, '巨顎叉角.glb':8 };

const gltfLoader = new THREE.GLTFLoader();
if (THREE.DRACOLoader){
  const draco = new THREE.DRACOLoader();
  draco.setDecoderPath('lib/draco/');
  gltfLoader.setDRACOLoader(draco);
  draco.preload();   // 解壓程式跟第一隻模型同時下載，不用等模型下載完才開始抓
}
if (window.MeshoptDecoder){ try { if (window.Worker && MeshoptDecoder.useWorkers) MeshoptDecoder.useWorkers(Math.min(2, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))); } catch (e){} gltfLoader.setMeshoptDecoder(MeshoptDecoder); }   // 解壓模型交給背景執行緒，換標本時畫面不會凍住

// ── 讓玩家自己的甲蟲模型會動：不改模型檔，載入後在遊戲裡自動加骨架
//    俯視投影畫成格子 → 「先縮再放」削掉細的部分，剩下的是身體 → 從身體伸出去的細長部分是腳、觸角、大顎
//    腳：腿節＋脛節兩根骨頭（膝蓋會彎）；觸角：基部＋中段兩根（有彈性、會延遲）；大顎：一根
//    走路：三腳步態，支撐期腳掌貼地不滑（照身體實際的前進、轉彎速度推算腳要往後划多少），擺動期抬起畫弧線
function rigAttr(a, i, c){
  let v = c === 0 ? a.getX(i) : c === 1 ? a.getY(i) : a.getZ(i);
  if (a.normalized){ const ar = a.array || (a.data && a.data.array); v = ar instanceof Int16Array ? Math.max(-1, v / 32767) : ar instanceof Uint16Array ? v / 65535 : ar instanceof Int8Array ? Math.max(-1, v / 127) : ar instanceof Uint8Array ? v / 255 : v; }
  return v;
}
function rigBeetle(g){
  try {
    g.updateMatrixWorld(true);
    const base = g.userData.spin || g;   // 骨頭掛在 spin 底下：首頁的轉身、羽化旋轉都作用在 spin 上，模型要跟著
    const inv = new THREE.Matrix4().copy(base.matrixWorld).invert(), meshes = [];
    g.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes.position) meshes.push(o); });
    if (!meshes.length) return null;
    if (meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0) > 450000) return null;   // 太大的模型不做，免得卡住
    const v = new THREE.Vector3(), pts = meshes.map(m => {
      const P = m.geometry.attributes.position, n = P.count, a = new Float32Array(n * 3), M2 = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
      for (let i = 0; i < n; i++){ v.set(rigAttr(P, i, 0), rigAttr(P, i, 1), rigAttr(P, i, 2)).applyMatrix4(M2); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; }
      return a;
    });
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    pts.forEach(a => { for (let i = 0; i < a.length; i += 3){ x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]); z0 = Math.min(z0, a[i + 2]); z1 = Math.max(z1, a[i + 2]); } });
    const alongX = x1 - x0 >= z1 - z0, G = 112, cs = Math.max(x1 - x0, z1 - z0) / (G - 8), gx0 = (x0 + x1) / 2 - cs * G / 2, gz0 = (z0 + z1) / 2 - cs * G / 2;
    const cellOf = (x, z) => { const cx = Math.floor((x - gx0) / cs), cz = Math.floor((z - gz0) / cs); return cx < 0 || cz < 0 || cx >= G || cz >= G ? -1 : cz * G + cx; };
    const occ = new Uint8Array(G * G);
    meshes.forEach((m, mi) => { const a = pts[mi], ix = m.geometry.index;
      for (let i = 0; i < a.length; i += 3){ const c = cellOf(a[i], a[i + 2]); if (c >= 0) occ[c] = 1; }
      if (ix) for (let t = 0; t < ix.count; t += 3){ const A = ix.getX(t) * 3, B = ix.getX(t + 1) * 3, C = ix.getX(t + 2) * 3; const c = cellOf((a[A] + a[B] + a[C]) / 3, (a[A + 2] + a[B + 2] + a[C + 2]) / 3); if (c >= 0) occ[c] = 1; } });
    const morph = (src, grow) => { const o = new Uint8Array(G * G); for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++){ let any = 0, all = 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){ const q = src[(y + dy) * G + x + dx]; any |= q; all &= q; } o[y * G + x] = grow ? any : all; } return o; };
    const fill = morph(morph(occ, 1), 0);
    let body = fill; const K = 4; for (let k = 0; k < K; k++) body = morph(body, 0); for (let k = 0; k < K; k++) body = morph(body, 1);
    const lab = new Int32Array(G * G).fill(-1), comp = (mask, c0, id) => { const st = [c0], cells = []; lab[c0] = id;
      while (st.length){ const c = st.pop(); cells.push(c); const y = (c / G) | 0, x = c % G;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){ const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= G || Y >= G) continue; const c2 = Y * G + X; if (mask[c2] && lab[c2] < 0){ lab[c2] = id; st.push(c2); } } }
      return cells; };
    let best = null; for (let c = 0; c < G * G; c++) if (body[c] && lab[c] < 0){ const cl = comp(body, c, 0); if (!best || cl.length > best.length) best = cl; }
    if (!best || best.length < 30) return null;
    const bodyM = new Uint8Array(G * G); best.forEach(c => bodyM[c] = 1);
    const bodyD = morph(bodyM, 1);
    const L = c => alongX ? gx0 + (c % G + 0.5) * cs : gz0 + (((c / G) | 0) + 0.5) * cs, W = c => alongX ? gz0 + (((c / G) | 0) + 0.5) * cs : gx0 + (c % G + 0.5) * cs;
    let b0 = Infinity, b1 = -Infinity, wc = 0; best.forEach(c => { b0 = Math.min(b0, L(c)); b1 = Math.max(b1, L(c)); wc += W(c); }); wc /= best.length;
    const head = 1;   // 玩家的模型都是頭朝 +x 或 +z 匯出的（15 隻全部看過）
    let hw = 0; best.forEach(c => { hw = Math.max(hw, Math.abs(W(c) - wc)); });
    lab.fill(-1);
    const parts = [], mask = fill.map((q, i) => q && !bodyD[i] ? 1 : 0);
    for (let c = 0; c < G * G; c++) if (mask[c] && lab[c] < 0){
      const cells = comp(mask, c, parts.length);
      if (cells.length < 5){ cells.forEach(q => lab[q] = -2); continue; }
      let px = 0, pz = 0, pn = 0;
      cells.forEach(q => { const y = (q / G) | 0, x = q % G; let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++){ const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < G && Y < G && bodyM[Y * G + X]){ near = true; break; } } if (near){ px += gx0 + (x + 0.5) * cs; pz += gz0 + (y + 0.5) * cs; pn++; } });
      if (!pn){ cells.forEach(q => lab[q] = -2); continue; }
      px /= pn; pz /= pn;
      let tx = px, tz = pz, td = 0; cells.forEach(q => { const x = gx0 + (q % G + 0.5) * cs, z = gz0 + (((q / G) | 0) + 0.5) * cs, d = Math.hypot(x - px, z - pz); if (d > td){ td = d; tx = x; tz = z; } });
      parts.push({ cells, px, pz, tx, tz, len:Math.max(td, cs), ys:0, yn:0, ks:0, kn:0 });
    }
    if (!parts.length) return null;
    const KNEE = 0.45;
    parts.forEach(p => { p.dx = (p.tx - p.px) / p.len; p.dz = (p.tz - p.pz) / p.len; });
    meshes.forEach((m, mi) => { const a = pts[mi]; for (let i = 0; i < a.length; i += 3){ const c = cellOf(a[i], a[i + 2]); if (c < 0) continue; const id = lab[c]; if (id < 0) continue; const p = parts[id];
      const s = ((a[i] - p.px) * p.dx + (a[i + 2] - p.pz) * p.dz) / p.len;
      if (s < 0.25){ p.ys += a[i + 1]; p.yn++; } else if (Math.abs(s - KNEE) < 0.08){ p.ks += a[i + 1]; p.kn++; } } });
    const up = new THREE.Vector3(0, 1, 0), fwd = alongX ? new THREE.Vector3(head, 0, 0) : new THREE.Vector3(0, 0, head);
    const uOf = (x, z) => ((alongX ? x : z) - (b0 + b1) / 2) / ((b1 - b0) / 2) * head;
    const cx = alongX ? (b0 + b1) / 2 : wc, cz = alongX ? wc : (b0 + b1) / 2;
    parts.forEach(p => {
      p.py = p.yn ? p.ys / p.yn : (y0 + y1) / 2; p.ky = p.kn ? p.ks / p.kn : p.py;
      p.u = uOf(p.px, p.pz); const tu = uOf(p.tx, p.tz), lat = ((alongX ? p.pz : p.px) - wc);
      p.side = lat >= 0 ? 1 : -1;
      const dl = (alongX ? p.tx - p.px : p.tz - p.pz) * head, dw = Math.abs(alongX ? p.tz - p.pz : p.tx - p.px);
      const front = (tu > 0.95 && dl > 0 && Math.atan2(dw, dl) < 0.66 && (p.u > 0.55 || (p.u > 0.3 && Math.abs(lat) < hw * 0.6))) || (p.u > 0.5 && Math.abs(lat) < hw * 0.55 && tu > p.u + 0.05);
      const thick = p.cells.length * cs / p.len;   // 平均粗細（格子）
      p.kind = !front ? 'leg' : thick < 3.2 ? 'ant' : 'jaw'; p.thick = thick;
      if (p.len < (b1 - b0) * 0.15) p.kind = p.u > 0.6 ? 'ant' : 'tiny';   // 很短的碎片：頭兩側的是觸角，其他（腳尖斷開的小段）跟著身體不動
      if (p.kind === 'ant' && p.u > 0.95 && Math.abs(lat) < hw * 0.6) p.kind = 'jaw';   // 長在頭最前端正中間的是大顎（天牛的大顎短，也要像鍬形蟲一樣開合，不是觸角）
      const t = new THREE.Vector3(p.dx, 0, p.dz);
      p.tan = new THREE.Vector3().crossVectors(up, t);             // 繞 y 轉正角度時，腳尖移動的方向
      p.ax = new THREE.Vector3().crossVectors(t, up).normalize();  // 繞這個軸轉正角度＝腳尖往上
      const out = alongX ? new THREE.Vector3(0, 0, p.side) : new THREE.Vector3(p.side, 0, 0);
      p.op = Math.sign(p.tan.dot(out)) || 1;                        // 正角度是張開（往外）還是往內
      p.yf = Math.sign(p.tan.dot(fwd)) || 1;                        // 正角度腳尖往前還是往後
      p.tip = new THREE.Vector3(p.tx - cx, 0, p.tz - cz);           // 腳尖相對身體中心
    });
    const legs = parts.filter(p => p.kind === 'leg');
    [-1, 1].forEach(s => legs.filter(p => p.side === s).sort((a, b) => b.u - a.u).forEach((p, i, arr) => { p.grp = (i + (s > 0 ? 1 : 0)) % 2; p.ord = i; p.front = i === 0 && arr.length >= 2; }));
    // 骨頭：0 號身體；每根附肢一根（大顎）或兩根（腳、觸角：第二根在膝蓋／中段，是第一根的子骨頭）
    const root = new THREE.Group(); base.add(root);
    const bones = [new THREE.Bone()]; root.add(bones[0]);
    parts.forEach(p => {
      const b = new THREE.Bone(); b.position.set(p.px, p.py, p.pz); root.add(b); p.b0 = b; p.i0 = bones.length; bones.push(b);
      if (p.kind !== 'jaw'){ const k = new THREE.Bone(); k.position.set(p.dx * p.len * KNEE, p.ky - p.py, p.dz * p.len * KNEE); b.add(k); p.b1 = k; p.i1 = bones.length; bones.push(k); }
    });
    root.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(bones);
    meshes.forEach((m, mi) => {
      const a = pts[mi], n = a.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++){
        const c = cellOf(a[i * 3], a[i * 3 + 2]), id = c >= 0 ? lab[c] : -1;
        sw[i * 4] = 1;
        if (id >= 0){
          const p = parts[id], s = ((a[i * 3] - p.px) * p.dx + (a[i * 3 + 2] - p.pz) * p.dz) / p.len, d = Math.hypot(a[i * 3] - p.px, a[i * 3 + 2] - p.pz);
          const wb = Math.min(1, Math.max(0, (d - cs) / Math.max(cs * 2, p.len * 0.15)));      // 根部和身體混一點，關節不會裂開
          if (p.b1){ const wk = Math.min(1, Math.max(0, (s - KNEE + 0.06) / 0.12));              // 膝蓋附近兩根骨頭混
            si[i * 4] = p.i0; si[i * 4 + 1] = p.i1; si[i * 4 + 2] = 0; sw[i * 4] = wb * (1 - wk); sw[i * 4 + 1] = wb * wk; sw[i * 4 + 2] = 1 - wb; }
          else { si[i * 4] = p.i0; si[i * 4 + 1] = 0; sw[i * 4] = wb; sw[i * 4 + 1] = 1 - wb; }
        }
      }
      const geo = m.geometry.clone(); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const mats = Array.isArray(m.material) ? m.material : [m.material]; mats.forEach(mt => { mt.skinning = true; mt.needsUpdate = true; });
      const sm = new THREE.SkinnedMesh(geo, m.material); sm.position.copy(m.position); sm.quaternion.copy(m.quaternion); sm.scale.copy(m.scale);
      sm.frustumCulled = false; sm.userData = m.userData; sm.name = m.name; sm.castShadow = m.castShadow;
      const par = m.parent; par.add(sm); par.remove(m); sm.updateMatrixWorld(true); sm.bind(skel, sm.matrixWorld.clone());
    });
    const bodyLen = b1 - b0;
    const rig = { parts, legs, fwd, up, bodyLen, halfLen:bodyLen / 2, base, hw, bodyC:new THREE.Vector3(cx, (y0 + y1) / 2, cz), bodyTop:y1, ph:0, walk:0, nLeg:legs.length, bob:0, roll:0 };
    parts.forEach(p => { p.s = { y:0, yv:0, l:0, lv:0, my:0, myv:0, ml:0, mlv:0, kick:0 }; });
    const st = { leg:-1, u:0, wait:1 + Math.random() * 2 }, q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), vf = new THREE.Vector3(), wv = new THREE.Vector3();
    const spring = (s, k, tgt, kk, dmp, dt) => { s[k + 'v'] += ((tgt - s[k]) * kk - s[k + 'v'] * dmp) * dt; s[k] += s[k + 'v'] * dt; };
    // c：{ v 前進速度（模型單位/秒，負的是倒退）, w 轉彎角速度（弧度/秒，正＝往左）, idle, jaw 0~1, flail, brace, crouch,
    //      frontUp 撐起前半身, antYaw 觸角張開, antLift 觸角抬高, antTrem 觸角抖, antSweep 觸角大幅揮, twitch 腳抽一下 }
    rig.drive = (dt, T, c) => {
      c = c || {}; dt = Math.min(dt, 0.05);
      const vv = c.v || 0, ww = c.w || 0, move = Math.abs(vv) / bodyLen + Math.abs(ww) * 0.35 + (c.flail ? 1 : 0);
      rig.walk += ((move > 0.02 ? 1 : 0) - rig.walk) * Math.min(1, dt * 8);
      // 每隻腳支撐期要往後划的角速度＝(腳掌相對身體要移動的速度)·(轉一下腳尖會移動的方向) / 腳長
      let maxRate = 0;
      legs.forEach(p => { vf.copy(fwd).multiplyScalar(-vv); wv.crossVectors(up, p.tip).multiplyScalar(-ww); vf.add(wv); p.rate = vf.dot(p.tan) / p.len; maxRate = Math.max(maxRate, Math.abs(p.rate)); });
      const DUTY = 0.58, freq = Math.max(0.9 + 2.2 * Math.min(1, move * 1.2), maxRate * DUTY / (2 * 0.28));   // 步幅最多 ±0.28 弧度，要更快就加快步頻
      if (move > 0.02) rig.ph = (rig.ph + dt * Math.min(freq, 6)) % 1;
      // 待命：每隔幾秒挑一隻腳抬起來挪一下位置
      if (c.idle && rig.walk < 0.1){
        if (st.leg < 0 && (st.wait -= dt) <= 0 && legs.length){ st.leg = Math.floor(Math.random() * legs.length); st.u = 0; st.dir = Math.random() < 0.5 ? -1 : 1; }
        if (st.leg >= 0){ st.u += dt / 0.45; if (st.u >= 1){ st.leg = -1; st.wait = 1.5 + Math.random() * 3.5; } }
      } else st.leg = -1;
      const w = rig.walk, Tst = DUTY / Math.min(freq, 6);
      rig.bob = 0; rig.roll = 0;
      parts.forEach((p, i) => {
        const s = p.s;
        let yaw = 0, lift = 0, knee = 0, kyaw = 0;
        if (p.kind === 'tiny') return;
        if (p.kind === 'leg'){
          if (c.flail){   // 翻肚：每隻腳各自亂踢
            yaw = Math.sin(T * 13 + i * 2.1) * 0.4; lift = 0.25 + Math.sin(T * 11 + i * 1.3) * 0.3; knee = -0.3 + Math.sin(T * 15 + i) * 0.35;
          } else {
            const phi = (rig.ph + p.grp * 0.5) % 1, R = p.rate * Tst;
            if (phi < DUTY){ yaw = R * (phi / DUTY - 0.5); }                           // 支撐期：腳掌貼地，跟著身體往後划
            else { const e = (phi - DUTY) / (1 - DUTY), sm = e * e * (3 - 2 * e), bump = Math.sin(Math.PI * e);
              yaw = R * (0.5 - sm); lift = bump * 0.32; knee = -bump * 0.28; }         // 擺動期：腿節抬起、脛節收一下，畫弧線往前放
            const amp = Math.min(1, Math.abs(R) / 0.15);
            yaw *= w; lift *= w * Math.max(0.35, amp); knee *= w * Math.max(0.35, amp);
            if (st.leg >= 0 && legs[st.leg] === p){ const e = Math.sin(Math.PI * st.u); lift += e * 0.22; knee -= e * 0.15; yaw += p.yf * st.dir * e * 0.08; }
            if (c.brace) { yaw += -p.yf * 0.1 * c.brace * (p.front ? -1 : 1); lift -= 0.06 * c.brace; knee += 0.12 * c.brace; }
            if (c.crouch){ lift += 0.12 * c.crouch; knee -= 0.1 * c.crouch; }
            if (c.frontUp && p.front){ yaw += p.yf * 0.12 * c.frontUp; lift -= 0.1 * c.frontUp; knee += 0.15 * c.frontUp; }   // 撐起前半身：前腳伸直往下撐，腳掌不離地（甲蟲的腳舉不高）
            if (c.twitch && legs[c.twitchLeg % legs.length] === p){ const e = Math.sin(Math.PI * Math.min(1, c.twitch)); lift += e * 0.3; yaw += p.yf * e * 0.15; }
          }
          s.y = yaw; s.l = lift; s.k = knee; s.ky = kyaw;
        } else if (p.kind === 'ant'){
          // 觸角：彈簧追目標角度；身體一轉就往反方向甩（慣性），偶爾自己抽一下
          if ((s.kick -= dt) <= 0){ s.kick = 0.8 + Math.random() * 3; s.yv += (Math.random() - 0.5) * 4; s.lv += (Math.random() - 0.3) * 3; }
          const sweep = (c.antSweep || 0) * Math.sin(T * 3.2 + p.side * 1.5) * 0.45;
          let ty = p.op * ((c.antYaw || 0) * 0.35 + Math.sin(T * 0.7 + i * 2.3) * 0.08) + sweep, tl = (c.antLift || 0) * 0.35 + Math.sin(T * 0.53 + i) * 0.06;
          s.yv -= ww * dt * 3;                                   // 轉彎時被甩
          spring(s, 'y', ty, 60, 9, dt); spring(s, 'l', tl, 60, 9, dt);
          spring(s, 'my', s.y * 0.6, 120, 10, dt); spring(s, 'ml', s.l * 0.4, 120, 10, dt);   // 中段跟著基部、慢半拍
          const tr = (c.antTrem || 0) * 0.12;
          yaw = s.y + Math.sin(T * 41 + i) * tr; lift = s.l + Math.sin(T * 37 + i * 2) * tr; s.k = 0;
        } else {   // 大顎：張開、開合
          const tgt = (c.jaw || 0) * 0.38 + Math.sin(T * 0.9 + i) * 0.015;
          spring(s, 'y', tgt, 90, 14, dt); yaw = p.op * s.y; lift = 0;
        }
        q.setFromAxisAngle(up, yaw); q2.setFromAxisAngle(p.ax, lift); p.b0.quaternion.copy(q).multiply(q2);
        if (p.b1){ if (p.kind === 'ant'){ q.setFromAxisAngle(up, s.my); q2.setFromAxisAngle(p.ax, s.ml); p.b1.quaternion.copy(q).multiply(q2); } else { q.setFromAxisAngle(up, s.ky || 0); q2.setFromAxisAngle(p.ax, s.k || 0); p.b1.quaternion.copy(q).multiply(q2); } }
      });
      if (w > 0.05 && !c.flail){ const ph2 = rig.ph * Math.PI * 4; rig.bob = Math.abs(Math.sin(ph2)) * 0.004 * bodyLen * w; rig.roll = Math.sin(rig.ph * Math.PI * 2) * 0.012 * w; }
    };
    // 舊的介面：tick(dt, 走路中?, 時間, 每秒幾個身長, 選項)
    rig.tick = (dt, moving, T, speed, o) => { o = o || {}; rig.drive(dt, T, Object.assign({}, o, { v:moving && !o.flail ? (speed || 0.3) * bodyLen * (o.back ? -1 : 1) : 0, w:o.w || 0 })); };
    return rig;
  } catch (e){ return null; }
}
function prepareModel(obj, file){
  const ref = fitRef[file];
  const size = new THREE.Vector3(), center = new THREE.Vector3();
  let minY;
  if (ref){
    size.fromArray(ref.size); center.fromArray(ref.center); minY = ref.min[1];
  } else {
    const box = new THREE.Box3().setFromObject(obj);
    box.getSize(size); box.getCenter(center); minY = box.min.y;
  }
  const s = FIT_SIZE / (Math.max(size.x, size.y, size.z) || 1);
  obj.scale.setScalar(s);
  obj.position.set(-center.x * s, -minY * s, -center.z * s);
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    mats.forEach(m => {
      if (typeof m.metalness === 'number' && m.metalness > 0.38) m.metalness = 0.38;
      if (typeof m.roughness === 'number' && m.roughness < 0.30) m.roughness = 0.30;
      m.envMapIntensity = 0.28;   // 攝影棚反射只帶出光澤，不把深色甲殼洗成銀色
    });
  });
  const group = new THREE.Group();
  const spin = new THREE.Group(); // 揭曉時的旋轉動畫用
  spin.add(obj);
  group.add(spin);
  group.userData.spin = spin;
  // 讓蟲身斜向鏡頭，看得到側面與頭部
  group.rotation.y = size.z > size.x ? -Math.PI / 4 : -Math.PI * 3 / 4;
  group.userData.height = size.y * s;
  group.userData.dims = { x:size.x * s, y:size.y * s, z:size.z * s };
  return group;
}

function parseBuffer(buffer, file){
  return new Promise((resolve, reject) => {
    gltfLoader.parse(buffer, MODEL_BASE, gltf => {
      if (!gltf || !gltf.scene) return reject(new Error('模型是空的'));
      resolve(prepareModel(gltf.scene, file));
    }, reject);
  });
}
// 開場畫面還在時，把模型下載的進度寫在上面（多個檔案一起算）
const bootDL = {};
let bootDLFrac = 0;   // 開場時第一隻標本的下載進度（0~1），交給 bootTick 畫進度條，數字不會倒退
function bootProgress(){
  const bm = document.getElementById('bootMsg'), bt = document.getElementById('boot');
  let got = 0, all = 0; Object.values(bootDL).forEach(d => { got += d.got; all += d.all; });
  if (!all) return;
  const pct = Math.min(99, Math.floor(got / all * 100)) + '%';
  if (bm && bt && !bt.classList.contains('off')) bootDLFrac = Math.max(bootDLFrac, got / all);
  else if (statusEl.classList.contains('loading')){ const s = statusEl.querySelector('span'); if (s) s.textContent = '整理標本中… ' + pct; }
}
function fetchBuffer(url, signal){
  return fetch(url, signal ? { signal } : undefined).then(res => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const all = +res.headers.get('content-length'), bt = document.getElementById('boot');
    const watching = (bt && !bt.classList.contains('off')) || statusEl.classList.contains('loading');
    if (!all || !res.body || !res.body.getReader || !watching) return res.arrayBuffer();
    const rd = res.body.getReader(), chunks = [], d = bootDL[url] = { got:0, all };
    const pump = () => rd.read().then(({ done, value }) => {
      if (done){
        delete bootDL[url]; bootProgress();
        const out = new Uint8Array(d.got); let o = 0; chunks.forEach(c => { out.set(c, o); o += c.length; });
        return out.buffer;
      }
      chunks.push(value); d.got += value.length; bootProgress();
      return pump();
    });
    return pump();
  });
}
function ensureBrotli(){
  if (!window.skelioBrotli){
    window.skelioBrotli = import(new URL('lib/brotli/brotli_dec_wasm.js', location.href).href)
      .then(mod => mod.default().then(() => mod.decompress));
  }
  return window.skelioBrotli;
}
// 個別換過的模型：網址多加一段版本，只有這幾隻要重新下載（離線快取是照網址存的）
const MODEL_V = { '台灣長臂金龜.glb':'t2', '台灣深山鍬形蟲.glb':'t2' };
function loadPlain(file){
  return fetchBuffer(MODEL_BASE + encodeURIComponent(file) + '?v=4' + (MODEL_V[file] || '')).then(b => parseBuffer(b, file));
}
function loadLod(file){
  return fetchBuffer(MODEL_BASE + encodeURIComponent(file.replace(/\.glb$/i, '.lod.glb')) + '?v=6').then(b => parseBuffer(b, file));
}
function loadBrotli(file, signal){
  return Promise.all([fetchBuffer(MODEL_BASE + encodeURIComponent(file) + '.br?v=6', signal), ensureBrotli()])
    .then(([buf, decompress]) => {
      const out = decompress(new Uint8Array(buf));
      return parseBuffer(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength), file);
    });
}
function loadGzip(file){
  if (typeof DecompressionStream !== 'function') return Promise.reject(new Error('沒有 gzip'));
  return fetch(MODEL_BASE + encodeURIComponent(file) + '.gz?v=4').then(res => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }).then(b => parseBuffer(b, file));
}
// 手機或省流量模式：先載「原名.m.glb」手機版（面數約三分之一：一般模型約 900 KB → 370 KB，大模型 2.6 MB → 1.3 MB）
// 像素模式在手機上只有一百多顆像素寬，看不出差別。沒有手機版或載入失敗，就照原本的方式載
const LEAN_MODELS = matchMedia('(pointer:coarse)').matches || !!(navigator.connection && navigator.connection.saveData);
function loadLite(file){
  return fetchBuffer(MODEL_BASE + encodeURIComponent(file.replace(/\.glb$/i, '.m.glb')) + '?v=2' + (MODEL_V[file] || '')).then(b => parseBuffer(b, file));
}
// 低面數版（約 9 千面，燈誘這種同時很多隻在畫面上的地方用）：models/名字.lo.glb，沒有就退回一般版本
function loadLow(spec){
  return fetchBuffer(MODEL_BASE + encodeURIComponent(spec.model.replace(/\.glb$/i, '.lo.glb')) + '?v=1' + (MODEL_V[spec.model] || '')).then(b => parseBuffer(b, spec.model)).catch(() => loadModel(spec).then(e => e.group));
}
// 預先下載：開網頁 25 秒後、網路不錯又沒開省流量時，在背景把收藏過的手機版模型抓一份（存進離線快取），之後切換標本不用等
setTimeout(() => {
  const c = navigator.connection;
  if (!LEAN_MODELS || !('serviceWorker' in navigator) || (c && (c.saveData || /2g/.test(c.effectiveType || '')))) return;
  const list = specimens.filter((sp, i) => sp.model && owned(i) && i !== active).slice(0, 6);
  let k = 0;
  const next = () => { if (k >= list.length || document.hidden) return; const f = list[k++].model;
    fetch(MODEL_BASE + encodeURIComponent(f.replace(/\.glb$/i, '.m.glb')) + '?v=2' + (MODEL_V[f] || ''), { priority:'low' }).catch(() => {}).then(() => setTimeout(next, 1500)); };
  (window.requestIdleCallback || (f => setTimeout(f, 200)))(next);
}, 25000);
function loadModel(spec){
  if (LEAN_MODELS) return loadLite(spec.model).then(group => ({ group, quality:packedModel[spec.model] ? 'low' : 'native' })).catch(() => loadFull(spec));
  return loadFull(spec);
}
// 大模型先載輕量版（約 2.6 MB），其他直接載原檔
function loadFull(spec){
  const file = spec.model;
  if (!packedModel[file]) return loadPlain(file).then(group => ({ group, quality:'native' }));
  return loadLod(file).then(group => ({ group, quality:'low' }))
    .catch(() => loadBrotli(file).then(group => ({ group, quality:'high' })))
    .catch(() => loadGzip(file).then(group => ({ group, quality:'high' })))
    .catch(() => loadPlain(file).then(group => ({ group, quality:'high' })));
}

function dispose(root){
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.userData && o.userData.shinyMat) [].concat(o.userData.shinyMat).forEach(m => m.dispose());   // 貼圖和原材質共用，交給下面處理
    const m0 = o.userData && o.userData.realMat ? o.userData.realMat : o.material;
    const mats = m0 ? (Array.isArray(m0) ? m0 : [m0]) : [];
    mats.forEach(m => {
      if (m === shadowMat) return;
      Object.keys(m).forEach(k => { if (m[k] && m[k].isTexture) m[k].dispose(); });
      m.dispose();
    });
  });
}

/* ── 狀態 ── */
let active = -1, current = null, appear = 1, revealSpin = 0, highCtrl = null;
// 甦醒：標本出現後抖一下、轉頭、吸一口氣，之後每隔一陣子再動一次
let wakeAt = 0, wakeAmp = 0, wakeOk = false, revealGlow = 0;
const WAKE_MS = 2200;
function wakePose(t){   // t：開始後幾秒；回傳抖動、轉頭、呼吸、跳一下
  if (t < 0 || t > WAKE_MS / 1000) return null;
  const shiver = t < 0.4 ? Math.sin(t * 70) * 0.016 * (1 - t / 0.4) : 0;
  const u = Math.min(1, Math.max(0, (t - 0.35) / 1.0));
  const turn = Math.sin(Math.PI * u) * 0.16 * (u < 0.5 ? 1 : 1);
  const b = Math.min(1, Math.max(0, (t - 1.2) / 0.9));
  const breathe = Math.sin(Math.PI * b) * 0.03;
  const hop = t < 0.3 ? Math.sin(Math.PI * t / 0.3) * 0.035 : 0;
  return { shiver, turn, breathe, hop };
}
// 羽化顯現：標本先是一團光，再慢慢褪成本色
const glowEm = new THREE.Color(0xffffff);
function setRevealGlow(group, k){
  group.traverse(o => {
    if (!o.isMesh) return;
    [].concat(o.material).forEach(m => {
      if (!m || !m.emissive) return;
      if (!m.userData.em0) m.userData.em0 = m.emissive.clone();
      m.emissive.copy(m.userData.em0).lerp(glowEm, k);
    });
  });
}

/* ── 快取：同一隻不重複下載；只保留目前與相鄰兩隻 ── */
const cache = new Array(N);   // { promise, entry }
function ensure(i){
  if (!cache[i]){
    const slot = { entry:null };
    slot.promise = loadModel(specimens[i]).then(entry => { slot.entry = entry; return entry; });
    slot.promise.catch(() => { if (cache[i] === slot) cache[i] = null; });
    cache[i] = slot;
  }
  return cache[i].promise;
}
function trimCache(){
  for (let i = 0; i < N; i++){
    const d = Math.min(Math.abs(i - active), N - Math.abs(i - active));
    if (d > 2 && cache[i] && cache[i].entry){
      if (cache[i].entry.group.parent) scene.remove(cache[i].entry.group);
      dispose(cache[i].entry.group);
      cache[i] = null;
    }
  }
}

/* ── 鏡頭（環繞拖曳 + 慣性 + 縮放） ── */
const view = { theta:0.6, phi:1.12, radius:7.6, targetY:0.6, vTheta:0, vPhi:0, zoom:1 };
const target = new THREE.Vector3();
// 每一幀都讀 innerWidth 會逼瀏覽器先重排版面（UI 剛改過字的時候特別慢），改成視窗大小變了才更新
let vpWide = false, vpW = innerWidth, vpH = innerHeight;
const vpUpd = () => { vpW = innerWidth; vpH = innerHeight; vpWide = vpW >= 1200 && vpW / vpH > 1.3; };
vpUpd(); addEventListener('resize', vpUpd, { passive:true });
// 小遊戲每一幀都要知道上下 UI 佔多少：量 DOM 會逼瀏覽器重排版面，量一次用 0.3 秒（版面突然變的時候 snap 會立刻重量）
const insetMemo = fn => { let v = null, t = 0, w = 0, h = 0;
  return snap => { const n = performance.now(); if (!v || snap || n - t > 300 || w !== vpW || h !== vpH){ v = fn(); t = n; w = vpW; h = vpH; } return v; }; };
function updateCamera(){
  // 寬螢幕電腦：畫面空間多，鏡頭稍微推近一點，標本大一些
  const wide = vpWide ? 0.93 : 1;
  const r = view.radius * view.zoom * wide;
  target.set(0, view.targetY, 0);
  camera.position.set(
    r * Math.sin(view.phi) * Math.sin(view.theta),
    target.y + r * Math.cos(view.phi),
    r * Math.sin(view.phi) * Math.cos(view.theta)
  );
  camera.lookAt(target);
}
// 手機直式：如果標本比畫面寬，把鏡頭拉遠到放得下（左右各留一點邊）
// 手機直式：把標本放進「上方工具列」和「下方資訊」之間的空白，盡量放大
const PHONE_CY = 0.58;   // 標本在「上方工具列～下方資訊」之間的位置（0 = 最上、1 = 最下）；再往下（0.64）小手機上展台底部會壓到下方文字
function fitPhone(){
  if (!(camera.aspect < 0.9 && window.innerWidth < 600)) return;
  const w = window.innerWidth, h = window.innerHeight;
  const topEl = document.querySelector('.ui .top'), infoBox = document.getElementById('info');
  const a0 = (topEl ? topEl.getBoundingClientRect().bottom : 90) + 44;   // 多留 44px：展台上的椰子樹比標本高，不留的話樹梢會蓋到上方的圖鑑數字
  const a1 = Math.max(a0 + 180, (infoBox ? infoBox.getBoundingClientRect().top : h * 0.55) - 10);
  camera.setViewOffset(w, h, 0, h / 2 - (a0 + (a1 - a0) * PHONE_CY), w, h);
  camera.updateProjectionMatrix();
  if (!current || !current.userData.dims) return;
  const d = current.userData.dims, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const ext = Math.max(d.x, d.z) * 0.5 * 1.16;
  const needW = ext / (t * camera.aspect), needH = Math.max(ext * 0.62, d.y * 0.55) / (t * (a1 - a0) / h);
  view.radius = Math.max(8, needW, needH);
}
function resize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  const portrait = camera.aspect < 0.9;
  // 直式螢幕把鏡頭拉遠一點，並把模型往上移，避開下方文字與卡片
  // 直式：鏡頭拉近、展台往下一點，接住畫面中下段（原本 15.5 / 0.2 太遠太高，中間顯得空）
  // 手機維持原本的距離（再近會壓到下方文字）；較寬的直式畫面才拉近
  const phone = portrait && w < 600;
  // 橫式原本 7.6，寬螢幕上木片會壓到左下文字；接近正方形的畫面再拉遠一些
  view.radius = phone ? 15.5 : portrait ? 13.4 : 9.2 * Math.max(1, 1.3 / camera.aspect);
  // 橫式但右邊的開箱按鈕和標本櫃伸到畫面中間（小視窗、手機橫拿）：標本改放在左邊空出來的地方
  let offX = 0;
  const navEl = !portrait && document.querySelector('.ui .nav');
  if (navEl){
    const left = navEl.getBoundingClientRect().left;
    if (left > 0 && left < w * 0.62){
      offX = w / 2 - left / 2;                                  // 畫面中心移到「左邊空白」的中間
      view.radius = 9.2 * Math.max(1, 1.3 / (camera.aspect * left / w));   // 依空白的寬度決定鏡頭距離
    }
  }
  // 手機橫拿（矮螢幕）：標本放在「上方工具列」和「左下資料」之間的空白正中間，不要被資料蓋住
  let offY = phone ? h * 0.2 : portrait ? h * 0.17 : 0;
  // 直式大螢幕（iPad）：標本放在「上方工具列」和「下方按鈕區」之間的正中間，畫面中段不要空一大塊
  if (portrait && !phone){
    const topEl = document.querySelector('.ui .top'), botEl = document.querySelector('.ui .bottom');
    const a0 = (topEl ? topEl.getBoundingClientRect().bottom : 90) + 40, a1 = botEl ? botEl.getBoundingClientRect().top : h * 0.8;
    if (a1 - a0 > 200){ offY = h / 2 - (a0 + a1) / 2; view.radius = 13.4 * Math.min(1, Math.max(0.86, 0.95 * 0.62 / camera.aspect * 0.85)); }
  }
  if (!portrait && h < 520){
    const topEl = document.querySelector('.ui .top'), infoBox = document.getElementById('info');
    const a0 = topEl ? topEl.getBoundingClientRect().bottom : 60, a1 = infoBox ? infoBox.getBoundingClientRect().top : h * 0.62;
    if (a1 - a0 > 80){ offY = h / 2 - (a0 + a1) / 2 - 8; view.radius *= Math.max(1, 0.62 * h / (a1 - a0)); }
  }
  camera.setViewOffset(w, h, offX, offY, w, h);
  camera.updateProjectionMatrix();
  fitPhone();
}
window.addEventListener('resize', resize);

resize();

let dragging = false, lastX = 0, lastY = 0, lastInput = 0;
const hintEl = document.getElementById('hint');
let hinted = false;
try { hinted = localStorage.getItem('skelio.hinted') === '1'; } catch (e){}
if (hinted) hintEl.classList.add('off');
else {
  try { localStorage.setItem('skelio.hinted', '1'); } catch (e){}
  // 手機沒有鍵盤：提示改成手勢，並顯示出來（原本手機上整條隱藏）
  if (matchMedia('(pointer:coarse)').matches || innerWidth <= 760){ hintEl.textContent = '拖曳旋轉 · 點兩下推近 · 名稱那裡左右滑換標本'; hintEl.classList.add('touch'); }
  setTimeout(() => hintEl.classList.add('off'), 12000);
  // 第一次來：展台自己轉一下，讓人知道可以轉
  const demo = () => { if (performance.now() - lastInput > 2500 && !document.body.classList.contains('modal-open')) view.vTheta = 0.085; };
  setTimeout(demo, 4200); setTimeout(() => { if (performance.now() - lastInput > 4000) view.vTheta = -0.085; }, 6400);
}
function touched(){
  lastInput = performance.now();
  if (typeof partFocus !== 'undefined' && partFocus) partFocus = null;
  hintEl.classList.add('off');
}
const clampPhi = p => Math.min(1.5, Math.max(0.35, p));
// 兩指縮放（手機）：記住每根手指，兩根手指時用距離變化來推近拉遠，這時不旋轉
const fingers = new Map(); let pinch = null, pinchUsed = 0;
function fingerGap(){ const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
function dropFinger(e){ fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; if (!fingers.size) setTimeout(() => { pinchUsed = 0; }, 0); }
// 手指放在 3D 畫面或標本身上的部位圓點都算（圓點不在畫布裡，所以在整個視窗上聽）
addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !e.target.closest || !e.target.closest('#stage, #parts')) return;
  fingers.set(e.pointerId, { x:e.clientX, y:e.clientY });
  if (fingers.size === 2){ pinch = { d:fingerGap(), z:view.zoom }; pinchUsed = 1; partFocus = null; dragging = false; }
}, true);
addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, { x:e.clientX, y:e.clientY });
  if (pinch && fingers.size >= 2){ view.zoom = Math.min(1.6, Math.max(0.45, pinch.z * pinch.d / fingerGap())); view.vTheta = view.vPhi = 0; touched(); }
}, true);
addEventListener('pointerup', dropFinger, true);
addEventListener('pointercancel', dropFinger, true);
stage.addEventListener('pointerdown', e => {
  if (pinchUsed) return;
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  view.vTheta = view.vPhi = 0;
  stage.classList.add('dragging');
  stage.setPointerCapture(e.pointerId);
  touched();
});
stage.addEventListener('pointermove', e => {
  if (!dragging || pinchUsed) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  view.vTheta = -dx * 0.006;
  view.vPhi = -dy * 0.004;
  view.theta += view.vTheta;
  view.phi = clampPhi(view.phi + view.vPhi);
  touched();
});
function endDrag(){ dragging = false; stage.classList.remove('dragging'); }
/* 點到孢子菇就採收（拖曳不算） */
let shroomOn = false, shroomBorn = 0, shroomGold = false, shroomNext = performance.now() + 20000, downX = 0, downY = 0;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); ray.layers.enable(1);
function overShroom(e){
  if (!shroomOn) return false;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObject(shroomHit).length > 0;
}
function shroomsToday(){ if (save.shroomDay !== dayStr(0)){ save.shroomDay = dayStr(0); save.shroomN = 0; } return save.shroomN; }
function spawnShroom(now){
  if (shroomsToday() >= SHROOM_DAILY){ shroomNext = now + 600000; return; }
  // 長在面向鏡頭那一側的木片邊緣，不會被標本擋住
  const a = view.theta + (Math.random() - 0.5) * 1.6, r = 1.3 + Math.random() * 0.2;
  shroom.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
  shroomGold = Math.random() < SHROOM_GOLD_RATE;
  buildShroom(shroomGold);
  shroomHalo.material.color.copy(lin(shroomGold ? 0xf2c94c : 0x9be15d));
  shroomOn = true; shroomBorn = now; shroom.visible = true;
  tone(1320, 0, 0.08, 'sine', 0.04); tone(1760, 0.07, 0.12, 'sine', 0.035);
  // 只在看得到展台的時候提示（開著視窗、飼育室、開箱、猜剪影時先不說，下次長出來再提示）
  const homeQuiet = !pulling && !quiz && !document.body.matches('.modal-open, .room-on, .sumo-on, .cab-on, .quizzing') && !gachaEl.classList.contains('on');
  if (homeQuiet && !save.shrooms && !save.shroomHinted){ save.shroomHinted = 1; persist(); toast('展台上長出了孢子菇，點它就能採收！', 3000); }
}
function despawnShroom(now){
  shroomOn = false;
  shroom.visible = false;
  stage.classList.remove('pick');
  shroomNext = now + (SHROOM_EVERY[0] + Math.random() * (SHROOM_EVERY[1] - SHROOM_EVERY[0])) * 1000;
}
function pickShroom(){
  shroomsToday();
  save.shroomN++;
  save.shrooms = (save.shrooms || 0) + 1;
  persist();
  const amt = shroomGold ? SHROOM_GOLD : SHROOM_MIN + Math.floor(Math.random() * (SHROOM_MAX - SHROOM_MIN + 1));
  fx.burst = Math.max(fx.burst, 0.6);
  sfx.up();
  toast((shroomGold ? '金色孢子菇！' : '採到孢子菇') + ' +' + amt + ' 孢子' + (save.shroomN >= SHROOM_DAILY ? '（今天的菇都採完了）' : ''), 2400);
  const sv = shroom.getWorldPosition(new THREE.Vector3()).project(camera), cr = renderer.domElement.getBoundingClientRect();
  addSpores(amt, { x:cr.left + (sv.x + 1) / 2 * cr.width, y:cr.top + (1 - sv.y) / 2 * cr.height });
  despawnShroom(performance.now());
  setTimeout(checkAch, 800);
}
stage.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
stage.addEventListener('pointerup', e => {
  if (pinchUsed || Math.hypot(e.clientX - downX, e.clientY - downY) >= 8) return;   // 剛剛是兩指縮放，不算點擊
  if (overShroom(e)) pickShroom(); else petBeetle(e);
});
/* ── 點一下展台上的標本：牠會跳一下、轉頭、抖一抖；連點會被惹毛 ── */
const PET_LINES = {
  stag:['（張開大顎）', '（大顎夾了兩下）', '（往後退一步）'],
  rhino:['（把角抬起來）', '（用角頂了一下）', '（發出嘶嘶聲）'],
  longhorn:['（揮了揮觸角）', '（觸角抖個不停）', '（爬了兩步）'],
  any:['（腳動了一下）', '（轉頭看你）', '（抖了抖身體）']
};
// ── 首頁標本的待命行為：一段一段輪流做（休息、原地轉身、抬頭感覺、挪腳、走兩步）；被點時插入對應的反應
//    動作都小而慢：甲蟲平常大部分時間不動，只有觸角和腳偶爾調整
const PET_ACT = { '（張開大顎）':'jawOpen', '（大顎夾了兩下）':'jawClap', '（往後退一步）':'back', '（把角抬起來）':'hornUp', '（用角頂了一下）':'butt',
  '（發出嘶嘶聲）':'hiss', '（揮了揮觸角）':'antWave', '（觸角抖個不停）':'antTrem', '（爬了兩步）':'walk', '（腳動了一下）':'leg', '（轉頭看你）':'look', '（抖了抖身體）':'shake' };
const homeAct = { q:[], cur:null, yaw:0, off:0, pitch:0, crouch:0, roll:0 };
const ACT_DBG = /[?&]actdbg/.test(location.search); if (ACT_DBG) window.__actLog = [];
const actLog = m => { if (ACT_DBG) window.__actLog.push([Math.round(performance.now()), m]); };
// 玩家看到標本後第 4 秒開始做第一個身體動作（之前會先休息、只動觸角，常常要等 4～12 秒才動，前搖太久）
//   homeT4：開始動作的時間點（ms）；標本出現時設定，開場畫面還蓋著的話，等開場收起才開始算
let homeT4 = 0;
const HOME_FIRST_MS = 4000;
function homeActFirst(){
  const r = Math.random();
  if (r < 0.45){ const to = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.3); return { n:'turn', d:1.5 + Math.abs(to), to }; }
  if (r < 0.75) return { n:'walk', d:1.1 + Math.random() * 0.4, dir:1 };
  return { n:'leg', d:0.8 };
}
function homeActReset(){ homeAct.q = [{ n:'rest', d:60, lead:1.4 }, { n:'sense', d:1.4, toT4:true }, homeActFirst(), { n:'rest', d:1.5 + Math.random() * 1.5 }]; homeAct.cur = null; homeAct.yaw = 0; homeAct.off = 0; homeAct.pitch = 0; homeAct.crouch = 0; homeAct.roll = 0; }
function homeActPick(){
  const r = Math.random(), A = homeAct;
  if (Math.abs(A.off) > 0.12) return { n:'walk', d:1.4, dir:-Math.sign(A.off) };       // 走遠了就走回來
  if (r < 0.4) return { n:'rest', d:3 + Math.random() * 4 };   // 甲蟲不會舉腳抓癢，所以沒有理觸角這個動作
  if (r < 0.62){ let to = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.45); if (Math.abs(A.yaw + to) > 0.8) to = -to; return { n:'turn', d:1.6 + Math.abs(to), to }; }
  if (r < 0.78) return { n:'sense', d:2 + Math.random() * 1.6 };
  if (r < 0.9) return { n:'walk', d:1.1 + Math.random() * 0.6, dir:Math.random() < 0.65 ? 1 : -1 };
  return { n:'leg', d:0.7 };
}
function homeActPet(line, angry, look){
  const n = angry ? 'threat' : PET_ACT[line] || 'leg';
  const a = { n, d:{ threat:2.6, jawOpen:1.8, jawClap:1.4, back:1.1, hornUp:1.8, butt:1.2, hiss:1.6, antWave:1.8, antTrem:1.6, walk:1.4, leg:0.8, look:1.6, shake:0.7 }[n] || 1.2, look, dir:1 };
  homeAct.q = [{ n:'startle', d:0.35 }, a, { n:'sense', d:1.6 }]; homeAct.cur = null;
}
// 每格：回傳給 rig.drive 的參數，並更新身體的轉向／位移／仰角
function homeActStep(dt, T, rig){
  const A = homeAct, c = { idle:true, antYaw:0.15, antLift:0.1 };
  if (!A.cur || A.cur.t >= A.cur.d){ A.cur = A.q.shift() || homeActPick(); A.cur.t = 0; actLog('act ' + A.cur.n + ' ' + A.cur.d.toFixed(1));
    if (rig.legs.length < 4 && /^(walk|back|turn)$/.test(A.cur.n) && Math.abs(A.off) < 0.01) A.cur.n = A.cur.n === 'turn' ? 'rest' : 'sense';   // 腳收在身體下面、偵測不到幾隻腳的模型（像吉丁蟲）：不走路不轉身，免得看起來像在滑
 if (A.cur.n === 'look' && A.cur.look != null) A.cur.to = Math.max(-1.1, Math.min(1.1, A.cur.look - A.yaw)); }
  if (A.cur.lead != null && performance.now() >= homeT4 - A.cur.lead * 1000) A.cur.t = A.cur.d = Math.max(A.cur.t, 1e-3);
  if (A.cur.toT4){ A.cur.toT4 = false; A.cur.endAt = homeT4; A.cur.d = Math.max(0.3, Math.min(2.5, (homeT4 - performance.now()) / 1000)); }
  if (A.cur.endAt && performance.now() >= A.cur.endAt){ A.cur.endAt = 0; A.cur.d = Math.max(A.cur.t, 1e-3); }   // 用真實時間對準第 4 秒（手機卡頓時也不會拖到）
  const s = A.cur; s.t += dt; const u = Math.min(1, s.t / s.d), env = Math.sin(Math.PI * u), ease = u * u * (3 - 2 * u);
  let pitch = 0, crouch = 0, roll = 0;
  const turnTo = to => { const want = s.y0 == null ? (s.y0 = A.yaw) : s.y0; const tgt = want + to * ease, w = (tgt - A.yaw) / Math.max(dt, 1e-3); A.yaw = tgt; c.w = w; };
  switch (s.n){
    case 'rest': c.antYaw = 0.1; break;
    case 'turn': turnTo(s.to); c.antYaw = 0.3; break;
    case 'sense': { const k = Math.min(1, Math.min(s.t, s.d - s.t) / 0.5); pitch = 0.05 * k; c.antLift = 0.9 * k; c.antYaw = 0.5 * k; c.antTrem = 0.25 * k; c.antSweep = 0.25 * k; c.idle = false; break; }
    case 'walk': { const v = s.dir * 0.32 * rig.bodyLen * Math.min(1, s.t / 0.25, (s.d - s.t) / 0.25); c.v = v; A.off += v / rig.bodyLen * dt; c.antYaw = 0.35; c.antLift = 0.3; break; }
    case 'back': { const v = -0.38 * rig.bodyLen * Math.min(1, s.t / 0.15, (s.d - s.t) / 0.3); c.v = v; A.off += v / rig.bodyLen * dt; c.antYaw = -0.2; c.antLift = 0.2; crouch = 0.3; break; }
    case 'leg': c.twitch = u; c.twitchLeg = s.leg != null ? s.leg : (s.leg = Math.floor(Math.random() * 6)); break;
    case 'startle': crouch = Math.sin(Math.PI * Math.min(1, u * 1.6)); c.antYaw = -0.5 * env; c.antLift = -0.6 * env; c.idle = false; break;
    case 'look': turnTo(s.to || 0); c.antYaw = 0.6; c.antLift = 0.6; c.antSweep = 0.3; break;
    case 'jawOpen': { const k = Math.min(1, s.t / 0.25, (s.d - s.t) / 0.35); c.jaw = k; c.frontUp = 0.25 * k; pitch = 0.06 * k; c.antLift = 0.6; c.idle = false; break; }
    case 'jawClap': c.jaw = Math.max(0, Math.sin(s.t * Math.PI * 2 / 0.6)) * (u < 0.86 ? 1 : 0); pitch = 0.04 * env; c.antLift = 0.5; c.idle = false; break;
    case 'hornUp': { const k = Math.min(1, s.t / 0.35, (s.d - s.t) / 0.4); c.frontUp = 0.6 * k; pitch = 0.16 * k; c.brace = 0.5 * k; c.idle = false; break; }
    case 'butt': { const ph = s.t / s.d; pitch = ph < 0.3 ? -0.05 * Math.sin(Math.PI * ph / 0.3) : 0.14 * Math.sin(Math.PI * (ph - 0.3) / 0.7); c.v = ph > 0.25 && ph < 0.45 ? 0.5 * rig.bodyLen : 0; A.off += (c.v || 0) / rig.bodyLen * dt; c.brace = 1; c.idle = false; break; }
    case 'hiss': pitch = 0.015 * Math.sin(T * 38) * env; crouch = 0.4 * env; c.brace = env; c.antYaw = -0.3; c.idle = false; break;
    case 'antWave': c.antSweep = env * 1.2; c.antLift = 0.6 * env; c.idle = false; break;
    case 'antTrem': c.antTrem = env * 1.4; c.antLift = 0.4; c.antYaw = 0.4; c.idle = false; break;
    case 'shake': roll = 0.03 * Math.sin(s.t * 46) * env; c.idle = false; break;
    case 'threat': { const k = Math.min(1, s.t / 0.3, (s.d - s.t) / 0.5); c.frontUp = 0.9 * k; pitch = 0.22 * k; c.jaw = k * (s.t > 1.1 && s.t < 1.9 ? 0.55 + 0.45 * Math.cos((s.t - 1.1) * 14) : 1); c.brace = k; c.antLift = 0.9 * k; c.antYaw = 0.7 * k; c.antTrem = 0.4 * k; c.idle = false; break; }
  }
  const f = 1 - Math.exp(-dt * 7);   // 身體姿勢慢慢過去，不會瞬間跳
  A.pitch += (pitch - A.pitch) * f; A.crouch += (crouch - A.crouch) * f; A.roll = roll;
  if (A.crouch > 0.02) c.crouch = (c.crouch || 0) + A.crouch;
  return c;
}
const _haQ = new THREE.Quaternion(), _haQ2 = new THREE.Quaternion(), _haAx = new THREE.Vector3(), _haY = new THREE.Vector3(0, 1, 0), _haF = new THREE.Vector3();
function homeActPose(sp, rig, e, revealSpin){
  const A = homeAct, f = _haF.copy(rig.fwd);
  _haAx.crossVectors(f, _haY).normalize();
  _haQ.setFromAxisAngle(_haY, (revealSpin ? (1 - e) * Math.PI * 4 : 0) + A.yaw);
  _haQ2.setFromAxisAngle(_haAx, A.pitch); _haQ.multiply(_haQ2);
  _haQ2.setFromAxisAngle(f, A.roll + rig.roll); _haQ.multiply(_haQ2);
  sp.quaternion.copy(_haQ);
  f.applyAxisAngle(_haY, A.yaw).multiplyScalar(A.off * rig.bodyLen);
  sp.position.set(f.x, (revealSpin ? -0.5 * (1 - e) : 0) + Math.sin(Math.max(0, A.pitch)) * rig.halfLen * 0.45 - A.crouch * rig.bodyLen * 0.012 + rig.bob, f.z);
  sp.scale.set(1, 1, 1);
}
let petTimes = []; const _petC = new THREE.Vector3();
function petBeetle(e){
  if (!current || !wakeOk || quiz || pulling || appear < 1) return;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  // 壓縮過的模型不能直接射線檢測，改用擺好後的尺寸當成一顆橢圓來判定
  const d = current.userData.dims; if (!d) return;
  const c = _petC.set(current.position.x, current.position.y + (current.userData.height || d.y) / 2, current.position.z);
  if (ray.ray.distanceToPoint(c) > Math.max(d.x, d.z) * 0.42) return;
  const now = performance.now();
  petTimes = petTimes.filter(t => now - t < 3000).concat([now]);
  const angry = petTimes.length >= 5;
  wakeAt = now; wakeAmp = angry ? 1.6 : 1;
  if (angry){ fx.burst = Math.max(fx.burst, 0.6); petTimes = []; }
  const spec = specimens[active], info = breedInfo(spec), grp = info.group || (/鍬/.test(spec.name || '') ? 'stag' : /天牛/.test(spec.name || '') ? 'longhorn' : 'any');
  const pool = (PET_LINES[grp] || []).concat(PET_LINES.any), line = angry ? '（被你惹毛了！）' : pool[Math.floor(Math.random() * pool.length)];
  petVoice(line, angry, grp);
  if (navigator.vibrate) try { navigator.vibrate(angry ? 25 : 8); } catch (err){}
  let lookYaw = null;   // 「轉頭看你」：算出要多轉幾度才會面向鏡頭
  if (current.userData.rig){ const q = current.getWorldQuaternion(new THREE.Quaternion()), f = current.userData.rig.fwd.clone().applyQuaternion(q), cp = camera.position;
    lookYaw = Math.atan2(-(cp.z - current.position.z), cp.x - current.position.x) - Math.atan2(-f.z, f.x); lookYaw = ((lookYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; }
  homeActPet(line, angry, lookYaw);
  const p = document.createElement('div');
  p.className = 'tap-pop' + (angry ? ' angry' : ''); p.textContent = line;
  p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px';
  document.body.appendChild(p);
  setTimeout(() => p.remove(), 1300);
}
stage.addEventListener('pointermove', e => { if (!dragging) stage.classList.toggle('pick', overShroom(e)); });
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
stage.addEventListener('wheel', e => {
  e.preventDefault();
  view.zoom = Math.min(1.6, Math.max(0.45, view.zoom * (1 + Math.sign(e.deltaY) * 0.08)));
  touched();
}, { passive:false });

/* ── 介面 ── */
const $ = id => document.getElementById(id);
const infoEl = $('info'), cardsEl = $('cards'), detailBtn = $('detail'), shareBtn = $('share');
/* ── 標本櫃：平常只是一個小木櫃圖示，點開才是一大塊標本櫃（點標本會關上、讓你看 3D）── */
const trayEl = $('tray'), cabBtn = $('cabBtn'), cabScrim = document.createElement('div');
cabScrim.className = 'cab-scrim';
document.body.append(cabScrim, trayEl);   // 放到 .ui 外面，才能蓋滿整個畫面
let cabOpen = false, cabBack = null;
// 標本櫃最後一排沒放滿時，補上空的木格（看起來是還沒放標本的格子，不會空一大塊）
function fillCab(){
  cardsEl.querySelectorAll('.c-empty').forEach(e => e.remove());
  if (!cabOpen) return;
  const cols = getComputedStyle(cardsEl).gridTemplateColumns.split(' ').filter(Boolean).length;
  const n = cols > 1 ? (cols - N % cols) % cols : 0;
  for (let k = 0; k < n; k++){ const e = document.createElement('i'); e.className = 'c-empty'; e.setAttribute('aria-hidden', 'true'); cardsEl.appendChild(e); }
}
window.addEventListener('resize', () => requestAnimationFrame(fillCab));
function setCab(on){
  if (on === cabOpen) return;
  cabOpen = on;
  trayEl.classList.toggle('open', on); cabScrim.classList.toggle('on', on);
  document.body.classList.toggle('cab-on', on);
  cabBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
  if (on){
    requestAnimationFrame(fillCab);
    cabBack = document.activeElement;
    requestAnimationFrame(() => { const c = cardsEl.children[active]; if (c){ c.scrollIntoView({ block:'nearest' }); c.focus({ preventScroll:true }); } });
  } else if (cabBack && cabBack.focus){ cabBack.focus({ preventScroll:true }); cabBack = null; }
}
cabBtn.addEventListener('click', () => { sfx.tap(); setCab(true); });
$('cabClose').addEventListener('click', () => { sfx.tap(); setCab(false); });
cabScrim.addEventListener('click', () => setCab(false));
function fill(el, text){
  el.textContent = text || '';
  el.style.display = text ? '' : 'none';
}
const toastQueue = [];
let toasting = false;
// 讀螢幕軟體：畫面上一閃而過的數字（孢子進帳、飼育室的 +孢子）另外唸出來
let sayT = 0;
function srSay(text){
  const el = document.getElementById('srSay'); if (!el) return;
  clearTimeout(sayT); el.textContent = '';
  sayT = setTimeout(() => { el.textContent = text; }, 60);
}
// 可以安裝成 App 的瀏覽器：設定選單多一顆「加到主畫面」
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; const b = document.getElementById('installBtn'); if (b) b.hidden = false; });
addEventListener('appinstalled', () => { installEvt = null; const b = document.getElementById('installBtn'); if (b) b.hidden = true; toast('已加到主畫面'); });
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#installBtn') || !installEvt) return; installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; e.target.closest('#installBtn').hidden = true; }); });
// 網路斷線／恢復：提醒一下，模型可能載不出來
addEventListener('offline', () => toast('目前離線：看過的標本還能看，新的模型要等網路恢復', 3600));
addEventListener('online', () => toast('網路恢復了', 1800));
function toast(text, ms){
  toastQueue.push([text, ms || 2400]);
  if (!toasting) nextToast();
}
function nextToast(){
  const el = $('toast'), t = toastQueue.shift();
  if (!t){ toasting = false; return; }
  toasting = true;
  hintEl.classList.add('off');
  // 手機上工具列會換行變兩排：提示放在工具列下面，不要蓋住按鈕
  const topBar = document.querySelector('.ui .top');
  el.style.top = (innerWidth <= 520 && topBar && !document.body.classList.contains('modal-open') && !document.body.classList.contains('sumo-on')) ? Math.round(topBar.getBoundingClientRect().bottom + 10) + 'px' : '';
  // 相撲頁：放在道場列／對戰資訊下面，不要蓋住
  if (document.body.classList.contains('nest-on')){
    el.style.top = Math.round($('nsTopBar').getBoundingClientRect().bottom + 10) + 'px';
  } else if (document.body.classList.contains('lt-on')){
    let y = $('ltTopBar').getBoundingClientRect().bottom;
    if ($('ltHud').offsetParent !== null) y = Math.max(y, $('ltHud').getBoundingClientRect().bottom);
    el.style.top = Math.round(y + 10) + 'px';
  } else if (document.body.classList.contains('pin-on')){
    let y = $('pnTopBar').getBoundingClientRect().bottom;
    if ($('pnHud').offsetParent !== null) y = Math.max(y, $('pnHud').getBoundingClientRect().bottom);
    el.style.top = Math.round(y + 10) + 'px';
  } else if (document.body.classList.contains('sumo-on')){
    let y = $('smTopBar').getBoundingClientRect().bottom;
    ['smLadder', 'smHud'].forEach(id => { const e = $(id); if (e.offsetParent !== null) y = Math.max(y, e.getBoundingClientRect().bottom); });
    el.style.top = Math.round(y + 12) + 'px';
  }
  // 有指定 top 時把 bottom 釘成 auto：不然中途打開視窗（.modal-open 會設 bottom）時，提示會被上下拉長成一大條
  el.style.bottom = el.style.top ? 'auto' : '';
  el.textContent = t[0];
  el.classList.add('on');
  setTimeout(() => { el.classList.remove('on'); setTimeout(nextToast, 350); }, t[1]);
}

/* 首頁的標本便利貼可以拖到喜歡的位置：記在這台裝置上，點兩下回到原位；不會被拖出畫面 */
{
  const el = $('label'), KEY = 'skelio.labelPos';
  let pos = { x:0, y:0 };
  try { pos = Object.assign(pos, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e){}
  const apply = () => { el.style.setProperty('--lx', pos.x + 'px'); el.style.setProperty('--ly', pos.y + 'px'); };
  // 視窗變小時把便利貼推回畫面裡
  const clamp = () => {
    if (el.offsetParent === null) return;
    const r = el.getBoundingClientRect(), m = 6;
    let dx = 0, dy = 0;
    if (r.left < m) dx = m - r.left; else if (r.right > innerWidth - m) dx = innerWidth - m - r.right;
    if (r.top < 60) dy = 60 - r.top; else if (r.bottom > innerHeight - m) dy = innerHeight - m - r.bottom;
    if (dx || dy){ pos.x += dx; pos.y += dy; apply(); }
  };
  apply(); requestAnimationFrame(clamp);
  let drag = null;
  el.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    e.stopPropagation(); e.preventDefault();
    drag = { id:e.pointerId, sx:e.clientX, sy:e.clientY, ox:pos.x, oy:pos.y, moved:false };
    el.classList.add('dragging'); try { el.setPointerCapture(e.pointerId); } catch (err){}
  });
  el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    pos.x = drag.ox + e.clientX - drag.sx; pos.y = drag.oy + e.clientY - drag.sy;
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4) drag.moved = true;
    apply(); clamp();
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved; drag = null; el.classList.remove('dragging');
    if (moved){ try { localStorage.setItem(KEY, JSON.stringify(pos)); } catch (err){} sfx.tap(); }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('dblclick', () => { pos = { x:0, y:0 }; apply(); try { localStorage.removeItem(KEY); } catch (err){} sfx.tap(); });
  el.title = '拖動可以移位置，點兩下回到原位';
  // 鍵盤也能移：選到便利貼後用方向鍵移動（按住 Shift 一次移多一點），Enter 回原位
  el.tabIndex = 0; el.removeAttribute('aria-hidden'); el.setAttribute('role', 'note'); el.setAttribute('aria-label', '標本便利貼（方向鍵移動，Enter 回到原位）');
  el.addEventListener('keydown', e => {
    const st = e.shiftKey ? 40 : 10, d = { ArrowLeft:[-st, 0], ArrowRight:[st, 0], ArrowUp:[0, -st], ArrowDown:[0, st] }[e.key];
    if (d){ e.preventDefault(); e.stopPropagation(); pos.x += d[0]; pos.y += d[1]; apply(); clamp(); try { localStorage.setItem(KEY, JSON.stringify(pos)); } catch (err){} }
    else if (e.key === 'Enter'){ e.preventDefault(); pos = { x:0, y:0 }; apply(); try { localStorage.removeItem(KEY); } catch (err){} sfx.tap(); }
  });
  window.addEventListener('resize', () => requestAnimationFrame(clamp));
}
function renderLabel(i){
  const spec = specimens[i], rar = rarityOf(spec), has = owned(i), lv = level(i);
  const el = $('label');
  el.classList.toggle('locked', !has);
  el.style.setProperty('--rc', RARITY[rar].color);
  const row = (k, v) => '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>';
  const lock = '<i class="l-lock">Lv.2 解鎖</i>';
  const rowL = (k, v) => '<dt>' + k + '</dt><dd>' + (lv >= 2 ? esc(v) : lock) + '</dd>';
  const best = has && bestMm(spec);
  // 等級：五格小方塊（填滿幾格就是幾級）
  const pips = has ? '<span class="l-lv" title="標本等級 ' + lv + '/' + MAX_LV + '">' + Array.from({ length:MAX_LV }, (_, n) => '<i' + (n < lv ? ' class="on"' : '') + '></i>').join('') + '</span>' : '';
  el.innerHTML = '<div class="l-head"><span class="l-no">No.' + esc(has ? (noOf(spec) || '—') : '???') + '</span>'
    + '<span class="l-rar">' + (has ? '★'.repeat(RARITY[rar].stars) + ' ' + rar : '未發現') + '</span></div>'
    + '<div class="l-name">' + esc(has ? (spec.name || spec.code) : '？？？') + '</div>'
    + '<div class="l-latin">' + esc(has ? (spec.latin || '') : (weeklyIndex() === i ? '★ 本週主題，現在比較容易抽到' : '從開箱中獲得')) + '</div>'
    + (has ? '' : '<dl>' + row('產地', (String(spec.origin || '').split(' ')[0] || '—') + ' ···') + (parseFloat(spec.size) ? row('體長', '約 ' + Math.floor(parseFloat(spec.size) / 10) * 10 + ' 多 mm') : '') + '</dl>')
    + (has ? '<dl>'
      + (lv >= 2 && !spec.origin ? '' : rowL('產地', spec.origin))
      + (lv >= 2 && !spec.size ? '' : rowL('體長', spec.size))
      + row('持有', '×' + save.owned[keyOf(spec)] + (lv >= MAX_LV ? '　已滿級' : '　再 ' + (MAX_LV - lv) + ' 隻滿級'))
      + (best ? row('最大', best.toFixed(1) + ' mm · ' + sizeTier(spec, best) + ((save.breed.best[keyOf(spec)] || 0) >= (save.big[keyOf(spec)] || 0) ? '（飼育）' : '')) : '')
      + (save.pin && save.pin.best[keyOf(spec)] ? row('標本', '評價 ' + pinGrade(save.pin.best[keyOf(spec)]) + ' · ' + save.pin.best[keyOf(spec)] + ' 分') : '')
      + (shinyHas(i) ? row('異色', '✦ ' + SHINY_TINTS.filter((t, n) => shinyMask(i) & (1 << n)).map(t => t[0]).join('、') + '（' + shinyN(i) + '/' + SHINY_TINTS.length + '）') : '')
      + '</dl>' : '')
    + '<div class="l-foot">' + pips + '<span class="l-tip">拖動移位 · 點兩下歸位</span></div>';
}
const infoMoreBtn = $('infoMore');
function setInfoOpen(on){ infoEl.classList.toggle('open', on); infoMoreBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); requestAnimationFrame(fitPhone); }
infoMoreBtn.addEventListener('click', e => { e.stopPropagation(); setInfoOpen(!infoEl.classList.contains('open')); });
{ let y0 = null;
  infoEl.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive:true });
  infoEl.addEventListener('touchend', e => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null;
    if (dy < -28 && !infoEl.classList.contains('open')) setInfoOpen(true); else if (dy > 28 && infoEl.classList.contains('open')) setInfoOpen(false); }, { passive:true }); }

/* ── 圖鑑內容：公母怎麼分、實際多大、從哪裡來 ── */
const SEXDIFF = {
  '1000':'♂ 大顎又細又長、內側有一排細齒，可以佔到體長快一半；♀ 大顎很短，體型小很多，前胸比較圓。',
  '1601':'♂ 大顎粗長、內齒明顯，前胸寬；♀ 大顎短小，體型小一圈，翅鞘比較有光澤。',
  'HXM':'♂ 大顎長、前端分叉，內側有好幾個齒；♀ 大顎短小、身體較圓胖。',
  'JBF':'♂ 大顎粗長、內齒明顯，體型扁寬；♀ 大顎短小，體型小一圈，翅鞘比較有光澤。',
  'BNY':'♂ 頭上一支長角、前胸兩支長角；♀ 完全沒有角，翅鞘表面粗糙、沒有光澤。',
  'LLC':'♂ 觸角比較長、大顎比較發達；♀ 觸角較短，腹部比較寬。',
  '0800':'♂ 有長頭角和前胸角；♀ 沒有角，身體表面比較粗糙、帶細毛。',
  '1500':'♂ 頭上一支長角、前胸四支短角；♀ 沒有長角，只有小小的突起。兩性的翅鞘都是黃褐色。',
  '1200':'♂ 觸角比較長、大顎比較強壯；♀ 觸角較短、腹部比較寬，體型差不多大。',
  '1100':'♂ 大顎往上彎、末端分叉；♀ 大顎很短、體型小一點，一樣有彩虹般的金屬光澤。',
  'RBB':'♂ 大顎往上彎、末端分叉；♀ 大顎很短、體型小一點，一樣是藍紫色的金屬光澤。',
  'RGR':'♂ 大顎往上彎、末端分叉；♀ 大顎很短、體型小一點，一樣是紅綠色的金屬光澤。',
  'JWL':'公母外觀幾乎一樣，母的通常比較大。',
  'GRB':'公母外型很像；公的前腳跗節比較寬，上面有毛，交配時用來抱住母蟲。',
  'REX':'♂ 頭角長、往後彎；♀ 沒有長角，只有小突起。',
  'SAG':'♂ 頭角長，前胸有凹陷；♀ 頭角很短。',
  'SCP':'公的螯比較細長、腹面的櫛狀器比較大；母的身體比較寬胖。',
  'TLA':'♂ 前腳非常長、內側有鋸齒，可以比身體還長；♀ 前腳短很多，體型也比較小。',
  'TLS':'♂ 大顎長而彎、頭後方有明顯的耳狀突起；♀ 大顎很短、沒有耳狀突起，體型小一圈。'
};
// 分布：經度、緯度（一隻可以有好幾個點）
const ORIGIN_PT = { '1000':[[121,-8.6]], '1601':[[118.7,9.8]], HXM:[[101,0]], JBF:[[101,0]], BNY:[[114,1]], LLC:[[20,2],[45,18]], '0800':[[-74,-5]], '1500':[[93.5,22]], '1200':[[-53,4]],
  '1100':[[145,-17]], RBB:[[145,-17]], RGR:[[145,-17]], JWL:[[80,20],[100,15],[122,12]], REX:[[-65,5]], SAG:[[15,0]], SCP:[[-5,7]], TLA:[[121,24]], TLS:[[121,23.5]] };
// 40×18 的小世界地圖（每格 9 度，從北緯 81 度到南緯 81 度）
const WORLD = [
  '      ##### #####   ##   ##########     ',
  ' ############ ####  # ##################',
  ' ############      ## ##################',
  '      ########     #####################',
  '      ######      #######  ########## # ',
  '      #####       ######## ########  #  ',
  '       ###  #     ######## ######## #   ',
  '         ##       #######  ##  ##  #    ',
  '          ##       #######  #  ### #    ',
  '          #####     ######     #### ##  ',
  '           ####     #### #      # ####  ',
  '           ####     ###  #     #####    ',
  '           ###      ##         #####    ',
  '           ##                    #   #  ',
  '           #                         #  ',
  '                                        ',
  '         ######################         ',
  '  ####################################  '
];
function originMap(code){
  const pts = ORIGIN_PT[code]; if (!pts) return '';
  let h = '<svg class="sp-map" viewBox="0 0 120 54" aria-hidden="true">';
  WORLD.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') h += '<rect x="' + x * 3 + '" y="' + y * 3 + '" width="3" height="3"/>'; });
  pts.forEach(([lon, lat]) => { const x = (lon + 180) / 9 * 3, y = (81 - lat) / 9 * 3; h += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.2"/>'; });
  return h + '</svg>';
}
// 實際大小：拿悠遊卡（85.6 mm）比一比
function sizeCmp(spec){
  const mm = parseFloat(spec.size); if (!mm) return '';
  const card = 85.6, w = 150, sc = w / Math.max(mm, card);
  const t = mm > card * 1.08 ? '比一張悠遊卡還長 ' + Math.round((mm / card - 1) * 100) + '%' : mm < card * 0.92 ? '大約是悠遊卡的 ' + Math.round(mm / card * 10) / 10 + ' 倍長' : '跟一張悠遊卡差不多長';
  return '<div class="sp-size"><svg viewBox="0 0 ' + (w + 4) + ' 30" aria-hidden="true"><rect class="cd" x="2" y="2" width="' + (card * sc).toFixed(1) + '" height="13" rx="3"/><text x="6" y="12">悠遊卡</text><rect class="bg" x="2" y="20" width="' + (mm * sc).toFixed(1) + '" height="6" rx="3"/></svg><span>' + spec.size + ' · ' + t + '</span></div>';
}
function specExtraHtml(spec, lv){
  const sx = SEXDIFF[spec.code], mp = originMap(spec.code), sz = sizeCmp(spec);
  if (lv < 3 || !(sx || mp || sz)) return '';
  return '<div class="sp-extra">' + (sx ? '<p><b>♂♀ 怎麼分</b>' + esc(sx) + '</p>' : '') + (sz ? '<div><b>實際大小</b>' + sz + '</div>' : '') + (mp ? '<div><b>分布</b><div class="sp-mapw">' + mp + '<span>' + esc(spec.origin || '') + '</span></div></div>' : '') + (spec.credit ? '<p class="sp-credit">3D 模型依實拍照片生成：' + esc(spec.credit) + '</p>' : '') + '</div>';
}
function renderInfo(i){
  renderLabel(i);
  requestAnimationFrame(fitPhone);
  const spec = specimens[i], rar = rarityOf(spec), has = owned(i);
  infoEl.classList.toggle('locked', !has);
  infoEl.style.setProperty('--rc', RARITY[rar].color);
  $('tag').textContent = rar;
  $('stars').textContent = '★'.repeat(RARITY[rar].stars);
  const lv = level(i);
  fill($('own'), has ? 'Lv.' + lv + (lv >= MAX_LV ? ' MAX' : '') + ' · 持有 ×' + save.owned[keyOf(spec)] : '未收集');
  fill($('code'), has && noOf(spec) ? 'No.' + noOf(spec) : '');
  if (has){
    fill($('name'), spec.name);
    fill($('latin'), spec.latin);
    // 等級越高，解鎖越多資料（見 UNLOCKS）
    fill($('specs'), lv >= 2 ? [spec.size, spec.origin].filter(Boolean).join('　·　') : '');
    $('specs').classList.remove('lock-hint');
    fill($('summary'), lv >= 3 ? spec.summary : '');
    $('summary').classList.remove('lock-hint');
    if (lv >= 3){ const ex = specExtraHtml(spec, lv); if (ex) $('summary').insertAdjacentHTML('beforeend', ex); }
    $('lvpips').innerHTML = Array.from({ length:MAX_LV }, (x, n) => '<i' + (n < lv ? ' class="on"' : '') + '></i>').join('');
    $('lvNext').textContent = lv >= MAX_LV ? '已滿級 · 再抽到會換成孢子' : 'Lv.' + (lv + 1) + ' 解鎖' + UNLOCKS[lv + 1] + '（再抽到 1 次）';
    $('lvrow').style.display = '';
    $('shinyBtn').hidden = !shinyHas(i);
    $('shinyBtn').classList.toggle('on', shinyShown(i));
    $('shinyBtn').textContent = '✦ ' + (shinyShown(i) ? tintOf(i)[0] : '') + '異色' + (shinyN(i) > 1 ? ' ' + shinyN(i) + '/' + SHINY_TINTS.length : '');
    fill($('price'), typeof spec.price === 'number' ? 'NT$ ' + spec.price.toLocaleString('en-US') : '');
    $('buy').hidden = typeof spec.price !== 'number';
    shareBtn.hidden = false;
  } else {
    fill($('name'), '？？？');
    // 還沒收集：給幾個線索（系列、產地的大方向、大概多大），讓人想把牠抽出來
    const ser = SERIES.find(x => x.codes.includes(spec.code));
    fill($('latin'), (ser ? ser.name + '的一員' : '尚未發現的標本') + ' · 還沒收集');
    const o = String(spec.origin || ''), sp = o.indexOf(' ');
    const where = sp > 0 ? o.slice(0, sp) + ' ···' : o ? o.slice(0, 1) + ' ···' : '';
    const mm = parseFloat(spec.size), big = mm ? '約 ' + Math.floor(mm / 10) * 10 + ' 多 mm' : '';
    fill($('specs'), '線索：' + [where, big].filter(Boolean).join(' · '));
    $('specs').classList.add('lock-hint');
    const rr = rarityOf(spec), same = specimens.filter(x => !x.retired && rarityOf(x) === rr).length || 1;
    const pct = RARITY[rr].rate / same * 100, how = '怎麼拿到：開箱抽到 ' + rr + ' 時有 1/' + same + ' 的機會是牠（每抽約 ' + (pct < 1 ? pct.toFixed(1) : Math.round(pct)) + '%）' + (rr === 'R' ? '' : '，每 ' + PITY + ' 抽保底 SR 以上') + '。';
    fill($('summary'), weeklyIndex() === i ? '★ 本週主題：現在開箱，同稀有度裡有 30% 直接是牠。' + how : how);
    $('summary').classList.add('lock-hint');
    fill($('price'), '');
    shareBtn.hidden = true;
    $('shinyBtn').hidden = true;
    $('buy').hidden = true;
    $('lvrow').style.display = 'none';
  }
}

function renderDex(){
  const n = ownedCount();
  $('dexCount').textContent = n + '/' + N;
  $('navCount').textContent = n + ' / ' + N; $('navCount').style.setProperty('--p', Math.round(n / N * 100) + '%'); $('navCount').title = '圖鑑完成 ' + Math.round(n / N * 100) + '%';
  $('cabCount').textContent = n + '/' + N;
  renderCurator(); renderWeekly();
  $('dexMeter').style.width = (n / N * 100) + '%';
  $('titleBadge').hidden = !save.complete;
  document.querySelector('.dexbar').classList.toggle('complete', !!save.complete);
  const left = PITY - save.pity;
  $('pity').textContent = PULL_COST + ' 孢子 · ' + (left <= 1 ? '下一抽保底 SR' : '再 ' + left + ' 抽保底');
  $('pull').setAttribute('aria-label', '開箱，' + $('pity').textContent.replace(' · ', '，'));
  // 保底進度條：開箱按鈕底下一條細線，越接近保底越滿、最後一抽會發亮
  let pb = $('pull').querySelector('.pity-bar');
  if (!pb){ pb = document.createElement('i'); pb.className = 'pity-bar'; pb.setAttribute('aria-hidden', 'true'); pb.innerHTML = '<b></b>'; $('pull').appendChild(pb); }
  pb.firstChild.style.width = Math.min(100, save.pity / (PITY - 1) * 100) + '%';
  pb.classList.toggle('full', left <= 1);
  renderWallet();
  [...cardsEl.children].slice(0, N).forEach((card, i) => {
    const spec = specimens[i], has = owned(i), k = keyOf(spec);
    card.classList.toggle('owned', has);
    card.classList.toggle('locked', !has);
    card.querySelector('.c-n').textContent = has ? (spec.short || spec.name || spec.code) : '？？？';
    card.querySelector('.c-x').innerHTML = has ? Array.from({ length:MAX_LV }, (x, n) => '<i' + (n < level(i) ? ' class="on"' : '') + '></i>').join('') : '';
    card.title = has ? (spec.name || spec.code) + ' · ' + (level(i) >= MAX_LV ? 'Lv.MAX' : 'Lv.' + level(i)) : '尚未發現';
    const dot = card.querySelector('.dot');
    dot.hidden = !(has && !save.seen[k]);
    card.classList.toggle('gold', has && level(i) >= 4);
    // 還沒收集的卡片：剪影顏色依系列不同（鍬形蟲綠、兜蟲琥珀、奇珍紫）
    const ser = SERIES.find(x => x.codes.includes(spec.code));
    card.style.setProperty('--ser', ser ? { stag:'#8fae68', rhino:'#c49a5a', odd:'#a08cc0', tw:'#6aa0b8' }[ser.id] || '' : '');
    card.classList.toggle('shiny', has && !!save.shiny[k]);
  });
  $('cabNew').hidden = !specimens.some((spec, i) => owned(i) && !save.seen[keyOf(spec)]);
  sortCab();
}
// 標本櫃排列：用 CSS order 排（卡片在 DOM 裡的順序不變，點選和鍵盤切換照舊）
// 長按標本櫃的格子：顯示完整名稱和學名（格子裡只放得下短名）
{ let lp = null, lpFired = false;
  cardsEl.addEventListener('pointerdown', e => { const c = e.target.closest('.card'); if (!c) return; lpFired = false; clearTimeout(lp);
    lp = setTimeout(() => { const i = [...cardsEl.children].indexOf(c); if (i < 0 || i >= N) return; const sp = specimens[i]; lpFired = true;
      toast(owned(i) ? (sp.name || sp.code) + (sp.latin ? ' · ' + sp.latin : '') : '尚未發現 · ' + (rarityOf(sp)) + ' 稀有度', 2200); try { navigator.vibrate && navigator.vibrate(12); } catch (x){} }, 520); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => cardsEl.addEventListener(t, () => clearTimeout(lp)));
  cardsEl.addEventListener('contextmenu', e => { if (e.target.closest('.card') && e.pointerType !== 'mouse') e.preventDefault(); });
  cardsEl.addEventListener('click', e => { if (lpFired){ lpFired = false; e.stopPropagation(); e.preventDefault(); } }, true); }
function sortCab(){
  const mode = save.cabSort || 'no', RK = { SSR:0, SR:1, R:2 }, SI = { stag:0, rhino:1, odd:2, tw:3 };
  [...cardsEl.children].slice(0, N).forEach((card, i) => {
    const spec = specimens[i], ser = SERIES.find(x => x.codes.includes(spec.code));
    const o = mode === 'rar' ? RK[rarityOf(spec)] * 100 + i : mode === 'ser' ? (ser ? SI[ser.id] : 3) * 100 + i : mode === 'own' ? (owned(i) ? 0 : 100) + i : i;
    card.style.order = o;
    // 依系列排時，每個系列第一格掛一個小牌子當分隔
    const head = mode === 'ser' && ser && seriesIdx(ser)[0] === i;
    let tg = card.querySelector('.c-serh');
    if (head && !tg){ tg = document.createElement('span'); tg.className = 'c-serh'; tg.setAttribute('aria-hidden', 'true'); card.appendChild(tg); }
    if (tg){ tg.hidden = !head; if (head) tg.textContent = ser.name.replace('系列', ''); }
  });
  document.querySelectorAll('#cabBar [data-sort]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sort === mode ? 'true' : 'false'));
  const sl = $('cabSer');
  if (sl) sl.innerHTML = SERIES.map(x => { const idx = seriesIdx(x), got = idx.filter(owned).length; return idx.length ? '<span class="' + (got === idx.length ? 'full' : '') + '">' + esc(x.name.replace('系列', '')) + ' <b>' + got + '/' + idx.length + '</b></span>' : ''; }).join('');
}
// 標本櫃搜尋：輸入名稱或學名，只顯示符合的（沒收集的不會被搜到）
{ const bar = $('cabBar');
  if (bar){ const inp = document.createElement('input'); inp.type = 'search'; inp.id = 'cabFind'; inp.className = 'cab-find'; inp.placeholder = '搜尋名稱'; inp.setAttribute('aria-label', '搜尋標本名稱'); inp.autocomplete = 'off'; bar.appendChild(inp);
    const run = () => { const q = inp.value.trim().toLowerCase();
      [...cardsEl.children].slice(0, N).forEach((card, i) => { const sp = specimens[i], hay = owned(i) ? [sp.name, sp.short, sp.latin, sp.code].join(' ').toLowerCase() : '';
        card.classList.toggle('find-off', !!q && !hay.includes(q)); }); };
    inp.addEventListener('input', run); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape'){ inp.value = ''; run(); inp.blur(); } }); } }
document.addEventListener('click', e => { const b = e.target.closest('#cabBar [data-sort]'); if (!b) return; e.stopPropagation(); sfx.tap(); save.cabSort = b.dataset.sort; persist(); sortCab(); requestAnimationFrame(fillCab); });
function renderNav(){
  [...cardsEl.children].slice(0, N).forEach((card, i) => {
    card.classList.toggle('on', i === active);
    if (i === active) card.scrollIntoView({ block:'nearest', inline:'center', behavior: reduce ? 'auto' : 'smooth' });
  });
}
// 每張圖鑑卡片配一個輔助圖形裡的蟲形圖示：依標本長相挑（編號見 assets/icons/_sheet.png）
const ICON_BY_CODE = {
  '1000':'34',  // 長頸鹿鋸鍬：超長大顎
  'JBF':'20',   // 巨扁：細長身形配大顎
  'BNY':'52',   // 婆羅洲南洋大兜蟲：高聳的角
  '1601':'51',  // 巴拉望巨扁：彎彎的粗大顎
  'HXM':'07',   // 巨顎叉角：又長又分叉的大顎
  'LLC':'41',   // 龍荔天牛：一對長觸角
  '0800':'40',  // 戰神大兜：頭上一根角
  '1500':'39',  // 兔子尤犀金龜：兩隻兔耳
  '1200':'47',  // 泰坦天牛：交叉的長觸角
  '1100':'13',  // 澳洲彩虹鍬形蟲：上彎分叉的大顎
  'RBB':'14',   // 彩虹鍬形藍色型：圓身短顎
  'RGR':'14',   // 彩虹鍬形紅綠色型：同一種的紅綠血統
  'REX':'12',   // 傑森暴龍（Megaceras jason）：上揚的頭角
  'SAG':'42',   // 巨人柱（Oryctes gigas）：渾圓厚實的身體
  'SCP':'24',   // 帝王蠍：一對大螯
  'TLA':'55',   // 台灣長臂金龜：一對超長的前腳
  'TLS':'19'    // 台灣深山鍬形蟲：耳狀突起和彎大顎
};
const SPARE_ICONS = ['28', '49', '51', '17', '50'];
const iconOf = (spec, i) => ICON_BY_CODE[spec.code] || SPARE_ICONS[i % SPARE_ICONS.length];
specimens.forEach((spec, i) => {
  const rar = rarityOf(spec);
  const b = document.createElement('button');
  b.className = 'card'; b.type = 'button';
  b.style.setProperty('--rc', RARITY[rar].color); b.dataset.rar = rar;
  b.innerHTML = '<span class="c-r">' + rar + '</span><i class="ico c-i" style="--i:url(assets/icons/icon-' + iconOf(spec, i) + '.png)"></i><span class="c-n"></span><span class="c-x"></span><span class="dot" hidden>NEW</span>';
  b.addEventListener('click', () => { sfx.tap(); show(i); if (cabOpen) setTimeout(() => setCab(false), 180); });
  // 滑鼠移過去，卡片會朝滑鼠傾斜、反一道光，像把標本拿起來看
  if (matchMedia('(hover:hover)').matches && !reduce){
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; b.style.setProperty('--tx', (-y * 16).toFixed(1) + 'deg'); b.style.setProperty('--ty', (x * 18).toFixed(1) + 'deg'); b.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(0) + '%'); b.classList.add('tilt'); });
    b.addEventListener('pointerleave', () => { b.classList.remove('tilt'); b.style.removeProperty('--tx'); b.style.removeProperty('--ty'); });
  }
  cardsEl.appendChild(b);
});
$('prev').addEventListener('click', () => { sfx.tap(); show((active - 1 + N) % N); });
$('next').addEventListener('click', () => { sfx.tap(); show((active + 1) % N); });

/* ── 分享圖卡：把目前的 3D 畫面加上 Logo、稀有度、名稱，做成一張直式圖片 ── */
function loadImg(src){ return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); }
function roundRect(g, x, y, w, hh, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const SITE_URL = 'kspsbarry-ctrl.github.io/skelio';
function makeCard(){
  const i = active, spec = specimens[i], rar = rarityOf(spec), col = RARITY[rar].color;
  // 先把這一格 3D 畫面拷貝下來（WebGL 畫完就會清掉）
  const src = renderer.domElement, snap = document.createElement('canvas');
  if (PIXEL.bug){ renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); resize(); }
  snap.width = src.width; snap.height = src.height;
  backdrop.visible = false; camera.layers.enable(1); renderer.render(scene, camera); camera.layers.set(0);   // 圖卡自己有底圖，只拍標本和小島
  snap.getContext('2d').drawImage(src, 0, 0); backdrop.visible = true;
  if (PIXEL.bug){ renderer.setPixelRatio(mainRatio()); resize(); }
  const portrait = camera.aspect < 0.9;
  return Promise.all([loadImg('assets/kv/logo-px.png'), loadImg('assets/kv/beetle-grey.png'), loadImg('assets/kv/qr-site.png').catch(() => null),
    document.fonts ? document.fonts.load('80px SkelioPx').then(() => document.fonts.load('80px Huninn')).then(() => document.fonts.load('40px "M PLUS Rounded 1c"')) : null]).then(([logo, emb, qr]) => {
    const W = 1080, H = 1350, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#f6f7f1'; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.14; const ew = 980, eh = ew * emb.height / emb.width; g.drawImage(emb, (W - ew) / 2, 470 - eh / 2, ew, eh); g.globalAlpha = 1;
    // 3D 畫面：取中間一塊
    const sw = Math.min(snap.width, snap.height * 0.85), sh = sw * 0.8;
    const sx = (snap.width - sw) / 2, sy = Math.max(0, (snap.height - sh) / 2 - (portrait ? snap.height * 0.1 : 0));
    // 用色彩增值貼上：3D 畫面的紙色背景會融進卡片，不會留下一塊長方形的接縫
    g.globalCompositeOperation = 'multiply'; g.drawImage(snap, sx, sy, sw, sh, 40, 190, 1000, 800); g.globalCompositeOperation = 'source-over';
    const lh = 104, lw = lh * logo.width / logo.height; g.imageSmoothingEnabled = false; g.drawImage(logo, (W - lw) / 2, 56, lw, lh); g.imageSmoothingEnabled = true;
    // 稀有度標籤
    g.font = '46px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif'; const tw = g.measureText(rar).width + 52;
    g.fillStyle = col; roundRect(g, 80, 1010, tw, 64, 32); g.fill();
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(rar, 106, 1044);
    g.fillStyle = col; g.font = '34px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif'; g.fillText('★'.repeat(RARITY[rar].stars), 100 + tw, 1044);
    // 館藏名牌（和畫面上的標本標籤同一個樣式）
    const lv2 = level(i) >= 2, rows = [lv2 && spec.origin ? ['產地', spec.origin] : null, lv2 && spec.size ? ['體長', spec.size] : null, ['等級', '★'.repeat(RARITY[rar].stars) + '  ' + rar], ['收藏', 'Lv.' + level(i)]].filter(Boolean);
    const PX = 712, PW = 300, PH = 82 + rows.length * 38, PY = 1210 - PH;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#2c4219'; g.lineWidth = 3; roundRect(g, PX, PY, PW, PH, 18); g.fill(); g.stroke();
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = '#5f675c'; let hf = 18; g.font = hf + 'px SkelioPx, "M PLUS Rounded 1c", sans-serif'; while (g.measureText('SKELIO 素樞 標本室').width > PW - 150 && hf > 12){ hf--; g.font = hf + 'px SkelioPx, "M PLUS Rounded 1c", sans-serif'; } g.fillText('SKELIO 素樞 標本室', PX + 22, PY + 40);
    g.textAlign = 'right'; g.fillStyle = '#2c4219'; g.font = '26px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif'; g.fillText('No.' + (noOf(spec) || '—'), PX + PW - 22, PY + 41);
    g.strokeStyle = '#8e9699'; g.lineWidth = 2; g.beginPath(); g.moveTo(PX + 22, PY + 56); g.lineTo(PX + PW - 22, PY + 56); g.stroke();
    g.textAlign = 'left';
    rows.forEach(([k, v], n) => {
      const y = PY + 96 + n * 38;
      g.fillStyle = '#5f675c'; g.font = '21px SkelioPx, "M PLUS Rounded 1c", sans-serif'; g.fillText(k, PX + 22, y);
      g.fillStyle = '#2c4219'; g.font = '22px SkelioPx, "M PLUS Rounded 1c", sans-serif';
      let t = String(v); while (g.measureText(t).width > PW - 110 && t.length > 2) t = t.slice(0, -2) + '…';
      g.fillText(t, PX + 88, y);
    });
    // 名稱太長時縮小，不要壓到名牌
    let nf = 84; g.font = nf + 'px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif';
    while (g.measureText(spec.name || spec.code).width > PX - 106 && nf > 48){ nf -= 4; g.font = nf + 'px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif'; }
    g.fillStyle = '#2c4219'; g.fillText(spec.name || spec.code, 76, 1172);
    if (spec.latin){ g.fillStyle = '#5fb428'; let lf = 36; g.font = lf + 'px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif'; while (g.measureText(spec.latin).width > PX - 110 && lf > 22){ lf -= 2; g.font = lf + 'px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif'; } g.fillText(spec.latin, 80, 1224); }
    g.fillStyle = '#7b8478'; g.font = '30px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif';
    g.fillText('Lv.' + level(i) + '　圖鑑 ' + ownedCount() + '/' + N, 80, 1282);
    // 右下角放網站的 QR code：看到圖卡的人掃一下就能來玩
    const QS = 96, qx = W - 80 - QS, qy = 1226;
    if (qr){ g.fillStyle = '#ffffff'; roundRect(g, qx - 6, qy - 6, QS + 12, QS + 12, 10); g.fill(); g.imageSmoothingEnabled = false; g.drawImage(qr, qx, qy, QS, QS); g.imageSmoothingEnabled = true; }
    g.textAlign = 'right'; g.fillStyle = '#9a4630'; g.font = '28px SkelioPx, Huninn, "M PLUS Rounded 1c", sans-serif'; g.fillText(SITE_URL, qr ? qx - 22 : W - 80, 1282);
    if (qr){ g.fillStyle = '#7b8478'; g.font = '20px SkelioPx, "M PLUS Rounded 1c", sans-serif'; g.fillText('掃描來玩 →', qx - 22, 1248); }
    g.strokeStyle = col; g.lineWidth = 8; roundRect(g, 22, 22, W - 44, H - 44, 48); g.stroke();
    return new Promise(res => c.toBlob(res, 'image/png'));
  });
}
// 手機上按鈕寬度有限：分享按鈕顯示短字
const shareMQ = window.matchMedia('(max-width:420px)');
const shareLabel = () => shareMQ.matches ? '分享' : '分享圖卡';
const syncShareLabel = () => { const l = shareBtn.querySelector('span'); if (l && !shareBtn.classList.contains('busy')) l.textContent = shareLabel(); };
if (shareMQ.addEventListener) shareMQ.addEventListener('change', syncShareLabel); syncShareLabel();
shareBtn.addEventListener('click', () => {
  const spec = specimens[active];
  const url = new URL(location.href);
  url.hash = encodeURIComponent(keyOf(spec));
  const label = shareBtn.querySelector('span');
  const copyLink = () => navigator.clipboard ? navigator.clipboard.writeText(url.href).catch(() => {}) : Promise.resolve();
  label.textContent = '製作中…'; shareBtn.classList.add('busy'); shareBtn.setAttribute('aria-busy', 'true');
  makeCard().then(blob => {
    const name = 'skelio-' + keyOf(spec) + '.png';
    const fileObj = new File([blob], name, { type:'image/png' });
    if (navigator.canShare && navigator.canShare({ files:[fileObj] })){
      return navigator.share({ files:[fileObj], title:'素樞 SKELIO', text:'我在素樞標本室收集到了「' + spec.name + '」！ #素樞SKELIO ' + url.href }).catch(() => {});
    }
    // 電腦（不能直接分享檔案）：先給看圖卡長什麼樣子，再選下載或複製連結
    return new Promise(done => {
      const href = URL.createObjectURL(blob), m = document.createElement('div'), prev = document.activeElement;
      m.className = 'modal sure-modal share-modal on';
      m.innerHTML = '<div class="sheet sure-card share-card" role="dialog" aria-modal="true" aria-label="分享圖卡"><b>分享圖卡</b><img src="' + href + '" alt="' + esc(spec.name) + ' 的分享圖卡">'
        + '<div class="sure-btns"><button class="btn" type="button" data-s="link">複製連結</button><button class="btn go" type="button" data-s="dl">下載圖卡</button></div><button type="button" class="sh-x" data-s="x" aria-label="關閉">×</button></div>';
      document.body.appendChild(m); document.body.classList.add('modal-open');
      const end = () => { m.remove(); document.body.classList.remove('modal-open'); document.removeEventListener('keydown', key, true); setTimeout(() => URL.revokeObjectURL(href), 4000); if (prev && prev.focus) prev.focus({ preventScroll:true }); done(); };
      const key = e => { if (e.key === 'Escape'){ e.stopPropagation(); end(); } };
      document.addEventListener('keydown', key, true);
      m.addEventListener('click', e => {
        const b = e.target.closest('[data-s]');
        if (e.target === m || (b && b.dataset.s === 'x')){ sfx.tap(); end(); return; }
        if (!b) return; sfx.tap();
        if (b.dataset.s === 'link') copyLink().then(() => toast('連結已複製', 2000));
        if (b.dataset.s === 'dl'){ const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('圖卡已下載', 2000); }
      });
      m.querySelector('[data-s="dl"]').focus({ preventScroll:true });
    });
  }).catch(err => {
    console.error('圖卡製作失敗', err);
    copyLink().then(() => toast('已複製連結'));
  }).then(() => { label.textContent = shareLabel(); shareBtn.classList.remove('busy'); shareBtn.removeAttribute('aria-busy'); bumpTask('share'); });
});

/* ── 購買實體標本 ── */
// 購買前先看一張實體標本卡：這隻甲蟲的 3D 建模（拍下目前畫面中間一塊）、體長、產地、價格，再決定要不要去 IG 詢問
function snap3D(){
  try {
    backdrop.visible = false; camera.layers.enable(1); renderer.render(scene, camera); camera.layers.set(0); backdrop.visible = true;   // 卡片上是紙色底，不要拍到背景草地
    const src = renderer.domElement, portrait = camera.aspect < 0.9;
    const sw = Math.min(src.width, src.height * 0.85), sh = sw * 0.72;
    // 以標本實際在畫面上的位置裁切（橫放手機的標本在左半邊，置中裁會只拍到一角）
    let cx = src.width / 2, cy = src.height / 2 - (portrait ? src.height * 0.1 : 0);
    if (current){
      const box = new THREE.Box3().setFromObject(current);
      if (!box.isEmpty()){ const v = box.getCenter(new THREE.Vector3()).project(camera); if (isFinite(v.x) && isFinite(v.y)){ cx = (v.x + 1) / 2 * src.width; cy = (1 - v.y) / 2 * src.height; } }
    }
    const sx = Math.max(0, Math.min(src.width - sw, cx - sw / 2)), sy = Math.max(0, Math.min(src.height - sh, cy - sh / 2));
    const c = document.createElement('canvas'); c.width = 720; c.height = Math.round(720 * sh / sw);
    const g = c.getContext('2d'); g.fillStyle = getComputedStyle(document.body).backgroundColor || '#f6f7f1'; if (/rgba\(0, 0, 0, 0\)|transparent/.test(g.fillStyle)) g.fillStyle = '#f6f7f1';
    g.fillRect(0, 0, c.width, c.height); g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.86);
  } catch (e){ return ''; }
}
const buyModal = document.createElement('div');
buyModal.className = 'modal buy-modal'; buyModal.setAttribute('aria-hidden', 'true'); buyModal.inert = true;
document.body.appendChild(buyModal);
function closeBuy(){
  const had = buyModal.classList.contains('on') && buyModal.contains(document.activeElement);
  if (had) $('buy').focus({ preventScroll:true });
  document.body.classList.remove('modal-open'); buyModal.classList.remove('on'); buyModal.setAttribute('aria-hidden', 'true'); buyModal.inert = true;
}
buyModal.addEventListener('click', e => {
  const a = e.target.closest('[data-b]');
  if (e.target === buyModal || (a && a.dataset.b === 'no')){ sfx.tap(); closeBuy(); return; }
  if (a && a.dataset.b === 'go'){ closeBuy(); goShop(specimens[active]); }
  if (a && /^(line|mail|copy)$/.test(a.dataset.b)){
    const spec = specimens[active], msg = shopMsg(spec); sfx.tap();
    if (a.dataset.b === 'line' && SHOP_LINE){ window.open(SHOP_LINE, '_blank', 'noopener'); bumpTask('ig'); }
    else if (a.dataset.b === 'mail' && SHOP_EMAIL){ location.href = 'mailto:' + SHOP_EMAIL + '?subject=' + encodeURIComponent('詢問素樞實體標本：' + spec.name) + '&body=' + encodeURIComponent(msg); bumpTask('ig'); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(msg).then(() => toast('已複製詢問訊息', 2400), () => prompt('複製詢問訊息', msg)); else prompt('複製詢問訊息', msg);
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && buyModal.classList.contains('on')) closeBuy(); });
$('buy').addEventListener('click', () => {
  const spec = specimens[active], real = typeof spec.photo === 'string' && spec.photo, ph = real || snap3D();
  sfx.tap();
  const rows = [['編號', noOf(spec) ? 'No.' + noOf(spec) : ''], ['體長', spec.size], ['產地', spec.origin], ['學名', spec.latin]].filter(r => r[1]);
  buyModal.innerHTML = '<div class="sheet buy-card" role="dialog" aria-modal="true" aria-label="實體標本">'
    + '<div class="m-head"><b>實體標本</b><button class="btn" type="button" data-b="no">關閉</button></div>'
    + (ph ? '<figure class="bc-ph"><img src="' + ph + '" alt="' + esc(spec.name) + ' 的 3D 模型"><figcaption>' + (real ? '實體標本照片' : '3D 模型 · 實體標本以實物為準') + '</figcaption></figure>' : '')
    + '<h3 class="bc-n">' + esc(spec.name) + '</h3>'
    + '<dl class="bc-d">' + rows.map(r => '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>').join('') + '</dl>'
    + '<p class="bc-note">每一件都是真的甲蟲標本。數量不多，詢問時會告訴你現貨與實際尺寸。<br>按下按鈕會先幫你複製好詢問訊息，到 IG 私訊貼上就能問。</p>'
    + '<div class="bc-more">' + (SHOP_LINE ? '<button class="btn" type="button" data-b="line">用 LINE 詢問</button>' : '') + (SHOP_EMAIL ? '<button class="btn" type="button" data-b="mail">寫 Email</button>' : '') + '<button class="btn" type="button" data-b="copy">只複製詢問訊息</button></div>'
    + '<div class="bc-row">' + (typeof spec.price === 'number' ? '<b class="bc-p">NT$ ' + spec.price.toLocaleString('en-US') + '</b>' : '<span></span>') + '<button class="btn go" type="button" data-b="go">到素樞 IG 詢問</button></div>'
    + '</div>';
  buyModal.inert = false; buyModal.classList.add('on'); buyModal.setAttribute('aria-hidden', 'false'); document.body.classList.add('modal-open');
  setTimeout(() => { const g = buyModal.querySelector('[data-b="go"]'); if (g) g.focus({ preventScroll:true }); }, 60);
});
function shopMsg(spec){ return '您好，我想詢問素樞實體標本：' + spec.name + (noOf(spec) ? '（No.' + noOf(spec) + '）' : '') + (typeof spec.price === 'number' ? '　NT$ ' + spec.price : ''); }
function goShop(spec){
  const msg = shopMsg(spec);
  if (SHOP_URL){
    const u = new URL(SHOP_URL, location.href);
    const isIG = /instagram.com$/.test(u.hostname);
    if (!isIG && spec.code) u.searchParams.set('code', spec.code);
    window.open(u.href, '_blank', 'noopener');
    bumpTask('ig');
    // IG 沒辦法帶入訊息：先把詢問訊息複製好，打開私訊直接貼上
    if (isIG && navigator.clipboard) navigator.clipboard.writeText(msg).then(() => toast('已複製詢問訊息，到 IG 私訊貼上就能詢問', 3400), () => {});
    return;
  }
  const done = () => toast('已複製詢問訊息，貼到素樞的私訊就能詢問購買', 3400);
  if (navigator.clipboard) navigator.clipboard.writeText(msg).then(done, () => prompt('複製詢問訊息', msg));
  else prompt('複製詢問訊息', msg);
}

const muteBtn = $('mute');
function syncMute(){
  muteBtn.querySelector('span').textContent = muted ? '音效 關' : '音效 開';
  muteBtn.setAttribute('aria-pressed', muted ? 'false' : 'true');
  // 開：放射狀的花；關：睡著的小幼蟲
  muteBtn.querySelector('.ico').style.setProperty('--i', 'url(assets/icons/icon-' + (muted ? '48' : '36') + '.png)');
}
muteBtn.addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem('skelio.mute', muted ? '1' : '0'); } catch (e){}
  syncMute();
  sfx.tap();
  if (muted){ ambient.stop(); bgm.stop(); } else { ambient.start(); bgm.start(); }
});
const bgmBtn = $('bgmBtn');
function syncBgm(){ bgmBtn.querySelector('span').textContent = bgmOff ? '配樂 關' : '配樂 開'; bgmBtn.setAttribute('aria-pressed', bgmOff ? 'false' : 'true'); }
bgmBtn.addEventListener('click', () => {
  bgmOff = !bgmOff;
  try { localStorage.setItem('skelio.bgm', bgmOff ? '0' : '1'); } catch (e){}
  syncBgm(); sfx.tap();
  if (bgmOff) bgm.stop(); else bgm.start();
});
syncBgm();
syncMute();
function syncPixel(){
  const b = $('pixelBtn');
  b.querySelector('span').textContent = PIXEL.bug ? '甲蟲像素 開' : '甲蟲像素 關';
  b.setAttribute('aria-pressed', PIXEL.bug ? 'true' : 'false');
}
// 設定選單：點齒輪開關，點外面或按 Esc 關掉
{
  const sb = $('setBtn'), sm = $('setMenu');
  const setOpen = on => { sm.hidden = !on; sb.setAttribute('aria-expanded', on); sb.classList.toggle('on', on); document.body.classList.toggle('menu-open', on); };
  sb.addEventListener('click', e => { e.stopPropagation(); setOpen(sm.hidden); sfx.tap(); });
  document.addEventListener('click', e => { if (!sm.hidden && !sm.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sm.hidden){ setOpen(false); sb.focus(); } });
  $('reset').addEventListener('click', () => setOpen(false));
  { const x = document.createElement('button'); x.type = 'button'; x.className = 'sm-x'; x.setAttribute('aria-label', '關閉設定'); x.textContent = '×';
    x.addEventListener('click', e => { e.stopPropagation(); setOpen(false); sb.focus(); sfx.tap(); }); sm.prepend(x); }
  $('bkBtn').addEventListener('click', () => { setOpen(false); openBk(); });
  $('coachBtn').addEventListener('click', () => { setOpen(false); if (!coachOn) setTimeout(() => runCoach(), 120); });
  // 各玩法的第一次教學全部重新打開（下次進去那個玩法時會再出現）
  { const rb = document.createElement('button'); rb.className = 'tool'; rb.id = 'tutReset'; rb.type = 'button'; rb.title = '相撲、飼育室、標本製作等玩法的第一次說明，下次進去會再出現一次'; rb.setAttribute('aria-label', '重看各玩法的教學');
    rb.innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-10.png)"></i><span>重看玩法教學</span>';
    $('coachBtn').after(rb);
    rb.addEventListener('click', () => { setOpen(false); sfx.tap();
      ['sumoTut', 'roomTut', 'breedHinted', 'climHinted', 'shroomHinted', 'lightHint'].forEach(k => delete save[k]); save.pinGuideAgain = 1; persist();
      toast('已重設：相撲、飼育室、標本製作和打光的教學，下次進去會再出現', 2800); }); }
  // 深色模式：視窗、選單換成深色（3D 場景不變）
  { const db = document.createElement('button'); db.className = 'tool'; db.id = 'darkBtn'; db.type = 'button'; db.title = '視窗和選單改成深色，晚上看比較不刺眼';
    db.innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-36.png)"></i><span></span>';
    $('bigBtn').after(db);
    const syncD = () => { const on = !!save.dark; document.documentElement.classList.toggle('dark', on); db.querySelector('span').textContent = on ? '深色 開' : '深色 關'; db.setAttribute('aria-pressed', on ? 'true' : 'false'); db.setAttribute('aria-label', '深色模式'); };
    syncD();
    db.addEventListener('click', () => { save.dark = save.dark ? 0 : 1; persist(); syncD(); sfx.tap(); }); }
  $('igLink').addEventListener('click', () => { sfx.tap(); setOpen(false); });
}
$('pixelBtn').addEventListener('click', () => { setPixel(!PIXEL.bug); syncPixel(); sfx.tap(); });
// 手機：在下方名稱那一區左右滑，換上一隻／下一隻（展台本身拖曳是旋轉）
{ const el = $('info'); let sx = 0, sy = 0, st = 0;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = performance.now(); }, { passive:true });
  el.addEventListener('touchend', e => { const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (performance.now() - st < 600 && Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6 && !e.target.closest('button, a, input')) $(dx < 0 ? 'next' : 'prev').click();
    // 上滑展開介紹、下滑收起
    else if (performance.now() - st < 600 && Math.abs(dy) > 50 && Math.abs(dx) < Math.abs(dy) * 0.6 && innerWidth <= 760){ const open = el.classList.contains('open'); if (dy < 0 && !open) setInfoOpen(true); else if (dy > 0 && open) setInfoOpen(false); } }, { passive:true }); }
// 出土提醒：飼育瓶裡有甲蟲出土時跳系統通知。沒有伺服器，所以只在網頁開著（包括切到背景）時有效
if ('Notification' in window){
  const btn = $('ntfBtn'); btn.hidden = false;
  let want = false; try { want = localStorage.getItem('skelio.ntf') === '1'; } catch (e){}
  const on = () => want && Notification.permission === 'granted';
  const sync = () => { btn.querySelector('span').textContent = on() ? '出土提醒 開' : '出土提醒 關'; btn.setAttribute('aria-pressed', on() ? 'true' : 'false'); };
  sync();
  btn.addEventListener('click', () => {
    sfx.tap();
    if (on()){ want = false; try { localStorage.setItem('skelio.ntf', '0'); } catch (e){} sync(); toast('出土提醒關了', 1400); return; }
    Notification.requestPermission().then(p => {
      want = p === 'granted'; try { localStorage.setItem('skelio.ntf', want ? '1' : '0'); } catch (e){} sync();
      toast(want ? '出土提醒開了：網頁開著或在背景時，甲蟲出土會通知你' : '瀏覽器沒有允許通知，可以到瀏覽器設定打開', 3200);
    });
  });
  const told = new Set();
  setTimeout(() => { try { save.breed.boxes.forEach((b, n) => { if (b && STAGES[b.si].id === 'out') told.add(n + ':' + b.start); }); } catch (e){} }, 3000);   // 打開網頁時已經出土的不用再通知
  setInterval(() => {
    if (!on() || !save.breed) return;
    try { breedSim(Date.now()); } catch (e){}
    save.breed.boxes.forEach((b, n) => {
      if (!b || STAGES[b.si].id !== 'out') return;
      const k = n + ':' + b.start; if (told.has(k)) return; told.add(k);
      if (!document.hidden) return;   // 畫面開著的時候遊戲裡本來就看得到
      const s = specByCode(b.code), title = '素樞 SKELIO · 出土了！', body = '飼育瓶 ' + (n + 1) + ' 的' + (s ? s.short || s.name : '甲蟲') + '出土了，快來看看牠有多大';
      const opt = { body, icon:'assets/kv/app-180.png', tag:'skelio-out-' + n };
      (navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then(r => r.showNotification(title, opt)) : Promise.reject()).catch(() => { try { new Notification(title, opt); } catch (e){} });
    });
  }, 60000);
}
// 語言切換：中文 ↔ English（重新整理後生效）
$('langBtn').addEventListener('click', () => { try { localStorage.setItem('skelio.lang', LANG_EN ? 'zh' : 'en'); } catch (e){} sfx.tap(); saveLocked = false; persist(); location.reload(); });
// 大字模式：文字、按鈕、視窗放大一號（存在這台裝置上）
{ let big = false; try { big = localStorage.getItem('skelio.big') === '1'; } catch (e){}
  const sync = () => { document.documentElement.classList.toggle('bigtxt', big); const b = $('bigBtn'); b.querySelector('span').textContent = big ? '大字 開' : '大字 關'; b.setAttribute('aria-pressed', big ? 'true' : 'false'); };
  sync();
  $('bigBtn').addEventListener('click', () => { big = !big; try { localStorage.setItem('skelio.big', big ? '1' : '0'); } catch (e){} sync(); sfx.tap(); setTimeout(() => { try { resize(); } catch (e){} }, 50); }); }
{ const vs = $('volSlider'); vs.value = Math.round(masterVol * 100);
  vs.addEventListener('input', () => setVolume(vs.value / 100));
  vs.addEventListener('change', () => sfx.tap());
  vs.addEventListener('click', e => e.stopPropagation()); }
syncPixel();
/* 確認對話框：和遊戲同樣的紙卡樣式（取代瀏覽器灰色的 confirm），回傳 Promise<true/false> */
function askSure(title, text, okLabel, danger){
  return new Promise(res => {
    const m = document.createElement('div'), prevFocus = document.activeElement;
    m.className = 'modal sure-modal on';
    m.innerHTML = '<div class="sheet sure-card" role="alertdialog" aria-modal="true" aria-labelledby="sureT" aria-describedby="sureD"><b id="sureT">' + title + '</b><p id="sureD">' + text + '</p>'
      + '<div class="sure-btns"><button class="btn" type="button" data-s="0">取消</button><button class="btn go' + (danger ? ' danger' : '') + '" type="button" data-s="1">' + okLabel + '</button></div></div>';
    document.body.appendChild(m);
    const end = v => { m.remove(); document.removeEventListener('keydown', key, true); if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll:true }); res(v); };
    const key = e => { if (e.key === 'Escape'){ e.stopPropagation(); end(false); } };
    document.addEventListener('keydown', key, true);
    m.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b){ sfx.tap(); end(b.dataset.s === '1'); } else if (e.target === m) end(false); });
    m.querySelector('[data-s="0"]').focus({ preventScroll:true });
  });
}
$('reset').addEventListener('click', async () => {
  if (!(await askSure('清空圖鑑？', '所有收藏、等級和孢子都會回到起點，這個動作沒辦法復原。<br>（簽到天數會保留）', '清空', true))) return;
  save = Object.assign(freshSave(), { lastDaily:save.lastDaily, streak:save.streak, quizDay:save.quizDay, quizPlays:save.quizPlays, tutorial:save.tutorial });
  pupaSkin('R');
  persist();
  renderDex();
  renderQuizBtn();
  renderAchCount();
  show(active, { force:true });
  toast('圖鑑已重置');
});

/* 高細節：大模型另外載入原檔（約 8～21 MB，見 packedModel） */
const hdOK = {};   // 模型名 → 伺服器上有沒有高細節檔（null 表示還在問）
const HD_LOCAL = location.protocol === 'file:' || /^(localhost|127\.|192\.168\.|10\.|\[?::1)/.test(location.hostname);   // 只有在自己電腦上開（有 .br 檔）才找高細節
function syncDetail(){
  const slot = cache[active];
  const model = specimens[active].model, packed = !!packedModel[model];
  if (packed && !(model in hdOK) && !HD_LOCAL) hdOK[model] = false;   // 網站上不放 .br 原檔（見 .gitignore），不用去問、免得每次都 404
  if (packed && !(model in hdOK)){
    hdOK[model] = null;
    fetch(MODEL_BASE + encodeURIComponent(model) + '.br?v=6', { method:'HEAD' }).then(r => { hdOK[model] = r.ok; }, () => { hdOK[model] = false; }).then(() => { if (specimens[active].model === model) syncDetail(); });
  }
  detailBtn.hidden = !packed || !hdOK[model] || !slot || !slot.entry || !owned(active);
  if (detailBtn.hidden) return;
  const q = slot.entry.quality;
  detailBtn.disabled = q === 'high' || q === 'loading';
  detailBtn.textContent = q === 'high' ? 'HD ✓' : q === 'loading' ? 'HD…' : q === 'error' ? 'HD ↻' : 'HD';
  const hdTxt = q === 'high' ? '已是高細節模型' : q === 'loading' ? '高細節模型載入中…' : q === 'error' ? '高細節載入失敗，點一下重試（約 ' + packedModel[model] + ' MB）' : '載入高細節模型（約 ' + packedModel[model] + ' MB）';
  detailBtn.title = hdTxt; detailBtn.setAttribute('aria-label', hdTxt);
  detailBtn.classList.toggle('on', q === 'high');
}
detailBtn.addEventListener('click', () => {
  const index = active, slot = cache[index];
  if (!slot || !slot.entry) return;
  const prevQuality = slot.entry.quality;
  slot.entry.quality = 'loading';
  syncDetail();
  if (highCtrl) highCtrl.abort();
  const ctrl = highCtrl = new AbortController();
  loadBrotli(specimens[index].model, ctrl.signal).then(group => {
    if (cache[index] !== slot){ dispose(group); return; }
    const old = slot.entry.group;
    if (old === current){ scene.remove(old); bugLayer(group); scene.add(group); current = group; }
    dispose(old);
    slot.entry = { group, quality:'high' };
    if (active === index) syncDetail();
  }).catch(err => {
    if (cache[index] !== slot || !slot.entry) return;
    slot.entry.quality = (err && err.name === 'AbortError') ? prevQuality : 'error';
    if (err && err.name !== 'AbortError') console.error('高細節載入失敗', err);
    if (active === index) syncDetail();
  });
});

/* ── 切換標本 ── */
/* ── 每隻標本自己的展台造景：年輪木片是共通的台座，台面上依產地和習性擺一組小場景 ── */
const diorama = (function(){
  const root = new THREE.Group(); scene.add(root);
  const BACK = 0.6 + Math.PI;   // 預設鏡頭的正後方：高的東西放後面，前面留給標本和孢子菇
  const at = (off, r) => [Math.sin(BACK + off) * r, Math.cos(BACK + off) * r];
  const mats = {};
  const mat = (c, o) => { const k = c + JSON.stringify(o || {}); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color:lin(c), roughness:0.95, flatShading:true }, o || {}))); };
  const leafMat = c => mat(c, { side:THREE.DoubleSide, roughness:0.8 });
  const dk = (c, f) => new THREE.Color(c).multiplyScalar(f).getHex();
  function jitter(g, amt, seed){
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++){
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const n = 1 + amt * Math.sin(x * 7.1 + seed) * Math.cos(z * 6.3 + y * 5.7 + seed * 0.7) + amt * 0.4 * Math.sin(y * 13 + x * 3 + seed);
      p.setXYZ(k, x * n, y * n, z * n);
    }
    g.computeVertexNormals();
    return g;
  }
  // 葉片：在 XY 平面往 +Y 長，邊緣可以做成鋸齒（蕨類），整片往前彎
  function leafGeo(L, W, droop, serr, n){
    n = n || 14;
    const s = new THREE.Shape(); s.moveTo(0, 0);
    const side = sgn => { const pts = []; for (let i = 1; i < n; i++){ const t = i / n; let w = W * Math.sin(Math.PI * Math.pow(t, 0.75)); if (serr && i % 2) w *= 0.35; pts.push([sgn * w, t * L]); } return pts; };
    side(-1).forEach(p => s.lineTo(p[0], p[1])); s.lineTo(0, L);
    side(1).reverse().forEach(p => s.lineTo(p[0], p[1])); s.lineTo(0, 0);
    const g = new THREE.ShapeGeometry(s), p = g.attributes.position;
    for (let k = 0; k < p.count; k++){
      const x = p.getX(k), y = p.getY(k), t = y / L;
      p.setXYZ(k, x, y * (1 - 0.25 * droop * t), droop * t * t * L * 0.8 + Math.abs(x) * 0.35);
    }
    g.computeVertexNormals();
    return g;
  }
  const sway = [];
  function swayIt(o, amp, speed){ o.userData.base = o.rotation.z; sway.push({ o, amp, speed, ph:Math.random() * 6 }); return o; }
  // 一叢蕨類
  function fern(size, col, count, lean){
    const g = new THREE.Group(), geo = leafGeo(0.9, 0.2, 0.9, true, 26);
    for (let k = 0; k < (count || 7); k++){
      const pivot = new THREE.Group(); pivot.rotation.y = k / (count || 7) * Math.PI * 2 + rnd(-0.2, 0.2);
      const f = new THREE.Mesh(geo, leafMat(k % 2 ? col : col + 0x081008));
      f.rotation.x = (lean || 0.9) + rnd(-0.25, 0.25);   // 正的角度：葉尖往外、往下垂 f.scale.setScalar(rnd(0.75, 1.1));
      pivot.add(f); g.add(swayIt(pivot, 0.04, rnd(1.2, 1.8)));
    }
    // 中間冒出兩三支還捲著的新芽（蕨類的招牌）
    for (let k = 0; k < 2 + (Math.random() < 0.5 ? 1 : 0); k++){
      const fh = new THREE.Group(), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.3, 5), mat(dk(col, 1.15))); stem.position.y = 0.15; fh.add(stem);
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.013, 5, 10, Math.PI * 1.6), mat(dk(col, 1.15))); curl.position.set(0.03, 0.31, 0); curl.rotation.y = Math.PI / 2; fh.add(curl);
      fh.rotation.set(rnd(-0.3, 0.3), k * 2.1, rnd(-0.3, 0.3)); g.add(fh);
    }
    g.scale.setScalar(size);
    return aiSwap(g, 'fern');
  }
  function rock(s, col){
    const m = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(1, 2), 0.16, rnd(0, 9)), mat(col));
    m.scale.set(s * rnd(0.9, 1.3), s * rnd(0.5, 0.8), s * rnd(0.8, 1.1)); m.rotation.y = rnd(0, 6);
    // 旁邊黏一顆小一點的石頭、一兩顆碎石，看起來像自然散落的石堆
    const b = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.5, 1), 0.2, rnd(0, 9)), mat(dk(col, 0.86)));
    b.position.set(rnd(0.6, 0.9), -0.35, rnd(-0.5, 0.5)); b.rotation.set(rnd(0, 3), rnd(0, 3), 0); m.add(b);
    for (let k = 0; k < 2; k++){ const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(col)); c.position.set(rnd(-1.2, -0.8), -0.7, rnd(-0.6, 0.6)); c.rotation.set(rnd(0, 3), rnd(0, 3), 0); m.add(c); }
    return aiSwap(m, 'rock1');
  }
  function moss(s, col){
    const m = new THREE.Mesh(jitter(new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0.18, rnd(0, 9)), mat(col));
    m.scale.set(s, s * 0.45, s * rnd(0.7, 1));
    // 苔蘚上冒出細細的孢子體：一根細柄頂著小蒴
    for (let k = 0; k < 7; k++){
      const a = rnd(0, 6.28), r = rnd(0, 0.6), sp = new THREE.Group();
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.22, 4), mat(0xb08a3a)); st.position.y = 0.11; sp.add(st);
      const cp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), mat(0x8a5a2a)); cp.scale.y = 1.6; cp.position.y = 0.23; sp.add(cp);
      sp.position.set(Math.cos(a) * r, Math.sqrt(1 - r * r) * 0.95, Math.sin(a) * r); sp.scale.set(1 / s, 1 / (s * 0.45), 1 / s).multiplyScalar(s * 0.9); sp.rotation.set(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3));
      m.add(sp);
    }
    return m;
  }
  // 倒木：躺著的空心樹幹，切口看得到年輪
  function log(len, r, bark, wood){
    const g = new THREE.Group();
    const body = new THREE.Mesh(jitter(new THREE.CylinderGeometry(r, r * 1.08, len, 12, 6, true), 0.07, rnd(0, 9)), mat(bark, { side:THREE.DoubleSide }));
    body.rotation.z = Math.PI / 2; g.add(body);
    // 樹皮上一條條隆起的紋路
    for (let k = 0; k < 7; k++){
      const a = k / 7 * Math.PI * 2 + rnd(-0.2, 0.2), rib = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.07, r * 0.09, len * rnd(0.55, 0.9), 4), mat(dk(bark, 0.8)));
      rib.rotation.z = Math.PI / 2; rib.position.set(rnd(-0.1, 0.1) * len, Math.cos(a) * r * 1.01, Math.sin(a) * r * 1.01); g.add(rib);
    }
    // 斷掉的枝幹殘根
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.32, r * 0.9, 7), mat(bark)); stub.position.set(len * rnd(-0.25, 0.15), r * 1.25, r * 0.2); stub.rotation.set(0.35, 0, -0.5); g.add(stub);
    const stubTop = new THREE.Mesh(new THREE.CircleGeometry(r * 0.21, 7), mat(wood)); stubTop.position.set(0, r * 0.451, 0); stubTop.rotation.x = -Math.PI / 2; stub.add(stubTop);
    // 頂上長了一片苔
    const mo = new THREE.Mesh(jitter(new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0.15, rnd(0, 9)), mat(0x6a8f38)); mo.scale.set(len * 0.22, r * 0.25, r * 0.7); mo.position.set(len * rnd(0, 0.25), r * 0.9, 0); g.add(mo);
    [-1, 1].forEach(sd => {
      const cap = new THREE.Mesh(new THREE.RingGeometry(r * 0.45, r * 0.98, 12), mat(wood, { side:THREE.DoubleSide }));
      cap.rotation.y = Math.PI / 2; cap.position.x = sd * len / 2; g.add(cap);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(r * 0.46, 12), mat(0x1c120a, { side:THREE.DoubleSide }));
      hole.rotation.y = Math.PI / 2; hole.position.x = sd * (len / 2 - 0.05); g.add(hole);
    });
    return aiSwap(g, 'arenalog');
  }
  // 層孔菌：長在樹幹側面的半圓形菌
  function bracket(s, col){
    const m = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 1.1, s * 0.22, 12, 1, false, 0, Math.PI), mat(col));
    return aiSwap(m, 'bracket');
  }
  // 落葉堆：一次畫很多片葉子
  function litter(n, cols, place){
    const geo = leafGeo(0.16, 0.07, 0.15, false, 8);
    const m = new THREE.InstancedMesh(geo, leafMat(0xffffff), n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let k = 0; k < n; k++){
      const [x, y, z] = place(k);
      o.position.set(x, y, z); o.rotation.set(-Math.PI / 2 + rnd(-0.4, 0.4), rnd(0, 6.28), rnd(-0.3, 0.3), 'YXZ'); o.scale.setScalar(rnd(0.7, 1.4));
      o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.copy(lin(cols[k % cols.length])));
    }
    return m;
  }
  // 台面上的地被：一塊不規則、邊緣淡出的土色貼圖
  function ground(base, blobs, specks){
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    for (let k = 0; k < 70; k++){
      const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.7) * 95;
      g.fillStyle = k < 40 ? base : blobs[k % blobs.length];
      g.globalAlpha = k < 40 ? 0.55 : 0.7;
      g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, rnd(14, 34), rnd(10, 26), rnd(0, 3), 0, 6.28); g.fill();
    }
    g.globalAlpha = 1;
    for (let k = 0; k < 500; k++){ const a = Math.random() * 6.28, r = Math.random() * 105; g.fillStyle = specks[k % specks.length]; g.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2, 2); }
    g.globalCompositeOperation = 'destination-in';
    const rg = g.createRadialGradient(128, 128, 60, 128, 128, 124); rg.addColorStop(0, '#000'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.0), new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthWrite:false, toneMapped:false, polygonOffset:true, polygonOffsetFactor:-2 }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.userData.keep = true;   // 地面貼圖放大時也不淡出
    return m;
  }
  // ── 更多造景零件 ──
  function cyl(r0, r1, h, col, seg){ const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg || 8), mat(col)); m.position.y = h / 2; return m; }
  // 棕櫚：微彎的樹幹 + 一圈長羽葉
  function palm(h, col){
    const g = new THREE.Group(), segs = 6;
    let y = 0, x = 0;
    for (let k = 0; k < segs; k++){
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.07 - k * 0.004, 0.085 - k * 0.004, h / segs, 7), mat(k % 2 ? 0x7a6448 : 0x6a563c));
      x += 0.025 * k; s.position.set(x, y + h / segs / 2, 0); s.rotation.z = -0.04 * k; g.add(s); y += h / segs * 0.98;
    }
    const geo = leafGeo(1.1, 0.22, 1.1, true, 30);
    for (let k = 0; k < 9; k++){
      const pv = new THREE.Group(); pv.position.set(x, y, 0); pv.rotation.y = k / 9 * Math.PI * 2 + rnd(-0.2, 0.2);
      const f = new THREE.Mesh(geo, leafMat(k % 2 ? col : col + 0x0a120a)); f.rotation.x = 1.0 + rnd(-0.2, 0.3); pv.add(f); g.add(swayIt(pv, 0.035, rnd(0.8, 1.2)));
    }
    return aiSwap(g, 'palm');
  }
  // 竹子：一節一節，節上有環，頂端一叢細葉
  function bamboo(h, col){
    const g = new THREE.Group(), n = Math.round(h / 0.32);
    for (let k = 0; k < n; k++){
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.3, 8), mat(k % 3 ? col : col - 0x0a0a00)); s.position.y = k * 0.32 + 0.15; g.add(s);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10), mat(0x9aa85a)); ring.rotation.x = Math.PI / 2; ring.position.y = k * 0.32 + 0.3; g.add(ring);
    }
    const lg = leafGeo(0.32, 0.045, 0.5, false, 8);
    for (let k = 0; k < 12; k++){ const l = new THREE.Mesh(lg, leafMat(k % 2 ? 0x6aa83a : 0x5a9430)); l.position.y = h - rnd(0, 0.9); l.rotation.set(1.1 + rnd(-0.3, 0.3), rnd(0, 6.28), 0, 'YXZ'); g.add(l); }
    return aiSwap(swayIt(g, 0.02, rnd(0.6, 0.9)), 'bamboo');
  }
  // 蓮座狀的植物（鳳梨科、龍舌蘭）：葉片從中心往外放射
  function rosette(n, L, W, col, lean, center){
    const g = new THREE.Group(), geo = leafGeo(L, W, 0.4, false, 10);
    for (let k = 0; k < n; k++){
      const pv = new THREE.Group(); pv.rotation.y = k / n * Math.PI * 2 + (k % 2) * 0.3;
      const f = new THREE.Mesh(geo, leafMat(k % 2 ? col : col + 0x0c0c06)); f.rotation.x = lean + (k % 3) * 0.15; pv.add(f); g.add(pv);
    }
    if (center){ const c = new THREE.Mesh(new THREE.ConeGeometry(L * 0.15, L * 0.45, 6), mat(center)); c.position.y = L * 0.2; g.add(c); }
    return aiSwap(g, 'rosette');
  }
  // 柱狀仙人掌：有稜的柱子 + 幾支側枝
  // 水窪：亮亮的一灘水
  function puddle(s, col){
    const geo = new THREE.CircleGeometry(1, 16), p = geo.attributes.position;
    for (let k = 1; k < p.count; k++){ const a = Math.atan2(p.getY(k), p.getX(k)), rr = 1 + 0.18 * Math.sin(a * 3 + 1) + 0.1 * Math.cos(a * 5); p.setXY(k, p.getX(k) * rr, p.getY(k) * rr * 0.7); }
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color:lin(col), roughness:0.08, metalness:0.4, flatShading:true, polygonOffset:true, polygonOffsetFactor:-3 }));
    m.rotation.x = -Math.PI / 2; m.scale.setScalar(s); m.position.y = 0.008;
    return m;
  }
  // 小樹枝：彎彎曲曲的細枝
  function twig(len, col){
    const pts = []; for (let k = 0; k <= 4; k++) pts.push(new THREE.Vector3(k / 4 * len, Math.sin(k * 1.7) * 0.05 + 0.03, Math.cos(k * 2.3) * 0.08));
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.02, 5), mat(col));
  }
  // 會發光的小菇（昆士蘭的鬼火菇）
  function glowShroom(s, col){
    const g = new THREE.Group();
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.16, 6), mat(0xd8e4e0)); st.position.y = 0.08; g.add(st);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 5, 0, 6.28, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color:lin(col), emissive:lin(col), emissiveIntensity:0.9, roughness:0.5, flatShading:true }));
    cap.scale.y = 0.6; cap.position.y = 0.16; g.add(cap);
    g.scale.setScalar(s); return g;
  }
  // 果串：一串紅色的小圓果（荔枝、龍眼）
  function fruits(n, col, spread){
    const g = new THREE.Group();
    for (let k = 0; k < n; k++){ const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), mat(k % 3 ? col : col - 0x200808)); f.position.set(rnd(-spread, spread), rnd(-spread, spread) * 0.8, rnd(-spread, spread)); g.add(f); }
    return g;
  }
  // 樹樁：矮矮的切口樹幹，上面看得到年輪
  function stump(r, h, bark, wood){
    const g = new THREE.Group();
    const b = new THREE.Mesh(jitter(new THREE.CylinderGeometry(r, r * 1.25, h, 12, 3), 0.06, rnd(0, 9)), mat(bark)); b.position.y = h / 2; g.add(b);
    const top = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 12), mat(wood)); top.rotation.x = -Math.PI / 2; top.position.y = h + 0.002; g.add(top);
    const core = new THREE.Mesh(new THREE.RingGeometry(r * 0.3, r * 0.36, 12), mat(bark)); core.rotation.x = -Math.PI / 2; core.position.y = h + 0.004; g.add(core);
    // 年輪多畫幾圈、邊緣一圈樹皮
    [0.55, 0.72, 0.86].forEach(f => { const rg = new THREE.Mesh(new THREE.RingGeometry(r * f, r * (f + 0.025), 16), mat(bark)); rg.rotation.x = -Math.PI / 2; rg.position.y = h + 0.003; g.add(rg); });
    // 往四周抓地的樹根
    for (let k = 0; k < 5; k++){
      const a = k / 5 * Math.PI * 2 + rnd(-0.3, 0.3), root = new THREE.Mesh(new THREE.ConeGeometry(r * 0.28, r * 1.3, 6), mat(bark));
      const pv = new THREE.Group(); pv.rotation.y = -a; root.rotation.z = -1.25; root.position.set(r * 1.05, r * 0.12, 0); pv.add(root); g.add(pv);
    }
    return aiSwap(g, 'fernstump');
  }
  // 換成 AI 模型：先照原本的程式畫好（大小、位置都由原本的程式決定），模型載好後量一下原本的外框，
  // 把 AI 模型等比例縮放到一樣寬、底部貼齊、長的方向對齊，再把原本那幾個網格藏起來（後來加上去的東西不受影響）
  // 物件最底下 8% 高度那些頂點的平均水平位置（世界座標）
  function baseOf(obj, box){
    const lim = box.min.y + (box.max.y - box.min.y) * 0.08, v = new THREE.Vector3(), sum = new THREE.Vector3(); let n = 0;
    obj.updateWorldMatrix(true, true);
    obj.traverse(m => {
      if (!m.isMesh || !m.visible || !m.geometry.attributes.position) return;
      const p = m.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 3000));
      // 壓縮過的模型座標是量化的整數（normalized），r128 讀出來不會自動換算，要自己除回去
      const arr = p.array || (p.data && p.data.array), q = p.normalized && arr ? ({ Int8Array:127, Uint8Array:255, Int16Array:32767, Uint16Array:65535 })[arr.constructor.name] || 1 : 1;
      for (let k = 0; k < p.count; k += st){ v.set(p.getX(k) / q, p.getY(k) / q, p.getZ(k) / q).applyMatrix4(m.matrixWorld); if (v.y <= lim){ sum.add(v); n++; } }
    });
    return n ? sum.divideScalar(n) : null;
  }
  function aiSwap(o, name){
    const own = []; o.traverse(m => { if (m.isMesh && m !== o) own.push(m); });
    loadProp(name).then(m => {
      if (!o.parent) return;
      // 在展台造景自己的座標裡量（出場時整組會從 0 長大，縮放 0 的時候直接量會算壞）
      let top = o; while (top.parent && top.parent !== root) top = top.parent;
      const par = top.parent, sp = top.position.clone(), sq = top.quaternion.clone(), ss = top.scale.clone();
      if (par) par.remove(top);
      top.position.set(0, 0, 0); top.quaternion.identity(); top.scale.set(1, 1, 1); top.updateMatrixWorld(true);
      const V = () => new THREE.Vector3();
      const B = new THREE.Box3().setFromObject(o), S = B.getSize(V()), C = B.getCenter(V());
      const w = new THREE.Group(); w.add(m);
      let b = new THREE.Box3().setFromObject(w), sz = b.getSize(V());
      if (Math.max(S.x, S.z) > 1.4 * Math.min(S.x, S.z) && (S.x > S.z) !== (sz.x > sz.z)){ m.rotation.y = Math.PI / 2; b = new THREE.Box3().setFromObject(w); sz = b.getSize(V()); }
      m.rotation.y += rnd(-0.3, 0.3);
      w.scale.setScalar(Math.max(S.x, S.z) / Math.max(sz.x, sz.z));
      b = new THREE.Box3().setFromObject(w);
      // 用「底部那一圈」的中心對齊，不用整個外框的中心：彎的樹幹、偏一邊的樹冠，底部才會踩在原本的位置上
      const c = baseOf(w, b) || b.getCenter(V()), c0 = baseOf(o, B) || C;
      w.position.set(c0.x - c.x, B.min.y - b.min.y, c0.z - c.z);
      o.parent.attach(w);
      own.forEach(x => { x.visible = false; });
      if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ visible:false });   // 本體是網格時，只藏自己，掛在上面的東西照樣顯示
      top.position.copy(sp); top.quaternion.copy(sq); top.scale.copy(ss); if (par) par.add(top);
      // 換成 AI 模型後大小可能不一樣，再檢查一次有沒有超出木片（top 是整組造景）
      if (top.userData.fit){ let it = w; while (it.parent && it.parent !== top) it = it.parent; if (it.parent === top) fitOne(top, it); }
    }).catch(e => console.warn('造景模型', name, e));
    return o;
  }
  // ── 收在木片裡：年輪木片的實際輪廓（每 10° 一個半徑，從圖片的透明邊量出來，1 = 貼齊圖片邊） ──
  const SLAB_R = [0.98, 0.95, 0.94, 0.92, 0.9, 0.87, 0.87, 0.9, 0.93, 0.96, 1.0, 1.0, 1.0, 0.98, 0.93, 0.92, 0.92, 0.97, 0.98, 0.94, 0.88, 0.87, 0.86, 0.84, 0.84, 0.92, 0.97, 0.98, 1.0, 0.99, 0.96, 0.96, 0.96, 0.95, 0.98, 1.0];
  if (/[?&]fitdbg/.test(location.search)) window.__fitLog = [];
  const SC = Math.cos(-0.35), SS = Math.sin(-0.35);
  // 回傳：這一點在木片裡佔輪廓的幾成（< 1 在裡面）
  function slabFrac(x, z){
    const px = x, py = -z, u = px * SC - py * SS, v = px * SS + py * SC;
    const nu = u / (SLAB_W / 2), nv = v / (SLAB_D / 2);
    let a = Math.atan2(-nv, nu) * 180 / Math.PI; if (a < 0) a += 360;
    const k = a / 10, i0 = Math.floor(k) % 36, f = k - Math.floor(k);
    return Math.hypot(nu, nv) / (SLAB_R[i0] * (1 - f) + SLAB_R[(i0 + 1) % 36] * f);
  }
  const _fm = new THREE.Matrix4(), _fi = new THREE.Matrix4(), _fv = new THREE.Vector3();
  // 取樣一個物件的頂點（換算到造景自己的座標）：[x, y, z] 陣列
  function samplePts(g, top){
    g.updateMatrixWorld(true); _fi.copy(g.matrixWorld).invert();
    const pts = [];
    top.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || !m.geometry.attributes.position) return;
      for (let o = m; o && o !== g; o = o.parent) if (!o.visible) return;
      if (m.material && m.material.visible === false) return;
      const p = m.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 400));
      const arr = p.array || (p.data && p.data.array), q = p.normalized && arr ? ({ Int8Array:127, Uint8Array:255, Int16Array:32767, Uint16Array:65535 })[arr.constructor.name] || 1 : 1;
      _fm.multiplyMatrices(_fi, m.matrixWorld);
      for (let k = 0; k < p.count; k += st){ _fv.set(p.getX(k) / q, p.getY(k) / q, p.getZ(k) / q).applyMatrix4(_fm); pts.push(_fv.x, _fv.y, _fv.z); }
    });
    return pts;
  }
  // 超出木片邊緣的擺設：先往中間挪（最多挪到原本距離的六成），還放不下就縮小。高處的枝葉可以稍微伸出去一點
  const FIT_IN = 0.95, FIT_HI = 1.06;
  function fitOne(g, top){
    if (!top || top.userData.keep || top.isInstancedMesh) return;
    const pts = samplePts(g, top); if (!pts.length) return;
    const cx = top.position.x, cz = top.position.z;
    const ok = (t, sc) => {
      for (let k = 0; k < pts.length; k += 3){
        const x = cx * t + (pts[k] - cx) * sc, z = cz * t + (pts[k + 2] - cz) * sc;
        if (slabFrac(x, z) > (pts[k + 1] > 0.5 ? FIT_HI : FIT_IN)) return false;
      }
      return true;
    };
    if (ok(1, 1)) return;
    let t = 1, sc = 1;
    while (t > 0.6 && !ok(t, 1)) t -= 0.02;
    if (!ok(t, 1)){ while (sc > 0.5 && !ok(t, sc)) sc -= 0.04; }
    top.position.x = cx * t; top.position.z = cz * t;
    if (sc < 1) top.scale.multiplyScalar(sc);
    if (window.__fitLog) window.__fitLog.push([top.name || top.type, +t.toFixed(2), +sc.toFixed(2)]);
  }
  if (window.__fitLog) setTimeout(() => {   // 除錯：畫出木片輪廓
    const pts = [];
    for (let k = 0; k <= 360; k += 3){ const a = k * Math.PI / 180; let r = 0.5; while (slabFrac(Math.cos(a) * r, Math.sin(a) * r) < FIT_IN && r < 4) r += 0.01; pts.push(new THREE.Vector3(Math.cos(a) * r, 0.03, Math.sin(a) * r)); }
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color:0xff0000, depthTest:false })));
  }, 0);
  function fitAll(g){
    g.children.slice().forEach(c => {
      if (c.isInstancedMesh){
        // 落葉：每一片超出邊緣的往中間收
        const o = new THREE.Object3D();
        for (let k = 0; k < c.count; k++){
          c.getMatrixAt(k, o.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale);
          let n = 0; while (slabFrac(o.position.x, o.position.z) > 0.93 && n++ < 40){ o.position.x *= 0.97; o.position.z *= 0.97; }
          if (n){ o.updateMatrix(); c.setMatrixAt(k, o.matrix); }
        }
        c.instanceMatrix.needsUpdate = true;
      } else fitOne(g, c);
    });
  }
  const put = (g, o, off, r, y, rotY) => { const [x, z] = at(off, r); o.position.set(x, y || 0, z); if (rotY !== undefined) o.rotation.y = rotY; g.add(o); return o; };

  const BUILD = {
    // 澳洲彩虹鍬形蟲：昆士蘭熱帶雨林。潮濕的朽木、小水窪、鳥巢蕨
    '1100'(){
      const g = new THREE.Group();
      g.add(ground('#2f2a1c', ['#4a6a2a', '#3a2a18', '#5a7a32'], ['#18120a', '#6a9a3a', '#7a5a34']));
      put(g, puddle(0.42, 0x3a6a6a), 0.9, 1.35, 0);
      const lg = log(1.6, 0.22, 0x4a3a2a, 0xb89a6a); lg.rotation.y = 0.6 - 0.3; put(g, lg, -0.4, 1.8, 0.15);
      [[-0.7, 1.8, 0.33], [-0.2, 1.82, 0.35]].forEach(([o, r, y]) => put(g, moss(0.17, 0x5f9232), o, r, y));
      // 鳥巢蕨：寬大的葉子往上張開
      put(g, rosette(9, 0.7, 0.13, 0x4f9a30, 0.55), 0.55, 1.75, 0);
      put(g, fern(0.5, 0x4f8a2e, 7), -1.3, 1.5, 0);
      put(g, fern(0.36, 0x5c9a34, 5), 1.5, 1.6, 0);
      [[-0.95, 1.55], [-1.05, 1.62]].forEach(([o, r]) => put(g, bracket(0.09, 0xd8603a), o, r, 0.06, BACK + o + Math.PI));
      return g;
    },
    // 彩虹鍬形藍色型：昆士蘭的藍紫血統。入夜的雨林，朽木上長著會發藍光的菇
    'RBB'(){
      const g = new THREE.Group();
      g.add(ground('#23262e', ['#2a3a4a', '#34485a', '#1c1e26'], ['#0e1016', '#4a6a8a', '#3a4a6a']));
      const lg = log(1.9, 0.26, 0x3a3440, 0x8a7a9a); lg.rotation.y = 0.6 + 0.15; put(g, lg, 0, 1.85, 0.18);
      [[-0.4, 1.85, 0.42, 1.0], [0.05, 1.9, 0.44, 1.2], [0.35, 1.82, 0.4, 0.9], [-0.15, 1.6, 0.04, 0.8], [0.6, 1.55, 0.02, 1.1], [-0.7, 1.6, 0.02, 0.7]].forEach(([o, r, y, s]) => put(g, glowShroom(s, 0x6fd0ff), o, r, y));
      [[-1.1, 1.55, 0.28], [1.1, 1.6, 0.22], [1.7, 1.5, 0.16]].forEach(([o, r, s], k) => put(g, rock(s, k % 2 ? 0x3a4458 : 0x2e3648), o, r, s * 0.2));
      put(g, puddle(0.32, 0x2a4a7a), -0.9, 1.3, 0);
      put(g, fern(0.42, 0x3a7a5a, 6), 1.3, 1.75, 0);
      const pl = new THREE.PointLight(0x6fbfff, 0.8, 3.2); pl.position.set(at(0, 1.5)[0], 0.6, at(0, 1.5)[1]); g.add(pl);
      return g;
    },
    // 戰神大兜：秘魯亞馬遜流域。河岸的棕櫚、河石、淺淺的水
    '0800'(){
      const g = new THREE.Group();
      g.add(ground('#4a3a26', ['#6a5a3a', '#3a2c1c', '#7a6a4a'], ['#2a1e12', '#9a8a6a', '#5a4a32']));
      const river = puddle(0.75, 0x4a7a6a); river.scale.set(1.2, 0.5, 1); put(g, river, 0.2, 1.55, 0);
      [[0.0, 1.35, 0.14], [0.45, 1.5, 0.11], [-0.35, 1.6, 0.12], [0.8, 1.7, 0.09], [-0.7, 1.3, 0.1]].forEach(([o, r, s], k) => put(g, rock(s, k % 2 ? 0x8a8478 : 0x6a665e), o, r, s * 0.3));
      put(g, palm(2.2, 0x4f8a2e), -0.4, 1.95, 0).scale.setScalar(0.68);   // 葉子很寬：縮小、往後放，免得蓋住標本
      put(g, palm(1.5, 0x5a9432), 0.6, 2.0, 0).scale.setScalar(0.7);
      put(g, fern(0.45, 0x5a9432, 6), -1.35, 1.55, 0);
      put(g, rosette(7, 0.45, 0.1, 0x6aa83a, 0.6), 1.4, 1.5, 0);
      return g;
    },
    // 兔子尤犀金龜：緬甸欽邦高地。成蟲常在竹林出沒，地上冒出竹筍
    '1500'(){
      const g = new THREE.Group();
      g.add(ground('#4a4028', ['#6a6a3a', '#3a3420', '#7a7a4a'], ['#2a2414', '#9aa060', '#c0b080']));
      [[-0.55, 1.85, 2.4], [-0.3, 1.95, 2.0], [0.25, 1.9, 2.6], [0.5, 1.8, 1.7], [-0.85, 1.75, 1.5]].forEach(([o, r, h], k) => put(g, bamboo(h, k % 2 ? 0x7aa040 : 0x88aa48), o, r, 0, rnd(0, 6)));
      // 竹筍
      [[0.85, 1.5, 0.28], [-1.2, 1.5, 0.2]].forEach(([o, r, h]) => { const s = new THREE.Mesh(new THREE.ConeGeometry(0.08, h, 7), mat(0x8a6a3a)); s.position.y = h / 2; const sh = new THREE.Group(); sh.add(s); put(g, sh, o, r, 0); });
      g.add(litter(60, [0xc0b080, 0xa89a60, 0x8a7a48], k => { const a = rnd(0, 6.28), r = rnd(1.1, 1.75); return [Math.sin(a) * r, 0.01, Math.cos(a) * r]; }));
      put(g, rock(0.16, 0x7a7a70), 1.4, 1.55, 0.04);
      return g;
    },
    // 傑森暴龍（Megaceras jason）：南美洲北部的山地森林。滿是苔蘚的枝幹、鳳梨科植物、垂下的松蘿
    'REX'(){
      const g = new THREE.Group();
      g.add(ground('#2e3a24', ['#4a6a2e', '#5a7a36', '#2a2a1a'], ['#1a2010', '#7aa04a', '#5a4a30']));
      // 長滿苔的斜枝
      const br = new THREE.Group();
      const pts = [new THREE.Vector3(-1.2, 0.05, 0), new THREE.Vector3(-0.4, 0.5, 0.05), new THREE.Vector3(0.4, 0.85, -0.05), new THREE.Vector3(1.1, 1.3, 0)];
      const curve = new THREE.CatmullRomCurve3(pts);
      br.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.1, 7), mat(0x5a4a38)));
      for (let k = 0; k < 9; k++){ const m = moss(rnd(0.1, 0.16), k % 2 ? 0x5f9232 : 0x6aa23a); m.position.copy(curve.getPointAt(k / 9 + 0.03)); m.position.y += 0.06; br.add(m); }
      // 鳳梨科：長在枝上，中心是紅的
      [0.35, 0.7].forEach(t => { const r = rosette(8, 0.28, 0.06, 0x5a9a3a, 0.7, 0xd0402a); r.position.copy(curve.getPointAt(t)); r.position.y += 0.08; br.add(r); });
      // 松蘿：從枝上垂下的灰綠色鬚
      for (let k = 0; k < 7; k++){
        const p = curve.getPointAt(0.25 + k * 0.1), len = rnd(0.25, 0.5);
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.004, len, 4), mat(0x9ab08a)); s.position.set(p.x, p.y - len / 2 - 0.05, p.z); br.add(swayIt(s, 0.05, rnd(1, 1.6)));
      }
      br.rotation.y = 0.6; put(g, br, 0, 1.75, 0, 0.6);
      put(g, rosette(9, 0.4, 0.08, 0x4f8f34, 0.6, 0xe0602a), 1.2, 1.5, 0);
      put(g, fern(0.45, 0x4f8a2e, 7), -1.2, 1.55, 0);
      [[0.6, 1.5, 0.22], [-0.6, 1.45, 0.25], [1.7, 1.55, 0.18]].forEach(([o, r, s]) => put(g, moss(s, 0x5a9030), o, r, 0));
      return g;
    },
    // 巨人柱（Oryctes gigas）：非洲熱帶的獨角兜，幼蟲住在棕櫚樹幹和腐植裡。棕櫚、蕨、砂土和石塊
    'SAG'(){
      const g = new THREE.Group();
      g.add(ground('#a07a4a', ['#b8905a', '#8a6a3e', '#c8a06a'], ['#6a4a2a', '#d8b888', '#9a7a52']));
      put(g, palm(2.0, 0x4f8a2e), -0.75, 2.05, 0).scale.setScalar(0.66);   // 巨人柱很長，棕櫚往兩側後方放，免得擋到牠的尾端
      put(g, palm(1.3, 0x5a9432), 0.85, 2.0, 0).scale.setScalar(0.7);
      put(g, fern(0.42, 0x5a9432, 6), 1.3, 1.55, 0);
      put(g, fern(0.34, 0x4f8a2e, 5), -1.3, 1.6, 0);
      [[0.1, 1.55, 0.24], [-0.9, 1.75, 0.16], [1.6, 1.6, 0.13], [0.85, 1.35, 0.1]].forEach(([o, r, s], k) => put(g, rock(s, k % 2 ? 0xb09a7a : 0x9a8264), o, r, s * 0.25));
      const tw = twig(0.7, 0x8a7a60); tw.rotation.y = 0.4; put(g, tw, -0.2, 1.4, 0);
      return g;
    },
    // 龍荔天牛（Tithoes confinis）：非洲的鋸天牛，幼蟲蛀食腰果樹等漆樹科的樹幹。樹上和地上是腰果的果實
    'LLC'(){
      const g = new THREE.Group();
      g.add(ground('#5a4a2e', ['#6a8a3a', '#4a3a24', '#7a9a44'], ['#2a2014', '#8ab04a', '#a07a44']));
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(jitter(new THREE.CylinderGeometry(0.12, 0.17, 1.6, 9, 5), 0.07, 3), mat(0x6a5440)); trunk.position.y = 0.8; tree.add(trunk);
      const lgeo = leafGeo(0.26, 0.08, 0.3, false, 8);
      [[0.9, 0.5], [1.25, -0.4], [1.5, 0.2], [1.05, 2.6], [1.35, 3.6]].forEach(([y, a]) => {
        const b = new THREE.Group(); b.position.y = y; b.rotation.y = a;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.75, 6), mat(0x6a5440)); st.rotation.z = -1.0; st.position.set(0.3, 0.2, 0); b.add(st);
        for (let k = 0; k < 14; k++){ const l = new THREE.Mesh(lgeo, leafMat(k % 3 ? 0x3f7a2a : 0x5a9a3a)); l.position.set(0.45 + rnd(-0.2, 0.25), 0.38 + rnd(-0.12, 0.15), rnd(-0.2, 0.2)); l.rotation.set(rnd(0.5, 1.5), rnd(0, 6.28), 0, 'YXZ'); b.add(l); }
        const fr = fruits(7, 0xe0782a, 0.07); fr.position.set(0.55, 0.25, 0.05); b.add(fr);
        tree.add(swayIt(b, 0.015, rnd(0.7, 1.1)));
      });
      tree.scale.setScalar(0.85);
      put(g, tree, -0.35, 1.95, 0);
      const fallen = fruits(5, 0xd86a24, 0.18); fallen.position.y = 0.04; put(g, fallen, 0.75, 1.45, 0.04);
      g.add(litter(40, [0x3f7a2a, 0x8a7a3a, 0x6a5a2a], k => { const a = rnd(0, 6.28), r = rnd(1.15, 1.75); return [Math.sin(a) * r, 0.01, Math.cos(a) * r]; }));
      put(g, fern(0.3, 0x6aa83a, 5), 1.4, 1.55, 0);
      return g;
    },
    // 帝王蠍（Pandinus imperator）：西非的熱帶雨林與疏林。白天躲在石頭和洞穴底下，地上是紅土和乾葉
    'SCP'(){
      const g = new THREE.Group();
      g.add(ground('#8a4a2a', ['#a85a32', '#6a3a1e', '#b86a3e'], ['#4a2414', '#c88a5a', '#7a4a2a']));
      // 平平的大石板，底下有洞
      const slab = rock(0.42, 0x6a6258); slab.scale.y = 0.16; put(g, slab, -0.2, 1.7, 0.06);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), mat(0x1a0e08)); hole.rotation.x = -Math.PI / 2; hole.scale.set(1.3, 0.8, 1); put(g, hole, -0.2, 1.38, 0.01);
      [[0.5, 1.75, 0.2], [0.85, 1.55, 0.12], [-0.85, 1.6, 0.15], [1.5, 1.6, 0.1]].forEach(([o, r, s], k) => put(g, rock(s, k % 2 ? 0x7a7062 : 0x5e564c), o, r, s * 0.25));
      [[0.2, 1.5, 0.8, 0.3], [-1.1, 1.4, 0.6, 1.4], [1.2, 1.35, 0.5, 2.4]].forEach(([o, r, len, rot]) => { const t = twig(len, 0x6a5038); t.rotation.y = rot; put(g, t, o, r, 0); });
      g.add(litter(90, [0x9a6a3a, 0xb88a4a, 0x6a4a2a, 0x8a5a2a], k => { const a = rnd(0, 6.28), r = rnd(1.05, 1.75); return [Math.sin(a) * r, 0.01, Math.cos(a) * r]; }));
      put(g, fern(0.34, 0x5a8a32, 5), -1.45, 1.55, 0);
      return g;
    },
    // 長頸鹿鋸鍬：印尼弗洛勒斯島，火山島的山地林。黑色玄武岩、樹蕨、細倒木
    '1000'(){
      const g = new THREE.Group();
      g.add(ground('#2b2724', ['#4a3a2c', '#1d1b1a', '#5b4433'], ['#111', '#6d6158', '#3a332d']));
      [[-0.55, 1.55, 0.42], [-0.25, 1.75, 0.3], [-0.85, 1.35, 0.24], [0.9, 1.7, 0.2], [2.4, 1.6, 0.14]].forEach(([o, r, s], k) => put(g, rock(s, k % 2 ? 0x3a393d : 0x29282c), o, r, s * 0.25));
      // 樹蕨：細樹幹頂上一圈大葉
      const tf = new THREE.Group();
      const trunk = new THREE.Mesh(jitter(new THREE.CylinderGeometry(0.06, 0.09, 1.5, 7, 5), 0.12, 2), mat(0x4a3826));
      trunk.position.y = 0.75; tf.add(trunk);
      const crown = fern(1.1, 0x4f8a2e, 10, 1.25); crown.position.y = 1.48; tf.add(crown);
      put(g, tf, 0.55, 1.55, 0);
      put(g, fern(0.5, 0x5c9a34, 6), -0.4, 1.25, 0);
      put(g, fern(0.38, 0x6aa63c, 5), 1.9, 1.5, 0);
      put(g, fern(0.34, 0x4f8a2e, 5), -1.6, 1.45, 0);
      // 細倒木斜躺在側邊，上面長苔
      const lg = log(1.3, 0.1, 0x5a4330, 0xb08a5a); lg.rotation.y = BACK + 1.2; put(g, lg, -1.25, 1.5, 0.08);
      put(g, moss(0.14, 0x6e9a3a), -1.25, 1.5, 0.15);
      return g;
    },
    // 巨扁（Serrognathus titanus yasuokai）：蘇門答臘低地林。流著樹液的老樹樁、落葉、蕨
    'JBF'(){
      const g = new THREE.Group();
      g.add(ground('#3a2c1e', ['#5a4330', '#2d2216', '#6b5a3a'], ['#1d150d', '#7a5a34', '#4f7a2a']));
      put(g, stump(0.32, 0.5, 0x4a3826, 0xb08a5a), 0.7, 1.7, 0);
      put(g, moss(0.14, 0x5e8c30), 0.7, 1.7, 0.51);
      put(g, fern(0.55, 0x4f8a2e, 7), -0.5, 1.4, 0);
      put(g, fern(0.36, 0x5e9a34, 5), 1.8, 1.5, 0);
      put(g, twig(0.9, 0x5a4330), -1.4, 1.45, 0.03);
      put(g, rock(0.2, 0x4a4540), -0.95, 1.6, 0.05);
      return g;
    },
    // 巴拉望巨扁（Dorcus titanus palawanicus）：菲律賓巴拉望島。石灰岩、藤棕櫚、朽木
    '1601'(){
      const g = new THREE.Group();
      g.add(ground('#4a3a28', ['#6a5a40', '#3a2e20', '#8a7a5a'], ['#2a2014', '#a8a08a', '#5e8c30']));
      [[-0.6, 1.55, 0.36], [-0.3, 1.75, 0.24], [2.2, 1.6, 0.18], [1.0, 1.75, 0.16]].forEach(([o, r, s], k) => put(g, rock(s, k % 2 ? 0xb8b0a0 : 0xa8a090), o, r, s * 0.25));
      put(g, palm(1.3, 0x4f8a2e), 0.3, 1.85, 0).scale.setScalar(0.78);
      const lg = log(1.2, 0.11, 0x5a4330, 0xb08a5a); lg.rotation.y = BACK + 0.9; put(g, lg, -1.3, 1.5, 0.08);
      put(g, moss(0.12, 0x6e9a3a), -1.3, 1.5, 0.16);
      put(g, fern(0.4, 0x5c9a34, 6), 1.7, 1.45, 0);
      return g;
    },
    // 巨顎叉角（Hexarthrius mandibularis）：蘇門答臘山地林。長滿苔的大樹根、樹液、蕨和落枝
    'HXM'(){
      const g = new THREE.Group();
      g.add(ground('#2f2a20', ['#4f7a2a', '#3a2e20', '#5e8c30'], ['#1a140c', '#6f9e3c', '#7a5a34']));
      put(g, stump(0.34, 0.55, 0x3e3020, 0xa07a4a), 0.7, 1.7, 0);
      put(g, moss(0.16, 0x5e8c30), 0.7, 1.7, 0.56);
      put(g, moss(0.16, 0x6e9a3a), -0.9, 1.5, 0.02);
      put(g, fern(0.62, 0x4f8a2e, 9), -0.35, 1.45, 0);
      put(g, fern(0.42, 0x5c9a34, 6), 1.85, 1.5, 0);
      put(g, twig(1.0, 0x4a3826), -1.5, 1.45, 0.03);
      return g;
    },
    // 婆羅洲南洋大兜蟲：婆羅洲低地雨林。大板根樹、厚苔、垂下的藤蔓、大葉植物
    'BNY'(){
      const g = new THREE.Group();
      g.add(ground('#3a2c1e', ['#4f7a2a', '#5e8c30', '#2d2216'], ['#1d150d', '#6f9e3c', '#8a6a44']));
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(jitter(new THREE.CylinderGeometry(0.3, 0.42, 3.6, 12, 8), 0.06, 5), mat(0x5e4f3c));
      trunk.position.y = 1.8; tree.add(trunk);
      for (let k = 0; k < 5; k++){
        const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(rnd(0.7, 1.0), 0); s.quadraticCurveTo(0.15, 0.25, 0, rnd(1.1, 1.5)); s.lineTo(0, 0);
        const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth:0.07, bevelEnabled:false }), mat(0x54463a));
        const a = k / 5 * Math.PI * 2 + rnd(-0.3, 0.3);
        fin.rotation.y = a; fin.position.set(Math.cos(a) * 0.28, 0, -Math.sin(a) * 0.28);
        tree.add(fin);
      }
      [0.6, 1.4, 2.3].forEach((y, k) => { const m = moss(0.22, 0x5a8a2c); m.position.set(Math.cos(k * 2) * 0.3, y, -Math.sin(k * 2) * 0.3); m.rotation.z = Math.PI / 2 * 0.8; tree.add(m); });
      // 藤蔓：從樹上垂下來，沿途長小葉子
      for (let v = 0; v < 3; v++){
        const vine = new THREE.Group();
        const x0 = rnd(-0.2, 0.6), pts = [new THREE.Vector3(x0, 3.4, 0.3), new THREE.Vector3(x0 + 0.35, 2.4, 0.55), new THREE.Vector3(x0 + 0.1, 1.4, 0.5 + v * 0.1), new THREE.Vector3(x0 + 0.4, 0.5 + v * 0.3, 0.6)];
        const curve = new THREE.CatmullRomCurve3(pts);
        vine.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.018, 5), mat(0x4a5a2a)));
        const lg = leafGeo(0.14, 0.07, 0.3, false, 8);
        for (let k = 1; k < 10; k++){ const p = curve.getPointAt(k / 10), l = new THREE.Mesh(lg, leafMat(k % 2 ? 0x4f8f2c : 0x67a838)); l.position.copy(p); l.rotation.set(rnd(-1, 1), rnd(0, 6), rnd(-1.5, 1.5)); vine.add(l); }
        tree.add(swayIt(vine, 0.025, rnd(0.8, 1.2)));
      }
      tree.scale.setScalar(0.62); put(g, tree, 0.75, 1.95, 0, BACK + Math.PI);   // 偏到一側，當作框住標本的背景
      // 大葉植物（像姑婆芋）
      const plant = new THREE.Group(), big = leafGeo(0.85, 0.36, 0.7, false, 14);
      for (let k = 0; k < 4; k++){
        const pv = new THREE.Group(); pv.rotation.y = k * 1.6 + rnd(-0.3, 0.3);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.55, 5), mat(0x4e7a2a)); stem.position.y = 0.27; stem.rotation.x = 0.35; pv.add(stem);
        const lf = new THREE.Mesh(big, leafMat(k % 2 ? 0x3f7f26 : 0x4d9030)); lf.position.set(0, 0.5, 0.18); lf.rotation.x = 1.05; pv.add(lf);
        plant.add(swayIt(pv, 0.05, rnd(0.9, 1.4)));
      }
      put(g, plant, -1.2, 1.5, 0);
      [[0.9, 1.45, 0.3], [-0.6, 1.6, 0.26], [1.6, 1.4, 0.2], [2.2, 1.6, 0.16]].forEach(([o, r, s]) => put(g, moss(s, 0x5f9232), o, r, 0));
      put(g, fern(0.45, 0x4f8a2e, 6), 1.2, 1.25, 0);
      return g;
    },
    // 泰坦天牛：亞馬遜雨林。幼蟲住在巨大的朽木裡，地上是厚厚的落葉
    '1200'(){
      const g = new THREE.Group();
      g.add(ground('#3b2a1a', ['#5a3e24', '#2a1d12', '#6b4a2a'], ['#1a120a', '#8a5a2a', '#a8742e']));
      const lg = log(2.5, 0.4, 0x5d4632, 0xc9a06a);
      lg.rotation.y = 0.6 + 0.22; put(g, lg, 0, 1.9, 0.26);   // 橫躺在標本後面，和視線垂直
      // 樹幹上的層孔菌、苔
      [[-0.5, 0.95, 0.75, 0.22, 0xe8d3a8], [-0.25, 1.05, 0.62, 0.16, 0xd9a35a], [0.5, 0.95, 0.55, 0.19, 0xe8d3a8], [0.8, 1.15, 0.7, 0.14, 0xc8743a]].forEach(([o, r, y, s, c]) => { const b = bracket(s, c); put(g, b, o, 1.75 - 0.5, y, BACK + o + Math.PI); });
      [[-0.9, 1.8, 0.8], [0.3, 1.8, 0.82], [1.0, 1.75, 0.7]].forEach(([o, r, y]) => put(g, moss(0.2, 0x6a8a34), o, r, y));
      g.add(litter(170, [0x8a5a2a, 0xa8742e, 0x6b3f1e, 0x5a3a1c, 0xb8863a, 0x7a2e1a], k => {
        const a = rnd(0, 6.28), r = k < 110 ? rnd(1.15, 1.75) : rnd(0.3, 1.1);
        return [Math.sin(a) * r, 0.01 + rnd(0, 0.03), Math.cos(a) * r];
      }));
      // 小苗
      [[1.4, 1.35], [-1.5, 1.4], [2.3, 1.5]].forEach(([o, r]) => {
        const sp = new THREE.Group(), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.3, 4), mat(0x5a7a2a)); stem.position.y = 0.15; sp.add(stem);
        const lgeo = leafGeo(0.18, 0.08, 0.4, false, 8);
        [-1, 1].forEach(sd => { const l = new THREE.Mesh(lgeo, leafMat(0x5fa33a)); l.position.y = 0.28; l.rotation.set(1.0, sd > 0 ? 0 : Math.PI, 0); sp.add(l); });
        put(g, swayIt(sp, 0.06, 1.5), o, r, 0);
      });
      return g;
    }
  };
  // ══ 環繞場景：展台上前緣補一圈低矮地被（草叢、小石、落葉），展台外再圍一圈棲地植物 ══
  // 展台外那圈顏色先混好霧色（看起來在遠一點的地方），鏡頭轉到哪一側，那一側的植物就縮進地面讓開，永遠不會擋住標本
  const BIOME = { '1000':'rain', '1601':'rain', HXM:'rain', JBF:'rain', BNY:'rain', JWL:'rain', GRB:'rain', SCP:'rain',
    '0800':'amaz', '1200':'amaz', REX:'amaz', '1500':'bamboo', TLA:'bamboo', TLS:'mont', LLC:'dry', SAG:'sav', '1100':'au', RBB:'au', RGR:'au' };
  const HZ = new THREE.Color(0xe4e9d0);
  const hMats = {};
  const hMat = (c, fog, side) => { const k = c + '|' + fog + '|' + (side ? 1 : 0); if (hMats[k]) return hMats[k];
    const col = new THREE.Color(c).lerp(HZ, fog).convertSRGBToLinear();
    return hMats[k] = new THREE.MeshLambertMaterial({ color:col, emissive:HZ.clone().convertSRGBToLinear().multiplyScalar(0.04 + fog * 0.12), side:side ? THREE.DoubleSide : THREE.FrontSide }); };
  // 一棵植物合併成「每種材質一個網格」：少很多次繪製
  function bake(g){
    g.updateMatrixWorld(true);
    const buckets = new Map(), out = new THREE.Group();
    g.traverse(o => { if (!o.isMesh) return; const ge = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); ge.deleteAttribute('uv'); if (ge.attributes.normal) ge.deleteAttribute('normal'); ge.applyMatrix4(o.matrixWorld);
      if (!buckets.has(o.material)) buckets.set(o.material, []); buckets.get(o.material).push(ge); });
    buckets.forEach((gs, m) => { let n = 0; gs.forEach(x => { n += x.attributes.position.count; });
      const pos = new Float32Array(n * 3); let k = 0; gs.forEach(x => { pos.set(x.attributes.position.array, k * 3); k += x.attributes.position.count; x.dispose(); });
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.computeVertexNormals();
      const me = new THREE.Mesh(bg, m); me.userData.keep = true; out.add(me); });
    return out;
  }
  const M = (geo, m, x, y, z, rx, ry, rz, s) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); if (s) o.scale.copy(s); return o; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const crownG = jitter(new THREE.IcosahedronGeometry(1, 1), 0.14, 3);
  // 各種遠一點的植物（h = 高度，f = 霧的濃度）
  const H = {
    palm(h, f){ const g = new THREE.Group(), bark = hMat(0x7a6448, f), lf = hMat(0x4f8a2e, f, true), lf2 = hMat(0x63a03a, f, true); let x = 0, y = 0; const n = 6, lean = rnd(-0.06, 0.06);
      for (let k = 0; k < n; k++){ g.add(M(new THREE.CylinderGeometry(0.06, 0.08, h / n, 6), bark, x, y + h / n / 2, 0, 0, 0, -lean * k)); x += lean * k * h / n; y += h / n * 0.98; }
      const geo = leafGeo(1.0 + h * 0.08, 0.2, 1.1, true, 18);
      for (let k = 0; k < 8; k++){ const p = new THREE.Group(); p.position.set(x, y, 0); p.rotation.y = k / 8 * 6.28 + rnd(-0.2, 0.2); p.add(M(geo, k % 2 ? lf : lf2, 0, 0, 0, 1.05 + rnd(-0.2, 0.3))); g.add(p); }
      return g; },
    broad(h, f){ const g = new THREE.Group(), c = [0x4f7a34, 0x5f8a3e, 0x6e9a44][Math.floor(rnd(0, 3))];
      g.add(M(new THREE.CylinderGeometry(0.07, 0.12, h * 0.55, 6), hMat(0x6e5a40, f), 0, h * 0.275));
      for (let b = 0; b < 4; b++){ const s = h * (0.26 - b * 0.03); g.add(M(crownG, hMat(b % 2 ? c : dk(c, 1.12), f), Math.sin(b * 2.1) * h * 0.16, h * (0.62 + b * 0.1), Math.cos(b * 1.7) * h * 0.13, 0, b, 0, V3(s, s * 0.85, s))); }
      return g; },
    conifer(h, f){ const g = new THREE.Group(), c = [0x3e6a3a, 0x4a7840][Math.floor(rnd(0, 2))];
      g.add(M(new THREE.CylinderGeometry(0.05, 0.08, h * 0.3, 6), hMat(0x5e4a36, f), 0, h * 0.15));
      for (let b = 0; b < 4; b++){ const r = h * (0.24 - b * 0.045), ht = h * 0.36; g.add(M(jitter(new THREE.ConeGeometry(r, ht, 8, 2), 0.08, b), hMat(b % 2 ? c : dk(c, 1.1), f), 0, h * 0.28 + b * h * 0.18 + ht / 2)); }
      return g; },
    bamboo(h, f){ const g = new THREE.Group(), st = hMat(0x7a9a3a, f), lf = hMat(0x6aa83a, f, true), lg = leafGeo(0.34, 0.05, 0.5, false, 6);
      for (let k = 0; k < 6; k++){ const a = k * 1.1, r = 0.05 + (k % 3) * 0.06, hh = h * rnd(0.7, 1.05), x = Math.cos(a) * r, z = Math.sin(a) * r;
        g.add(M(new THREE.CylinderGeometry(0.035, 0.04, hh, 6), st, x, hh / 2, z, rnd(-0.05, 0.05), 0, rnd(-0.06, 0.06)));
        for (let j = 0; j < 7; j++) g.add(M(lg, lf, x, hh - rnd(0, hh * 0.45), z, 1.1 + rnd(-0.3, 0.4), rnd(0, 6.28), 0)); }
      return g; },
    treefern(h, f){ const g = new THREE.Group(), lf = hMat(0x4e8a34, f, true), geo = leafGeo(0.9 + h * 0.1, 0.18, 0.9, true, 20);
      g.add(M(jitter(new THREE.CylinderGeometry(0.08, 0.11, h, 7), 0.1, 2), hMat(0x4a3a2a, f), 0, h / 2));
      for (let k = 0; k < 9; k++){ const p = new THREE.Group(); p.position.y = h; p.rotation.y = k / 9 * 6.28; p.add(M(geo, lf, 0, 0, 0, 0.95 + rnd(-0.2, 0.25))); g.add(p); }
      return g; },
    gum(h, f){ const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.05, 0.1, h * 0.75, 6), hMat(0xc8bca4, f), 0, h * 0.375, 0, 0, 0, rnd(-0.06, 0.06)));
      for (let b = 0; b < 3; b++){ const s = h * 0.17; g.add(M(crownG, hMat(0x6a8a5a, f), Math.sin(b * 2.3) * h * 0.18, h * (0.72 + b * 0.08), Math.cos(b * 2.3) * h * 0.14, 0, b, 0, V3(s, s * 0.6, s))); }
      return g; },
    acacia(h, f){ const g = new THREE.Group(), bark = hMat(0x6a5038, f);
      g.add(M(new THREE.CylinderGeometry(0.05, 0.09, h * 0.6, 6), bark, 0, h * 0.3));
      [-1, 1].forEach(sd => g.add(M(new THREE.CylinderGeometry(0.03, 0.05, h * 0.4, 5), bark, sd * h * 0.1, h * 0.72, 0, 0, 0, -sd * 0.5)));
      g.add(M(crownG, hMat(0x7a8a3e, f), 0, h * 0.92, 0, 0, 0, 0, V3(h * 0.42, h * 0.1, h * 0.36)));
      return g; },
    bush(h, f, c){ const g = new THREE.Group(); c = c || 0x5a8a3a;
      for (let b = 0; b < 4; b++){ const s = h * rnd(0.45, 0.65); g.add(M(crownG, hMat(b % 2 ? c : dk(c, 1.12), f), Math.cos(b * 1.6) * h * 0.4, s * 0.6, Math.sin(b * 1.6) * h * 0.4, 0, b, 0, V3(s, s * 0.8, s))); }
      return g; },
    bigleaf(h, f){ const g = new THREE.Group(), geo = leafGeo(h, h * 0.28, 0.6, false, 12), lf = hMat(0x4f9a34, f, true), lf2 = hMat(0x5aa83c, f, true);
      for (let k = 0; k < 6; k++){ const p = new THREE.Group(); p.rotation.y = k / 6 * 6.28 + rnd(-0.3, 0.3); p.add(M(geo, k % 2 ? lf : lf2, 0, 0, 0, 0.5 + rnd(-0.15, 0.3))); g.add(p); }
      return g; },
    grass(h, f, c){ const g = new THREE.Group(), lf = hMat(c || 0x8a9a4a, f, true), geo = leafGeo(h, 0.035, 0.6, false, 5);
      for (let k = 0; k < 12; k++){ const p = new THREE.Group(); p.rotation.y = rnd(0, 6.28); p.position.set(rnd(-0.15, 0.15), 0, rnd(-0.15, 0.15)); p.add(M(geo, lf, 0, 0, 0, rnd(0.15, 0.6))); g.add(p); }
      return g; },
    rock(h, f, c){ return M(jitter(new THREE.IcosahedronGeometry(1, 1), 0.18, rnd(0, 9)), hMat(c || 0x8a8478, f), 0, h * 0.3, 0, 0, rnd(0, 6), 0, V3(h * 1.3, h * 0.8, h)); }
  };
  // 每種棲地：外圈（近排、遠排）各放什麼、地面顏色、展台前緣的地被顏色
  const HAB = {
    rain:  { tall:['palm', 'broad', 'palm', 'bigleaf'], low:['bigleaf', 'bush', 'grass'], th:[2.4, 3.8], gnd:['#4a5a2a', '#5a6a32', '#3a4a22'], cover:0x5a9a34, peb:0x8a8478, leaf:[0x8a6a3a, 0x6b4a2a, 0x7a8a3a] },
    amaz:  { tall:['palm', 'broad', 'broad', 'bigleaf'], low:['bigleaf', 'bush', 'rock'], th:[2.6, 4.0], gnd:['#5a4a2c', '#6a5a36', '#4a5a2a'], cover:0x5a9432, peb:0x7a7268, leaf:[0x8a5a2a, 0x6b3f1e, 0x9a7a3a] },
    bamboo:{ tall:['bamboo', 'bamboo', 'broad'], low:['grass', 'bush', 'rock'], th:[2.6, 3.6], gnd:['#5a6a34', '#6a7a3c', '#4a5a2c'], cover:0x6aa83a, peb:0x8a8a7a, leaf:[0xa8a04a, 0x8a7a3a, 0x6a7a2a] },
    mont:  { tall:['conifer', 'conifer', 'broad'], low:['grass', 'rock', 'bush'], th:[2.6, 4.2], gnd:['#4a5a34', '#5a6a3c', '#3e4a2c'], cover:0x5a8a3a, peb:0x9a968a, leaf:[0x7a5a2a, 0x5a4a2a, 0x8a6a3a] },
    dry:   { tall:['acacia', 'acacia', 'bush'], low:['grass', 'rock', 'grass'], th:[1.8, 2.8], gnd:['#a08a5a', '#b89a64', '#8a7448'], cover:0xa8a05a, peb:0xb09a7a, leaf:[0xb8a060, 0x9a8048] },
    sav:   { tall:['palm', 'acacia', 'bush'], low:['grass', 'rock', 'grass'], th:[2.2, 3.4], gnd:['#9a8050', '#a8905a', '#7a6a42'], cover:0x9aa050, peb:0xa8927a, leaf:[0xa89050, 0x8a7040] },
    au:    { tall:['treefern', 'gum', 'treefern', 'broad'], low:['bigleaf', 'bush', 'grass'], th:[2.4, 4.0], gnd:['#4a4a2a', '#5a5a32', '#3a3e22'], cover:0x5a9434, peb:0x7a7a70, leaf:[0x8a6a3a, 0x6a4a2a, 0x9a8a4a] }
  };
  const habCache = {};
  // 換成 Tripo AI 的模型（沒有模型的種類，或還沒載好時，先用上面程式拼的低多邊形）
  const HAB_PROP = { palm:['palm'], bamboo:['bamboo'], broad:['tree_a', 'tree_b'], grass:['lt_grass'], bigleaf:['hb_alocasia', 'rosette'], bush:['fern'], rock:['rock1'],
    conifer:['hb_conifer'], acacia:['hb_acacia'], treefern:['hb_treefern'], gum:['hb_gum'] };
  const hpMats = {};
  function habSwap(o, kind, fog, seq){
    const L = HAB_PROP[kind]; if (!L) return;
    const name = L[seq % L.length];
    loadProp(name).then(m => {
      const b0 = new THREE.Box3().setFromObject(o), s0 = b0.getSize(new THREE.Vector3());
      const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3());
      const k = Math.min(s0.y / sz.y, 1.4 * Math.max(s0.x, s0.z) / Math.max(sz.x, sz.z));
      m.scale.multiplyScalar(k); const c = b.getCenter(new THREE.Vector3()).multiplyScalar(k);
      m.position.set(-c.x, -b.min.y * k, -c.z); m.rotation.y = rnd(0, 6.28);
      m.traverse(x => { if (!x.isMesh) return; x.userData.keep = true;
        const key = name + '|' + fog; if (!hpMats[key]){ const mm = x.material.clone(); mm.color.lerp(HZ, fog * 0.55); mm.emissive = HZ.clone().convertSRGBToLinear().multiplyScalar(fog * 0.4); if (mm.emissiveMap !== undefined) mm.emissiveMap = null; hpMats[key] = mm; }
        x.material = hpMats[key]; });
      const keep = o.children.slice(); keep.forEach(x => { o.remove(x); x.geometry && x.geometry.dispose(); });
      o.add(m);
    }).catch(() => {});
  }
  // 一個不規則、邊緣淡出的地面貼圖（樹樁周圍的棲地地面）
  function habGround(cols){
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    for (let k = 0; k < 90; k++){ const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.6) * 110; g.fillStyle = cols[k % cols.length]; g.globalAlpha = 0.35;
      g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, rnd(16, 40), rnd(12, 30), rnd(0, 3), 0, 6.28); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in';
    const rg = g.createRadialGradient(128, 128, 40, 128, 128, 126); rg.addColorStop(0, 'rgba(0,0,0,0.85)'); rg.addColorStop(0.6, 'rgba(0,0,0,0.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthWrite:false, toneMapped:false }));
    m.rotation.x = -Math.PI / 2; m.position.y = GROUND_Y - 0.02; m.renderOrder = -7; return m;
  }
  function buildHab(code){
    const b = HAB[BIOME[code]]; if (!b) return null;
    const g = new THREE.Group(); g.add(habGround(b.gnd));
    const items = [];
    let seq = 0;
    const add = (kind, h, f, a, r) => { const o = bake(H[kind](h, f)); o.position.set(Math.cos(a) * r, GROUND_Y, Math.sin(a) * r); o.rotation.y = rnd(0, 6.28);
      o.userData.dir = V3(Math.cos(a), 0, Math.sin(a)); o.userData.k = 1; g.add(o); items.push(o); habSwap(o, kind, f, seq++); };
    // 近排：矮的植物、石頭（貼著樹樁外面）；中排：高的樹；遠排：再高一點、霧更濃
    const N1 = 16, N2 = 13, N3 = 11;
    for (let k = 0; k < N1; k++){ const a = k / N1 * 6.28 + rnd(-0.12, 0.12); add(b.low[k % b.low.length], rnd(0.35, 0.65), 0.12, a, rnd(3.1, 3.6)); }
    for (let k = 0; k < N2; k++){ const a = (k + 0.5) / N2 * 6.28 + rnd(-0.1, 0.1); add(b.tall[k % b.tall.length], rnd(b.th[0], b.th[1]) * 0.85 * (b.tall[k % b.tall.length] === 'bigleaf' ? 0.4 : 1), 0.28, a, rnd(4.3, 5.1)); }
    for (let k = 0; k < N3; k++){ const a = k / N3 * 6.28 + rnd(-0.15, 0.15); add(b.tall[(k + 1) % b.tall.length], rnd(b.th[0], b.th[1]) * 1.1 * (b.tall[(k + 1) % b.tall.length] === 'bigleaf' ? 0.45 : 1), 0.5, a, rnd(6.0, 7.2)); }
    g.userData.items = items; g.userData.b = b;
    return g;
  }
  // 展台前緣（鏡頭這一側）和兩側補一圈低矮地被：草叢、小石頭、落葉。都很矮，不會擋到標本
  function frontRing(g, code){
    const b = HAB[BIOME[code]]; if (!b || g.userData.ring) return; g.userData.ring = 1;
    const grp = new THREE.Group(); grp.userData.keep = true;
    const blade = leafGeo(0.2, 0.025, 0.5, false, 5), bm = leafMat(b.cover), bm2 = leafMat(dk(b.cover, 1.15));
    const pebG = jitter(new THREE.IcosahedronGeometry(1, 1), 0.2, 4), pm = mat(b.peb), pm2 = mat(dk(b.peb, 0.85));
    const spots = [];
    for (let k = 0; k < 26; k++){
      const off = Math.PI + (k / 25 - 0.5) * 4.2 + rnd(-0.06, 0.06);   // 以鏡頭方向為中心，往兩側展開約 240°
      let r = rnd(1.3, 1.75); const [x0, z0] = at(off, 1);
      let x = x0 * r, z = z0 * r; let n = 0; while (slabFrac(x, z) > 0.9 && n++ < 30){ r *= 0.97; x = x0 * r; z = z0 * r; }
      spots.push([x, z, k]);
    }
    spots.forEach(([x, z, k]) => {
      const kind = k % 3;
      if (kind === 0){ const t = new THREE.Group(); for (let j = 0; j < 7; j++){ const p = new THREE.Group(); p.rotation.y = rnd(0, 6.28); p.position.set(rnd(-0.04, 0.04), 0, rnd(-0.04, 0.04)); const s = rnd(0.6, 1.1); p.add(M(blade, j % 2 ? bm : bm2, 0, 0, 0, rnd(0.2, 0.7), 0, 0, V3(s, s, s))); t.add(p); }
        t.position.set(x, 0.005, z); grp.add(swayIt(t, 0.05, rnd(1.2, 2))); }
      else if (kind === 1){ for (let j = 0; j < 2; j++){ const s = rnd(0.03, 0.06); grp.add(M(pebG, j ? pm2 : pm, x + rnd(-0.06, 0.06), s * 0.35, z + rnd(-0.06, 0.06), 0, rnd(0, 6), 0, V3(s * 1.3, s * 0.7, s))); } }
      else { const lg = litter(4, b.leaf, () => [x + rnd(-0.08, 0.08), 0.008 + rnd(0, 0.01), z + rnd(-0.08, 0.08)]); lg.userData.keep = true; grp.add(lg); }
    });
    grp.traverse(o => { if (o.isMesh) o.userData.keep = true; });
    g.add(grp);
  }
  let hab = null, habGrow = 1, habAt = 0;
  const _hc = new THREE.Vector3();
  function setHab(code){
    const next = code && BIOME[code] ? (habCache[code] || (habCache[code] = buildHab(code))) : null;
    if (next === hab) return;
    if (hab) scene.remove(hab);
    hab = next; if (hab){ scene.add(hab); habGrow = reduce ? 1 : 0; habAt = performance.now(); }
  }
  // 每幀：鏡頭那一側的植物縮進地面，背面和兩側的長出來
  function tickHab(now){
    if (!hab) return;
    if (habGrow < 1) habGrow = Math.min(1, (now - habAt) / 900);
    const e = 1 - Math.pow(1 - habGrow, 3);
    _hc.copy(camera.position).setY(0); const cl = _hc.length() || 1; _hc.multiplyScalar(1 / cl);
    hab.userData.items.forEach(o => {
      const d = o.userData.dir.dot(_hc), want = d > -0.05 ? 0 : d > -0.3 ? (-0.05 - d) / 0.25 : 1;   // 只留在標本後半圈（跟著鏡頭轉）
      o.userData.k += (want - o.userData.k) * 0.1;
      const s = Math.max(0.001, o.userData.k * e); o.scale.set(s, s, s); o.visible = s > 0.02;
    });
  }
  const cache = {};
  let cur = null, grow = 1, growAt = 0, fadeK = 0;
  const fp = new THREE.Vector3(), fc = new THREE.Vector3();
  function fadeTo(){
    const goal = Math.min(1, Math.max(0, (0.95 - view.zoom) / 0.35));   // zoom 越小鏡頭越近：0.95 開始淡，0.6 最淡
    fadeK += (goal - fadeK) * 0.12;
    fc.copy(camera.position).setY(0).normalize();
    cur.traverse(o => {
      if (!o.isMesh || o.userData.keep || !o.visible) return;
      if (!o.userData.fadeMat){ o.userData.fadeMat = true; o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.userData.op0 = m.opacity; m.userData.tr0 = m.transparent; }); }
      o.getWorldPosition(fp); fp.y = 0;
      const front = fp.lengthSq() > 0.01 ? Math.max(0, fp.normalize().dot(fc)) : 0;   // 1 = 正擋在鏡頭和標本之間
      const block = front > 0.4 ? Math.min(1, (front - 0.4) / 0.3) * 0.85 : 0;   // 平常：正擋在甲蟲前面的也半透明，不會遮住標本
      const a = 1 - Math.max(block, fadeK * (0.55 + 0.4 * front));
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        m.opacity = m.userData.op0 * a; m.transparent = a < 0.999 || m.userData.tr0; m.depthWrite = a > 0.97;
      });
    });
  }
  // 47. 沒有專屬造景的種類：照產地借用同一個地區的造景（吉丁蟲來自東南亞 → 菲律賓的造景）
  function decorBorrow(code){
    const fix = { RGR:'1100', JWL:'1601', GRB:'1200', TLA:'1500', TLS:'JBF' }; if (fix[code] && BUILD[fix[code]]) return fix[code];
    const sp = specimens.find(x => x.code === code); if (!sp || !sp.origin) return null;
    const reg = o => { o = o || ''; return /澳洲/.test(o) ? 'au' : /印尼|菲律賓|婆羅洲|東南亞|緬甸|馬來|泰國/.test(o) ? 'sea' : /非洲|阿拉伯/.test(o) ? 'af' : /秘魯|南美|圭亞那|巴西|亞馬遜/.test(o) ? 'sa' : ''; };
    const r = reg(sp.origin); if (!r) return null;
    const m = specimens.find(x => x.code !== code && BUILD[x.code] && reg(x.origin) === r); return m ? m.code : null;
  }
  function set(code){
    let next = null;
    // 造景出錯也不能擋住標本：失敗就退回只有年輪木片
    if (code && !BUILD[code]){ const bc = decorBorrow(code); if (bc) BUILD[code] = BUILD[bc]; }   // 新種先借用相近的造景
    if (code && BUILD[code]){ try { next = cache[code] || (cache[code] = BUILD[code]()); if (!next.userData.fit){ next.userData.fit = 1; fitAll(next); } frontRing(next, code); } catch (e){ console.warn('造景建立失敗', code, e); BUILD[code] = null; } }
    try { setHab(code); } catch (e){ console.warn('棲地建立失敗', code, e); }
    if (next === cur) return;
    if (cur) root.remove(cur);
    cur = next;
    if (cur){ root.add(cur); grow = reduce ? 1 : 0; growAt = performance.now(); }
  }
  function tick(now){
    tickHab(now);
    if (!cur) return;
    // 造景黏在展台上，跟標本一起轉；鏡頭放大時慢慢變透明（擋在鏡頭前面的淡得最多），縮小回來就恢復
    root.rotation.y = 0;
    fadeTo(now);
    if (grow < 1){ grow = Math.min(1, (now - growAt) / 650); const e = 1 + 2.2 * Math.pow(grow - 1, 3) + 1.2 * Math.pow(grow - 1, 2); cur.scale.set(1, Math.max(0.001, e), 1); }
    const t = now / 1000;
    sway.forEach(s => { if (s.o.parent) s.o.rotation.z = s.o.userData.base + Math.sin(t * s.speed + s.ph) * s.amp; });
  }
  // 先在背景蓋好（換到這隻時就不用當場建）
  function prep(code){
    if (code && !BUILD[code]){ const bc = decorBorrow(code); if (bc) BUILD[code] = BUILD[bc]; }
    if (!code || !BUILD[code]) return null;
    try { const g = cache[code] || (cache[code] = BUILD[code]()); if (!g.userData.fit){ g.userData.fit = 1; fitAll(g); } frontRing(g, code); if (BIOME[code] && !habCache[code]) habCache[code] = buildHab(code); return g; } catch (e){ return null; }
  }
  return { set, tick, prep, has:code => !!BUILD[code] };
})();
// 預熱：閒下來時把下一隻／上一隻的模型和造景先送去編譯著色器，換過去時才不會卡一下
// 等玩家停手 1.5 秒以上、瀏覽器也閒著，再做會卡一下的預熱（不然剛好在滑的時候會頓一下）
let calmAct = 0;
['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, () => { calmAct = performance.now(); }, { passive:true, capture:true }));
function whenCalm(fn, tries){
  tries = tries == null ? 12 : tries;
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => {
    if (tries > 0 && performance.now() - calmAct < 1500){ setTimeout(() => whenCalm(fn, tries - 1), 1000); return; }
    fn();
  }, { timeout:3000 });
}
// 等著色器在背景編譯完再接下去（KHR_parallel_shader_compile：問「編好了沒」不會卡住；手機的 Chrome、Safari 大多支援）
// 不支援的瀏覽器：等一段固定時間
function afterCompiled(r, fn, wait){
  let gl, ext; try { gl = r.getContext(); ext = gl.getExtension('KHR_parallel_shader_compile'); } catch (e){}
  if (!ext){ setTimeout(fn, wait || 1200); return; }
  const t0 = performance.now();
  const chk = () => {
    let done = true;
    try { done = (r.info.programs || []).every(p => gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)); } catch (e){}
    if (done || performance.now() - t0 > 8000) fn(); else setTimeout(chk, 150);
  };
  setTimeout(chk, 100);
}
const warmed = new WeakSet();
const warmRT = new THREE.WebGLRenderTarget(16, 16); warmRT.texture.encoding = THREE.sRGBEncoding;
function warmGL(j){
  const idle = window.requestIdleCallback || (f => setTimeout(f, 300));
  idle(() => {
    if (j === active) return;
    const c = cache[j], g = c && c.entry ? c.entry.group : null, d = diorama.prep(keyOf(specimens[j]));
    if ((!g || warmed.has(g)) && (!d || warmed.has(d))) return;
    const w = new THREE.Group();
    const parts = [g, d].filter(o => o && !o.parent);
    if (!parts.length) return;
    // 畫一次到 16×16 的看不見畫布：著色器編譯好、貼圖也先上傳到顯示卡（大貼圖第一次上傳在手機上很花時間）
    // 分兩步：先送去編譯（不卡，顯示卡在背景編），等編好、玩家停手時再畫一次（這時只剩上傳貼圖）
    parts.forEach(o => w.add(o)); w.visible = true; scene.add(w);
    try { renderer.compile(scene, camera); } catch (e){}
    parts.forEach(o => w.remove(o)); scene.remove(w);
    afterCompiled(renderer, () => whenCalm(() => {
      const ps = parts.filter(o => !o.parent && !warmed.has(o));
      if (!ps.length) return;
      ps.forEach(o => w.add(o)); scene.add(w);
      const prev = renderer.getRenderTarget();
      try { renderer.setRenderTarget(warmRT); renderer.render(scene, camera); } catch (e){}
      renderer.setRenderTarget(prev);
      ps.forEach(o => { w.remove(o); warmed.add(o); }); scene.remove(w);
    }));
  }, { timeout:3000 });
}

let firstShow = true;
function show(i, opts){
  opts = opts || {};
  if (i === active && !opts.force) return;
  if (highCtrl){ highCtrl.abort(); highCtrl = null; }
  active = i;
  if (!opts.quiz && Math.abs(view.zoom - 1) > 0.02) partFocus = { theta:view.theta, phi:1.12, zoom:1, back:true };   // 換下一隻時，放大的鏡頭慢慢回到原本距離
  const spec = specimens[i];
  if (owned(i) && !save.seen[keyOf(spec)]){ save.seen[keyOf(spec)] = true; persist(); }
  if (owned(i) && !opts.quiz) bumpTask('view', keyOf(spec));
  renderDex();
  renderNav();
  setFx(rarityOf(spec), owned(i), level(i));
  diorama.set(opts.quiz ? null : keyOf(spec));   // 猜剪影時不放造景，免得洩漏答案
  infoEl.classList.add('swap');
  $('label').classList.add('swap');
  setTimeout(() => { if (active === i){ renderInfo(i); infoEl.classList.remove('swap'); $('label').classList.remove('swap'); } }, reduce ? 0 : 180);
  if (opts.quiz) setFx('R', false);
  else history.replaceState(null, '', '#' + encodeURIComponent(keyOf(spec)));
  // 分頁標題跟著標本走（猜剪影和還沒收集的不寫名字，免得洩漏答案）
  document.title = !opts.quiz && owned(i) ? (spec.short || spec.name) + ' · 素樞 SKELIO' : '素樞 SKELIO';
  if (current){ if (revealGlow > 0) setRevealGlow(current, 0); scene.remove(current); current = null; }
  detailBtn.hidden = true;
  setStatus('LOADING');
  ensure(i).then(entry => {
    if (active !== i) return;
    current = entry.group;
    fitPhone();
    setSilhouette(current, !owned(i) || !!opts.quiz);
    if (owned(i) && !opts.quiz && shinyShown(i)) setShiny(current, tintOf(i)[1]);
    bugLayer(current); scene.add(current);
    view.targetY = (current.userData.height || 1) * 0.45;
    appear = reduce ? 1 : 0; actLog('shown'); homeT4 = performance.now() + HOME_FIRST_MS;
    revealSpin = opts.reveal && !reduce ? 1 : 0;
    revealGlow = revealSpin ? 1 : 0;
    wakeOk = owned(i) && !opts.quiz && !reduce;
    wakeAmp = 1;
    wakeAt = performance.now() + (revealSpin ? 1900 : 650);
    setStatus('');
    bootDone();
    syncDetail();
    // 背景預載下一隻和上一隻（第一次開網頁時等開場收起後再載，不跟第一隻搶下載與解壓）
    // 手機或省流量模式：不預載 2 MB 以上的大模型，免得跟玩家正在做的事搶網路
    // 手機載的是手機版（大模型也只有 1.2 MB 左右），一樣先預載，不然每換一隻都要當場下載、解壓；只有省流量模式才不預載大模型
    const lean = !!(navigator.connection && navigator.connection.saveData);
    // 剛打開網頁時，電腦版先不預載 2.6 MB 的大模型：玩家還沒切換，不必一開就多抓
    const warm = (j, light) => { if ((lean || (light && !LEAN_MODELS)) && packedModel[specimens[j].model]){ setTimeout(() => warmGL(j), 2500); return; } ensure(j).then(() => setTimeout(() => warmGL(j), 400)).catch(() => {}); };
    const warmNext = light => { if (active !== i) return; warm((i + 1) % N, light); warm((i - 1 + N) % N, light); };
    if (firstShow){ firstShow = false; setTimeout(() => warmNext(true), 1500); } else warmNext();
    // 再往外一圈也先載（連續滑兩下也不用等）：等前後兩隻好了、閒下來再抓，省流量模式不做
    if (!lean) setTimeout(() => { if (active !== i) return; const go = () => { if (active === i){ warm((i + 2) % N, true); warm((i - 2 + N) % N, true); } }; Promise.all([cache[(i + 1) % N], cache[(i - 1 + N) % N]].map(c => c ? c.promise.catch(() => {}) : null)).then(() => setTimeout(go, 1200)); }, 2000);
    trimCache();
  }).catch(err => {
    console.error('模型載入失敗', spec.model, err);
    if (active === i) setStatus('載入失敗');
    bootModel = true; bootDone();
  });
}

/* ── 開箱 ── */
/* ── 每週主題甲蟲：每週一換一種，抽到牠的機率提高 ── */
function weeklyIndex(){
  const pool = specimens.map((s, i) => i).filter(i => !specimens[i].retired);
  if (!pool.length) return -1;
  const wk = Math.floor((Date.now() / 864e5 + 3) / 7);   // 週一換
  return pool[wk % pool.length];
}
// 下週主題：只給系列線索（沒收集到的不劇透名字）
function weeklyNext(){
  const pool = specimens.map((s, i) => i).filter(i => !specimens[i].retired);
  if (!pool.length) return '';
  const i = pool[(Math.floor((Date.now() / 864e5 + 3) / 7) + 1) % pool.length], s = specimens[i];
  if (owned(i)) return s.name;
  const ser = SERIES.find(x => x.codes.includes(s.code));
  return (ser ? ser.name.replace('系列', '') + '・' : '') + '？？？';
}
function renderWeekly(){
  const el = $('weekly'), i = weeklyIndex();
  if (!el || i < 0) return;
  const s = specimens[i], d = new Date(), left = (8 - (d.getDay() || 7)) % 7 || 7;
  // 還沒收集：給系列當線索，點一下就切到牠（看剪影和線索）
  const ser = SERIES.find(x => x.codes.includes(s.code));
  el.innerHTML = '<b>本週主題</b><em>' + esc(owned(i) ? s.name : (ser ? ser.name.replace('系列', '') + '・' : '') + '？？？') + '</em><span>機率提高 · 還有 ' + left + ' 天</span>';
  el.title = '本週主題甲蟲：抽到同稀有度時，有比較高的機率是牠。點一下看牠。下週：' + weeklyNext();
  if (!el.dataset.wired){ el.dataset.wired = 1; el.setAttribute('role', 'button'); el.tabIndex = 0;
    const go = () => { const w = weeklyIndex(); if (w >= 0 && typeof show === 'function'){ sfx.tap(); show(w); } };
    el.addEventListener('click', go); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); go(); } }); }
}
function drawIndex(){
  const roll = Math.random();
  let rar = roll < RARITY.SSR.rate ? 'SSR' : roll < RARITY.SSR.rate + RARITY.SR.rate ? 'SR' : 'R';
  if (rar === 'R' && save.pity >= PITY - 1) rar = 'SR';   // 保底
  if (rar === 'R' && !save.pulls) rar = 'SR';              // 第一抽保證 SR 以上
  if (rar === 'R' && timeBuff().weekend && Math.random() < 0.15) rar = 'SR';   // 週末加碼
  let pool = specimens.map((s, i) => i).filter(i => rarityOf(specimens[i]) === rar);
  if (!pool.length) pool = specimens.map((s, i) => i);
  let i = pool[Math.floor(Math.random() * pool.length)];
  const wk = weeklyIndex();
  if (wk >= 0 && pool.includes(wk) && Math.random() < 0.3) return wk;   // 本週主題：同稀有度裡機率提高
  // 抽到重複時，有一半機率再抽一次同稀有度，讓收集比較順
  if (owned(i) && pool.some(j => !owned(j)) && Math.random() < 0.5) i = pool[Math.floor(Math.random() * pool.length)];
  return i;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const gachaEl = $('gacha'), crateEl = $('crate'), tipEl = $('gachaTip');
let pulling = false, openCrate = null;
// 羽化時機光圈：從 2.2 倍縮到 0.6 倍，縮到 1 倍（虛線圈）那一刻最準
let ringT0 = 0, ringOn = false;
function ringPhase(){ return ((performance.now() - ringT0) / RING_MS) % 1; }
const RING_HIT = 0.75;   // 縮到 1 倍的位置：2.2 - 1.6 × 0.75 = 1
// 像素畫面用的圓圈：在小畫布上逐格畫出像素圓（實線＝縮小的光圈、虛線＝目標），放大時不柔化
const PX_RING = (function(){
  const make = (dash, thick) => { const n = 48, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#fff';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){ const dx = x + 0.5 - n / 2, dy = y + 0.5 - n / 2, r = Math.hypot(dx, dy);
      if (r <= n / 2 - 0.5 && r > n / 2 - 0.5 - thick && (!dash || Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 24) % 2 === 0)) g.fillRect(x, y, 1, 1); }
    return 'url(' + c.toDataURL() + ')'; };
  try { document.documentElement.style.setProperty('--px-ring', make(false, 2)); document.documentElement.style.setProperty('--px-ring-dash', make(true, 2)); document.documentElement.style.setProperty('--px-ring-band', make(false, 5)); } catch (e){}
  return true;
})();
function ringStart(){
  ringT0 = performance.now(); ringOn = true;
  const sh = $('tShrink'), goal = $('tGoal');
  (function step(){
    if (!ringOn) return;
    const p = ringPhase();
    sh.style.transform = 'scale(' + (2.2 - 1.6 * p).toFixed(3) + ')';
    sh.style.opacity = p > 0.92 ? (1 - p) / 0.08 : Math.min(1, p / 0.12);
    goal.classList.toggle('hit', Math.abs(p - RING_HIT) < 0.06);
    requestAnimationFrame(step);
  })();
}
function ringJudge(){
  ringOn = false;
  const d = Math.abs(ringPhase() - RING_HIT);
  return reduce ? 'good' : d < 0.06 ? 'perfect' : d < 0.14 ? 'good' : 'miss';
}
function showJudge(j){
  const el = $('judge');
  el.className = 'judge' + (j === 'perfect' ? ' perfect' : '');
  el.textContent = j === 'perfect' ? '完美羽化！' : j === 'good' ? '不錯！' : '差一點…';
  if (j === 'miss'){ el.classList.add('miss'); void el.offsetWidth; el.classList.add('go'); tone(330, 0, 0.16, 'triangle', 0.035); return; }
  void el.offsetWidth; el.classList.add('go');
  if (j === 'perfect'){ [1047, 1319, 1568, 2093].forEach((fq, k) => tone(fq, k * 0.05, 0.35, 'sine', 0.05)); buzz([20, 40, 30]); }
  else tone(988, 0, 0.18, 'sine', 0.05);
}
// 依羽化時機替每隻標本擲異色
/* ── 個體尺寸：每隻抽到的成蟲都有自己的體長；打破這一種的最大紀錄就有獎勵（重複抽到也有東西可以追） ── */
const RECORD_SPORES = { R:20, SR:40, SSR:80 };
/* ── 館長等級：收新種、破紀錄、收異色、養出成蟲都會加經驗；等級越高，解鎖越多標本櫃木材 ── */
const WOODS = [['walnut', '胡桃木', 1], ['oak', '橡木', 3], ['cherry', '櫻桃木', 5], ['ebony', '黑檀木', 8], ['gold', '鎏金', 12]];
const xpNeed = lv => 60 * lv + 20 * lv * lv;             // 從 lv 升到 lv+1 要的經驗
function curLevel(){ let lv = 1, x = save.xp || 0; while (x >= xpNeed(lv)){ x -= xpNeed(lv); lv++; } return { lv, x, need:xpNeed(lv) }; }
function addXp(n){
  if (!n) return;
  const before = curLevel().lv;
  save.xp = (save.xp || 0) + n;
  const c = curLevel();
  if (c.lv > before){
    const w = WOODS.find(w => w[2] === c.lv);
    setTimeout(() => { sfx.up(); toast('館長升到 Lv.' + c.lv + '！' + (w ? '解鎖' + w[1] + '標本櫃，點標本櫃右上角的館長牌換上' : ''), 3600); }, 1600);
  }
  renderCurator();
}
function renderCurator(){
  const el = $('curator');
  if (!el) return;
  const c = curLevel();
  el.innerHTML = '館長 <b>Lv.' + c.lv + '</b><i style="--p:' + (c.x / c.need * 100).toFixed(0) + '%"></i><em class="cur-tip">換木材</em>';
  el.title = '館長 Lv.' + c.lv + ' · 經驗 ' + c.x + '/' + c.need + ' · 點一下換標本櫃木材';
  document.querySelector('.tray').dataset.wood = cabBtn.dataset.wood = save.wood || 'walnut';
}
function xpFor(results){
  return results.reduce((s, r) => s + (r.stage !== 'adult' ? 2 : r.isNew ? 40 : 8) + (r.record ? 15 : 0) + (r.shiny ? (r.shinyNew ? 30 : 10) : 0), 0);
}
const SIZE_TIERS = [[0.3, '小型'], [0.55, '中型'], [0.75, '大型'], [0.9, '特大'], [2, '極大']];
function sizeRange(spec){ const sz = parseFloat(spec.size) || 60; return [Math.round(sz * 0.55), Math.round(sz * 1.12)]; }
function sizeTier(spec, mm){ const [a, b] = sizeRange(spec), f = (mm - a) / (b - a); return SIZE_TIERS.find(t => f < t[0])[1]; }
function bestMm(spec){ const k = keyOf(spec); return Math.max(save.big[k] || 0, (save.breed && save.breed.best[k]) || 0); }
function rollSize(results, j){
  const boost = j === 'perfect' ? 0.12 : j === 'good' ? 0.05 : 0;
  results.forEach(r => {
    if (r.stage !== 'adult') return;
    const spec = specimens[r.i], [a, b] = sizeRange(spec), k = keyOf(spec);
    // 大多是中小型；偶爾抽到很大的。野外抽到的最多到上限的 98%，剩下的要靠飼育追
    let f = Math.pow(Math.random(), 1.6) * 0.72 + boost * Math.random();
    if (Math.random() < 0.03 + boost * 0.2) f = 0.8 + Math.random() * 0.18;
    const mm = Math.round((a + (b - a) * Math.min(0.98, f)) * 10) / 10, prev = bestMm(spec);
    r.mm = mm; r.tier = sizeTier(spec, mm);
    if (prev && mm > prev){ r.record = true; r.recBonus = RECORD_SPORES[r.rar] || 20; }
    save.big[k] = Math.max(save.big[k] || 0, mm);
  });
}
function rollShiny(results, j){
  results.forEach(r => {
    if (r.stage && r.stage !== 'adult') return;
    if (Math.random() >= SHINY_RATE[j]) return;
    const k = keyOf(specimens[r.i]), m = shinyMask(r.i);
    r.shiny = true;
    r.tint = timeBuff().night && Math.random() < 0.4 ? MOON_TINT : Math.floor(Math.random() * 4);
    r.shinyNew = !(m & (1 << r.tint));
    save.shinyT[k] = m | (1 << r.tint);
    save.shinyPick[k] = r.tint;
    save.shiny[k] = (save.shiny[k] || 0) + 1;
    delete save.shinyOff[k];
  });
  if (j === 'perfect') save.perfects++;
  persist();
}
/* ── 立體甲蟲蛹：土堆剖面裡看得到地底的蛹室，蛹在蛹室裡脫殼羽化，成蟲再挖開土鑽出地面
      （真實的順序：甲蟲不會帶著蛹爬出來，而是在地底的蛹室羽化，等身體變硬後才出土） ── */
const pupa3d = (function(){
  const canvas = $('pupa3d');
  let r3;
  try { r3 = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true }); }
  catch (e){ let f = 0; return { warm(){}, begin(){ f = 0; }, skin(){}, glow(){}, pace(){}, digAt(){ f += 0.04; return 1; }, coverTo(x){ f = Math.max(f, x); }, coverFrac(){ return f; }, coverClear(){ f = 1; }, surge(){} }; }
  guardContext(canvas);
  r3.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r3.outputEncoding = THREE.sRGBEncoding;
  r3.toneMapping = THREE.ACESFilmicToneMapping;
  r3.setClearColor(0x000000, 0);
  r3.localClippingEnabled = true;
  const sc = new THREE.Scene();
  // 畫布鋪滿整個開箱畫面，土塊和光點可以飛到任何地方；用 view offset 讓土堆仍然對準蛹室的位置
  gachaEl.insertBefore(canvas, gachaEl.querySelector('.crate-wrap'));
  r3.setPixelRatio(pixelRatioFor(1.5));
  const render3 = pixelPass(r3);
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 600);
  let fitKey = '';
  function fit(){
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    const a = canvas.getBoundingClientRect(), b = crateEl.getBoundingClientRect();
    const key = [W, H, a.left, a.top, b.left, b.top, b.width, b.height].map(Math.round).join(',');
    if (key === fitKey) return;
    fitKey = key;
    r3.setSize(W, H, false);
    cam.aspect = b.width / b.height;
    cam.setViewOffset(b.width, b.height, a.left - b.left, a.top - b.top, W, H);
    cam.updateProjectionMatrix();
  }
  cam.position.set(0, 1.35, 4.1);
  cam.lookAt(0, 0.4, 0);
  sc.environment = studioEnv(r3);
  sc.add(new THREE.HemisphereLight(0xfffbe8, 0x3a2a18, sc.environment ? 0.35 : 0.6));
  const key = new THREE.DirectionalLight(0xfff0d6, 1.35); key.position.set(3, 5, 4); sc.add(key);
  const rim = new THREE.DirectionalLight(0xe8ffd0, 0.85); rim.position.set(-4, 3, -3); sc.add(rim);
  const glowLight = new THREE.PointLight(0xffffff, 0, 6); glowLight.position.set(0, 0.45, 1.2); sc.add(glowLight);

  // 大場景：一整片森林地面延伸到遠方，霧氣把遠處融進天空；蛹埋在正中間的土堆裡
  const SKY = 0xe4e9d0;
  sc.fog = new THREE.Fog(SKY, 10, 28);
  const sun = new THREE.DirectionalLight(0xfff2d0, 0.55); sun.position.set(-5, 8, 2); sc.add(sun);
  const floorTex = (function(){
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#5e4a2e'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 70; k++){   // 青苔與落葉堆成的斑塊
      g.fillStyle = ['rgba(104,140,62,.35)', 'rgba(86,66,40,.35)', 'rgba(140,120,70,.3)', 'rgba(70,96,44,.3)'][k % 4];
      g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 26, 6 + Math.random() * 18, Math.random() * 3, 0, 7); g.fill();
    }
    for (let k = 0; k < 1400; k++){ g.fillStyle = Math.random() < 0.55 ? 'rgba(40,28,14,.4)' : 'rgba(230,220,170,.22)'; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(92, 92); return t;
  })();
  const occ = new THREE.Mesh(new THREE.CircleGeometry(260, 64), new THREE.MeshStandardMaterial({ map:floorTex, roughness:1 }));
  // 天空：一個大圓頂，下緣跟霧同色，地平線才不會有一條硬邊
  (function(){
    const g = new THREE.SphereGeometry(180, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position, col = [];
    const top = new THREE.Color(0xa9cdb4).convertSRGBToLinear(), mid = new THREE.Color(0xd2e2c6).convertSRGBToLinear(), low = new THREE.Color(SKY).convertSRGBToLinear(), c = new THREE.Color();
    for (let k = 0; k < p.count; k++){ const h = p.getY(k) / 180; if (h < 0.12) c.copy(low).lerp(mid, h / 0.12); else c.copy(mid).lerp(top, Math.min(1, (h - 0.12) / 0.6)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.BackSide, fog:false, depthWrite:false, toneMapped:false })));
  })();
  occ.rotation.x = -Math.PI / 2; occ.position.y = -0.003; sc.add(occ);
  const sway = [];
  const scn = new THREE.Group();
  (function scenery(){
    const L = h => new THREE.Color(h).convertSRGBToLinear();
    const M = (h, o) => new THREE.MeshStandardMaterial(Object.assign({ color:L(h), roughness:0.95, flatShading:true }, o || {}));
    // 鏡頭到土堆之間留空，不擋住視線
    const clear = (x, z) => z > -0.6 && Math.abs(x) < 1.7 + Math.max(0, z) * 0.45;
    const spot = (r0, r1, a0, a1) => { for (let t = 0; t < 30; t++){ const a = rnd(a0, a1), r = rnd(r0, r1), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!clear(x, z)) return [x, z]; } return [Math.cos(a0) * r1, Math.sin(a0) * r1]; };
    const lumpy = (g, amt) => { const p = g.attributes.position; for (let k = 0; k < p.count; k++){ const x = p.getX(k), y = p.getY(k), z = p.getZ(k), n = 1 + amt * Math.sin(x * 5.3 + z * 3.1) * Math.cos(y * 4.7 - x * 2.3); p.setXYZ(k, x * n, y * n, z * n); } g.computeVertexNormals(); return g; };
    // 遠方的樹：樹幹＋幾團樹冠，圍在後方
    const bark = M(0x5e4630), leafs = [M(0x4f7d34), M(0x6a9a3f), M(0x3f6a2c), M(0x86ad52)];
    const crown = lumpy(new THREE.IcosahedronGeometry(1, 1), 0.12);
    for (let k = 0; k < 26; k++){
      const [x, z] = spot(12, 24, Math.PI * 1.02, Math.PI * 1.98), t = new THREE.Group(), h = rnd(3, 5.5);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, h, 7), bark); trunk.position.y = h / 2; t.add(trunk);
      for (let b = 0; b < 4; b++){ const rt = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 5), bark), pv = new THREE.Group(); rt.rotation.z = -1.2; rt.position.set(0.3, 0.08, 0); pv.add(rt); pv.rotation.y = b * 1.57 + rnd(-0.3, 0.3); t.add(pv); }
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.2, 5), bark); br.position.set(0.35, h * 0.62, 0); br.rotation.z = -0.9; t.add(br);
      const bc = new THREE.Mesh(crown, leafs[(k + 2) % 4]); bc.position.set(0.85, h * 0.62 + 0.45, 0); bc.scale.setScalar(0.6); t.add(bc);
      for (let b = 0; b < 3; b++){ const c = new THREE.Mesh(crown, leafs[(k + b) % 4]); c.position.set(rnd(-0.5, 0.5), h + b * 0.7 - 0.2, rnd(-0.4, 0.4)); c.scale.setScalar(rnd(0.9, 1.5) * (1 - b * 0.2)); t.add(c); }
      t.position.set(x, 0, z); t.rotation.y = rnd(0, 6); scn.add(t);
    }
    // 倒在後面的朽木：改用 AI 模型（在下面 bake 之後載入）
    // 石頭
    const rockG = lumpy(new THREE.IcosahedronGeometry(1, 0), 0.18), rockM = [M(0x8a8a7a), M(0x76786a), M(0x9a9682)];
    const capRock = M(0x6f9a3c), capG2 = new THREE.SphereGeometry(0.8, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    for (let k = 0; k < 14; k++){
      const [x, z] = spot(1.9, 7, 0, Math.PI * 2), r = new THREE.Mesh(rockG, rockM[k % 3]), s = rnd(0.12, 0.42); r.scale.set(s * rnd(1, 1.6), s * rnd(0.6, 1), s); r.position.set(x, s * 0.3, z); r.rotation.y = rnd(0, 6); scn.add(r);
      if (k % 2 === 0){ const c = new THREE.Mesh(capG2, capRock); c.position.y = 0.62; c.scale.set(0.9, 0.4, 0.9); r.add(c); }   // 半數石頭頂上長苔
      for (let b = 0; b < 2; b++){ const pb = new THREE.Mesh(rockG, rockM[(k + b + 1) % 3]), ps = s * rnd(0.2, 0.35); pb.scale.set(ps, ps * 0.7, ps); pb.position.set(x + rnd(-1, 1) * s * 1.6, ps * 0.3, z + rnd(-1, 1) * s * 1.6); scn.add(pb); }
    }
    // 蕨類：一片片往外彎的葉子
    const frond = new THREE.ConeGeometry(0.11, 1.1, 4); frond.translate(0, 0.55, 0); frond.scale(1, 1, 0.25);
    const fernM = [M(0x5f9438), M(0x7aab45)];
    for (let k = 0; k < 16; k++){
      const [x, z] = spot(1.8, 6.5, Math.PI * 0.9, Math.PI * 2.1), f = new THREE.Group(), n = 6 + (k % 3);
      for (let b = 0; b < n; b++){ const l = new THREE.Mesh(frond, fernM[b % 2]); l.rotation.set(0, b / n * Math.PI * 2, 0); l.rotateX(rnd(0.7, 1.1)); f.add(l); }
      f.position.set(x, 0, z); f.scale.setScalar(rnd(0.5, 1.05)); scn.add(f);
    }
    // 香菇
    const capG = new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), stemG = new THREE.CylinderGeometry(0.04, 0.05, 0.22, 8);
    const capM = [M(0xd8b58a), M(0xc9774f), M(0xeee2c6)], stemM = M(0xf1ead6);
    for (let k = 0; k < 9; k++){
      const [x, z] = spot(1.6, 4.5, 0, Math.PI * 2), m = new THREE.Group(), s = rnd(0.6, 1.4);
      const st = new THREE.Mesh(stemG, stemM); st.position.y = 0.11; m.add(st);
      const cp = new THREE.Mesh(capG, capM[k % 3]); cp.position.y = 0.2; cp.scale.y = 0.7; m.add(cp);
      m.position.set(x, 0, z); m.scale.setScalar(s); scn.add(m);
    }
    // 一叢叢草、一片片落葉（同一個形狀畫很多次，省效能）
    const dummy = new THREE.Object3D();
    const blade = new THREE.ConeGeometry(0.035, 0.38, 3); blade.translate(0, 0.19, 0);
    const grassI = new THREE.InstancedMesh(blade, M(0x6aa83a), 900);
    for (let k = 0; k < 900; k++){
      const [x, z] = spot(1.45, 11, 0, Math.PI * 2);
      dummy.position.set(x + rnd(-0.08, 0.08), 0, z + rnd(-0.08, 0.08)); dummy.rotation.set(rnd(-0.4, 0.4), rnd(0, 6), rnd(-0.4, 0.4)); dummy.scale.setScalar(rnd(0.6, 1.5)); dummy.updateMatrix();
      grassI.setMatrixAt(k, dummy.matrix);
    }
    scn.add(grassI);
    const leafG = new THREE.CircleGeometry(0.09, 5); leafG.scale(1, 0.55, 1); leafG.rotateX(-Math.PI / 2);
    const leafI = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ roughness:1, side:THREE.DoubleSide }), 500), lc = [0x9a6a33, 0x7e5428, 0xa8833c, 0x667a30, 0x744022].map(L);
    for (let k = 0; k < 500; k++){
      const [x, z] = spot(1.3, 9, 0, Math.PI * 2);
      dummy.position.set(x, 0.006 + k * 0.00001, z); dummy.rotation.set(rnd(-0.15, 0.15), rnd(0, 6), rnd(-0.15, 0.15)); dummy.scale.setScalar(rnd(0.7, 1.6)); dummy.updateMatrix();
      leafI.setMatrixAt(k, dummy.matrix); leafI.setColorAt(k, lc[k % lc.length]);
    }
    scn.add(leafI);
  })();
  // 靜態造景全部依材質合併成幾個網格：原本四百多次繪製，合併後只剩十幾次（手機才跑得動）
  (function bake(){
    scn.updateMatrixWorld(true);
    const buckets = new Map(), inst = [];
    scn.traverse(o => {
      if (o.isInstancedMesh){ inst.push(o); return; }
      if (!o.isMesh) return;
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!buckets.has(o.material)) buckets.set(o.material, []);
      buckets.get(o.material).push(g);
    });
    buckets.forEach((gs, m) => {
      let n = 0; gs.forEach(g => { n += g.attributes.position.count; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      gs.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); });
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      sc.add(new THREE.Mesh(bg, m));
    });
    inst.forEach(o => { o.parent.remove(o); sc.add(o); });
  })();
  // AI 模型造景：土堆後方的朽木、樹樁、石頭、菇、落葉堆（都放在鏡頭和土堆之間的空地以外）
  [['diglog', 2.8, -3.1, -2.6, 1.75], ['fernstump', 1.5, 3.3, -2.9, 2.2], ['rocks', 1.0, 2.3, -1.3, 0.6], ['shrooms', 0.6, -1.9, -1.1, 1.0],
   ['mound', 1.4, -4.3, -1.0, 0.3], ['branch', 1.5, 0.9, -3.3, -0.4], ['root', 2.2, 5.8, -4.4, 1.2], ['leaves', 1.3, -2.0, -3.9, 0.8], ['acorns', 0.45, 1.6, -0.9, 0]]
    .forEach(([n, w, x, z, ry]) => propAt(sc, n, w, x, 0, z, ry));
  for (let k = 0; k < 8; k++){   // 土堆後方再多幾棵 AI 樹，跟低多邊形的樹混在一起
    const a = Math.PI * (1.12 + k * 0.11), r = 7 + (k % 3) * 2.2, n = k % 2 ? 'tree_b' : 'tree_a';
    propAt(sc, n, 0, Math.cos(a) * r, 0, Math.sin(a) * r, k * 2.3, (n === 'tree_a' ? 3.6 : 4.6) + (k % 3) * 0.5).then(t => {
      // 跟首頁一樣：遠一點的樹顏色淡一點、融進霧色
      if (t) t.traverse(m => { if (m.isMesh){ m.material = m.material.clone(); const f = 0.2 + (r - 7) * 0.05; m.material.color.lerp(new THREE.Color(SKY), f); m.material.emissive = new THREE.Color(SKY).multiplyScalar(0.12 + f * 0.5); } });
    });
  }
  [[-2.6, -1.7, 0.9], [2.9, -1.9, 1.0], [-5.2, -2.6, 1.2], [4.6, -1.4, 0.8]].forEach(([x, z, w], k) => propAt(sc, 'fern', w, x, 0, z, k * 1.3));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map:radialTexture([[0, 'rgba(60,40,20,0.45)'], [0.6, 'rgba(60,40,20,0.12)'], [1, 'rgba(60,40,20,0)']]), transparent:true, depthWrite:false }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.004; sc.add(ground);

  // 土堆：起伏的半球，上面有洞口和幾撮草
  const soilMat = new THREE.MeshStandardMaterial({ color:new THREE.Color(0x6b4a2b).convertSRGBToLinear(), roughness:1, flatShading:true });
  const darkSoil = new THREE.MeshStandardMaterial({ color:new THREE.Color(0x4a321c).convertSRGBToLinear(), roughness:1, flatShading:true });
  const MR = 1.15;
  // 不要正圓：用角度讓輪廓有凸有凹、一邊高一邊低（剖面那條線 z=0 上不變，切面才對得上）
  function lumpy(x, y, z){
    const th = Math.atan2(z, x), w = Math.sin(th) * Math.sin(th);
    const k = 1 + w * (0.17 * Math.sin(3 * th + 0.7) + 0.1 * Math.sin(5 * th + 2.1));
    const h = 1 + w * 0.2 * Math.sin(2 * th + 0.9) + 0.06 * Math.sin(x * 5.3 + z * 4.1);
    return [x * k, y * h, z * k];
  }
  const moundGeo = new THREE.SphereGeometry(MR, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const mp = moundGeo.attributes.position;
  for (let k = 0; k < mp.count; k++){
    const x = mp.getX(k), y = mp.getY(k), z = mp.getZ(k);
    const n = 1 + 0.08 * Math.sin(x * 7.1 + z * 3.3) * Math.cos(z * 6.7 - x * 2.1) + 0.04 * Math.sin(y * 11 + x * 5);
    mp.setXYZ(k, ...lumpy(x * n, y * n, z * n));
  }
  moundGeo.computeVertexNormals();
  // 剖面：土堆前半切掉，露出切面和蛹室
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const moundMat = soilMat.clone(); moundMat.clippingPlanes = [cutPlane]; moundMat.side = THREE.DoubleSide;
  const mound = new THREE.Mesh(moundGeo, moundMat);
  sc.add(mound);
  const MY = 0.75, CH = { y:0.5, rx:0.56, ry:0.36 };   // 土堆高度比例；蛹室位置與大小（土堆本身的座標）
  const faceTex = (function(){
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#7a5634'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 12; k++){ g.fillStyle = 'rgba(40,25,12,' + (0.06 + Math.random() * 0.1) + ')'; g.fillRect(0, k * 22 + Math.random() * 10, 256, 6 + Math.random() * 10); }   // 一層層的土
    for (let k = 0; k < 900; k++){ g.fillStyle = Math.random() < 0.6 ? 'rgba(30,18,8,.45)' : 'rgba(255,240,210,.25)'; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 2); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const faceShape = new THREE.Shape();
  faceShape.absarc(0, 0, MR * 0.98, 0, Math.PI, false);
  faceShape.lineTo(MR * 0.98, 0);
  const chPath = new THREE.Path(); chPath.absellipse(0, CH.y, CH.rx, CH.ry, 0, Math.PI * 2, true); faceShape.holes.push(chPath);
  const face = new THREE.Mesh(new THREE.ShapeGeometry(faceShape, 48), new THREE.MeshStandardMaterial({ map:faceTex, roughness:1 }));
  mound.add(face);
  // 蛹室：幼蟲用體液把內壁抹得很光滑
  const cave = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color:new THREE.Color(0x8a6340).convertSRGBToLinear(), roughness:0.55, side:THREE.DoubleSide }));
  cave.scale.set(CH.rx, CH.ry, 0.34); cave.position.y = CH.y;
  mound.add(cave);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.48, 20), new THREE.MeshStandardMaterial({ color:new THREE.Color(0x24170b).convertSRGBToLinear(), roughness:1 }));
  hole.rotation.x = -Math.PI / 2; hole.position.y = MR + 0.02;
  mound.add(hole); hole.visible = false;
  const grassMat = new THREE.MeshStandardMaterial({ color:new THREE.Color(0x6aa83a).convertSRGBToLinear(), roughness:0.8, flatShading:true });
  const grass = [];
  for (let t = 0; t < 6; t++){
    const a = t / 6 * Math.PI * 2 + 0.4, th = 0.75 + (t % 2) * 0.25;
    const tuft = new THREE.Group();
    tuft.position.set(Math.cos(a) * Math.sin(th) * MR, Math.cos(th) * MR, Math.sin(a) * Math.sin(th) * MR);
    for (let b = 0; b < 3; b++){
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.3 + b * 0.06, 4), grassMat);
      blade.position.y = 0.15; blade.rotation.z = (b - 1) * 0.35; blade.rotation.x = (b % 2 - 0.5) * 0.4;
      tuft.add(blade);
    }
    mound.add(tuft);
    grass.push(tuft);
  }

  grass.forEach(t => { if (t.position.z > -0.15) t.visible = false; });   // 切掉的前半邊不長草
  // 噴出來的土塊
  const clumpGeo = new THREE.IcosahedronGeometry(0.09, 0);
  const clumps = [];
  for (let k = 0; k < 36; k++){
    const m = new THREE.Mesh(clumpGeo, k % 4 === 0 ? darkSoil : soilMat);
    const s = 0.6 + Math.random() * 1.0;
    m.scale.setScalar(s);
    sc.add(m);
    clumps.push({ m, s, home:new THREE.Vector3(), v:new THREE.Vector3(), spin:new THREE.Vector3(), live:false });
  }
  // 十連：主土堆四周再隆起九個小土堆，羽化時一起炸開
  const sideG = new THREE.SphereGeometry(0.42, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), sides = [];
  [[-2.2, -0.9], [2.3, -1.0], [-1.4, -2.3], [1.3, -2.5], [0, -3.1], [-3.3, -2.2], [3.3, -2.3], [-2.6, 0.6], [2.7, 0.5]].forEach(([x, z]) => {
    const m = new THREE.Mesh(sideG, soilMat); m.position.set(x, 0, z); m.visible = false; sc.add(m); sides.push(m);
  });
  function groundY(x, z){
    const R = MR * mound.scale.x, hh = MR * mound.scale.y, r = Math.hypot(x, z);
    return r < R ? hh * Math.sqrt(1 - (r / R) * (r / R)) : 0;
  }
  function resetClumps(){
    clumps.forEach(c => {
      const a = Math.PI + Math.random() * Math.PI, rr = 0.15 + Math.random() * 0.6;   // 只放在後半邊
      c.home.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
      c.home.y = groundY(c.home.x, c.home.z) + 0.04 * c.s;
      c.m.position.copy(c.home);
      c.m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      c.v.set(0, 0, 0); c.spin.set(0, 0, 0); c.live = false;
    });
  }
  function launch(c, up, out){
    const d = Math.hypot(c.m.position.x, c.m.position.z) || 1;
    c.v.set(c.m.position.x / d * out, up, c.m.position.z / d * out);
    c.spin.set(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5);
    c.live = true;
  }

  // 蛹：輪廓旋轉成形的身體、一節一節的腹部環、頭、長角芽、翅芽、收在胸前的腳
  const prof = [[0.001, 0], [0.12, 0.08], [0.22, 0.2], [0.31, 0.38], [0.38, 0.58], [0.42, 0.8], [0.44, 1.0], [0.43, 1.15], [0.38, 1.3], [0.27, 1.42], [0.12, 1.49], [0.001, 1.51]]
    .map(p => new THREE.Vector2(p[0], p[1]));
  function profR(y){
    for (let k = 1; k < prof.length; k++){
      if (y <= prof[k].y){ const a = prof[k - 1], b = prof[k], t = (y - a.y) / (b.y - a.y); return a.x + (b.x - a.x) * t; }
    }
    return 0;
  }
  const allMats = { body:[], ring:[], pad:[], leg:[] };
  const geo = {
    body: new THREE.LatheGeometry(prof, 56),
    head: new THREE.SphereGeometry(0.25, 28, 18),
    pad:  new THREE.SphereGeometry(0.2, 22, 14),
    knob: new THREE.SphereGeometry(1, 16, 12)
  };
  function buildHalf(plane){
    const g = new THREE.Group();
    const m = {};
    Object.keys(allMats).forEach(role => {
      m[role] = new THREE.MeshStandardMaterial({ roughness:role === 'pad' ? 0.35 : 0.45, metalness:0.05, side:THREE.DoubleSide, clippingPlanes:[plane] });
      allMats[role].push(m[role]);
    });
    g.add(new THREE.Mesh(geo.body, m.body));
    [0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72].forEach(y => {   // 腹節多一點、細一點，比較像真的蛹
      const t = new THREE.Mesh(new THREE.TorusGeometry(profR(y) + 0.003, 0.014, 8, 56), m.ring);
      t.rotation.x = Math.PI / 2; t.position.y = y;
      g.add(t);
    });
    const head = new THREE.Mesh(geo.head, m.body);
    head.scale.set(1, 0.85, 0.95); head.position.set(0, 1.58, 0.05);
    g.add(head);
    const horn = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.72, 0.08), new THREE.Vector3(0, 1.93, 0.16), new THREE.Vector3(0, 2.12, 0.1), new THREE.Vector3(0, 2.24, -0.02)]);
    for (let k = 0; k <= 26; k++){   // 角鞘：很多顆重疊成一根平滑、越來越細的角
      const s = new THREE.Mesh(geo.knob, m.body);
      s.position.copy(horn.getPoint(k / 26));
      s.scale.setScalar(0.12 - k * 0.0034);
      g.add(s);
    }
    // 前胸背板的殼：頭後面一片微微隆起的盾
    const shield = new THREE.Mesh(geo.head, m.ring);
    shield.scale.set(1.12, 0.5, 0.9); shield.position.set(0, 1.4, 0.07); g.add(shield);
    // 觸角鞘：貼在頭兩側往下彎
    [-1, 1].forEach(sd => {
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(sd * 0.1, 1.62, 0.2), new THREE.Vector3(sd * 0.2, 1.5, 0.26), new THREE.Vector3(sd * 0.22, 1.36, 0.27)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.018, 5), m.leg));
    });
    // 腹部兩側一排氣孔（蛹也是用氣孔呼吸），尾端一根小刺
    const spirM = new THREE.MeshStandardMaterial({ color:0x2a1a0c, roughness:0.6, clippingPlanes:[plane], side:THREE.DoubleSide });
    [0.23, 0.37, 0.51, 0.65, 0.79].forEach(y => [-1, 1].forEach(sd => {
      const sp = new THREE.Mesh(geo.knob, spirM), r = profR(y);
      sp.position.set(sd * r * 0.92, y, r * 0.38); sp.scale.set(0.012, 0.022, 0.012); g.add(sp);
    }));
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), m.ring); tail.position.y = -0.05; tail.rotation.x = Math.PI; g.add(tail);
    [-1, 1].forEach(sd => {
      const pad = new THREE.Mesh(geo.pad, m.pad);
      pad.scale.set(0.55, 1.55, 0.42); pad.position.set(sd * 0.27, 0.8, 0.36);
      pad.rotation.set(0, sd * 0.35, sd * 0.22);
      g.add(pad);
      for (let j = 0; j < 3; j++){
        const y0 = 1.3 - j * 0.05, y1 = 0.66 - j * 0.1, x0 = sd * (0.07 + j * 0.05), x1 = sd * (0.09 + j * 0.055);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x0, y0, profR(y0) * 0.97),
          new THREE.Vector3((x0 + x1) / 2 + sd * 0.04, (y0 + y1) / 2, profR((y0 + y1) / 2) + 0.09),
          new THREE.Vector3(x1, y1, profR(y1) + 0.02)
        ]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.028, 6), m.leg));
      }
    });
    return g;
  }
  const baseR = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.003), baseL = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.003);
  const planeR = baseR.clone(), planeL = baseL.clone();
  const pupa = new THREE.Group();
  const halfR = buildHalf(planeR), halfL = buildHalf(planeL);
  pupa.add(halfR, halfL);
  sc.add(pupa);
  // 背上發光的裂縫（準備羽化時出現）
  const crackPts = [];
  for (let y = 0.12; y <= 1.46; y += 0.06) crackPts.push(new THREE.Vector3(0, y, profR(y) + 0.012));
  const crackMat = new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0, toneMapped:false, depthWrite:false });
  const crack = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crackPts), 40, 0.016, 6), crackMat);
  pupa.add(crack);
  // 羽化時中間冒出的光
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map:radialTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]), transparent:true, depthWrite:false, opacity:0 }));
  core.position.y = 0.85;
  pupa.add(core);

  const glowCol = new THREE.Color(RARITY.R.color);
  const target = { body:new THREE.Color(), ring:new THREE.Color(), pad:new THREE.Color(), leg:new THREE.Color() };
  function skin(p){
    target.body.set(p[1]).convertSRGBToLinear(); target.ring.set(p[2]).convertSRGBToLinear(); target.pad.set(p[3]).convertSRGBToLinear(); target.leg.set(p[4]).convertSRGBToLinear();
    if (!running) Object.keys(allMats).forEach(role => allMats[role].forEach(m => m.color.copy(target[role])));
  }
  function glow(c){ glowCol.set(c).convertSRGBToLinear(); core.material.color.copy(glowCol); tier = c === LEAK.SSR ? 2 : c === LEAK.SR ? 1 : 0; }
  let paceF = 1;
  function pace(f){ paceF = f; }

  /* ── 撥土與羽化的特效：一顆顆 3D 土塊、土粒、塵煙、從縫隙透出的光芒與光點 ── */
  const lin3 = h => new THREE.Color(h).convertSRGBToLinear();
  const tmp = new THREE.Vector3(), tmp3 = new THREE.Vector3(), tmp4 = new THREE.Vector3();
  const topSoil = new THREE.MeshStandardMaterial({ color:lin3(0x8a6644), roughness:1, flatShading:true });
  const chunkMats = [soilMat, darkSoil, topSoil, soilMat];
  // 土堆表面：頂上長苔蘚、往下是深色腐葉土，顏色不要太花
  const mossA = new THREE.MeshStandardMaterial({ color:lin3(0x3f5422), roughness:0.95, flatShading:true });
  const mossB = new THREE.MeshStandardMaterial({ color:lin3(0x4d6428), roughness:0.95, flatShading:true });
  const humus = new THREE.MeshStandardMaterial({ color:lin3(0x5a3d24), roughness:1, flatShading:true });
  const matFor = (d, k) => d.y > 0.78 ? (k % 3 ? mossA : mossB) : d.y > 0.55 ? [mossA, humus, humus, soilMat, mossB][k % 5] : [soilMat, humus, soilMat, darkSoil][k % 4];
  // 三種不規則的土塊形狀（用位置算出來的起伏，共用頂點才不會裂開）
  const chunkGeos = [0, 1, 2].map(s => {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    for (let k = 0; k < p.count; k++){
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const n = 1 + 0.2 * Math.sin(x * 4.7 + s * 2.1 + y * 3.3) * Math.cos(z * 5.1 - s * 1.3) + 0.08 * Math.sin(y * 9 + z * 7 + s);
      p.setXYZ(k, x * n, y * n * 0.78, z * n);
    }
    g.computeVertexNormals();
    return g;
  });
  const bladeGeo = new THREE.ConeGeometry(0.07, 0.95, 4); bladeGeo.translate(0, 0.47, 0);
  const coverG = new THREE.Group(); mound.add(coverG);
  const chunks = [], UP = new THREE.Vector3(0, 1, 0);
  function addChunk(d, r, s, inner){
    const m = new THREE.Mesh(chunkGeos[chunks.length % 3], inner ? darkSoil : matFor(d, chunks.length));
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rnd(0, 6.28)));
    const c = { m, home:d.clone().multiplyScalar(r), q, s, v:new THREE.Vector3(), spin:new THREE.Vector3(), on:true, fly:false, popAt:0, age:0 };
    m.userData.c = c;
    if (!inner && d.y > 0.55 && Math.random() < 0.3){
      for (let b = 0; b < 2 + (Math.random() < 0.5 ? 1 : 0); b++){
        const bl = new THREE.Mesh(bladeGeo, grassMat);
        bl.position.set(rnd(-0.3, 0.3), 0.6, rnd(-0.3, 0.3)); bl.rotation.set(rnd(-0.45, 0.45), 0, rnd(-0.45, 0.45));
        m.add(bl);
      }
    }
    coverG.add(m); chunks.push(c);
  }
  (function(){
    // 外層：土堆前半邊鋪滿土塊（黃金角分佈，間距平均才不會有破洞）；內層再補一圈較深的土
    const golden = Math.PI * (3 - Math.sqrt(5));
    [[1000, 0.98, 0.15, 0.2, false], [440, 0.74, 0.16, 0.21, true]].forEach(([M, rr, s0, s1, inner]) => {
      for (let k = 0; k < M; k++){
        const y = 1 - (k + 0.5) / M * 2, r = Math.sqrt(1 - y * y), th = golden * k;
        const d = new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);
        if (d.y < -0.02 || d.z < -0.04) continue;
        const L = lumpy(d.x, d.y, d.z), len = Math.hypot(...L);
        addChunk(d.set(L[0] / len, L[1] / len, L[2] / len), MR * rr * len * rnd(0.94, 1.06), rnd(s0, s1) * rnd(0.85, 1.25), inner);
      }
    });
  })();
  // 土塊用 InstancedMesh 一次畫完（一種形狀＋材質一次），原本的網格搬到圖層 1：不畫，只給手指的射線打
  const chunkBuckets = new Map(), bladeKids = [];
  chunks.forEach(c => {
    c.m.layers.set(1);
    c.m.children.forEach(b => { b.layers.set(1); bladeKids.push(b); });
    const key = c.m.geometry.uuid + c.m.material.uuid;
    if (!chunkBuckets.has(key)) chunkBuckets.set(key, { geo:c.m.geometry, mat:c.m.material, list:[] });
    chunkBuckets.get(key).list.push(c);
  });
  chunkBuckets.forEach(b => { b.im = new THREE.InstancedMesh(b.geo, b.mat, b.list.length); b.im.frustumCulled = false; sc.add(b.im); });
  const bladeIM = new THREE.InstancedMesh(bladeGeo, grassMat, Math.max(1, bladeKids.length)); bladeIM.frustumCulled = false; sc.add(bladeIM);
  function syncChunks(){
    sc.updateMatrixWorld();
    chunkBuckets.forEach(b => {
      let n = 0;
      for (const c of b.list){ if (!c.m.visible || c.m.scale.x < 0.0005) continue; c.m.updateMatrixWorld(); b.im.setMatrixAt(n++, c.m.matrixWorld); }
      b.im.count = n; b.im.instanceMatrix.needsUpdate = true;
    });
    let n = 0;
    for (const bl of bladeKids){ if (!bl.parent.visible || bl.parent.scale.x < 0.0005) continue; bl.updateMatrixWorld(); bladeIM.setMatrixAt(n++, bl.matrixWorld); }
    bladeIM.count = n; bladeIM.instanceMatrix.needsUpdate = true;
  }
  let coverN = chunks.length, coverLeft = 0, lastPop = 0;
  function coverReset(show){
    chunks.forEach(c => {
      if (c.m.parent !== coverG) coverG.add(c.m);
      c.m.position.copy(c.home); c.m.quaternion.copy(c.q); c.m.scale.setScalar(c.s); c.age = -1;
      c.on = show; c.fly = false; c.popAt = 0; c.m.visible = show;
    });
    coverN = chunks.length; coverLeft = show ? coverN : 0;
  }
  const coverFrac = () => coverN ? 1 - coverLeft / coverN : 1;
  const leakNow = () => coverLeft > 0 ? coverFrac() : 0;
  const center = new THREE.Vector3(0, 0.2, 0);
  // 一塊土被撥開：脫離土堆、往外和往鏡頭噴出、翻滾，帶出土粒和一小團塵煙
  function pop(c, push, k){
    if (!c.on) return;
    c.on = false; coverLeft--;
    sc.attach(c.m);
    tmp.copy(c.m.position).sub(center).normalize();
    tmp.z *= 0.35; tmp.normalize();   // 往兩側和上方噴，少往鏡頭飛（太近會變得巨大）
    c.v.copy(tmp).multiplyScalar(k * rnd(1.0, 2.2));
    c.v.y += k * rnd(1.4, 2.8);
    c.v.z += k * rnd(0.05, 0.45);   // 稍微往鏡頭噴，太多會變得巨大
    if (push) c.v.add(push);
    c.spin.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)).multiplyScalar(k);
    c.fly = true; c.age = 0; c.ws = c.m.scale.x; c.crumbled = false;
    emitGrains(c.m.position, Math.round(6 + 8 * k), 1.1 * k, 1.6 * k);
    if (Math.random() < 0.6) emitDust(c.m.position, 0.55 + 0.3 * k);
    const now = performance.now();
    if (now - lastPop > 45){ lastPop = now; tone(80 + Math.random() * 90, 0, 0.07, 'triangle', 0.035); }
  }
  // 沒在撥、或用鍵盤挖：土從頂上和外層開始鬆落
  function coverTo(f, gentle){
    let guard = 0;
    while (coverLeft > 0 && coverFrac() < f && guard++ < 400){
      let best = null, bs = -1;
      for (let t = 0; t < 8; t++){
        const c = chunks[Math.floor(Math.random() * chunks.length)];
        if (!c.on) continue;
        const sc2 = c.home.y + c.home.length() + Math.random() * 0.6;
        if (sc2 > bs){ bs = sc2; best = c; }
      }
      if (!best) best = chunks.find(c => c.on);
      if (!best) break;
      pop(best, null, gentle ? 0.45 : 1);
    }
  }
  // 手指撥到哪裡：從畫面位置往場景打幾條射線，打到的土塊就飛出去，方向跟著手指
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); ray.layers.set(1);
  const OFFS = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]];
  function digAt(cx, cy, rad, dx, dy){
    if (!coverLeft) return 0;
    const r = canvas.getBoundingClientRect();
    const live = chunks.filter(c => c.on).map(c => c.m);
    const push = new THREE.Vector3(dx || 0, -(dy || 0), 0).multiplyScalar(0.06).clampLength(0, 2.4);
    let n = 0;
    for (const o of OFFS){
      ndc.set((cx + o[0] * rad - r.left) / r.width * 2 - 1, -(cy + o[1] * rad - r.top) / r.height * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hit = ray.intersectObjects(live, false)[0];
      if (hit && hit.object.userData.c.on){ pop(hit.object.userData.c, push, 1); n++; }
    }
    return n;
  }
  // 挖開了：剩下的土在 0.35 秒內一起炸開
  function coverClear(){
    if (reduce){ chunks.forEach(c => { if (c.on){ c.on = false; c.m.visible = false; } }); coverLeft = 0; return; }
    if (!coverLeft) return;
    chunks.forEach(c => { if (c.on) c.popAt = T + Math.random() * 0.35; });
    emitDust(tmp3.set(0, 0.45, 0.7), 1.5); shock(0.7);
    sfx.dig();
  }

  // 粒子共用的圓點貼圖
  const dotTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
  // 土粒
  const GN = 700, gPos = new Float32Array(GN * 3).fill(-99), gCol = new Float32Array(GN * 3), gVel = new Float32Array(GN * 3), gLife = new Float32Array(GN);
  const grainGeo = new THREE.BufferGeometry();
  grainGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  grainGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  const grains = new THREE.Points(grainGeo, solidCutout(new THREE.PointsMaterial({ size:0.05, map:dotTex, vertexColors:true, alphaTest:0.4 })));
  grains.frustumCulled = false; sc.add(grains);
  const GRAIN_COLS = [0x6b4a2b, 0x4a321c, 0x8a6644, 0xa38059, 0x3a2614].map(lin3);
  let gi = 0;
  function emitGrains(p, n, spread, up){
    for (let k = 0; k < n; k++){
      const i = gi++ % GN, j = i * 3, c = GRAIN_COLS[Math.floor(Math.random() * GRAIN_COLS.length)];
      gPos[j] = p.x + rnd(-0.05, 0.05); gPos[j + 1] = p.y + rnd(-0.05, 0.05); gPos[j + 2] = p.z + rnd(-0.05, 0.05);
      gVel[j] = rnd(-1, 1) * spread; gVel[j + 1] = rnd(0.3, 1) * up; gVel[j + 2] = rnd(-0.6, 1.2) * spread;
      gCol[j] = c.r; gCol[j + 1] = c.g; gCol[j + 2] = c.b;
      gLife[i] = rnd(0.9, 1.8);
    }
  }
  // 光點：稀有度的顏色，會閃爍、慢慢上升
  const SN = 520, sPos = new Float32Array(SN * 3).fill(-99), sCol = new Float32Array(SN * 3), sVel = new Float32Array(SN * 3), sLife = new Float32Array(SN), sMax = new Float32Array(SN), sPh = new Float32Array(SN);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size:0.1, map:dotTex, vertexColors:true, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false }));
  sparks.frustumCulled = false; sc.add(sparks);
  // 像素模式：土粒和光點改成方塊，尺寸放大一點，低解析度下才不會消失
  function pixelParticles(on){
    grains.material.map = on ? null : dotTex; grains.material.size = on ? 0.075 : 0.05; grains.material.alphaTest = on ? 0 : 0.4; grains.material.needsUpdate = true;
    sparks.material.map = on ? null : dotTex; sparks.material.size = on ? 0.09 : 0.1; sparks.material.needsUpdate = true;
  }
  pixelParticles(PIXEL.on);
  pixelHooks.push(on => { pixelParticles(on); r3.setPixelRatio(pixelRatioFor(1.5)); fitKey = ''; });
  let si2 = 0, sparkAcc = 0;
  function emitSparks(p, n, speed, rise, spread){
    for (let k = 0; k < n; k++){
      const i = si2++ % SN, j = i * 3;
      sPos[j] = p.x + rnd(-1, 1) * spread; sPos[j + 1] = p.y + rnd(-1, 1) * spread; sPos[j + 2] = p.z + rnd(-1, 1) * spread;
      tmp4.set(rnd(-1, 1), rnd(-0.3, 1), rnd(-0.5, 1)).normalize().multiplyScalar(speed * rnd(0.3, 1));
      sVel[j] = tmp4.x; sVel[j + 1] = tmp4.y + rise; sVel[j + 2] = tmp4.z;
      sLife[i] = sMax[i] = rnd(0.8, 1.9); sPh[i] = rnd(0, 6.28);
    }
  }
  // 塵煙：一團團變大、變淡
  const dustTex = radialTexture([[0, 'rgba(150,115,80,0.7)'], [0.5, 'rgba(130,100,70,0.3)'], [1, 'rgba(120,90,60,0)']]);
  const dusts = [];
  for (let k = 0; k < 44; k++){
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:dustTex, transparent:true, depthWrite:false, opacity:0 }));
    s.visible = false; sc.add(s);
    dusts.push({ s, v:new THREE.Vector3(), life:0, max:1, size:1 });
  }
  let di = 0;
  function emitDust(p, size, vel){
    const d = dusts[di++ % dusts.length];
    d.s.position.copy(p);
    if (vel) d.v.copy(vel); else d.v.set(rnd(-0.3, 0.3), rnd(0.2, 0.5), rnd(0, 0.4));
    d.life = d.max = rnd(0.9, 1.5); d.size = size; d.s.visible = true; d.s.material.rotation = rnd(0, 6);
  }
  // 羽化衝擊波：地面上擴散的光環
  const shockMat = new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false });
  const shockM = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), shockMat);
  shockM.position.y = 0.03; sc.add(shockM);
  let shockT = -1, shockK = 1;
  function shock(k){ shockT = 0; shockK = k; }
  // 光芒：從蛹室放射出來，被前面的土塊擋住，只有縫隙看得到
  const rayTex = (function(){
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.translate(128, 128);
    for (let k = 0; k < 22; k++){
      g.rotate(Math.PI * 2 / 22);
      const w = 4 + Math.random() * 12, L = 70 + Math.random() * 56, gr = g.createLinearGradient(0, 0, 0, -L);
      gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-w * 0.1, 0); g.lineTo(-w / 2, -L); g.lineTo(w / 2, -L); g.lineTo(w * 0.1, 0); g.fill();
    }
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, 44); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(-44, -44, 88, 88);
    return new THREE.CanvasTexture(c);
  })();
  const rays = new THREE.Sprite(new THREE.SpriteMaterial({ map:rayTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false, opacity:0 }));
  sc.add(rays);
  // 還沒挖開時：土堆像在呼吸，縫隙裡飄出稀有度顏色的光點，地上一圈淡淡的光，告訴你「裡面有東西」
  const moteTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
  const motes = [];
  for (let k = 0; k < 22; k++){
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map:moteTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false, opacity:0 }));
    sc.add(m); motes.push({ m, t:Math.random() * 3, life:2.2 + Math.random() * 1.6, p:new THREE.Vector3(), dx:0, dz:0 });
  }
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.75, 48), new THREE.MeshBasicMaterial({ map:radialTexture([[0, 'rgba(255,255,255,0)'], [0.62, 'rgba(255,255,255,0)'], [0.8, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false, opacity:0 }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.02; sc.add(halo);
  function lure(dt, onK){
    coverG.scale.setScalar(1 + onK * 0.014 * Math.sin(T * 2.4));
    halo.material.color.copy(glowCol); halo.material.opacity = onK * (0.22 + 0.12 * Math.sin(T * 2.4)) * (1 + tier * 0.4);
    motes.forEach(o => {
      o.t += dt;
      if (o.t > o.life){
        o.t = 0; o.life = 2.2 + Math.random() * 1.6;
        const a = Math.random() * Math.PI, rr = Math.random() * 0.95;   // 前半邊的土堆表面
        const x = Math.cos(a) * rr * MR * mound.scale.x, z = Math.sin(a) * rr * MR * mound.scale.z;
        o.p.set(x, groundY(x, z), z); o.dx = (Math.random() - 0.5) * 0.25; o.dz = (Math.random() - 0.5) * 0.25;
      }
      const u = o.t / o.life;
      o.m.position.set(o.p.x + o.dx * u + Math.sin(T * 2 + o.life * 9) * 0.05, o.p.y + u * 1.3, o.p.z + o.dz * u);
      o.m.scale.setScalar(0.07 + 0.05 * Math.sin(o.t * 6 + o.life) * (1 - u));
      o.m.material.color.copy(glowCol); o.m.material.opacity = onK * Math.sin(Math.PI * u) * 0.95;
    });
  }
  let lureK = 0, rayK = 0, tier = 0, shake = 0, burstT = -1;
  const camBase = cam.position.clone(), camLook = new THREE.Vector3(0, 0.4, 0);
  function randomGap(){
    for (let t = 0; t < 10; t++){
      const c = chunks[Math.floor(Math.random() * chunks.length)];
      if (!c.on) return coverG.localToWorld(tmp4.copy(c.home));
    }
    return null;
  }
  // 成蟲鑽出地面：土往上噴、塵煙繞一圈散開、衝擊波、光點，越稀有越壯觀
  function emergeFX(){
    sides.forEach((m, k) => {
      if (k >= sideN || !m.visible) return;
      m.visible = false;
      if (reduce) return;
      emitGrains(m.position, 40, 1.0, 3.0); emitDust(tmp3.set(m.position.x, 0.25, m.position.z), 0.9);
      emitSparks(tmp3.set(m.position.x, 0.3, m.position.z), 14, 1.2, 0.9, 0.15);
    });
    if (reduce) return;
    emitGrains(tmp3.set(0, MR * mound.scale.y * 0.8, -0.1), 240, 1.6, 4.4);
    for (let k = 0; k < 12; k++){
      const a = k / 12 * Math.PI * 2;
      emitDust(tmp3.set(Math.cos(a) * 0.9, 0.15, Math.sin(a) * 0.9), 1.1, new THREE.Vector3(Math.cos(a) * 1.3, 0.25, Math.sin(a) * 1.3));
    }
    shock(1 + tier * 0.6);
    emitSparks(tmp3.set(0, 0.6, 0.1), [50, 140, 280][tier], 1.8 + tier * 0.8, 1.2, 0.3);
    shake = [0.012, 0.03, 0.065][tier];
    burstT = 0;
  }
  // 光突然變色：一圈光點噴出、衝擊波、鏡頭一震
  function surge(){
    if (reduce) return;
    emitSparks(tmp3.set(0, CH.y * mound.scale.y, 0.1), 180, 2.4, 0.9, 0.2);
    emitDust(tmp3.set(0, 0.3, 0.6), 1.4);
    shock(1.4); shake = 0.045; rayK = 1.7;
  }
  function fxReset(show){
    coverReset(show);
    gLife.fill(0); gPos.fill(-99); sLife.fill(0); sPos.fill(-99);
    grainGeo.attributes.position.needsUpdate = true; sparkGeo.attributes.position.needsUpdate = true;
    dusts.forEach(d => { d.life = 0; d.s.visible = false; });
    shockT = -1; shockMat.opacity = 0; rayK = 0; shake = 0; burstT = -1; sparkAcc = 0;
  }
  function fxStep(dt, opening){
    // 土塊：重力、空氣阻力、翻滾、落地彈一下
    chunks.forEach(c => {
      if (c.on && c.popAt && T >= c.popAt){ c.popAt = 0; pop(c, null, 1.35); }
      if (c.on || c.age < 0) return;
      c.age += dt;
      // 飛出去一下之後碎成土粒散掉，不會堆在蛹室前面擋住視線
      if (c.age > 0.85){
        const k = Math.min(1, (c.age - 0.85) / 0.4);
        if (!c.crumbled){ c.crumbled = true; emitGrains(c.m.position, 10, 0.5, 0.6); if (Math.random() < 0.5) emitDust(c.m.position, 0.5); }
        c.m.scale.setScalar(Math.max(0.0001, c.ws * (1 - k)));
        if (k >= 1){ c.m.visible = false; c.age = -1; c.fly = false; return; }
      }
      if (!c.fly) return;
      c.v.y -= 9.8 * dt; c.v.multiplyScalar(1 - 0.4 * dt);
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.spin.x * dt; c.m.rotation.y += c.spin.y * dt; c.m.rotation.z += c.spin.z * dt;
      const p = c.m.position, fl = (p.z > 0 ? 0 : groundY(p.x, p.z)) + c.m.scale.y * 0.7;
      if (p.y < fl){
        p.y = fl;
        if (c.v.y < -1.2){ c.v.y *= -0.32; c.v.x *= 0.6; c.v.z *= 0.6; c.spin.multiplyScalar(0.5); emitGrains(p, 4, 0.6, 0.8); if (Math.random() < 0.3) emitDust(p, 0.45); }
        else { c.v.set(0, 0, 0); c.fly = false; }
      }
    });
    // 土粒
    for (let i = 0; i < GN; i++){
      if (gLife[i] <= 0) continue;
      const j = i * 3; gLife[i] -= dt;
      if (gLife[i] <= 0){ gPos[j + 1] = -99; continue; }
      gVel[j + 1] -= 9.8 * dt;
      gPos[j] += gVel[j] * dt; gPos[j + 1] += gVel[j + 1] * dt; gPos[j + 2] += gVel[j + 2] * dt;
      const fl = (gPos[j + 2] > 0 ? 0 : groundY(gPos[j], gPos[j + 2])) + 0.015;
      if (gPos[j + 1] < fl){ gPos[j + 1] = fl; gVel[j + 1] *= -0.25; gVel[j] *= 0.5; gVel[j + 2] *= 0.5; }
    }
    grainGeo.attributes.position.needsUpdate = true; grainGeo.attributes.color.needsUpdate = true;
    // 縫隙透出來的光點：撥得越開、稀有度越高，冒得越多
    const leak = leakNow();
    if (leak > 0.04 && !reduce){
      sparkAcc += dt * leak * (4 + tier * 9);
      while (sparkAcc > 1){ sparkAcc--; const g = randomGap(); if (g) emitSparks(g, 1, 0.2, 0.55, 0.05); }
    }
    if (opening && burstT >= 0){
      burstT += dt;
      if (tier === 2 && burstT < 1.8) emitSparks(tmp3.set(rnd(-1.4, 1.4), 2.4, rnd(-0.4, 0.8)), 3, 0.3, -0.9, 0.2);   // SSR：金色光點像雨一樣落下
      if (tier >= 1 && burstT < 1.0) emitSparks(tmp3.set(0, 0.7, 0.1), 2, 1.2, 1.0, 0.2);
    }
    for (let i = 0; i < SN; i++){
      if (sLife[i] <= 0) continue;
      const j = i * 3; sLife[i] -= dt;
      if (sLife[i] <= 0){ sPos[j + 1] = -99; sCol[j] = sCol[j + 1] = sCol[j + 2] = 0; continue; }
      const drag = 1 - 1.1 * dt;
      sVel[j] *= drag; sVel[j + 1] *= drag; sVel[j + 2] *= drag;
      sPos[j] += sVel[j] * dt + Math.sin(T * 2 + sPh[i]) * 0.003; sPos[j + 1] += sVel[j + 1] * dt; sPos[j + 2] += sVel[j + 2] * dt;
      const f = sLife[i] / sMax[i], k = Math.min(1, f * 1.8) * (0.55 + 0.45 * Math.sin(T * 18 + sPh[i])) * 1.7;
      sCol[j] = glowCol.r * k; sCol[j + 1] = glowCol.g * k; sCol[j + 2] = glowCol.b * k;
    }
    sparkGeo.attributes.position.needsUpdate = true; sparkGeo.attributes.color.needsUpdate = true;
    // 塵煙
    dusts.forEach(d => {
      if (d.life <= 0) return;
      d.life -= dt;
      if (d.life <= 0){ d.s.visible = false; return; }
      const f = d.life / d.max;
      d.s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - 1.5 * dt);
      d.s.scale.setScalar(d.size * (0.35 + (1 - f) * 0.9));
      d.s.material.opacity = 0.75 * Math.min(1, f * 1.5) * Math.min(1, (1 - f) * 6 + 0.2);
    });
    // 衝擊波
    if (shockT >= 0){
      shockT += dt;
      const u = shockT / 0.8;
      if (u >= 1){ shockT = -1; shockMat.opacity = 0; }
      else { shockM.scale.setScalar(0.3 + u * 2.6 * shockK); shockMat.opacity = (1 - u) * 0.85; shockMat.color.copy(glowCol); }
    }
    // 光芒：撥土時從縫隙透出，可以羽化時微微亮，羽化瞬間爆開
    const rayGoal = coverLeft > 0 ? Math.min(1, leak * 1.7) * 0.85 : opening ? 1.4 : readyK * 0.55;
    rayK += (rayGoal - rayK) * Math.min(1, dt * (opening ? 8 : 3));
    rays.material.opacity = Math.min(1, rayK);
    lureK += ((coverLeft > 0 && !opening && !reduce ? 1 : 0) - lureK) * Math.min(1, dt * 3); lure(dt, lureK);
    rays.material.color.copy(glowCol);
    rays.material.rotation += dt * (0.25 + tier * 0.25);
    const rs = (1.3 + tier * 0.5) * (opening ? 1 + Math.min(1.6, openT * 2.2) : 1) * (0.92 + 0.08 * Math.sin(T * 3));
    rays.scale.set(rs, rs, 1);
    rays.position.set(0, CH.y * mound.scale.y, 0.05);
    // 鏡頭震動
    shake *= Math.pow(0.03, dt);
    cam.position.copy(camBase);
    const ci = reduce ? 0 : Math.pow(Math.max(0, 1 - T / 1.3), 2);   // 開場：鏡頭從高處推近土堆
    cam.position.y += 1.8 * ci; cam.position.z += 2.6 * ci;
    if (shake > 0.0008 && !reduce){ cam.position.x += rnd(-1, 1) * shake; cam.position.y += rnd(-1, 1) * shake; }
    cam.lookAt(camLook);
  }


  let running = false, T = 0, last3 = 0, openT = 0, readyK = 0, burstDone = false;
  const easeBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  let sideN = 0;
  function begin(n){
    fitKey = ''; fit();
    sideN = Math.max(0, Math.min(sides.length, (n || 1) - 1));
    sides.forEach((m, k) => { m.visible = k < sideN; m.scale.set(0.001, 0.001, 0.001); m.userData.r = rnd(0.85, 1.2); });
    mound.scale.set(0.001, 0.001, 0.001);
    resetClumps();
    fxReset(!reduce);
    T = reduce ? 3 : 0; openT = 0; readyK = 0; burstDone = reduce; paceF = 1;
    if (reduce){ mound.scale.set(1.1, MY, 1.1); }
    halfR.position.set(0, 0, 0); halfL.position.set(0, 0, 0); halfR.rotation.set(0, 0, 0); halfL.rotation.set(0, 0, 0);
    halfR.visible = halfL.visible = true;
    core.material.opacity = 0;
    if (!running){ running = true; last3 = performance.now(); requestAnimationFrame(loop); }
  }
  function loop(now){
    if (!gachaEl.classList.contains('on')){ running = false; return; }
    const dt = Math.min(0.05, (now - last3) / 1000);
    last3 = now; T += dt;
    const st = crateEl.classList, opening = st.contains('open'), ready = st.contains('ready'), shaking = st.contains('shake');

    // 1. 土堆隆起，剖面裡看得到蛹躺在蛹室 → 2. 點一下，蛹會扭動腹部（真的蛹被碰到就會這樣）
    // → 3. 可以羽化時背上的裂縫發光 → 4. 在蛹室裡脫殼，成蟲接著挖開土堆鑽出地面
    const grow = reduce ? 1 : Math.max(0.001, easeBack(Math.min(1, T / 0.6)));
    const flat = opening && !reduce ? Math.min(1, openT / 0.5) : 0;
    if (!reduce || opening) mound.scale.set(1.1 * grow * (1 + 0.15 * flat), MY * grow * (1 - 0.4 * flat), 1.1 * grow * (1 + 0.15 * flat));
    mound.position.x = shaking ? (Math.random() - 0.5) * 0.025 : 0;
    grass.forEach(t => { t.scale.set(grow / mound.scale.x, grow * 0.6 / mound.scale.y, grow / mound.scale.z); });
    sway.forEach((f, k) => { f.rotation.z = Math.sin(T * 1.1 + k) * 0.05; });
    sides.forEach((m, k) => {
      if (k >= sideN) return;
      const g2 = reduce ? 1 : Math.max(0.001, easeBack(Math.min(1, Math.max(0, (T - 0.25 - k * 0.06) / 0.5))));
      const jig = shaking && !reduce ? 1 + Math.sin(T * 19 + k * 2) * 0.04 : 1;
      if (m.visible) m.scale.set(m.userData.r * g2, 0.75 * g2 * jig, m.userData.r * g2);
    });
    if (!burstDone && opening){
      // 成蟲挖開土：土塊從土堆頂端往上噴
      burstDone = true;
      clumps.forEach(c => {
        const a = Math.PI + Math.random() * Math.PI, rr = Math.random() * 0.55;
        c.m.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
        c.m.position.y = groundY(c.m.position.x, c.m.position.z) + 0.04 * c.s;
        launch(c, 2.2 + Math.random() * 2.6, 0.4 + Math.random() * 1.0);
      });
      sfx.dig();
      emergeFX();
    }
    const S = 0.5 * grow;
    const twist = shaking ? Math.sin(T * 17) * 0.28 : ready ? Math.sin(T * 6) * 0.08 : Math.sin(T * 1.3) * 0.05;
    const wiggle = shaking ? Math.sin(T * 23) * 0.07 : 0;
    pupa.position.set(1.12 * S, CH.y * mound.scale.y, -0.1);
    pupa.rotation.set(twist, 0, Math.PI / 2 + wiggle);   // 橫躺在蛹室裡，頭朝左、背朝鏡頭
    const breathe = 1 + Math.sin(T * (shaking ? 14 : 3)) * (shaking ? 0.03 : 0.015);
    pupa.scale.set(S / Math.sqrt(breathe), S * breathe, S / Math.sqrt(breathe));

    // 土塊：重力、彈一下、停在地面或土堆上
    clumps.forEach(c => {
      if (!c.live) return;
      c.v.y -= 9.8 * dt;
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.spin.x * dt; c.m.rotation.y += c.spin.y * dt; c.m.rotation.z += c.spin.z * dt;
      const gy = groundY(c.m.position.x, c.m.position.z) + 0.06 * c.s;
      if (c.m.position.y < gy){
        c.m.position.y = gy;
        if (c.v.y < -1.4){ c.v.y *= -0.3; c.v.x *= 0.55; c.v.z *= 0.55; c.spin.multiplyScalar(0.5); }
        else { c.live = false; }
      }
    });

    // 顏色慢慢換成目標色；可以羽化時發出稀有度的光
    const kc = Math.min(1, dt * 3);
    Object.keys(allMats).forEach(role => allMats[role].forEach(m => {
      m.color.lerp(target[role], kc);
      m.emissive.copy(glowCol).multiplyScalar(readyK * 0.22);
    }));
    readyK += ((ready || opening ? 1 : 0) - readyK) * Math.min(1, dt * 4);
    glowLight.color.copy(glowCol);
    glowLight.intensity = readyK * 2.4 + (opening ? 4 : 0) + leakNow() * 1.8;
    crackMat.color.copy(glowCol).lerp(new THREE.Color(0xffffff), 0.55);
    crackMat.opacity = opening ? 0 : readyK * (0.75 + 0.25 * Math.sin(T * 8));

    // 羽化：兩半外殼從底部往兩側翻開，中間冒出光
    if (opening){
      openT += dt / paceF;
      const o = 1 - Math.pow(1 - Math.min(1, openT / 0.7), 3);
      halfR.position.x = 0.5 * o; halfR.rotation.z = -0.9 * o;
      halfL.position.x = -0.5 * o; halfL.rotation.z = 0.9 * o;
      core.material.opacity = Math.min(1, o * 1.4) * (1 - Math.max(0, (openT - 0.45) / 0.5));
      core.scale.setScalar(0.4 + 3.2 * o);
    }

    fxStep(dt, opening);
    fit();
    pupa.updateMatrixWorld(true);
    planeR.copy(baseR).applyMatrix4(halfR.matrixWorld);
    planeL.copy(baseL).applyMatrix4(halfL.matrixWorld);
    syncChunks();
    render3(sc, cam);
    requestAnimationFrame(loop);
  }
  // 預熱：開場後閒下來時，先把開箱畫面的著色器編譯好（第一次開箱原本會卡 1 秒多）
  // 看不見的東西也暫時打開畫一次，畫在 16×16 的小畫布上，畫完恢復原狀
  // 分兩步：先送去編譯（不會卡，顯示卡在背景編），隔一陣子再畫一次把剩下的（畫面後製）也編好、貼圖上傳
  let warmed = false;
  function warm(){
    if (warmed || running || gachaEl.classList.contains('on')) return; warmed = true;
    const show = () => { const hid = []; sc.traverse(o => { if (!o.visible){ hid.push(o); o.visible = true; } }); return hid; };
    let hid = show();
    try { r3.compile(sc, cam); } catch (e){}
    hid.forEach(o => { o.visible = false; });
    afterCompiled(r3, () => whenCalm(() => {
      if (running || gachaEl.classList.contains('on')) return;
      hid = show();
      try { r3.setSize(16, 16, false); render3(sc, cam); } catch (e){}
      hid.forEach(o => { o.visible = false; }); fitKey = '';
    }), 2500);
  }
  return { begin, skin, glow, pace, digAt, coverTo, coverFrac, coverClear, surge, warm };
})();

function pupaSkin(name){
  const p = PUPA[name], s = document.documentElement.style;
  ['--p1', '--p2', '--p3', '--d1', '--d2'].forEach((v, k) => s.setProperty(v, p[k]));
  pupa3d.skin(p);
}
// 光色與蛹的顏色一起升級，看蛹就知道稀有度
// 震動：只在玩家碰過畫面之後才震（瀏覽器規定），不支援的裝置就略過
function buzz(p){ if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); }
/* 開箱前的土層：3D 土塊蓋住蛹室，手指撥到的土塊會飛出去，撥開的比例就是進度 */
const soil = (function(){
  const NEED = 0.45;   // 撥掉四成半土塊就算挖開（原本六成要撥很久），剩下的會自己炸開
  let on = false, onProg = null, last = null, lastBuzz = 0, auto = 0, autoT = 0;
  function progress(){ return Math.min(1, Math.max(pupa3d.coverFrac() / NEED, auto)); }
  function report(){
    const p = progress();
    if (p - lastBuzz > 0.1){ lastBuzz = p; buzz(8); tone(180 + p * 220, 0, 0.05, 'triangle', 0.03); }
    if (onProg) onProg(p);
    if (p >= 1) clear();
  }
  function start(cb){
    on = true; onProg = cb; last = null; lastBuzz = 0; auto = 0; autoT = performance.now();
    gachaEl.classList.add('brushing');
    // 都不動的話，土也會自己慢慢鬆落（大約 12 秒），不會卡住
    (function drift(){
      if (!on) return;
      const t = (performance.now() - autoT) / 1000;
      if (t > 3){ auto = Math.min(1, (t - 3) / 9); pupa3d.coverTo(auto * NEED, true); report(); }
      requestAnimationFrame(drift);
    })();
  }
  let swallow = false;
  function clear(){
    if (!on) return;
    if (last) swallow = true;   // 手指還按著土就挖完了：放開時那一下不算「點擊羽化」
    on = false; onProg = null; last = null; gachaEl.classList.remove('brushing');
    pupa3d.coverClear();
  }
  function dig(n){   // 鍵盤或沒有指標時：一次挖掉一大塊
    if (!on) return;
    auto = Math.min(1, progress() + 0.18 * (n || 1));
    pupa3d.coverTo(auto * NEED); report();
  }
  // 挖土軌跡：手指劃過的地方留下一道淡淡的土痕，慢慢消失
  const trailCv = document.createElement('canvas'); trailCv.className = 'dig-trail'; gachaEl.appendChild(trailCv);
  const trailG = trailCv.getContext('2d'), trail = [];
  let trailRun = false;
  function trailAdd(x, y){
    trail.push([x, y, performance.now()]);
    if (!trailRun){ trailRun = true; requestAnimationFrame(trailDraw); }
  }
  function trailDraw(){
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    if (trailCv.width !== Math.round(W * dpr)){ trailCv.width = Math.round(W * dpr); trailCv.height = Math.round(H * dpr); }
    trailG.setTransform(dpr, 0, 0, dpr, 0, 0); trailG.clearRect(0, 0, W, H);
    const now = performance.now();
    while (trail.length && now - trail[0][2] > 700) trail.shift();
    trailG.lineCap = 'round'; trailG.lineJoin = 'round';
    for (let k = 1; k < trail.length; k++){
      const a = trail[k - 1], b = trail[k]; if (b[2] - a[2] > 120) continue;
      const life = 1 - (now - b[2]) / 700;
      trailG.strokeStyle = 'rgba(92,62,34,' + (0.5 * life).toFixed(3) + ')'; trailG.lineWidth = 4 + 14 * life;
      trailG.beginPath(); trailG.moveTo(a[0], a[1]); trailG.lineTo(b[0], b[1]); trailG.stroke();
    }
    if (trail.length) requestAnimationFrame(trailDraw); else { trailRun = false; trailG.clearRect(0, 0, W, H); }
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) gachaEl.addEventListener('pointermove', e => { if (on && last) trailAdd(e.clientX, e.clientY); });
  gachaEl.addEventListener('pointerdown', e => {
    if (!on) return;
    last = { x:e.clientX, y:e.clientY, moved:0 };
    try { gachaEl.setPointerCapture(e.pointerId); } catch (err){}
  });
  gachaEl.addEventListener('pointermove', e => {
    if (!on || !last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y, d = Math.hypot(dx, dy);
    if (d < 4) return;
    const steps = Math.ceil(d / 14), from = last;
    for (let k = 1; k <= steps && on; k++) pupa3d.digAt(from.x + dx * k / steps, from.y + dy * k / steps, 28, dx / steps, dy / steps);
    if (!last) return;
    // 挖過六成後，一直在已經挖空的地方刷也要有進度：不然剩下零星土塊找不到，又因為手指一直在動、自動鬆落不會開始，就卡在「快挖開了」
    const p0 = progress();
    if (on && p0 >= 0.6){ auto = Math.min(1, Math.max(auto, p0) + d / 2200); pupa3d.coverTo(auto * NEED); }
    last.moved += d; last.x = e.clientX; last.y = e.clientY;
    autoT = performance.now();
    report();
  });
  gachaEl.addEventListener('pointerup', e => {
    if (!on || !last) return;
    // 沒怎麼拖就放開 = 點一下：在點的位置敲掉一塊（點在土堆外就隨機鬆掉一些）
    if (last.moved < 8){
      if (!pupa3d.digAt(e.clientX, e.clientY, 40, 0, 0)) pupa3d.coverTo(pupa3d.coverFrac() + 0.05);
      sfx.tap();
    }
    last = null; autoT = performance.now();
    report();
  });
  function eat(){ const s = swallow; swallow = false; return s; }
  gachaEl.addEventListener('pointerdown', () => { if (!on) swallow = false; }, true);
  return { start, clear, dig, eat, get on(){ return on; } };
})();
const LEAK = { R:'#efe9d8', SR:'#a8e05a', SSR:'#f5c542' };   // 從裂縫漏出來的光：一看就知道稀有度
const OPEN_MS = { R:950, SR:1450, SSR:2300 };                    // 稀有度越高，羽化演出越長
function setGlow(rar){
  document.documentElement.style.setProperty('--glow', LEAK[rar]);
  pupa3d.glow(LEAK[rar]);
  pupaSkin(rar === 'R' && save.complete ? 'GOLD' : rar);
}
pupaSkin(save.complete ? 'GOLD' : 'R');
function tintGlow(c){ document.documentElement.style.setProperty('--glow', c); pupa3d.glow(c); }   // 只換光色、不換蛹的外觀
let reelSkip = null, glowTimers = [];

/* 輪盤：做一長排隨機標本圖示，讓抽中的那格剛好停在指針下 */
const REEL_TILES = 46, REEL_WIN = 40, TILE_STEP = 68;   // 格數、得獎格位置、每格寬（60 + 間距 8）
function reelTile(idx){
  const spec = specimens[idx], t = document.createElement('div');
  t.className = 'tile';
  t.style.setProperty('--rc', RARITY[rarityOf(spec)].color);
  t.innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, idx) + '.png)"></i>';
  return t;
}
let reelSet = null;   // 撥土時用：輪盤位置跟著手指的進度走
function spinReel(winIdx, ms, manual){
  return new Promise(resolve => {
    const strip = $('strip'), reelW = $('reel').clientWidth;
    const ssrs = specimens.map((s, k) => k).filter(k => rarityOf(specimens[k]) === 'SSR');
    strip.innerHTML = '';
    for (let k = 0; k < REEL_TILES; k++){
      let idx = Math.floor(Math.random() * N);
      // 得獎格旁邊常常擺 SSR，製造「差一點」的緊張感
      if (Math.abs(k - REEL_WIN) === 1 && ssrs.length && Math.random() < 0.6) idx = ssrs[Math.floor(Math.random() * ssrs.length)];
      if (k === REEL_WIN) idx = winIdx;
      strip.appendChild(reelTile(idx));
    }
    const offset = REEL_WIN * TILE_STEP + 30 - reelW / 2 + (Math.random() - 0.5) * 36;
    strip.style.transition = 'none';
    strip.style.transform = 'translateX(0)';
    void strip.offsetWidth;
    if (!manual){
      strip.style.transition = 'transform ' + ms + 'ms cubic-bezier(.1,.75,.12,1)';
      strip.style.transform = 'translateX(' + (-offset) + 'px)';
    }
    let lastTile = -1, done = false;
    const t0 = performance.now();
    const finish = () => {
      if (done) return;
      done = true;
      reelSkip = null; reelSet = null;
      strip.style.transition = 'none';
      strip.style.transform = 'translateX(' + (-offset) + 'px)';
      strip.children[REEL_WIN].classList.add('win');
      resolve();
    };
    reelSkip = finish;   // 點一下就直接停下
    if (manual){
      reelSet = p => {
        if (done) return;
        const x = offset * (1 - Math.pow(1 - Math.min(1, p), 2.2));
        strip.style.transform = 'translateX(' + (-x) + 'px)';
        const under = Math.floor((x + reelW / 2) / TILE_STEP);
        if (under !== lastTile){ lastTile = under; sfx.tick(); }
        if (p >= 1) finish();
      };
      return;
    }
    (function follow(){
      if (done) return;
      const x = -new DOMMatrixReadOnly(getComputedStyle(strip).transform).m41;
      const under = Math.floor((x + reelW / 2) / TILE_STEP);
      if (under !== lastTile){ lastTile = under; sfx.tick(); }
      if (performance.now() - t0 < ms + 60) requestAnimationFrame(follow);
      else finish();
    })();
  });
}

const RANK = { R:0, SR:1, SSR:2 };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
// 抽到的階段：成蟲 5%、幼蟲 25%、其餘是卵。第一次開箱、還有不能飼育的種類一定是成蟲；開箱時點得準，卵和幼蟲有機會升級
const STAGE_UP = { perfect:{ adult:0.15, larva:0.4 }, good:{ adult:0.06, larva:0.2 }, miss:{ adult:0, larva:0 } };
function upgradeStages(results, j){
  const u = STAGE_UP[j] || STAGE_UP.miss;
  results.forEach(r => {
    if (r.stage === 'adult') return;
    const from = r.stage;
    if (Math.random() < u.adult) grantAdult(r);
    else if (r.stage === 'egg' && Math.random() < u.larva) r.stage = 'larva';
    if (r.stage !== from) r.up = from;
  });
  persist();
}
const NEWBIE_PULLS = 10, NEWBIE_ADULT = 0.25;   // 前 10 抽成蟲比較多
const STAGE_ODDS = { adult:0.05, larva:0.25 }, STAGE_NAME = { egg:'卵', larva:'幼蟲', adult:'成蟲' }, FULL_EGG_SPORES = 30;
function applyPull(){
  const i = drawIndex(), spec = specimens[i], rar = rarityOf(spec);
  save.pulls++;
  save.pity = rar === 'R' ? save.pity + 1 : 0;
  if (rar === 'SSR') save.ssr++;
  let stage = 'adult';
  const pA = save.pulls <= NEWBIE_PULLS ? NEWBIE_ADULT : STAGE_ODDS.adult;
  if (save.pulls > 1 && breedable(spec)){ const x = Math.random(); stage = x < pA ? 'adult' : x < pA + STAGE_ODDS.larva ? 'larva' : 'egg'; }
  const r = { i, rar, stage, isNew:false, refund:0, lv:level(i) };
  if (stage === 'adult') grantAdult(r);
  // 開箱紀錄：最近 50 抽（機率說明的「開箱紀錄」分頁）
  (save.hist = save.hist || []).unshift([keyOf(spec), rar, stage, Date.now()]); if (save.hist.length > 50) save.hist.length = 50;
  return r;
}
// 十連結果分享圖：1080×1080，十格依稀有度上框色
function share10(results){
  const c = document.createElement('canvas'); c.width = c.height = 1080; const g = c.getContext('2d'), f = getComputedStyle(document.body).fontFamily;
  g.fillStyle = '#eef3e2'; g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = '#2c4219'; g.fillRect(40, 40, 1000, 1000); g.fillStyle = '#f6f7f1'; g.fillRect(52, 52, 976, 976);
  g.fillStyle = '#2c4219'; g.textAlign = 'center'; g.font = '64px ' + f; g.fillText('十連開箱', 540, 160);
  g.fillStyle = '#5f675c'; g.font = '32px ' + f; g.fillText('素樞 SKELIO 甲蟲標本室', 540, 212);
  const COL = { R:'#58a63a', SR:'#9561d6', SSR:'#e2a326' };
  const loads = results.map((r, n) => new Promise(res => {
    const spec = specimens[r.i], x = 92 + (n % 5) * 182, y = 270 + Math.floor(n / 5) * 330;
    g.fillStyle = r.rar === 'SSR' ? '#fff3d0' : '#ffffff'; g.fillRect(x, y, 168, 300);
    g.strokeStyle = COL[r.rar]; g.lineWidth = r.rar === 'R' ? 6 : 10; g.strokeRect(x + 4, y + 4, 160, 292);
    g.fillStyle = COL[r.rar]; g.fillRect(x + 44, y + 18, 80, 40); g.fillStyle = '#fff'; g.font = 'bold 28px ' + f; g.fillText(r.rar, x + 84, y + 48);
    g.fillStyle = '#2c4219';
    const nm = spec.short || spec.name || spec.code; g.font = (nm.length > 5 ? Math.max(20, Math.floor(150 / nm.length)) : 30) + 'px ' + f; g.fillText(nm.length > 7 ? nm.slice(0, 7) : nm, x + 84, y + 236);
    g.fillStyle = '#5f675c'; g.font = '24px ' + f; g.fillText(STAGE_NAME[r.stage] + (r.isNew ? ' · NEW' : ''), x + 84, y + 274);
    const im = new Image(); im.onload = () => { g.drawImage(im, x + 34, y + 72, 100, 100); res(); }; im.onerror = res;
    im.src = 'assets/icons/icon-' + iconOf(spec, r.i) + '.png';
  }));
  Promise.all(loads).then(() => {
    g.fillStyle = '#5f675c'; g.font = '28px ' + f; g.textAlign = 'center'; g.fillText('kspsbarry-ctrl.github.io/skelio', 540, 990);
    c.toBlob(blob => {
      const file = new File([blob], 'skelio-10pull.png', { type:'image/png' });
      if (navigator.canShare && navigator.canShare({ files:[file] })) return navigator.share({ files:[file], title:'素樞 SKELIO', text:'我的十連開箱結果 #素樞SKELIO ' + location.origin + location.pathname }).catch(() => {});
      const a = document.createElement('a'), href = URL.createObjectURL(blob); a.href = href; a.download = 'skelio-10pull.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 4000); toast('十連圖已下載', 2000);
    }, 'image/png');
  });
}
// 成蟲直接收進圖鑑（升級；已滿級換成孢子）
function grantAdult(r){
  const k = keyOf(specimens[r.i]), before = save.owned[k] || 0;
  save.owned[k] = before + 1;
  r.stage = 'adult'; r.isNew = before === 0; r.refund = before >= MAX_LV ? DUP_SPORES[r.rar] : 0; r.lv = Math.min(before + 1, MAX_LV);
  // 這個系列的第一隻：收進圖鑑之後介紹一下這個系列
  if (r.isNew){ const code = specimens[r.i].code, ser = SERIES.find(x => x.codes.includes(code));
    if (ser && ser.codes.filter(c => specimens.some(x => x.code === c && save.owned[keyOf(x)])).length === 1) seriesIntro.push(ser); }
}
const seriesIntro = [];
function flushSeriesIntro(){
  while (seriesIntro.length){ const s = seriesIntro.shift(); toast('開啟新系列「' + s.name + '」· 共 ' + s.codes.length + ' 種，收齊送 ' + s.reward + ' 孢子', 3600); }
}
function pull(count){
  count = count === MULTI ? MULTI : 1;
  if (pulling || quiz || coachOn) return;
  dismissAway();
  const cost = PULL_COST * count;
  if (save.spores < cost){
    const btn = $(count > 1 ? 'pull10' : 'pull');
    btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope');
    sfx.wrong();
    toast(count > 1 ? '十連抽需要 ' + cost + ' 孢子，先單抽或玩猜剪影存孢子吧' : '孢子不夠了！每日簽到、猜剪影、達成成就都能拿到孢子', 3200);
    $('quizBtn').classList.add('glow');
    return;
  }
  pulling = true;
  sfx.tap();
  addSpores(-cost);
  // 先全部抽完存檔，就算中途關掉頁面也不會吃掉（每 10 抽保底，所以十連一定有 SR 以上）
  const results = [];
  for (let n = 0; n < count; n++) results.push(applyPull());
  persist();
  const score = r => RANK[r.rar] * 4 + (r.stage === 'adult' ? 2 : 0) + (r.isNew ? 1 : 0);
  const best = results.reduce((a, b) => score(b) > score(a) ? b : a);
  const i = best.i, rar = best.rar;

  const ready = ensure(i).catch(() => null);   // 輪盤滾動時就先載入模型
  setGlow('R');
  gachaEl.classList.add('on');
  gachaEl.classList.remove('ready');
  gachaEl.setAttribute('aria-hidden', 'false');
  crateEl.className = 'crate shake';
  pupa3d.begin(count);
  // 撥開泥土：手指（滑鼠）拖過土層，輪盤跟著前進；點一下也能挖掉一塊
  const manual = !reduce;
  tipEl.classList.remove('going');
  if (manual) tipEl.innerHTML = '<span class="dig-hand" aria-hidden="true"><i></i></span><span class="dig-t"><b>' + (count > 1 ? '十隻標本埋在土裡' : '標本埋在土裡') + '</b><small>手指拖過土堆撥開，點一下也可以</small></span>';
  else tipEl.textContent = '土堆在動了…';
  glowTimers.forEach(clearTimeout);
  glowTimers = [];
  let hintLv = 0, warm = false;
  // SSR 有四成機率「裝成 SR」：光一路是綠的，挖開後才突然翻成金色
  const fake = rar === 'SSR' && !reduce && Math.random() < 0.4;
  // 撥得越開，裂縫漏出的光越接近真正的稀有度：素白 → 青綠 → 金
  const hint = p => {
    const lv = rar === 'SSR' ? (fake ? (p > 0.45 ? 1 : 0) : p > 0.75 ? 2 : p > 0.4 ? 1 : 0) : rar === 'SR' ? (p > 0.45 ? 1 : 0) : 0;
    if (lv > hintLv){ hintLv = lv; setGlow(lv === 2 ? 'SSR' : 'SR'); sfx.up(); }
    // 真的 SSR：一開始挖，素白的光就偷偷帶一點暖金（眼尖的人會發現）
    else if (rar === 'SSR' && !fake && !warm && hintLv === 0 && p > 0.1){ warm = true; tintGlow('#f6e4ac'); }
  };
  // 開始撥土後，提示換成進度條，讓人知道還要撥多少
  let tipStage = -1;
  const digTip = p => {
    const t = tipEl.querySelector('.dig-t'); if (!t || p < 0.03) return;
    const st = p >= 0.7 ? 2 : p >= 0.35 ? 1 : 0;
    if (st !== tipStage){ tipStage = st; tipEl.classList.add('going');
      t.innerHTML = '<b>' + ['繼續撥開泥土', '看到蛹室了', '快挖開了！'][st] + '</b><em class="dig-pct"></em>'; }
    const pc = t.querySelector('.dig-pct'); if (pc) pc.textContent = Math.round(p * 100) + '%';   // 進度看土堆本身，這裡只留一個小數字
  };
  const spin = wait(manual ? 0 : 350).then(() => {
    const p = spinReel(i, reduce ? 300 : 4200, manual);
    if (manual){
      soil.start(prog => { hint(prog); if (reelSet) reelSet(prog); digTip(prog); });
      // 跳過：不想挖的時候，一下子把土全部撥開
      const sk = document.createElement('button'); sk.type = 'button'; sk.className = 'dig-skip'; sk.textContent = '跳過 ›'; sk.setAttribute('aria-label', '跳過挖土，直接撥開');
      gachaEl.appendChild(sk);
      sk.addEventListener('pointerdown', e => e.stopPropagation());   // 不要被土堆的拖曳抓走
      sk.addEventListener('click', e => { e.stopPropagation(); sfx.tap(); soil.dig(8); sk.remove(); });
      const gone = () => { if (!soil.on){ sk.remove(); return; } requestAnimationFrame(gone); }; requestAnimationFrame(gone);
    }
    return p;
  });

  Promise.all([spin, ready]).then(async () => {
    soil.clear();
    glowTimers.forEach(clearTimeout);
    glowTimers = [];
    if (fake){
      // 先讓人以為是 SR……停一拍，光從綠翻成金
      setGlow('SR');
      crateEl.className = 'crate ready';
      tipEl.textContent = '……光的顏色好像在變';
      await wait(1300);
      setGlow('SSR'); pupa3d.surge();
      sfx.up(); setTimeout(() => sfx.up(), 140); tone(1568, 0.28, 0.7, 'sine', 0.05);
      buzz([20, 40, 30, 40, 70]);
      const fl = $('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
      await wait(700);
    } else if (rar !== 'R') sfx.up();
    setGlow(rar);
    crateEl.className = 'crate ready';
    gachaEl.classList.add('ready');
    tipEl.innerHTML = '<span class="dig-hand tap" aria-hidden="true"><i></i></span><span class="dig-t"><b>光圈碰到虛線時點一下</b><small>點得越準，卵和幼蟲越可能直接長大</small></span>';
    ringStart();
    openCrate = () => {
      openCrate = null;
      const j = ringJudge();
      showJudge(j);
      upgradeStages(results, j);
      const ups = results.filter(r => r.up).length;
      if (ups && !reduce) setTimeout(() => {
        const fl = $('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
        pupa3d.surge(); [659, 880, 1175].forEach((fq, k) => tone(fq, k * 0.08, 0.3, 'triangle', 0.045)); buzz([12, 30, 18]);
        tipEl.textContent = '✦ 點得好！' + (results.length > 1 ? ups + ' 隻升級了' : results[0].up === 'egg' && results[0].stage === 'larva' ? '卵直接孵成幼蟲' : '直接變成成蟲');
      }, 520);
      rollShiny(results, j);
      rollSize(results, j);
      results.xp = xpFor(results); addXp(results.xp);
      rollEggs(results, j);
      if (JUDGE_SPORES[j]) setTimeout(() => addSpores(JUDGE_SPORES[j], crateEl), 300);
      crateEl.className = 'crate open' + (rar === 'SSR' && !reduce ? ' ssr' : '');
      tipEl.textContent = '';
      sfx.open(rar);
      pupa3d.pace(OPEN_MS[rar] / OPEN_MS.R);
      const flash = $('flash');
      flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
      if (rar === 'SSR' && !reduce) setTimeout(() => { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); sfx.up(); }, 1100);
      // 先跳出結果卡告訴玩家抽到什麼；收下（或再抽）時才回到首頁，讓標本從光裡浮現
      setTimeout(() => {
        afterResult = () => {
          gachaEl.classList.remove('on', 'ready');
          gachaEl.setAttribute('aria-hidden', 'true');
          show(i, { force:true, reveal:true });
          fx.burst = 1;
          tone(392, 0, 1.2, 'sine', 0.04); tone(587, 0.15, 1.1, 'sine', 0.035);
        };
        showResult(results, best);
      }, reduce ? 50 : OPEN_MS[rar] + 250);
    };
  });
}

/* ── 十連的土堆卡背：畫一次低多邊形的小土堆，存成圖片重複使用 ── */
let soilArt = null;
function soilBack(){
  if (soilArt) return soilArt;
  const c = document.createElement('canvas'); c.width = 160; c.height = 200;
  const g = c.getContext('2d'), cols = ['#8a6644', '#6b4a2b', '#a38059', '#7a5636', '#5a3d22', '#94704a'];
  const cx = 80, by = 168, rx = 66, ry = 92;
  // 地面的影子
  g.fillStyle = 'rgba(60,45,25,.18)'; g.beginPath(); g.ellipse(cx, by + 6, rx + 4, 12, 0, 0, Math.PI * 2); g.fill();
  // 土堆由很多小多邊形拼成，下面暗、上面亮
  for (let k = 0; k < 120; k++){
    const a = Math.random() * Math.PI, rr = Math.sqrt(Math.random());
    const x = cx + Math.cos(a) * rx * rr, y = by - Math.sin(a) * ry * rr, s = 9 + Math.random() * 12;
    const top = 1 - (by - y) / ry;
    g.fillStyle = cols[Math.floor(Math.random() * cols.length)];
    g.globalAlpha = 1; g.beginPath();
    for (let p = 0; p < 6; p++){ const t = p / 6 * Math.PI * 2 + Math.random() * 0.5, q = s * (0.6 + Math.random() * 0.5); g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q * 0.8); }
    g.fill();
    g.fillStyle = 'rgba(30,18,8,' + (top * 0.25).toFixed(2) + ')'; g.fill();
  }
  // 頂上幾根草
  g.strokeStyle = '#7fb35a'; g.lineWidth = 3; g.lineCap = 'round';
  for (let k = 0; k < 7; k++){ const x = cx - 26 + k * 9 + Math.random() * 4; g.beginPath(); g.moveTo(x, by - ry + 14 + Math.abs(k - 3) * 4); g.quadraticCurveTo(x + (Math.random() - 0.5) * 10, by - ry - 4, x + (Math.random() - 0.5) * 18, by - ry - 14 - Math.random() * 10); g.stroke(); }
  return (soilArt = c.toDataURL());
}
/* 挖開一堆土：土塊往外噴、土粒落下、一團塵煙；SR 以上有一道光柱，SSR 會冒出金色光點 */
function soilBurst(el, rar, big){
  if (reduce) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * 0.6;
  const layer = document.createElement('div'); layer.className = 'burst'; document.body.appendChild(layer);
  const cols = ['#6b4a2b', '#4a321c', '#8a6644', '#a38059', '#5a3d22'];
  const add = (cls, css) => { const e = document.createElement('i'); e.className = cls; e.style.cssText = css; layer.appendChild(e); return e; };
  const n = big ? 30 : 16;
  for (let k = 0; k < n; k++){
    const sz = rnd(5, big ? 17 : 12), a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(50, big ? 230 : 140);
    const pts = Array.from({ length:6 }, (x, p) => { const t = p / 6 * Math.PI * 2 + rnd(0, 0.6), q = rnd(32, 50); return (50 + Math.cos(t) * q).toFixed(0) + '% ' + (50 + Math.sin(t) * q).toFixed(0) + '%'; }).join(',');
    const e = add('chunk', 'left:' + (cx + rnd(-r.width * 0.3, r.width * 0.3)) + 'px;top:' + cy + 'px;width:' + sz + 'px;height:' + (sz * rnd(0.7, 1)) + 'px;background:' + cols[k % 5] + ';clip-path:polygon(' + pts + ')');
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v, fall = rnd(140, 280), rot = rnd(-600, 600);
    e.animate([
      { transform:'translate(-50%,-50%)', opacity:1 },
      { transform:'translate(calc(-50% + ' + (dx * 0.65) + 'px), calc(-50% + ' + (dy * 0.75) + 'px)) rotate(' + (rot * 0.5) + 'deg)', opacity:1, offset:0.35 },
      { transform:'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + (dy * 0.3 + fall) + 'px)) rotate(' + rot + 'deg)', opacity:0 }
    ], { duration:rnd(700, 1100), easing:'cubic-bezier(.25,.6,.45,1)', fill:'forwards' });
  }
  for (let k = 0; k < (big ? 4 : 2); k++){
    const s = r.width * rnd(0.7, 1.1), e = add('puff', 'left:' + (cx + rnd(-15, 15)) + 'px;top:' + (cy + rnd(-8, 8)) + 'px;width:' + s + 'px;height:' + s + 'px');
    e.animate([{ transform:'translate(-50%,-50%) scale(.3)', opacity:.9 }, { transform:'translate(-50%,-80%) scale(1.6)', opacity:0 }], { duration:rnd(800, 1200), easing:'ease-out', fill:'forwards' });
  }
  if (rar !== 'R'){
    const e = add('beam', 'left:' + cx + 'px;top:' + (r.top + r.height) + 'px;width:' + (r.width * (big ? 1.1 : 0.7)) + 'px;height:' + (big ? 420 : 220) + 'px;--lk:' + LEAK[rar]);
    e.animate([{ transform:'translate(-50%,-100%) scaleY(0)', opacity:1 }, { transform:'translate(-50%,-100%) scaleY(1)', opacity:1, offset:0.3 }, { transform:'translate(-50%,-100%) scaleY(1.1) scaleX(.4)', opacity:0 }], { duration:big ? 1400 : 900, easing:'ease-out', fill:'forwards' });
  }
  if (rar === 'SSR'){
    for (let k = 0; k < (big ? 26 : 10); k++){
      const e = add('spark', 'left:' + (cx + rnd(-r.width / 2, r.width / 2)) + 'px;top:' + cy + 'px');
      e.animate([{ transform:'translate(-50%,-50%) scale(1)', opacity:1 }, { transform:'translate(calc(-50% + ' + rnd(-40, 40) + 'px), calc(-50% - ' + rnd(80, big ? 260 : 150) + 'px)) scale(.3)', opacity:0 }], { duration:rnd(900, 1500), delay:rnd(0, 250), easing:'ease-out', fill:'both' });
    }
  }
  setTimeout(() => layer.remove(), 1900);
}
/* 新種收進圖鑑：圖示從結果卡飛進標本櫃裡的那一格，落下時那格亮一下 */
function flyToDex(results){
  const fresh = [];
  results.forEach((r, n) => {
    if (!r.isNew || fresh.some(f => f.i === r.i)) return;
    const src = results.length > 1 ? rcEl.querySelector('.flip[data-n="' + n + '"]') : rcEl.querySelector('.rc-art');
    const card = cardsEl.children[r.i];
    if (src && card) fresh.push({ i:r.i, from:src.getBoundingClientRect(), card });
  });
  if (!fresh.length || reduce) return;
  fresh.forEach(f => f.card.classList.add('await'));
  fresh.forEach((f, k) => setTimeout(() => {
    if (cabOpen) f.card.scrollIntoView({ block:'nearest', inline:'center', behavior:'smooth' });
    setTimeout(() => {
      const tgt = cabOpen ? f.card : cabBtn, to = tgt.getBoundingClientRect(), a = f.from;
      const fly = document.createElement('div'); fly.className = 'flyer';
      fly.innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(specimens[f.i], f.i) + '.png)"></i>';
      fly.style.cssText = 'left:' + (a.left + a.width / 2) + 'px;top:' + (a.top + a.height / 2) + 'px;--rc:' + RARITY[rarityOf(specimens[f.i])].color;
      document.body.appendChild(fly);
      const dx = to.left + to.width / 2 - (a.left + a.width / 2), dy = to.top + to.height / 2 - (a.top + a.height / 2);
      const anim = fly.animate([
        { transform:'translate(-50%,-50%) scale(1.3)', opacity:0 },
        { transform:'translate(calc(-50% + ' + (dx * 0.35) + 'px), calc(-50% + ' + (dy * 0.35 - 120) + 'px)) scale(1.5) rotate(-12deg)', opacity:1, offset:0.4 },
        { transform:'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.6) rotate(0)', opacity:1 }
      ], { duration:900, easing:'cubic-bezier(.45,0,.3,1)', fill:'forwards' });
      tone(660 + k * 60, 0, 0.2, 'sine', 0.035);
      anim.onfinish = () => {
        fly.remove();
        f.card.classList.remove('await');
        tgt.classList.remove('land'); void tgt.offsetWidth; tgt.classList.add('land');
        tone(1047 + k * 80, 0, 0.25, 'triangle', 0.05); tone(1568 + k * 80, 0.07, 0.3, 'sine', 0.035);
        buzz(12);
      };
    }, 320);
  }, 350 + k * 520));
}

/* ── 羽化結果卡 ── */
const resultEl = $('result'), rcEl = $('rc');
let afterResult = null;   // 結果卡關掉後要做的事：關掉開箱畫面、回首頁展示這隻
// 結果卡上的 3D 甲蟲：單抽抽到成蟲時，在圓框裡慢慢轉（用一個小的獨立畫布，卡頓的手機不開）
const rc3d = (function(){
  let r = null, sc, cam, holder, raf = 0, tok = 0, host = null;
  function init(){
    r = new THREE.WebGLRenderer({ antialias:true, alpha:true, powerPreference:'low-power' });
    r.outputEncoding = THREE.sRGBEncoding; r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(176, 176, false);
    r.domElement.className = 'rc-3d'; r.domElement.setAttribute('aria-hidden', 'true');
    sc = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 1.5, 3.6); cam.lookAt(0, 0, 0);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x6a7a52, 1.5));
    const k = new THREE.DirectionalLight(0xfff1d8, 2.0); k.position.set(-2, 4, 3); sc.add(k);
    const m = new THREE.DirectionalLight(0xffe3b0, 1.0); m.position.set(3, 2, -3); sc.add(m); const f = new THREE.DirectionalLight(0xffffff, 0.8); f.position.set(0, 1, 4); sc.add(f);
    holder = new THREE.Group(); sc.add(holder);
  }
  function loop(){ raf = requestAnimationFrame(loop); holder.rotation.y += 0.012; r.render(sc, cam); }
  return {
    show(spec, el){
      if (!el || lowPerf || !spec.model) return;
      try { if (!r) init(); } catch (e){ return; }
      const my = ++tok; host = el;
      (LEAN_MODELS ? loadLite(spec.model) : loadLite(spec.model).catch(() => loadModel(spec).then(x => x.group))).then(g => {
        if (my !== tok) return;
        while (holder.children.length) holder.remove(holder.children[0]);
        const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
        const k = 2.4 / Math.max(sz.x, sz.z, sz.y * 1.4); g.scale.multiplyScalar(k); g.position.set(-c.x * k, -c.y * k, -c.z * k);
        holder.rotation.y = 0.6; holder.add(g);
        el.appendChild(r.domElement); el.classList.add('has3d');
        cancelAnimationFrame(raf); loop();
      }).catch(() => {});
    },
    hide(){ tok++; cancelAnimationFrame(raf); raf = 0; if (r && r.domElement.parentNode) r.domElement.parentNode.removeChild(r.domElement); if (host) host.classList.remove('has3d'); host = null; if (holder) while (holder.children.length) holder.remove(holder.children[0]); }
  };
})();
let resultClose = null, flipRest = null;
// 抽到卵或幼蟲：結果卡畫卵／幼蟲本身，成蟲圖示縮到角落當「長大後」的提示
function stageSvg(st){
  if (st === 'egg') return '<svg class="st-svg" viewBox="0 0 60 60" aria-hidden="true"><ellipse class="eg-sh" cx="30" cy="53" rx="15" ry="3.2" fill="rgba(0,0,0,.18)"/><path d="M30 9C20 9 13.5 24 13.5 35C13.5 45 20.5 51.5 30 51.5S46.5 45 46.5 35C46.5 24 40 9 30 9Z" fill="currentColor"/>'
    + '<g fill="rgba(120,90,40,.32)"><circle cx="36" cy="27" r="1.6"/><circle cx="23" cy="38" r="1.3"/><circle cx="38" cy="41" r="1.9"/><circle cx="29" cy="46" r="1.1"/><circle cx="33" cy="17" r="1"/></g>'
    + '<ellipse cx="23.5" cy="23" rx="3.2" ry="6" transform="rotate(18 23.5 23)" fill="rgba(255,255,255,.7)"/></svg>';
  let c = '';
  for (let k = 0; k < 9; k++){ const a = (-50 + k * 30) * Math.PI / 180, r = 7.4 - Math.abs(k - 4) * 0.35;
    c += '<circle cx="' + (30 + Math.cos(a) * 14).toFixed(1) + '" cy="' + (30 + Math.sin(a) * 14).toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + (k === 8 ? '#d9a35a' : 'currentColor') + '"/>'; }
  return '<svg class="st-svg" viewBox="0 0 60 60" aria-hidden="true">' + c + '</svg>';
}
function showResult(results, best){
  const multi = results.length > 1, spec = specimens[best.i];
  rcEl.className = 'rc r-' + best.rar + (multi ? ' multi' : '') + (best.rar === 'SSR' ? ' ssr' : '') + (!multi && best.shiny ? ' shiny' : '');
  rcEl.style.setProperty('--rc', RARITY[best.rar].color);
  const refundTotal = results.reduce((s, r) => s + r.refund + (r.recBonus || 0), 0);
  let html, state, stateNew;
  if (!multi){
    html = '<div class="rc-plate"><span>SKELIO 素樞 標本室</span><b>No.' + esc(noOf(spec)) + '</b></div>' + (best.isNew ? '<div class="rc-new" aria-hidden="true">NEW</div>' : '') + '<div class="rc-tag">' + best.rar + '</div><div class="rc-stars">' + '★'.repeat(RARITY[best.rar].stars) + '</div>'
      + '<div class="rc-art' + (best.stage !== 'adult' ? ' young' : '') + '">' + (best.stage !== 'adult' ? stageSvg(best.stage) : '') + '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, best.i) + '.png)"' + (best.stage !== 'adult' ? ' title="長大後的樣子"' : '') + '></i><span class="rc-stage st-' + best.stage + '">' + (best.stage === 'larva' ? (best.egg && best.egg.si === 2 ? '2 齡' : '1 齡') : '') + STAGE_NAME[best.stage] + '</span></div>' + (best.up ? '<div class="rc-up">✦ 點得好！' + STAGE_NAME[best.up] + ' → ' + STAGE_NAME[best.stage] + '</div>' : '')
      + '<div class="rc-name">' + (best.isNew ? '<span class="nm-q">？？？</span>' : '') + '<span class="nm-r">' + esc(spec.name || spec.code) + '</span></div>' + (spec.latin ? '<div class="rc-latin">' + esc(spec.latin) + '</div>' : '')
      + (best.shiny ? '<div class="rc-shiny">✦ ' + SHINY_TINTS[best.tint || 0][0] + '異色個體' + (best.shinyNew ? ' · 新顏色 ' + shinyN(best.i) + '/' + SHINY_TINTS.length : '') + '</div>' : '')
      + (best.mm ? '<div class="rc-size' + (best.record ? ' rec' : '') + '"><span>體長 <b>' + best.mm.toFixed(1) + '</b> mm</span><i>' + best.tier + '</i>' + (best.record ? '<em>新紀錄！+' + best.recBonus + ' 孢子</em>' : '') + '</div>' : '');
    stateNew = best.isNew;
    state = best.stage !== 'adult' ? (best.egg === 'full' ? '卵盒已滿 ' + EGG_MAX + ' 個 · 換成 +' + best.refund + ' 孢子' : '養到出土，就會收進圖鑑')
      : best.isNew ? '圖鑑新增一種 · 解鎖牠的資料' : best.refund ? '已滿級 · 換成 +' + best.refund + ' 孢子 · 最大紀錄 ' + bestMm(spec).toFixed(1) + ' mm'
      : 'Lv.' + best.lv + ' ↑ 解鎖' + UNLOCKS[best.lv];
  } else {
    // 十小堆土，一堆一堆挖開；稀有的那堆土縫會透光。最好的一隻固定埋在最後一堆
    const order = results.map((r, n) => n).filter(n => results[n] !== best).concat([results.indexOf(best)]);
    html = '<div class="rc-plate"><span>SKELIO 素樞 標本室</span><b>十連 ×' + results.length + '</b></div><div class="rc-title">十連抽結果</div><div class="rc-sub" id="rcSub">點一堆土挖開它</div><div class="minis">' + order.map((n, slot) => {
      const r = results[n], s = specimens[r.i];
      return '<button type="button" class="flip r-' + r.rar + (r === best ? ' last' : '') + '" data-n="' + n + '" style="--rc:' + RARITY[r.rar].color + ';--lk:' + LEAK[r.rar] + ';--d:' + (slot * 60) + 'ms" aria-label="' + (r === best ? '最後一堆，先挖開其他九堆' : '第 ' + (slot + 1) + ' 堆土，點一下挖開') + '">'
        + '<span class="fb"></span><div class="mini' + (r.shiny ? ' shiny' : '') + '"><span class="m-r">' + r.rar + '</span>'
        + (r.stage !== 'adult' ? stageSvg(r.stage) + '<i class="ico m-sp" title="長大後的樣子" style="--i:url(assets/icons/icon-' + iconOf(s, r.i) + '.png)"></i>' : '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(s, r.i) + '.png)"></i>') + '<span class="m-n">' + esc(s.name || s.code) + '</span><span class="m-st st-' + r.stage + (r.up ? ' up' : '') + '">' + (r.up ? '↑' : '') + STAGE_NAME[r.stage] + '</span>'
        + (r.isNew ? '<b>NEW</b>' : r.record ? '<b class="m-rec">紀錄</b>' : '') + '</div></button>';
    }).join('') + '</div>';
    rcEl.style.setProperty('--soil', 'url(' + soilBack() + ')');
    const newCount = results.filter(r => r.isNew).length;
    stateNew = newCount > 0;
    const shinyCount = results.filter(r => r.shiny).length;
    const nAd = results.filter(r => r.stage === 'adult').length, nEg = results.filter(r => r.stage === 'egg').length, nLv = results.filter(r => r.stage === 'larva').length;
    const nUp = results.filter(r => r.up).length, nRec = results.filter(r => r.record).length;
    state = '成蟲 ' + nAd + (newCount ? '（新標本 ' + newCount + '）' : '') + ' · 幼蟲 ' + nLv + ' · 卵 ' + nEg + (nUp ? ' · ✦ 升級 ' + nUp : '') + (shinyCount ? ' · ✦ 異色 ×' + shinyCount : '') + (nRec ? ' · 新紀錄 ×' + nRec : '') + (results.xp ? ' · 館長經驗 +' + results.xp : '') + (refundTotal ? ' · 換成 +' + refundTotal + ' 孢子' : '');
  }
  if (!multi){
    const e = best.egg;
    if (e && typeof e === 'object') html += '<div class="rc-egg">＋ ' + EGG_GRADES[e.grade].name.replace('卵', '') + (e.stage === 'larva' ? '幼蟲' : '卵') + '放進卵盒' + eggGoBtn() + '</div>';
  } else {
    const got = results.filter(r => r.egg && typeof r.egg === 'object');
    const g = got.filter(r => r.egg.grade !== 'n').length;
    if (got.length) html += '<div class="rc-egg wait" id="rcEgg">＋ 卵和幼蟲 ×' + got.length + ' 放進卵盒' + (g ? '（優良以上 ' + g + '）' : '') + eggGoBtn() + '</div>';
  }
  html += '<div class="rc-state' + (stateNew ? ' new' : '') + (multi ? ' wait' : '') + '" id="rcState">' + state.split(' · ').map(x => '<span>' + esc(x) + '</span>').join('<i aria-hidden="true">·</i>') + '</div>'
    + '<div class="rc-btns">' + (multi ? '<button class="btn go" id="rcFlipAll" type="button">全部翻開</button>' : '')
    + (!multi && best.isNew && best.stage === 'adult' ? '<button class="btn" id="rcShare" type="button">分享</button>' : '')
    + '<button class="btn" id="rcAgain" type="button"' + (multi ? ' hidden' : '') + '>' + (multi ? '再十連' : '再抽一次') + '</button><button class="btn' + (multi ? '' : ' go') + '" id="rcKeep" type="button">' + (multi || best.stage === 'adult' ? '收進圖鑑' : '收下') + '</button></div>';
  rcEl.innerHTML = html;
  flipRest = null;
  // 抽到新種：結果卡上直接分享（先收進圖鑑、回到首頁，再做分享圖卡）
  if ($('rcShare')) $('rcShare').addEventListener('click', () => { $('rcKeep').click(); setTimeout(() => $('share').click(), reduce ? 300 : 1800); });
  if (!multi && best.isNew){
    // 新種：先是一團黑色剪影，翻過來之後才「上色」，接著蓋上 NEW 印章
    rcEl.classList.add('fresh');
    setTimeout(() => {
      if (!rcEl.classList.contains('fresh')) return;
      rcEl.classList.add('lit');
      fx.burst = Math.max(fx.burst, 0.8);
      [784, 988, 1175, 1568].forEach((fq, k) => tone(fq, k * 0.07, 0.35, 'triangle', 0.05));
      buzz([10, 30, 20]);
    }, reduce ? 0 : 1200);
  }
  if (multi){
    const flips = [...rcEl.querySelectorAll('.flip')];
    const allUp = () => {
      $('rcState').classList.remove('wait'); if ($('rcEgg')) $('rcEgg').classList.remove('wait'); $('rcSub').textContent = '全部挖開了';
      $('rcFlipAll').hidden = true; $('rcAgain').hidden = false; $('rcKeep').classList.add('go');
      // 十連分享：挖完之後多一顆「分享」，把十格畫成一張圖
      if (!$('rcShare10')){ const sb = document.createElement('button'); sb.className = 'btn'; sb.id = 'rcShare10'; sb.type = 'button'; sb.textContent = '分享'; $('rcAgain').before(sb); sb.addEventListener('click', () => { sfx.tap(); share10(results); }); }
    };
    const lastB = rcEl.querySelector('.flip.last');
    const othersUp = () => flips.every(f => f === lastB || f.classList.contains('up'));
    const flip = (b, quiet) => {
      if (b.classList.contains('up')) return false;
      if (b === lastB && !othersUp()){
        // 最後一堆要等其他九堆都挖開
        b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
        $('rcSub').textContent = '最好的一隻在最後一堆，先挖開其他九堆';
        return false;
      }
      const r = results[+b.dataset.n], big = b === lastB;
      soilBurst(b, r.rar, big);
      b.classList.add('up'); b.setAttribute('aria-label', b.querySelector('.m-n').textContent);
      if (quiet) tone(520 * Math.pow(2, flips.filter(f => f.classList.contains('up')).length / 12), 0, 0.07, 'sine', 0.025);   // 一鍵全開：小小的一聲，一格比一格高
      if (!quiet){
        tone(90 + Math.random() * 40, 0, 0.12, 'triangle', 0.05);
        if (r.rar === 'SSR'){ sfx.up(); fx.burst = Math.max(fx.burst, big ? 1 : 0.6); buzz(big ? [20, 40, 30, 40, 70] : [15, 30, 25]); if (big) setTimeout(() => sfx.open('SSR'), 150); }
        else tone((r.rar === 'SR' ? 880 : 660) * Math.pow(2, flips.filter(f => f.classList.contains('up')).length / 12), 0.05, 0.12, 'sine', 0.045);   // 越挖越高音
        if (big && r.rar === 'SR') setTimeout(() => sfx.open('SR'), 150);
      }
      if (lastB && b !== lastB && othersUp()){
        lastB.classList.add('armed'); lastB.setAttribute('aria-label', '最後一堆，點一下挖開');
        $('rcSub').textContent = '最後一堆……';
        tone(220, 0.1, 0.5, 'sine', 0.04); tone(330, 0.3, 0.5, 'sine', 0.04);
      }
      if (flips.every(f => f.classList.contains('up'))) allUp();
      return true;
    };
    flips.forEach(b => b.addEventListener('click', () => flip(b)));
    // 全部挖開：一堆接一堆快速挖，最後一堆停一拍再開
    flipRest = () => {
      const left = flips.filter(f => !f.classList.contains('up') && f !== lastB);
      const lastLeft = lastB && !lastB.classList.contains('up');
      if (!left.length && !lastLeft) return false;
      left.sort((a, b) => RANK[results[+a.dataset.n].rar] - RANK[results[+b.dataset.n].rar]);
      left.forEach((b, k) => setTimeout(() => flip(b, results[+b.dataset.n].rar === 'R'), reduce ? 0 : k * 110));
      if (lastLeft) setTimeout(() => flip(lastB), reduce ? 0 : left.length * 110 + (left.length ? 650 : 0));
      return true;
    };
    $('rcFlipAll').addEventListener('click', () => { sfx.tap(); flipRest(); });
    $('rcFlipAll').textContent = '全部挖開';
  }
  if (refundTotal) setTimeout(() => addSpores(refundTotal, rcEl), 900);
  resultEl.classList.add('on');
  resultEl.setAttribute('aria-hidden', 'false');
  if (!multi && best.stage === 'adult') rc3d.show(spec, rcEl.querySelector('.rc-art'));
  resultClose = again => {
    rc3d.hide();
    resultClose = null; flipRest = null;
    if (afterResult){ const home = afterResult; afterResult = null; home(); }
    if (!again) flyToDex(results);
    resultEl.classList.remove('on');
    resultEl.setAttribute('aria-hidden', 'true');
    fx.burst = 1;
    pulling = false;
    renderDex();
    setTimeout(() => { checkAch(); if (!again) checkComplete(); }, again ? 0 : 700);
    if (again) setTimeout(() => pull(results.length), 450);
  };
  $('rcKeep').addEventListener('click', () => { sfx.tap(); if (resultClose) resultClose(false); setTimeout(flushSeriesIntro, 1400); });
  const eggGo = $('rcEggGo');
  if (eggGo) eggGo.addEventListener('click', () => {
    sfx.tap(); if (resultClose) resultClose(false);
    const n = save.breed.boxes.findIndex(b => !b);
    setTimeout(() => { if (pulling || quiz || n < 0) return; openBreed(); if (breedRoom) setTimeout(() => breedRoom.placeEgg(n), 60); }, 380);
  });
  $('rcAgain').addEventListener('click', () => { sfx.tap(); if (resultClose) resultClose(true); });
}

$('shinyBtn').addEventListener('click', () => {
  const k = keyOf(specimens[active]), m = shinyMask(active), own = SHINY_TINTS.map((t, n) => n).filter(n => m & (1 << n));
  if (save.shinyOff[k]){ delete save.shinyOff[k]; save.shinyPick[k] = own[0]; }
  else {
    const at = own.indexOf(SHINY_TINTS.indexOf(tintOf(active)));
    if (at < own.length - 1) save.shinyPick[k] = own[at + 1]; else save.shinyOff[k] = 1;
  }
  persist();
  sfx.tap();
  if (current) setShiny(current, shinyShown(active) ? tintOf(active)[1] : null);
  renderInfo(active);
});
$('curator').addEventListener('click', () => {
  const lv = curLevel().lv, open = WOODS.filter(w => w[2] <= lv), at = open.findIndex(w => w[0] === (save.wood || 'walnut'));
  const next = open[(at + 1) % open.length], lock = WOODS.find(w => w[2] > lv);
  save.wood = next[0]; persist(); sfx.tap(); renderCurator();
  toast(next[1] + '標本櫃' + (lock ? ' · Lv.' + lock[2] + ' 解鎖' + lock[1] : ' · 全部木材都解鎖了'), 2400);
});
$('pull').addEventListener('click', () => pull(1));
$('pull10').addEventListener('click', () => pull(MULTI));
let gDown = null;   // 拖曳放開時瀏覽器也會送 click，移動太多就不算點擊
gachaEl.addEventListener('pointerdown', e => { gDown = { x:e.clientX, y:e.clientY }; }, true);
gachaEl.addEventListener('click', e => {
  const down = gDown; gDown = null;
  if (soil.eat()) return;
  if (down && e.detail && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return;
  if (openCrate) openCrate();
  else if (reelSkip && !soil.on){ sfx.tap(); reelSkip(); }
});
window.addEventListener('keydown', e => {
  const act = e.key === ' ' || e.key === 'Enter';
  if (coachOn){ if (act){ e.preventDefault(); $('cbNext').click(); } else if (e.key === 'Escape') $('cbSkip').click(); return; }
  if (doneModal.classList.contains('on')){ if (act || e.key === 'Escape'){ e.preventDefault(); closeDone(); } return; }
  if (resultClose){
    if (act && e.target && e.target.tagName === 'BUTTON' && e.key === 'Enter') return;
    if (act || e.key === 'Escape'){ e.preventDefault(); if (act && flipRest && flipRest()) return; resultClose(false); }
    return;
  }
  if (roomOn()){ if (e.key === 'Escape') closeBreed(); return; }
  if (breedModal.classList.contains('on')){ if (e.key === 'Escape') closeBreed(); return; }
  if (achModal.classList.contains('on')){ if (e.key === 'Escape') closeAch(); return; }
  if (bkModal.classList.contains('on')){ if (e.key === 'Escape') closeBk(); return; }
  if (exModal.classList.contains('on')){ if (e.key === 'Escape') closeEx(); return; }
  if (ratesModal.classList.contains('on')){ if (e.key === 'Escape') closeRates(); return; }
  if (cabOpen){
    if (e.key === 'Escape' || e.key === 'c' || e.key === 'C'){ e.preventDefault(); setCab(false); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight'){ e.preventDefault(); show((active + (e.key === 'ArrowLeft' ? N - 1 : 1)) % N); const c = cardsEl.children[active]; if (c) c.focus({ preventScroll:true }); }
    return;
  }
  if (!sumoEl.hidden){ sumoKey(e); return; }
  if (!pinEl.hidden){ pinKey(e); return; }
  if (!ltEl.hidden){ ltKey(e); return; }
  if (!nestEl.hidden){ nestKey(e); return; }
  if (quiz){
    if (['1', '2', '3', '4'].includes(e.key)){ const b = qOpts.children[+e.key - 1]; if (b && !b.disabled) b.click(); }
    if ((e.key === 'Enter' || e.key === 'n' || e.key === 'N') && !$('qNext').hidden){ e.preventDefault(); $('qNext').click(); return; }
    if (e.key === 'Escape') endQuiz();
    return;
  }
  if ((e.key === 'q' || e.key === 'Q') && !pulling){ startQuiz(); return; }
  if ((e.key === 's' || e.key === 'S') && !pulling && !e.ctrlKey && !e.metaKey){ openSumo(); return; }
  if ((e.key === 'p' || e.key === 'P') && !pulling && !e.ctrlKey && !e.metaKey){ openPin(); return; }
  if ((e.key === 'l' || e.key === 'L') && !pulling && !e.ctrlKey && !e.metaKey){ openLt(); return; }
  if ((e.key === 'e' || e.key === 'E') && !pulling && !e.ctrlKey && !e.metaKey){ openEx(); return; }
  if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey){ setCab(true); return; }
  if (e.key === ' ' || e.key === 'Enter'){
    if (e.target && e.target.tagName === 'BUTTON' && e.key === 'Enter') return;
    e.preventDefault();
    if (openCrate) openCrate(); else if (soil.on) soil.dig(1); else if (reelSkip) reelSkip(); else if (!pulling) pull(1);
    return;
  }
  if (pulling) return;
  if (e.key === 'ArrowLeft') show((active - 1 + N) % N);
  if (e.key === 'ArrowRight') show((active + 1) % N);
});

function indexFromHash(){
  let key = '';
  try { key = decodeURIComponent(location.hash.slice(1)); } catch (e){ key = location.hash.slice(1); }
  const params = new URLSearchParams(location.search);
  key = key || params.get('id') || params.get('code') || '';
  const idx = specimens.findIndex(s => s.code === key || s.name === key);
  if (idx >= 0) return idx;
  const first = specimens.findIndex((s, i) => owned(i));
  return first >= 0 ? first : 0;
}
window.addEventListener('hashchange', () => { if (!pulling && !quiz) show(indexFromHash()); });

/* ── 孢子錢包 ── */
let shownSpores = 0, rolling = false, rollId = 0;
function setWalletText(v){ $('spores').textContent = Math.round(v).toLocaleString('en-US'); }
function renderWallet(){
  if (!rolling){ shownSpores = save.spores; setWalletText(shownSpores); }
  $('pull').classList.toggle('poor', save.spores < PULL_COST);
  $('pull10').classList.toggle('poor', save.spores < PULL_COST * MULTI);
  const lack = PULL_COST * MULTI - save.spores;
  $('pull10Cost').textContent = lack > 0 ? '還差 ' + lack.toLocaleString('en-US') : (PULL_COST * MULTI).toLocaleString('en-US');
  $('pull10').title = lack > 0 ? '十連抽需要 ' + (PULL_COST * MULTI).toLocaleString('en-US') + ' 孢子，還差 ' + lack.toLocaleString('en-US') : '十連抽';
}
// 錢包數字像里程表一樣滾到新數字
function rollWallet(delay){
  const id = ++rollId;
  rolling = true;
  setTimeout(() => {
    const from = shownSpores, to = save.spores, t0 = performance.now(), dur = Math.min(900, 350 + Math.abs(to - from) * 2);
    (function step(now){
      if (rollId !== id) return;
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      shownSpores = from + (to - from) * e;
      setWalletText(shownSpores);
      if (k < 1) requestAnimationFrame(step);
      else { rolling = false; renderWallet(); }
    })(performance.now());
  }, delay);
}
// 孢子從來源飛進錢包；from 可以是元素、{x, y}，沒給就從提示訊息的位置飛出
function sporeOrigin(from){
  if (from && from.getBoundingClientRect){ const b = from.getBoundingClientRect(); return { x:b.left + b.width / 2, y:b.top + b.height / 2 }; }
  if (from && typeof from.x === 'number') return from;
  const t = $('toast');
  if (t.classList.contains('on')){ const b = t.getBoundingClientRect(); return { x:b.left + b.width / 2, y:b.bottom + 6 }; }
  return { x:innerWidth / 2, y:innerHeight * 0.42 };
}
function flySpores(n, from){
  const o = sporeOrigin(from), wb = $('wallet').getBoundingClientRect();
  const tx = wb.left + 22, ty = wb.top + wb.height / 2;
  const count = Math.max(4, Math.min(12, Math.round(n / 10)));
  let last = 0;
  for (let k = 0; k < count; k++){
    const p = document.createElement('i');
    p.className = 'ico spore-p';
    p.style.setProperty('--i', 'url(assets/icons/icon-33.png)');
    document.body.appendChild(p);
    const ang = Math.random() * Math.PI * 2, r = 30 + Math.random() * 45;
    const bx = o.x + Math.cos(ang) * r, by = o.y + Math.sin(ang) * r;
    const delay = k * 45, dur = 620 + Math.random() * 180;
    last = Math.max(last, delay + dur);
    p.animate([
      { transform:'translate(' + o.x + 'px,' + o.y + 'px) scale(.3) rotate(0deg)', opacity:0 },
      { transform:'translate(' + bx + 'px,' + by + 'px) scale(1.15) rotate(' + (Math.random() * 180 - 90) + 'deg)', opacity:1, offset:0.3 },
      { transform:'translate(' + tx + 'px,' + ty + 'px) scale(.55) rotate(' + (Math.random() * 360) + 'deg)', opacity:1 }
    ], { duration:dur, delay, easing:'cubic-bezier(.45,0,.6,1)', fill:'both' }).finished.then(() => p.remove(), () => p.remove());
    setTimeout(() => tone(1400 + k * 60, 0, 0.05, 'square', 0.012), delay + dur);
  }
  return last;
}
function addSpores(n, from){
  if (!n) return;
  save.spores = Math.max(0, save.spores + n);
  persist();
  srSay((n > 0 ? '獲得 ' + n : '花了 ' + (-n)) + ' 孢子，現在有 ' + save.spores);
  rolling = true;      // 先擋住 renderWallet 直接跳到新數字
  renderWallet();
  const arrive = n > 0 && !reduce ? flySpores(n, from) - 120 : 0;
  rollWallet(arrive);
  setTimeout(() => {
    const w = $('wallet'), fly = $('sporeFly');
    w.classList.remove('bump'); fly.classList.remove('go');
    void w.offsetWidth;
    fly.textContent = (n > 0 ? '+' : '') + n;
    fly.classList.toggle('minus', n < 0);
    w.classList.add('bump'); fly.classList.add('go');
    if (n > 0) sfx.coin();
  }, arrive);
  if (save.spores >= PULL_COST) $('quizBtn').classList.remove('glow');
}

/* ── 點孢子錢包：說明孢子可以從哪裡拿到 ── */
{
  const w = $('wallet'), pop = document.createElement('div');
  pop.className = 'earn-pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', '怎麼拿到孢子');
  pop.innerHTML = '<b>怎麼拿到孢子</b><ul><li><em>每日簽到</em>連續越多天越多</li><li><em>每日任務</em>做完還有寶箱</li><li><em>猜剪影</em>答對 +' + QUIZ_REWARD + '，每天 ' + QUIZ_DAILY + ' 次</li><li><em>孢子菇</em>展台邊長出來時點一下</li><li><em>委託</em>交出多的卵和成蟲</li><li><em>相撲</em>打贏有獎勵</li></ul><small>開箱一次 ' + PULL_COST + ' 孢子</small>';
  document.body.appendChild(pop);
  w.setAttribute('role', 'button'); w.tabIndex = 0; w.style.cursor = 'pointer';
  const place = () => { const r = w.getBoundingClientRect(); pop.style.top = Math.round(r.bottom + 10) + 'px'; pop.style.left = Math.round(Math.min(innerWidth - pop.offsetWidth - 10, Math.max(10, r.left + r.width / 2 - pop.offsetWidth / 2))) + 'px'; };
  const toggle = on => { pop.hidden = !on; if (on) place(); };
  w.addEventListener('click', e => { e.stopPropagation(); sfx.tap(); toggle(pop.hidden); });
  w.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); toggle(pop.hidden); } });
  document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
}
/* ── 每日簽到：連續天數越多，獎勵越多 ── */
function dailyCheckIn(){
  const today = dayStr(0);
  if (save.lastDaily === today) return;
  const broke = save.lastDaily && save.lastDaily !== dayStr(-1) && save.streak > 1 ? save.streak : 0;
  save.streak = save.lastDaily === dayStr(-1) ? save.streak + 1 : 1;
  save.lastDaily = today;
  const amount = DAILY_BASE + DAILY_STEP * Math.min(save.streak - 1, 6);
  persist();
  setTimeout(() => {
    addSpores(amount);
    // 一則就好：今天拿多少、明天多少（或斷掉的提醒）
    const nx = DAILY_BASE + DAILY_STEP * Math.min(save.streak, 6);
    toast('簽到第 ' + save.streak + ' 天 +' + amount + ' 孢子' + (broke ? '（上次連續 ' + broke + ' 天斷了）' : save.streak < 7 ? ' · 明天 +' + nx : ''), 2400);
  }, 900);
}

/* ── 猜剪影小遊戲：看灰色剪影，從三個名字裡選出正確的 ── */
const quizEl = $('quiz'), qOpts = $('qOpts'), qSub = $('qSub');
let quiz = null;
function quizLeft(){ return save.quizDay === dayStr(0) ? Math.max(0, QUIZ_DAILY - save.quizPlays) : QUIZ_DAILY; }
function renderQuizBtn(){ const n = quizLeft(); $('quizLeft').textContent = n ? String(n) : ''; $('quizBtn').title = '猜剪影小遊戲（Q）· 今天還能玩 ' + n + ' 次'; }
function lookAlike(a, b){
  const A = specimens[a], B = specimens[b];
  const na = A.name || '', nb = B.name || '', sa = A.short || na, sb = B.short || nb;
  if (na && nb && (na.includes(sb) || nb.includes(sa) || sa.includes(sb) || sb.includes(sa))) return true;
  const la = (A.latin || '').toLowerCase().split(/\s+/), lb = (B.latin || '').toLowerCase().split(/\s+/);
  return !!(la[0] && la[0] === lb[0]) || !!(la[1] && la[1] === lb[1]);
}
const QUIZ_SEC = 10;   // 每題 10 秒：3 秒內答對 +10、6 秒內 +5；時間到算答錯
function startQuiz(){
  if (pulling || coachOn) return;
  if (quiz && !quiz.answered) return;
  if (save.quizDay !== dayStr(0)){ save.quizDay = dayStr(0); save.quizPlays = 0; save.quizCur = null; }
  const practice = !quizLeft();   // 31. 今天的次數用完：練習模式（不給孢子、不算連續）
  sfx.tap();
  const mine = specimens.map((s, i) => i).filter(owned), pool = mine.length >= 3 ? mine : specimens.map((s, i) => i);
  // 沒作答就離開的題目會保留：不能一直離開重抽到認得的那隻
  let cur = !practice && save.quizCur && save.quizCur.day === dayStr(0) && specimens[save.quizCur.q] && save.quizCur.c.every(i => specimens[i]) ? save.quizCur : null;
  if (!cur){
    const q = pool[Math.floor(Math.random() * pool.length)];
    const nOpt = (save.quizStreak || 0) >= 3 && pool.length >= 4 ? 4 : 3;   // 連續答對 3 題以上：變成四選一
    // 干擾選項避開太像的（名字互相包含、或學名同屬同種，例如巨扁和巴拉望巨扁、彩虹和彩虹藍色型），不夠才放寬
    const others = shuffle(pool.filter(i => i !== q)), picks = [];
    others.forEach(i => { if (picks.length < nOpt - 1 && ![q].concat(picks).some(j => lookAlike(i, j))) picks.push(i); });
    others.forEach(i => { if (picks.length < nOpt - 1 && !picks.includes(i)) picks.push(i); });
    cur = { day:dayStr(0), q, c:shuffle([q].concat(picks)), th:Math.random() * Math.PI * 2, ph:0.7 + Math.random() * 0.65 };
    // 29. 色型特別題：偶爾把長得很像的（同種不同色型）放在一起考，答對多給
    const alike = pool.filter(i => i !== q && lookAlike(i, q));
    if (alike.length && Math.random() < 0.2){ cur.c = shuffle([q].concat(shuffle(alike).slice(0, 2))); cur.morph = 1; }
    // 32. 連續答對 5 題以上：有一半機會是「局部剪影」（鏡頭推很近，只看得到一部分）
    else if ((save.quizStreak || 0) >= 5 && Math.random() < 0.5) cur.hard = 1;
    if (!practice){ save.quizCur = cur; persist(); }
  }
  const q = cur.q;
  if (quiz && quiz.tm) clearInterval(quiz.tm);
  quiz = { q, answered:false, t0:0, tm:0, practice, morph:!!cur.morph, hard:!!cur.hard };
  document.body.classList.add('quizzing');
  quizEl.classList.add('on');
  quizEl.setAttribute('aria-hidden', 'false');
  qSub.className = 'q-sub';
  qSub.textContent = practice ? '練習模式（今天的獎勵拿完了，不給孢子）' + (save.quizBest ? ' · 最佳連續 ' + save.quizBest + ' 題' : '')
    : (cur.morph ? '🎨 色型特別題：分辨長得很像的色型 · 答對多 +20 · ' : cur.hard ? '🔍 局部剪影：只看得到一部分 · 答對多 +15 · ' : '') + '答對 +' + QUIZ_REWARD + ' 孢子 · 越快越多 · 今天還能玩 ' + quizLeft() + ' 次' + ((save.quizStreak || 0) >= 2 ? ' · 已連續答對 ' + save.quizStreak + ' 題' : '') + (save.quizBest ? ' · 最佳 ' + save.quizBest : '');
  quizEl.classList.toggle('q-practice', practice);
  $('qNext').hidden = true;
  $('qBar').style.transition = 'none'; $('qBar').style.width = '100%'; quizEl.classList.remove('q-low');
  qOpts.innerHTML = '';
  qOpts.classList.toggle('four', cur.c.length > 3);
  cur.c.forEach((ci, n) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'q-opt';
    b.innerHTML = '<kbd>' + (n + 1) + '</kbd>';
    { const nm = specimens[ci].name || specimens[ci].code, k = nm.indexOf('（');   // 「澳洲彩虹鍬形蟲（藍色型）」：括號裡的色型放第二行小字
      b.appendChild(document.createTextNode(k > 0 ? nm.slice(0, k) : nm));
      if (k > 0){ const sm = document.createElement('small'); sm.className = 'q-var'; sm.textContent = nm.slice(k + 1).replace('）', ''); b.appendChild(sm); } }
    b.dataset.i = ci;
    b.addEventListener('click', () => answerQuiz(ci, b));
    qOpts.appendChild(b);
  });
  view.zoom = cur.hard ? 0.5 : 1; view.vTheta = 0.03;   // 讓剪影轉一下，增加辨識難度與趣味（局部剪影時推很近）
  view.theta = cur.th; view.phi = cur.ph;   // 每題換一個角度看剪影（有時從上面、有時從側面）
  show(q, { force:true, quiz:true });
  // 計時從剪影真的出現才開始（模型還在下載時不算）
  const me = quiz;
  me.tm = setInterval(() => {
    if (quiz !== me || me.answered){ clearInterval(me.tm); return; }
    if (!me.t0){ if (active === q && current && !document.hidden){ me.t0 = performance.now(); const bar = $('qBar'); bar.style.transition = 'none'; bar.style.width = '100%'; void bar.offsetWidth; bar.style.transition = 'width ' + QUIZ_SEC + 's linear'; bar.style.width = '0%'; } return; }
    const el = (performance.now() - me.t0) / 1000;
    if (el > QUIZ_SEC - 3) quizEl.classList.add('q-low');
    if (el >= QUIZ_SEC) answerQuiz(-1, null);
  }, 100);
}
function answerQuiz(ci, btn){
  if (!quiz || quiz.answered) return;
  quiz.answered = true;
  clearInterval(quiz.tm);
  const used = quiz.t0 ? (performance.now() - quiz.t0) / 1000 : QUIZ_SEC;
  const bar = $('qBar'); bar.style.transition = 'none'; bar.style.width = getComputedStyle(bar).width;
  const pr = quiz.practice;
  if (!pr){ save.quizPlays++; save.quizCur = null; bumpTask('quiz'); }
  const ok = ci === quiz.q, ans = specimens[quiz.q], four = qOpts.children.length > 3 && !quiz.morph;
  [...qOpts.children].forEach(b => { b.disabled = true; if (+b.dataset.i === quiz.q && !ok) b.classList.add('right'); });
  if (btn) btn.classList.add(ok ? 'right' : 'wrong');
  if (ok && pr){
    qSub.className = 'q-sub ok'; qSub.textContent = '答對了！（練習）'; sfx.open('SR'); fx.burst = 1;
  } else if (ok){
    save.quizRight++;
    save.quizStreak = (save.quizStreak || 0) + 1;
    if (save.quizStreak > (save.quizBest || 0)){ save.quizBest = save.quizStreak; if (save.quizBest >= 3) setTimeout(() => toast('🏅 猜剪影最佳紀錄：連續答對 ' + save.quizBest + ' 題', 2200), 600); }   // 33. 最佳連續紀錄
    // 連續答對 3 題以上：每題多給一點（最多 +30）；答得快、四選一也多給
    const bonus = save.quizStreak >= 3 ? Math.min(30, (save.quizStreak - 2) * 10) : 0;
    const fast = used < 3 ? 10 : used < 6 ? 5 : 0, hard = (four ? 10 : 0) + (quiz.morph ? 20 : 0) + (quiz.hard ? 15 : 0);
    qSub.className = 'q-sub ok';
    qSub.textContent = '答對了！+' + QUIZ_REWARD + ' 孢子' + (fast ? ' · 快答 +' + fast : '') + (hard ? ' · ' + (quiz.morph ? '色型題' : quiz.hard ? '局部剪影' : '四選一') + ' +' + hard : '') + (bonus ? ' · 連續 ' + save.quizStreak + ' 題 +' + bonus : save.quizStreak >= 2 ? ' · 連續 ' + save.quizStreak + ' 題' : '') + '（' + used.toFixed(1) + ' 秒）';
    sfx.open('SR');
    fx.burst = 1;
    addSpores(QUIZ_REWARD + bonus + fast + hard, btn);
  } else {
    if (!pr) save.quizStreak = 0;
    qSub.className = 'q-sub bad';
    qSub.textContent = (btn ? '可惜' : '時間到') + '，答案是「' + (ans.name || ans.code) + '」';
    sfx.wrong();
  }
  persist();
  renderQuizBtn();
  // 已收集的標本，答完就把顏色揭曉；30. 答錯時沒收集的也讓你看一眼真正的顏色（2 秒後變回剪影）
  if (current && owned(quiz.q)) setSilhouette(current, false);
  else if (current && !ok){ const cm = current, me2 = quiz; setSilhouette(cm, false); quizEl.classList.add('q-reveal'); setTimeout(() => { quizEl.classList.remove('q-reveal'); if (current === cm && (quiz === me2 || !quiz) && !owned(me2.q)) setSilhouette(cm, true); }, 2000); }
  if (quiz.hard) partFocus = { theta:view.theta, phi:view.phi, zoom:1, back:true };   // 局部剪影答完拉遠看全身
  checkAch();
  if (quizLeft() || pr){ $('qNext').hidden = false; $('qNext').textContent = pr ? '再練一題' : '下一題（剩 ' + quizLeft() + ' 次）'; setTimeout(() => { if (!$('qNext').hidden) $('qNext').focus({ preventScroll:true }); }, 50); }
  else { $('qNext').hidden = false; $('qNext').textContent = '進入練習模式'; }
}
function endQuiz(){
  if (!quiz) return;
  const q = quiz.q;
  clearInterval(quiz.tm);
  quiz = null;
  quizEl.classList.remove('on', 'q-low');
  quizEl.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('quizzing');
  $('qNext').hidden = true;
  show(q, { force:true });
}
$('qNext').addEventListener('click', () => startQuiz());
$('quizBtn').addEventListener('click', startQuiz);
$('qQuit').addEventListener('click', endQuiz);

/* ── 甲蟲相撲：收集到的甲蟲站上木頭比力氣，把對手推下去就贏（3D 場地，用真正的標本模型） ──
   招式三選一：挑 剋 夾、夾 剋 推、推 剋 挑。對手出招前會擺架勢（不一定老實），出招後抓時機發力。
   力量 = 體長（用你抽到最大的那隻）＋稀有度＋等級；兜蟲擅長挑、鍬形蟲擅長夾、天牛和蠍子擅長推。 */
const SUMO_MOVES = { lift:{ name:'挑', beats:'pinch' }, pinch:{ name:'夾', beats:'push' }, push:{ name:'推', beats:'lift' } };
const SUMO_TELL = {
  lift:'把頭壓得低低的，角對準你的肚子底下',
  pinch:'把大顎張得開開的，左右晃著靠過來',
  push:'六隻腳抓緊樹皮，整個身體往前傾'
};
const SUMO_STAGES = [   // 道場的五位對手：code、力量倍率、架勢有多老實、時機多準、指針多快、第一次贏的孢子和經驗
  { code:'1100', title:'見習', nick:'小彩', hi:'「我才剛來道場，請多指教！」', taunt:'「欸？我贏了？」', sad:'「下次我會更努力的……」', mult:0.84, honest:0.85,  skill:0.55, speed:1.0,  spores:80,  xp:20 },
  { code:'1500', title:'初段', nick:'阿勇', hi:'「我的角可是很硬的！」', taunt:'「再練練吧！」', sad:'「可惡，被看穿了。」', mult:0.97, honest:0.72,  skill:0.62, speed:1.12, spores:120, xp:30 },
  { code:'JBF',  title:'二段', nick:'黑鐵', hi:'「……（夾子張開，一言不發）」', taunt:'「……哼。」', sad:'「……你很強。」', mult:1.03, honest:0.64, skill:0.7,  speed:1.25, spores:160, xp:40 },
  { code:'0800', title:'三段', nick:'金甲', hi:'「三段的實力，讓你見識一下。」', taunt:'「離道場主還早得很。」', sad:'「好，你有資格去見道場主了。」', mult:0.99, honest:0.57, skill:0.77, speed:1.38, spores:220, xp:50 },
  { code:'1200', title:'道場主', nick:'老泰', hi:'「這根木頭，我守了很多年。」', taunt:'「年輕人，木頭不是用蠻力推的。」', sad:'「好！道場交給你了。」', mult:0.92, honest:0.5,  skill:0.84, speed:1.5, spores:400, xp:100 }
];
const SUMO_ROUNDS = 6, SUMO_DAILY = 5, SUMO_REPEAT = { spores:30, xp:8 };
function sumoState(){
  if (!save.sumo) save.sumo = { clear:0, day:'', n:0, wins:0, last:'' };
  if (save.sumo.day !== dayStr(0)){ save.sumo.day = dayStr(0); save.sumo.n = 0; }
  return save.sumo;
}
function sumoStyle(spec){
  const s = SERIES.find(s => s.codes.includes(spec.code));
  return s && s.id === 'stag' ? 'pinch' : s && s.id === 'rhino' ? 'lift' : 'push';
}
const specMm = spec => parseFloat(spec.size) || 80;
function sumoPower(i, lv, r){
  const spec = specimens[i], mm = r ? r.mm : bestMm(spec) || specMm(spec);
  return 10 + 2 * Math.sqrt(mm) + { R:0, SR:2, SSR:4 }[rarityOf(spec)] + 1.5 * lv + (r ? Math.min(2, 0.5 * ((r.gen || 1) - 1)) + (r.gn ? (r.gn.q.pw - 0.5) * 4 + (r.gn.q.st - 0.5) * 2 : 0) : 0);   // 力量、耐力基因
}
// 相撲用的「一隻」：標本卡（i）或飼育室養大的個體（r，有自己的體長和代數）
function fighterOf(i, r){ return { i, r:r || null, mm:r ? r.mm : specMm(specimens[i]), tint:!r && shinyShown(i) ? tintOf(i)[1] : null, key:r ? 'r' + r.code + '@' + r.mm.toFixed(1) + (r.date || '') : keyOf(specimens[i]) }; }
const raisedFighters = () => save.breed.raised.filter(r => !r.bad && specimens.some(s => s.code === r.code)).sort((a, b) => b.pct - a.pct || b.mm - a.mm).slice(0, 12);

// 26. 相撲場用自己的時鐘：決勝的那一下可以放慢動作
let smVT = 0, smSlowUntil = 0;
/* ── 3D 相撲場：一根橫躺的木頭，兩隻甲蟲面對面站在上面；鏡頭在斜前方，自動拉遠拉近讓兩隻整隻入鏡 ── */
const arena = (function(){
  const sc = new THREE.Scene();
  sc.environment = scene.environment;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const key = new THREE.DirectionalLight(0xfff1d8, envOn ? 1.15 : 1.3); key.position.set(-3, 7, 6); sc.add(key);
  const rim = new THREE.DirectionalLight(0xffe3b0, 0.85); rim.position.set(5, 4, -6); sc.add(rim);
  const fill = new THREE.DirectionalLight(0xc8d2bc, 0.45); fill.position.set(-6, 2, 3); sc.add(fill);
  sc.add(new THREE.HemisphereLight(0xf4f8e8, 0x3a4a22, 0.3));
  // 打光（跟主畫面同一個開關）：從鏡頭方向補光
  const head = new THREE.DirectionalLight(0xfffaf0, 0); head.position.set(0.6, 0.8, 0); head.target.position.set(0, 0, -1);
  cam.add(head, head.target); sc.add(cam);
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 地面：一片苔蘚，邊緣淡出到網頁背景
  const moss = canvasTex(512, 512, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(146,172,104,1)'); grd.addColorStop(0.6, 'rgba(132,162,94,0.95)'); grd.addColorStop(0.85, 'rgba(150,176,112,0.45)'); grd.addColorStop(1, 'rgba(170,190,135,0)');   // 調淡：跟首頁的淡綠一致
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 900; k++){ const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * w * 0.42; g.fillStyle = Math.random() < 0.5 ? 'rgba(150,190,90,0.35)' : 'rgba(55,90,30,0.35)'; g.fillRect(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, rnd(2, 6), rnd(2, 6)); }
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), new THREE.MeshStandardMaterial({ map:moss, transparent:true, roughness:1, depthWrite:false }));
  ground.rotation.x = -Math.PI / 2; sc.add(ground);
  // 幾塊小石頭、草叢讓地面不單調
  const stoneMat = new THREE.MeshStandardMaterial({ color:lin(0x67695f), roughness:0.95, flatShading:true });
  [[-4.6, 2.2, 0.45], [5.2, -2.4, 0.6], [3.3, 2.9, 0.32], [-2.6, -2.8, 0.4], [6.6, 1.6, 0.36]].forEach(([x, z, s]) => {
    const geo = new THREE.IcosahedronGeometry(s, 2), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++){ const X = p.getX(k), Y = p.getY(k), Z = p.getZ(k), n = 1 + 0.14 * Math.sin(X * 9 + Z * 5) * Math.cos(Y * 7 - X * 4); p.setXYZ(k, X * n, Y * n, Z * n); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, stoneMat); m.position.set(x, s * 0.3, z); m.scale.y = 0.6; m.rotation.y = rnd(0, 3); sc.add(m);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(s * 0.75, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color:lin(0x6a9238), roughness:1, flatShading:true }));
    cap.position.set(x, s * 0.78, z); cap.scale.set(1.05, 0.4, 1.05); sc.add(cap);
  });
  const grassMat = new THREE.MeshStandardMaterial({ color:lin(0x7a9e52), roughness:1, side:THREE.DoubleSide });
  const freeAt = (x, z) => !(Math.abs(z) < 1.3 && Math.abs(x) < 6.5);
  {
    // 草：同一片草葉畫很多次，一叢叢長在木頭四周
    const bladeG = new THREE.ConeGeometry(0.06, 0.6, 3); bladeG.translate(0, 0.3, 0);
    const gI = new THREE.InstancedMesh(bladeG, grassMat, 420), o = new THREE.Object3D(), c = new THREE.Color();
    const gCols = [0x7a9e52, 0x88ac5e, 0x6c9048, 0x9cbc6c].map(lin);
    let n = 0;
    for (let t = 0; t < 2000 && n < 420; t++){
      const a = Math.random() * Math.PI * 2, r = rnd(1.6, 8), cx = Math.cos(a) * r * 1.5, cz = Math.sin(a) * r * 0.75;
      if (!freeAt(cx, cz)) continue;
      for (let b = 0; b < 6 && n < 420; b++, n++){
        o.position.set(cx + rnd(-0.18, 0.18), 0, cz + rnd(-0.18, 0.18)); o.rotation.set(rnd(-0.45, 0.45), rnd(0, 6), rnd(-0.45, 0.45)); o.scale.set(1, rnd(0.6, 1.5), 1); o.updateMatrix();
        gI.setMatrixAt(n, o.matrix); gI.setColorAt(n, c.copy(gCols[n % 4]));
      }
    }
    gI.count = n; sc.add(gI);
    // 落葉
    const leafG = new THREE.CircleGeometry(0.12, 6); leafG.scale(1, 0.5, 1); leafG.rotateX(-Math.PI / 2);
    const lI = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ roughness:1, side:THREE.DoubleSide }), 160), lCols = [0xb9803e, 0x9a6a33, 0xcfa24e, 0x7d8f3a, 0x8c4f2a].map(lin);
    for (let k = 0; k < 160; k++){
      let x, z; do { const a = Math.random() * Math.PI * 2, r = rnd(1.2, 7.5); x = Math.cos(a) * r * 1.5; z = Math.sin(a) * r * 0.75; } while (Math.abs(z) < 0.85 && Math.abs(x) < 5.6);
      o.position.set(x, 0.01 + k * 0.00005, z); o.rotation.set(rnd(-0.2, 0.2), rnd(0, 6), rnd(-0.2, 0.2)); o.scale.setScalar(rnd(0.7, 1.5)); o.updateMatrix();
      lI.setMatrixAt(k, o.matrix); lI.setColorAt(k, c.copy(lCols[k % 5]));
    }
    sc.add(lI);
    // 蕨類
    const frond = new THREE.ConeGeometry(0.13, 1.2, 4); frond.translate(0, 0.6, 0); frond.scale(1, 1, 0.22);
    const fernMs = [0x5f9438, 0x77a845].map(h => new THREE.MeshStandardMaterial({ color:lin(h), roughness:0.9, flatShading:true }));
    [[-6.2, -2.6, 1.1], [6.9, -2.2, 1.2], [-7.4, 1.8, 0.9], [4.6, -3.4, 0.8], [-3.6, -3.6, 0.85], [8.2, 0.4, 0.9]].forEach(([x, z, sz]) => {
      const f = new THREE.Group();
      for (let b = 0; b < 8; b++){ const l = new THREE.Mesh(frond, fernMs[b % 2]); l.rotation.y = b / 8 * Math.PI * 2 + rnd(-0.2, 0.2); l.rotateX(rnd(0.75, 1.1)); f.add(l); }
      f.position.set(x, 0, z); f.scale.setScalar(sz); sc.add(f);
    });
    // 小香菇
    const capG = new THREE.SphereGeometry(0.14, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), stemG = new THREE.CylinderGeometry(0.035, 0.045, 0.2, 8);
    const capMs = [0xd8b58a, 0xc9774f].map(h => new THREE.MeshStandardMaterial({ color:lin(h), roughness:0.8 })), stemM = new THREE.MeshStandardMaterial({ color:lin(0xf1ead6), roughness:0.9 });
    [[-5.4, 1.6], [-5.1, 1.9], [5.8, 1.5], [2.4, -2.1], [2.6, -2.35]].forEach(([x, z], k) => {
      const m = new THREE.Group(), st = new THREE.Mesh(stemG, stemM); st.position.y = 0.1; m.add(st);
      const cp = new THREE.Mesh(capG, capMs[k % 2]); cp.position.y = 0.19; cp.scale.y = 0.7; m.add(cp);
      m.position.set(x, 0, z); m.scale.setScalar(rnd(0.8, 1.5)); sc.add(m);
    });
  }
  // AI 模型造景：木頭後方的獎盃台、觀眾菇、樹樁、石頭、另一根苔木（都在木頭兩側，不擋到比賽）
  [['trophy', 0, -4.6, -3.9, 0.5, 1.25], ['shrooms', 0.9, -2.6, -2.4, 0.4], ['shrooms', 0.8, 4.0, -2.4, 2.1], ['acorns', 0.5, -2.2, -2.0, 0], ['leaves', 1.3, 2.4, -2.1, 1.3],
   ['fernstump', 1.8, -6.6, -3.4, 0.6], ['rocks', 1.3, 6.4, -3.0, 2.4], ['root', 2.4, 9.0, -5.2, 0.9], ['arenalog', 4.2, -9.4, -5.6, 0.35], ['shrooms', 0.7, -7.6, 1.9, 1.5], ['rocks', 0.9, 7.8, 2.2, 0.2]]
    .forEach(([n, w, x, z, ry, h]) => propAt(sc, n, w, x, 0, z, ry, h));
  [['board', 0, 3.2, -4.6, -0.25, 1.9], ['flags', 0, -1.2, -5.4, Math.PI / 2, 1.6], ['flags', 0, 5.6, -5.0, Math.PI / 2 - 0.3, 1.5], ['fern', 1.3, -5.2, -2.6, 0.5], ['fern', 1.1, 5.2, 2.6, 1.4], ['fern', 1.2, -4.6, 2.8, 2.2],
   ['tree_a', 0, -12, -9, 0.4, 5.5], ['tree_b', 0, -5, -11, 1.2, 6.5], ['tree_a', 0, 7, -10.5, 2.1, 5.8], ['tree_b', 0, 13, -8, 0.8, 6.2]]
    .forEach(([n, w, x, z, ry, h]) => propAt(sc, n, w, x, 0, z, ry, h));
  // 木頭：樹皮（直條紋 + 苔蘚斑）＋兩端的年輪
  const LOG_L = 11, LOG_R = 0.8, LOG_Y = LOG_R * 0.92, TOP = LOG_Y + LOG_R;
  let sumoLogAI = null;
  const bark = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#7a4e2a'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 70; k++){ g.fillStyle = 'rgba(' + (34 + Math.random() * 30 | 0) + ',' + (20 + Math.random() * 14 | 0) + ',8,' + rnd(0.3, 0.7).toFixed(2) + ')'; g.fillRect(rnd(0, w), 0, rnd(2, 8), h); }
    for (let k = 0; k < 50; k++){ g.fillStyle = 'rgba(214,170,120,0.2)'; g.fillRect(rnd(0, w), 0, rnd(1, 2.5), h); }
    for (let k = 0; k < 90; k++){ g.fillStyle = 'rgba(30,16,6,0.35)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(4, 14), rnd(1, 3)); }
    for (let k = 0; k < 16; k++){ g.fillStyle = 'rgba(104,146,56,' + rnd(0.4, 0.7).toFixed(2) + ')'; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(8, 26), rnd(10, 40), 0, 0, Math.PI * 2); g.fill(); }
  });
  bark.wrapS = bark.wrapT = THREE.RepeatWrapping; bark.repeat.set(2, 1);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(LOG_R, LOG_R * 1.05, LOG_L, 30, 1, true), new THREE.MeshStandardMaterial({ map:bark, roughness:0.95 }));
  log.rotation.z = Math.PI / 2; log.position.y = LOG_Y; sc.add(log);
  const logParts = [log];   // 程式畫的木頭和細節：AI 模型載入後藏起來（載入前、或載入失敗時就用這組）
  const rings = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#d8b07a'; g.fillRect(0, 0, w, w);
    for (let r = w / 2; r > 4; r -= rnd(5, 11)){ g.strokeStyle = 'rgba(140,92,48,' + rnd(0.35, 0.7).toFixed(2) + ')'; g.lineWidth = rnd(1, 2.5); g.beginPath(); g.ellipse(w / 2 + rnd(-2, 2), w / 2 + rnd(-2, 2), r, r * rnd(0.94, 1), 0, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = '#6a4222'; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 7, 0, Math.PI * 2); g.stroke();   // 樹皮的邊
  });
  const capMat = new THREE.MeshStandardMaterial({ map:rings, roughness:0.9 });
  [-1, 1].forEach(s => { const cap = new THREE.Mesh(new THREE.CircleGeometry(LOG_R * (s < 0 ? 1 : 1.05), 30), capMat); cap.position.set(s * LOG_L / 2, LOG_Y, 0); cap.rotation.y = s * Math.PI / 2; sc.add(cap); logParts.push(cap); });
  {
    // 木頭的細節：樹瘤、側面的層孔菌、兩側的苔蘚團、斷枝殘根（都不放在頂上，甲蟲才不會踩到）
    const knotM = new THREE.MeshStandardMaterial({ color:lin(0x5e3a1e), roughness:1, flatShading:true });
    const fungM = [0xe6cf98, 0xd2a868].map(h => new THREE.MeshStandardMaterial({ color:lin(h), roughness:0.85 }));
    const mossM = new THREE.MeshStandardMaterial({ color:lin(0x6a9a3a), roughness:1, flatShading:true });
    const sideAt = (x, ang, out) => new THREE.Vector3(x, LOG_Y + Math.cos(ang) * LOG_R * out, Math.sin(ang) * LOG_R * out);
    [[-3.6, 1.2], [1.4, 1.5], [3.9, -1.3], [-1.2, -1.6], [4.8, 1.9]].forEach(([x, a]) => {
      const k = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), knotM); k.position.copy(sideAt(x, a, 0.98)); k.scale.set(1.3, 1, 0.8); sc.add(k); logParts.push(k);
    });
    [[-4.2, 1.75, 0.26], [-3.85, 1.95, 0.18], [2.6, 2.05, 0.22], [0.4, -1.9, 0.24], [0.75, -2.05, 0.16]].forEach(([x, a, r], k) => {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, r * 0.22, 14, 1, false, 0, Math.PI), fungM[k % 2]);
      f.position.copy(sideAt(x, a, 1)); f.rotation.set(0, a > 0 ? -Math.PI / 2 : Math.PI / 2, 0); sc.add(f);
    });
    [[-2.2, 1.85, 0.55], [3.1, -1.95, 0.5], [-4.9, -1.7, 0.4], [1.9, 1.7, 0.35]].forEach(([x, a, sz]) => {
      const g = new THREE.SphereGeometry(1, 10, 5), p = g.attributes.position;
      for (let k = 0; k < p.count; k++){ const X = p.getX(k), Y = p.getY(k), Z = p.getZ(k), n = 1 + 0.2 * Math.sin(X * 6 + Z * 4); p.setXYZ(k, X * n, Y * n, Z * n); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mossM); m.position.copy(sideAt(x, a, 0.92)); m.scale.set(sz, sz * 0.45, sz * 0.35); m.rotation.x = a; sc.add(m); logParts.push(m);
    });
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.7, 8), new THREE.MeshStandardMaterial({ map:bark, roughness:0.95 }));
    stub.position.copy(sideAt(-0.6, -1.35, 1.05)); stub.rotation.x = -1.35; sc.add(stub); logParts.push(stub);
    // 木頭底下的落枝
    const twigM = new THREE.MeshStandardMaterial({ color:lin(0x6b4a2c), roughness:1 });
    [[-5.8, 1.3, 0.4], [5.2, -1.4, -0.7], [6.3, 1.1, 1.2]].forEach(([x, z, r]) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.3, 5), twigM); t.rotation.set(Math.PI / 2, 0, r); t.position.set(x, 0.04, z); sc.add(t); });
  }
  // AI 生成的長苔蘚木頭（Tripo）：照擂台的尺寸擺放，頂面對齊 TOP，玩法的幾何完全不變
  loadProp('s_log').then(m => {
    const w = new THREE.Group(); w.add(m); w.updateMatrixWorld(true);
    let b = new THREE.Box3().setFromObject(w), sz = b.getSize(new THREE.Vector3());
    if (sz.z > sz.x){ m.rotation.y = Math.PI / 2; w.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(w); sz = b.getSize(new THREE.Vector3()); }
    const c = b.getCenter(new THREE.Vector3());
    m.position.sub(c);   // 中心移到原點再縮放
    w.scale.set(LOG_L * 1.02 / sz.x, LOG_R * 2.08 / sz.y, LOG_R * 2.1 / sz.z);
    w.position.set(0, LOG_Y, 0);
    // AI 木頭一頭粗一頭細、頂上還有苔蘚：掃描頂面（中線附近），擬合一條直線，把木頭微微轉平，再讓頂面對齊甲蟲站的高度
    const fitTop = () => {
      w.updateMatrixWorld(true); const v = new THREE.Vector3(), top = {};
      w.traverse(q => { if (!q.isMesh) return; const a = q.geometry.attributes.position;
        for (let i = 0; i < a.count; i++){ v.set(rigAttr(a, i, 0), rigAttr(a, i, 1), rigAttr(a, i, 2)).applyMatrix4(q.matrixWorld); if (Math.abs(v.z) > 0.25 || Math.abs(v.x) > LOG_L / 2 - 0.4) continue; const k = Math.round(v.x * 2); if (top[k] == null || v.y > top[k]) top[k] = v.y; } });
      const ks = Object.keys(top).map(Number), n = ks.length; if (n < 4) return null;
      let sx = 0, sy = 0, sxx = 0, sxy = 0; ks.forEach(k => { const x = k / 2, y = top[k]; sx += x; sy += y; sxx += x * x; sxy += x * y; });
      const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx), mid = sy / n;
      return { slope, mid };
    };
    let t = fitTop();
    if (t){ w.rotation.z = -Math.atan(t.slope); t = fitTop(); }
    if (t) w.position.y += TOP - 0.02 - t.mid;   // 甲蟲腳站在 TOP - 0.05；頂面略高一點點，腳會稍微陷進樹皮裡
    sc.add(w); logParts.forEach(q => q.visible = false); sumoLogAI = w;
    if (/[?&]sumodbg/.test(location.search)) window.__sumoLog = { w, TOP, LOG_Y };
  }).catch(() => {});
  // 甲蟲腳下的影子
  const shadowTex = radialTexture([[0, 'rgba(25,14,4,0.55)'], [1, 'rgba(25,14,4,0)']]);
  // 撞擊時飛出的木屑
  const chipGeo = new THREE.BoxGeometry(0.07, 0.04, 0.05), chipMats = [0x8a5a32, 0x5a3519, 0x6f9a45].map(c => new THREE.MeshStandardMaterial({ color:lin(c), roughness:1 }));
  const chips = [];
  function burst(x, n){
    for (let k = 0; k < n; k++){
      const m = new THREE.Mesh(chipGeo, chipMats[k % 3]);
      m.position.set(x + rnd(-0.1, 0.1), TOP + rnd(0.1, 0.4), rnd(-0.3, 0.3));
      m.userData.v = new THREE.Vector3(rnd(-2.2, 2.2), rnd(1.8, 4), rnd(-1.6, 1.6)); m.userData.life = 0;
      sc.add(m); chips.push(m);
    }
  }
  /* 兩位選手 */
  const F = { me:null, foe:null };
  function mount(side, i, group, mm){
    unmount(side);
    const spec = specimens[i], d = group.userData.dims, alongX = d.x >= d.z;
    group.rotation.y = alongX ? 0 : Math.PI / 2;   // 模型的頭朝較長的那一軸的正方向：轉成朝 +X
    const k = 0.56 * Math.min(1.35, Math.max(0.8, (mm || specMm(spec)) / 100));
    group.scale.setScalar(k);
    const half = (alongX ? d.x : d.z) / 2 * k, width = (alongX ? d.z : d.x) * k, height = d.y * k;
    group.position.x = half;                         // 樞紐放在屁股，抬頭、低頭都繞著屁股轉
    const pivot = new THREE.Group(); pivot.position.x = -half; pivot.add(group);
    const holder = new THREE.Group(); holder.add(pivot);
    holder.rotation.y = side === 'me' ? 0 : Math.PI;
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2.3, width * 0.95), new THREE.MeshBasicMaterial({ map:shadowTex, transparent:true, depthWrite:false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = TOP - 0.03; sc.add(sh);
    holder.position.set(side === 'me' ? -half - 0.02 : half + 0.02, TOP - 0.05, 0);
    sc.add(holder);
    F[side] = { holder, pivot, model:group, shadow:sh, half, width, height, i, side, dir:side === 'me' ? 1 : -1,
      x:holder.position.x, tx:holder.position.x, lunge:0, pitch:0, yaw:0, hop:0, fall:null, pose:null };
    F[side].rig = window.__noRig ? null : rigBeetle(group);   // 腳會撐地、大顎會夾、翻肚會亂踢
  }
  function unmount(side){
    const f = F[side];
    if (!f) return;
    sc.remove(f.holder); sc.remove(f.shadow);
    f.shadow.geometry.dispose(); f.shadow.material.dispose();
    dispose(f.model);
    F[side] = null;
  }
  // 依目前推的位置（-100～100）算兩隻的站位：兩顆頭在 xc 相碰
  function place(pos, snap){
    const xc = pos / 100 * (LOG_L / 2 - 0.35);
    if (F.me){ F.me.tx = xc - F.me.half - 0.02; if (snap) F.me.x = F.me.tx; }
    if (F.foe){ F.foe.tx = xc + F.foe.half + 0.02; if (snap) F.foe.x = F.foe.tx; }
  }
  /* 鏡頭：斜前方、略高，看得到對手的臉和自己的甲蟲側身；每一格算一次要多遠才放得下兩整隻 */
  const camT = new THREE.Vector3(0, 1.8, 0), camGoal = new THREE.Vector3(), dirV = new THREE.Vector3(), tmp = new THREE.Vector3();
  let camD = 9, shake = 0, lastBand = '', introT = -1;
  const dirI = new THREE.Vector3();
  function bounds(){
    let x0 = -2.5, x1 = 2.5, H = 0.6, Z = 0.6;
    const fs = [F.me, F.foe].filter(f => f && !(f.fall && f.fall.gone));
    if (fs.length){
      x0 = Math.min(...fs.map(f => (f.dir > 0 ? f.x - f.half * 2 : f.x - 0.05)));
      x1 = Math.max(...fs.map(f => (f.dir > 0 ? f.x + 0.05 : f.x + f.half * 2)));
      H = Math.max(...fs.map(f => f.height)) + 0.25; Z = Math.max(...fs.map(f => f.width)) / 2 + 0.1;
    }
    if (F.me && F.foe){ x0 = Math.min(x0, F.me.x - F.me.half * 2); x1 = Math.max(x1, F.foe.x + F.foe.half * 2); }
    return { x0, x1, H, Z };
  }
  function frameCam(dt, insets, snap){
    const w = vpW, h = vpH;   // 快取的視窗大小（每幀讀 innerWidth 會強制重排版面）
    cam.aspect = w / h;
    const portrait = w / h < 0.9;
    const AZ = portrait ? -0.78 : -0.5, EL = portrait ? 0.6 : 0.52;
    dirV.set(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));
    const band = Math.max(0.25, (h - insets.top - insets.bottom) / h);
    const b = bounds();
    camGoal.set((b.x0 + b.x1) / 2, TOP + b.H * 0.42, 0);
    camT.lerp(camGoal, snap ? 1 : Math.min(1, dt * 3));
    // 用目前的方向試算距離：所有角落都要落在上下 HUD 之間
    cam.clearViewOffset();
    let d = camD;
    for (let it = 0; it < 4; it++){
      cam.position.copy(camT).addScaledVector(dirV, d); cam.lookAt(camT); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      let m = 0.01;
      for (const px of [b.x0, b.x1]) for (const py of [TOP - 0.1, TOP + b.H]) for (const pz of [-b.Z, b.Z]){
        tmp.set(px, py, pz).project(cam);
        m = Math.max(m, Math.abs(tmp.x) / 0.88, Math.abs(tmp.y) / (0.86 * band));
      }
      d = Math.min(40, Math.max(4, d * (0.5 + 0.5 * m)));
    }
    if (!portrait && w >= 900) d *= 0.8;   // 電腦橫式：畫面寬、兩隻甲蟲顯得太小，鏡頭再推近一點
    camD += (d - camD) * (snap ? 1 : Math.min(1, dt * 2.5));
    // 開場：鏡頭從側後方高處繞過來、推近
    let e = introT < 0 ? 0 : Math.max(0, 1 - (smVT - introT) / 1700);
    if (reduce) e = 0;
    if (e > 0){
      e = e * e * (3 - 2 * e);
      const az = AZ - 0.9 * e, el = EL + 0.22 * e;
      dirI.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      cam.position.copy(camT).addScaledVector(dirI, camD * (1 + 0.85 * e));
    } else cam.position.copy(camT).addScaledVector(dirV, camD);
    if (shake > 0){ cam.position.x += rnd(-1, 1) * shake * 0.12; cam.position.y += rnd(-1, 1) * shake * 0.08; shake = Math.max(0, shake - dt * 2.8); }
    cam.lookAt(camT);
    cam.setViewOffset(w, h, 0, (insets.bottom - insets.top) / 2, w, h);
    cam.updateProjectionMatrix();
  }
  /* 動作：每一格依照「現在在做什麼」算出姿勢，平滑地追過去 */
  let clash = null;   // { t0, me:{move, win}, foe:{move, win}, hit:false }
  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const sm = (cur, goal, k) => cur + (goal - cur) * k;
  function poseFor(f, now){
    // 回傳目標 { lunge, pitch, yaw, hop }
    const t = now / 1000, p = { lunge:0, pitch:0, yaw:0, hop:0 };
    const breathe = Math.sin(t * 2.1 + (f.side === 'me' ? 0 : 1.7));
    p.pitch = breathe * 0.012;
    if (f.pose === 'lift'){ p.pitch = -0.08 + Math.sin(t * 5) * 0.02; p.lunge = -0.05; }   // 低頭，角對準
    else if (f.pose === 'pinch'){ p.yaw = Math.sin(t * 4.5) * 0.09; p.pitch = 0.05; }   // 大顎張開、左右晃
    else if (f.pose === 'push'){ p.lunge = -0.12 + Math.sin(t * 7) * 0.02; p.pitch = -0.03; }   // 蹲低往前傾
    else if (f.pose === 'win'){ p.pitch = 0.22 + Math.sin(t * 7) * 0.12; p.hop = Math.max(0, Math.sin(t * 7)) * 0.08; }
    else if (f.pose === 'sad'){ p.pitch = -0.1; p.lunge = -0.15; }
    if (clash){
      const c = clash[f.side], other = clash[f.side === 'me' ? 'foe' : 'me'], ct = (now - clash.t0) / 1000;
      const wind = { lift:-0.16, pinch:0.12, push:-0.06 }[c.move];
      if (ct < 0.24){ const e = ease(ct / 0.24); p.lunge = -0.22 * e; p.pitch = wind * e; p.yaw = 0; }
      else if (ct < 0.36){ const e = ease((ct - 0.24) / 0.12); p.lunge = -0.22 + 0.42 * e; p.pitch = wind * (1 - e); }
      else if (ct < 1.15){
        const e = ease((ct - 0.36) / 0.79), back = 1 - e;
        p.lunge = 0.2 * back;
        if (c.win){
          p.pitch = c.move === 'lift' ? 0.38 * Math.sin(Math.PI * Math.min(1, (ct - 0.36) / 0.6)) : c.move === 'pinch' ? 0.1 * back : -0.05 * back;
          if (c.move === 'pinch') p.yaw = Math.sin(ct * 30) * 0.12 * back;
        } else {
          const m = other.move;
          if (m === 'lift'){ const u = Math.sin(Math.PI * Math.min(1, (ct - 0.36) / 0.6)); p.pitch = 0.5 * u; p.hop = 0.32 * u; }
          else if (m === 'pinch'){ p.yaw = Math.sin(ct * 34) * 0.22 * back; p.hop = 0.06 * back; }
          else { p.pitch = 0.08 * back; p.lunge = -0.1 * back; }
        }
      }
    }
    return p;
  }
  function tickFighter(f, now, dt){
    const p = poseFor(f, now), k = Math.min(1, dt * 14);
    if (f.fall){
      const fl = f.fall;
      fl.t += dt;
      dt *= fl.t < 0.7 ? 0.28 : 1;   // 最後一擊：被推下木頭的前 0.7 秒用慢動作
      if (!fl.landed){
        fl.vy -= 11 * dt; f.x += fl.vx * dt; fl.y += fl.vy * dt;
        fl.roll = Math.min(Math.PI, fl.roll + dt * 5.2);
        f.pivot.rotation.z += f.dir * dt * 1.2 * (fl.roll < Math.PI ? 1 : 0);
        const rest = f.height * 0.75;
        if (fl.y <= rest && fl.vy < 0){
          if (fl.vy < -2.2){ fl.vy *= -0.32; fl.y = rest; burst(f.x, 6); shake = Math.max(shake, 0.5); tone(140, 0, 0.12, 'triangle', 0.05); }
          else { fl.y = rest; fl.landed = true; fl.roll = Math.PI; }
        }
      } else {
        f.pivot.rotation.y = Math.sin(fl.t * 16) * 0.05;   // 翻肚了，腳亂踢
      }
      f.holder.position.set(f.x, fl.y, 0);
      f.holder.rotation.x = fl.roll;
      if (f.rig) f.rig.tick(dt, true, now / 1000, 1, { flail:true });
      f.shadow.visible = false;
      return;
    }
    f.x = sm(f.x, f.tx, Math.min(1, dt * 5));
    f.lunge = sm(f.lunge, p.lunge, k); f.pitch = sm(f.pitch, p.pitch, k); f.yaw = sm(f.yaw, p.yaw, k); f.hop = sm(f.hop, p.hop, k);
    f.holder.position.set(f.x + f.dir * f.lunge, TOP - 0.05 + f.hop, 0);
    f.pivot.rotation.z = f.pitch; f.pivot.rotation.y = f.yaw;
    f.holder.rotation.x = 0;
    if (f.rig){
      const cl = clash && clash[f.side], ct = clash ? (now - clash.t0) / 1000 : 9, fight = cl && ct < 1.15;
      const moving = f.pose === 'push' || fight, mv = cl ? cl.move : f.pose;
      f.rig.tick(dt, moving, now / 1000, fight ? 1 : 0.5, { idle:!moving, jaw:mv === 'pinch' ? 1 : mv === 'lift' ? 0.3 : 0, brace:mv === 'push' ? 1 : 0 });
    }
    f.shadow.visible = true;
    f.shadow.position.x = f.x + f.dir * (f.lunge - f.half);
    f.shadow.material.opacity = 1 - Math.min(0.7, f.hop * 2);
  }
  function tick(now, dt, insets, snap){
    if (clash && !clash.hit && now - clash.t0 > 300){
      clash.hit = true; shake = 1;
      const xc = F.me && F.foe ? (F.me.x + F.foe.x) / 2 : 0;
      burst(xc, 12);
      if (clash.onHit) clash.onHit();
    }
    if (clash && now - clash.t0 > 1200) clash = null;
    if (F.me) tickFighter(F.me, now, dt);
    if (F.foe) tickFighter(F.foe, now, dt);
    for (let k = chips.length - 1; k >= 0; k--){
      const c = chips[k], v = c.userData.v;
      c.userData.life += dt; v.y -= 9 * dt;
      c.position.addScaledVector(v, dt); c.rotation.x += dt * 8; c.rotation.y += dt * 6;
      if (c.position.y < 0.04){ c.position.y = 0.04; v.set(v.x * 0.5, Math.abs(v.y) * 0.25, v.z * 0.5); }
      if (c.userData.life > 1.4){ c.scale.setScalar(Math.max(0.01, 1 - (c.userData.life - 1.4) * 3)); }
      if (c.userData.life > 1.75){ sc.remove(c); chips.splice(k, 1); }
    }
    head.intensity = save.lamp ? 0.9 : 0;
    frameCam(dt, insets, snap);
  }
  return {
    sc, cam, F, mount, unmount, place, tick,
    intro(){ introT = smVT; },
    clash(me, foe, onHit){ clash = { t0:smVT, me, foe, hit:false, onHit }; },
    pose(side, p){ if (F[side]) F[side].pose = p; },
    fall(side){ const f = F[side]; if (!f) return; f.fall = { t:0, vx:f.dir * -1.8, vy:2.6, y:TOP - 0.05, roll:0, landed:false }; },
    reset(){ ['me', 'foe'].forEach(s => { const f = F[s]; if (f){ f.fall = null; f.pose = null; f.pivot.rotation.set(0, 0, 0); f.holder.rotation.x = 0; } }); clash = null; },
    clear(){ unmount('me'); unmount('foe'); chips.splice(0).forEach(c => sc.remove(c)); clash = null; }
  };
})();

/* ── 相撲頁面 ── */
const sumoEl = $('sumo');
let sumo = null, sumoPickI = -1, sumoPickR = null, sumoStage = 0, sumoSnap = true;
const smLoadTok = { me:0, foe:0 }, smShown = { me:'', foe:'' };
let smPending = 0;
function sumoLeftN(){ return Math.max(0, SUMO_DAILY - sumoState().n); }
function renderSumoBtn(){ const n = sumoLeftN(); $('sumoLeft').textContent = n ? String(n) : ''; }
function smInsets(){
  const vis = el => el && !el.hidden && el.offsetParent !== null;
  let top = $('smTopBar').getBoundingClientRect().bottom;
  ['smLadder', 'smHud'].forEach(id => { const el = $(id); if (vis(el)) top = Math.max(top, el.getBoundingClientRect().bottom); });
  const dp = $('smDockPick'); if (vis(dp)) sumoEl.style.setProperty('--dockH', dp.offsetHeight + 'px');
  let bot = innerHeight;
  ['smDockPick', 'smDockFight', 'smVs'].concat(innerHeight > 520 ? ['smEnd'] : []).forEach(id => { const el = $(id); if (vis(el)) bot = Math.min(bot, el.getBoundingClientRect().top); });
  return { top:top + 6, bottom:innerHeight - bot + 6 };
}
const smInsetsC = insetMemo(smInsets);
function sumoFrame(now, dt){
  const k = now < smSlowUntil ? 0.3 : 1;
  smVT += dt * 1000 * k;
  arena.tick(smVT, dt * k, smInsetsC(sumoSnap), sumoSnap);
  sumoSnap = false;
  renderMain(arena.sc, arena.cam);
}
// 載入一隻甲蟲的模型放上木頭（同一邊換人時，舊的會拿掉）
function smLoad(side, f){
  const id = f.key + '|' + (f.tint || '') + (f.sil ? '|sil' : '');
  if (smShown[side] === id && arena.F[side]) return Promise.resolve();
  const tok = ++smLoadTok[side];
  smPending++; $('smLoad').hidden = false;
  return loadModel(specimens[f.i]).then(entry => {
    if (tok !== smLoadTok[side] || sumoEl.hidden){ dispose(entry.group); return; }
    if (f.sil) setSilhouette(entry.group, true);
    else if (f.tint) setShiny(entry.group, f.tint);
    arena.mount(side, f.i, entry.group, f.mm);
    if (f.r && f.r.gn && !f.sil) applyGenes(entry.group, f.r.gn, arena.F[side] && arena.F[side].rig);
    smShown[side] = id;
    arena.place(0, true); sumoSnap = true;
  }).catch(() => { if (tok === smLoadTok[side]) toast('模型載入失敗，請檢查網路後再試一次', 2600); })
    .finally(() => { smPending--; $('smLoad').hidden = smPending > 0 ? false : true; });
}
function smWallet(){ $('smWallet').innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-33.png)"></i>' + save.spores; }
function openSumo(){
  if (pulling || quiz || coachOn || !sumoEl.hidden || !ltEl.hidden || !nestEl.hidden) return;
  const mine = specimens.map((s, i) => i).filter(owned);
  if (!mine.length){ sfx.wrong(); toast('先開箱收集一隻甲蟲，才能上場相撲！', 2600); return; }
  sfx.tap();
  if (cabOpen) setCab(false);
  const st = sumoState();
  sumoStage = Math.min(st.clear, SUMO_STAGES.length - 1);
  const lastI = specimens.findIndex(s => keyOf(s) === st.last), lastR = raisedFighters().find(r => fighterOf(0, r).key === st.last);
  sumoPickR = null;
  if (lastR){ sumoPickR = lastR; sumoPickI = specimens.findIndex(s => s.code === lastR.code); }
  else sumoPickI = lastI >= 0 && owned(lastI) ? lastI : mine.slice().sort((a, b) => sumoPower(b, level(b)) - sumoPower(a, level(a)))[0];
  sumoEl.hidden = false; sumoEl.setAttribute('aria-hidden', 'false');
  try { history.pushState({ skSumo:1 }, ''); } catch (e){}   // 手機的「返回」關掉相撲，不是離開網站
  requestAnimationFrame(() => sumoEl.classList.add('on'));
  document.body.classList.add('sumo-on');
  smWallet();
  sumoSnap = true;
  sumoShowPick();
  setTimeout(() => $('smStart').focus({ preventScroll:true }), 60);
}
function closeSumo(fromPop){
  if (sumoEl.hidden) return;
  if (!fromPop && history.state && history.state.skSumo) try { history.back(); } catch (e){}
  if (sumo && sumo.raf) cancelAnimationFrame(sumo.raf);
  sumo = null;
  sumoEl.classList.remove('on'); sumoEl.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('sumo-on');
  smLoadTok.me++; smLoadTok.foe++;
  arena.clear(); smShown.me = smShown.foe = '';
  sumoEl.hidden = true;
  renderSumoBtn();
  resize();
}
const foeIndex = n => specimens.findIndex(s => s.code === SUMO_STAGES[n].code);
// 24. 可以左右捲的清單：哪一邊還有東西，那一邊就淡出
function scrollFade(el){
  if (!el) return;
  const upd = () => { const max = el.scrollWidth - el.clientWidth; el.classList.toggle('fade-l', max > 2 && el.scrollLeft > 2); el.classList.toggle('fade-r', max > 2 && el.scrollLeft < max - 2); };
  if (!el.dataset.sf){ el.dataset.sf = 1; el.addEventListener('scroll', upd, { passive:true }); addEventListener('resize', upd); }
  requestAnimationFrame(upd);
}
function plate(el, i, title, pw, sty, r, hide){
  const spec = specimens[i], rar = rarityOf(spec);
  el.style.setProperty('--rc', RARITY[rar].color);
  el.innerHTML = '<span class="pl-tag">' + rar + '</span><b>' + (title ? '<small>' + title + '</small>' : '') + (hide ? '？？？' : esc(spec.short || spec.name)) + (r ? '<small class="pl-mm">' + r.mm.toFixed(1) + 'mm</small>' : '') + '</b>'
    + '<span class="pl-sub"><em class="mv-' + sty + '">擅長' + SUMO_MOVES[sty].name + '</em>' + (r && save.breed.raised.includes(r) && sexOf(r) === 'f' ? '<em class="sm-agile" title="母蟲靈巧：發力時機比較寬、被推退得比較少">♀靈巧</em>' : '') + '<span class="pw-n">力 <b>' + Math.round(pw) + '</b></span></span>';
}
function sumoShowPick(){
  if (sumo && sumo.raf) cancelAnimationFrame(sumo.raf);
  sumo = null;
  arena.reset(); arena.pose('me', null); arena.pose('foe', null); arena.place(0, true);
  $('smFight').hidden = true; $('smPick').hidden = false; $('smTitleSub').textContent = '道場';
  putTip($('smLadder'), 'smTip', 'sm');
  const st = sumoState();
  $('smLadder').innerHTML = SUMO_STAGES.map((g, n) => {
    const i = foeIndex(n), spec = specimens[i];
    const state = n < st.clear ? 'done' : n === st.clear ? 'now' : 'lock';
    return '<button type="button" class="sm-st ' + state + (n === sumoStage ? ' sel' : '') + '" data-n="' + n + '"' + (state === 'lock' ? ' disabled' : '') + ' aria-pressed="' + (n === sumoStage) + '">'
      + '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, i) + '.png)"></i>'
      + '<b>' + g.title + '</b><small>' + (state === 'lock' ? '？？？' : esc(spec.short || spec.name)) + '</small>'
      + (state === 'done' ? '<em>✓</em>' : state === 'now' ? '<em class="rw">+' + g.spores + '</em>' : '') + '</button>';
  }).join('') + (() => {
    let h = '';
    const w = weekFoe();
    if (w){
      const lock = st.clear < 1, done = st.wk === sumoWeekNo(), spec = specimens[w.i];
      h += '<button type="button" class="sm-st ex wk ' + (lock ? 'lock' : done ? 'done' : 'now') + (sumoStage === 'week' ? ' sel' : '') + '" data-m="week"' + (lock ? ' disabled title="先打贏見習就能挑戰"' : '') + ' aria-pressed="' + (sumoStage === 'week') + '">'
        + '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, w.i) + '.png)"></i><b>本週</b><small>' + (lock ? '未解鎖' : owned(w.i) ? esc(spec.short || spec.name) : '？？？') + '</small>'
        + (lock ? '' : done ? '<em>✓</em>' : '<em class="rw">+' + w.spores + '</em>') + '</button>';
    }
    const f = parseDare(st.dare);
    if (f){
      const spec = specimens[f.i], done = st.fr && st.fr[f.code];
      h += '<button type="button" class="sm-st ex fr ' + (done ? 'done' : 'now') + (sumoStage === 'friend' ? ' sel' : '') + '" data-m="friend" aria-pressed="' + (sumoStage === 'friend') + '">'
        + '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, f.i) + '.png)"></i><b>挑戰書</b><small>' + (owned(f.i) ? esc(spec.short || spec.name) : '？？？') + '</small>'
        + (done ? '<em>✓</em>' : '<em class="rw">+' + f.spores + '</em>') + '</button>';
    }
    return h;
  })();
  const left = sumoLeftN();
  $('smDaily').textContent = left ? '今天再贏 ' + left + ' 場有獎勵 · 第一次打贏新對手不限' : '今天的勝場獎勵拿完了 · 打贏新對手還是有獎勵';
  const mine = specimens.map((s, i) => i).filter(owned);
  const rf = raisedFighters();
  $('smRoster').innerHTML = mine.map(i => {
    const spec = specimens[i], sty = sumoStyle(spec), pw = Math.round(sumoPower(i, level(i))), on = !sumoPickR && i === sumoPickI;
    return '<button type="button" class="sm-pk' + (on ? ' on' : '') + (shinyShown(i) ? ' shiny' : '') + '" data-i="' + i + '" aria-pressed="' + on + '" style="--rc:' + RARITY[rarityOf(spec)].color + '">'
      + '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, i) + '.png)"></i>'
      + '<b>' + esc(spec.short || spec.name) + '</b><span><em class="mv-' + sty + '">' + SUMO_MOVES[sty].name + '</em>力 ' + pw + '</span></button>';
  }).join('') + rf.map(r => {
    const i = specimens.findIndex(s => s.code === r.code), spec = specimens[i], sty = sumoStyle(spec), pw = Math.round(sumoPower(i, level(i), r)), on = sumoPickR === r;
    return '<button type="button" class="sm-pk bred' + (on ? ' on' : '') + '" data-r="' + save.breed.raised.indexOf(r) + '" aria-pressed="' + on + '" title="飼育室養大的個體" style="--rc:' + RARITY[rarityOf(spec)].color + '">'
      + '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, i) + '.png)"></i>'
      + '<b>' + esc(spec.short || spec.name) + ' <small>' + r.mm.toFixed(1) + 'mm' + (r.sex === 'f' ? ' ♀' : r.sex === 'm' ? ' ♂' : '') + '</small></b><span><em class="mv-' + sty + '">' + SUMO_MOVES[sty].name + '</em>力 ' + pw + (sexOf(r) === 'f' ? ' · ♀靈巧' : '') + ' · 飼 F' + (r.gen || 1) + '</span></button>';
  }).join('');
  const g = curFoe(), fi = g.i;
  plate($('smVsMe'), sumoPickI, '', sumoPower(sumoPickI, level(sumoPickI), sumoPickR), sumoStyle(specimens[sumoPickI]), sumoPickR);
  plate($('smVsFoe'), fi, g.title, g.pow, sumoStyle(specimens[fi]), g.kind === 'stage' ? null : g, foeHidden(g));
  // 力量比較條：開戰前一眼看出誰比較強
  { const mp = sumoPower(sumoPickI, level(sumoPickI), sumoPickR), fp = g.pow, host = $('smVsFoe').parentNode;
    let bar = $('smPwBar'); if (!bar){ bar = document.createElement('div'); bar.id = 'smPwBar'; bar.className = 'sm-pwbar'; host.appendChild(bar); }
    const k = mp / (mp + fp) * 100;
    bar.innerHTML = '<span>力 <b class="pw-big">' + Math.round(mp) + '</b></span><i><b style="width:' + k.toFixed(1) + '%"></b></i><span><b class="pw-big">' + Math.round(fp) + '</b></span>';
    bar.title = mp >= fp ? '你的力量比較大' : '對手力量比較大，靠招式剋制和時機'; }
  $('smStart').innerHTML = '開戰<small>' + (g.kind === 'friend' ? '應戰朋友的挑戰書' : '挑戰' + g.title) + '</small>';
  const pk = $('smRoster').querySelector('.sm-pk.on'); if (pk) pk.scrollIntoView({ block:'nearest', inline:'center' });
  scrollFade($('smRoster')); scrollFade($('smLadder'));
  smLoad('me', fighterOf(sumoPickI, sumoPickR)); smLoad('foe', foeFighter(g));
}
function foePower(n){ const g = SUMO_STAGES[n], spec = specimens[foeIndex(n)]; return (10 + 2 * Math.sqrt(specMm(spec)) + { R:0, SR:2, SSR:4 }[rarityOf(spec)] + 1.5 * (n + 1)) * g.mult; }
const rawPower = (i, mm, lv) => 10 + 2 * Math.sqrt(mm) + { R:0, SR:2, SSR:4 }[rarityOf(specimens[i])] + 1.5 * lv;
/* 本週挑戰者：本週主題那種甲蟲的大型異色個體，每週一換；打過見習就能挑戰，每週第一次贏有大獎 */
const sumoWeekNo = () => Math.floor((Date.now() / 864e5 + 3) / 7);
function weekFoe(){
  const i = weeklyIndex(); if (i < 0) return null;
  const wk = sumoWeekNo(), mm = Math.round(specMm(specimens[i]) * 11.2) / 10, lv = 4;
  return { kind:'week', title:'本週挑戰者', i, mm, lv, tint:SHINY_TINTS[wk % SHINY_TINTS.length][1], pow:rawPower(i, mm, lv), honest:0.6, skill:0.76, speed:1.32, spores:250, xp:60, key:'w' + wk };
}
/* 挑戰書：把自己上場的甲蟲（種類、體長、等級、異色）寫進網址，朋友打開就能跟「牠」打（對手由電腦操作） */
function dareCode(i, r){
  const spec = specimens[i], mm = r ? r.mm : bestMm(spec) || specMm(spec), t = !r && shinyShown(i) ? SHINY_TINTS.findIndex(x => x[1] === tintOf(i)[1]) : -1;
  return [spec.code, Math.round(mm * 10), level(i), t, r ? Math.min(9, r.gen || 1) : 0].join('.');
}
function parseDare(v){
  const m = /^([\w-]{1,12})\.(\d{2,5})\.(\d{1,2})\.(-1|\d)\.(\d)$/.exec(v || ''); if (!m) return null;
  const i = specimens.findIndex(s => s.code === m[1]); if (i < 0) return null;
  const base = specMm(specimens[i]), mm = Math.min(base * 1.6, Math.max(base * 0.5, +m[2] / 10)), lv = Math.min(MAX_LV, +m[3]);
  const t = +m[4], gen = +m[5];
  return { kind:'friend', title:'朋友的', i, mm, lv, tint:t >= 0 && t < SHINY_TINTS.length ? SHINY_TINTS[t][1] : null, gen,
    pow:rawPower(i, mm, lv) + (gen ? Math.min(2, 0.5 * (gen - 1)) : 0), honest:0.6, skill:0.8, speed:1.3, spores:100, xp:20, key:'f' + v, code:v };
}
// 目前選的對手（道場五關、本週挑戰者、朋友的挑戰書），統一成一個物件
function curFoe(){
  if (sumoStage === 'week'){ const w = weekFoe(); if (w) return w; sumoStage = 0; }
  if (sumoStage === 'friend'){ const f = parseDare(sumoState().dare); if (f) return f; sumoStage = 0; }
  const n = sumoStage, g = SUMO_STAGES[n], i = foeIndex(n);
  return { kind:'stage', n, title:g.title, i, mm:specMm(specimens[i]), lv:n + 1, tint:null, pow:foePower(n), honest:g.honest, skill:g.skill, speed:g.speed, spores:g.spores, xp:g.xp, key:'s' + n };
}
// 還沒收集到的種類：當成神秘對手，黑色剪影、名字打問號（跟主畫面的「本週主題 ？？？」一致）
const foeHidden = g => g.kind !== 'stage' && !owned(g.i);
const foeFighter = g => ({ i:g.i, mm:g.mm, tint:g.tint, sil:foeHidden(g), key:'foe:' + g.key });
$('smLadder').addEventListener('click', e => { const b = e.target.closest('.sm-st'); if (!b || b.disabled) return; sfx.tap(); sumoStage = b.dataset.m || +b.dataset.n; sumoShowPick(); });
$('smRoster').addEventListener('click', e => {
  const b = e.target.closest('.sm-pk'); if (!b) return;
  sfx.tap();
  if (b.dataset.r != null){ sumoPickR = save.breed.raised[+b.dataset.r] || null; if (sumoPickR) sumoPickI = specimens.findIndex(s => s.code === sumoPickR.code); }
  else { sumoPickR = null; sumoPickI = +b.dataset.i; }
  sumoShowPick();
});
$('smStart').addEventListener('click', () => { if (sumoPickI >= 0) startBout(); });
$('smQuit').addEventListener('click', () => { sfx.tap(); if (sumo && sumo.phase !== 'end') sumoShowPick(); else closeSumo(); });
$('smAgain').addEventListener('click', () => { sfx.tap(); startBout(); });
$('smBack').addEventListener('click', () => { sfx.tap(); sumoShowPick(); });

function smPopShow(html, cls){
  const pop = $('smPop');
  pop.className = 'sm-pop'; void pop.offsetWidth;
  pop.innerHTML = html; pop.className = 'sm-pop show ' + (cls || '');
}
// 相撲專用音效：太鼓、開始鑼、擺架勢的木頭聲、指針經過中間的提示音、摔落
const smSfx = {
  drum(){   // 太鼓：鼓皮的低音往下掉，再加一點擊打的雜訊
    if (!ac()) return; const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.25); g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(g); g.connect(audioOut()); const r = revSend(); if (r){ const sg = actx.createGain(); sg.gain.value = 0.3; g.connect(sg); sg.connect(r); } o.start(t); o.stop(t + 0.6);
    nz(0, 0.06, 0.05, 'lowpass', 900, 0.8, 0.2);
  },
  go(){ bell(196, 0, 2.2, 0.07, 0.5, 1.41); bell(294, 0.01, 1.8, 0.04, 0.5, 1.41); this.drum(); },   // 開始的鑼
  stance(){ for (let k = 0; k < 3; k++) nz(k * 0.05, 0.02, 0.04, 'bandpass', 1400 + Math.random() * 500, 6, 0.1); },   // 拍子木
  center(){ tone(1760, 0, 0.03, 'sine', 0.015, 0.1); },
  fall(){ bugVoice.thud(0); bugVoice.thud(0.14); nz(0.05, 0.35, 0.03, 'lowpass', 600, 0.6, 0.2); },   // 翻倒落地
  cheer(){   // 觀眾歡呼（一陣雜訊湧上來再退）加上勝利的鈴聲
    if (ac()){ const t = actx.currentTime, s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = noiseB(); s.loop = true; f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 0.5;
      g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); s.connect(f); f.connect(g); g.connect(audioOut()); s.start(t); s.stop(t + 1.7); }
    [523, 659, 784, 1047].forEach((f, k) => pluck(f, k * 0.08, 0.09, null, (k - 1.5) * 0.3, 1, 0.3)); bell(1568, 0.36, 1, 0.03);
  }
};
function startBout(){
  const g = curFoe(), fi = g.i;
  const me = sumoPickI, mspec = specimens[me], fspec = specimens[fi], mf = fighterOf(me, sumoPickR);
  sumoState().last = mf.key; persist();
  sumo = {
    g, me, fi, pos:0, round:0, phase:'load', raf:0, tut:!save.sumoTut, bred:!!sumoPickR,
    mePow:sumoPower(me, level(me), sumoPickR), meSty:sumoStyle(mspec), agile:!!(sumoPickR && sexOf(sumoPickR) === 'f'),
    foePow:g.pow, foeSty:sumoStyle(fspec), foeMove:null, myMove:null
  };
  $('smPick').hidden = true; $('smFight').hidden = false; $('smEnd').hidden = true; $('smTitleSub').textContent = g.kind === 'friend' ? '挑戰書' : g.title + '戰';
  $('smMoves').hidden = true; $('smTiming').hidden = true;
  plate($('smMePl'), me, '', sumo.mePow, sumo.meSty, sumoPickR);
  plate($('smFoePl'), fi, g.title, sumo.foePow, sumo.foeSty, g.kind === 'stage' ? null : g, foeHidden(g));
  $('smSay').textContent = '兩隻甲蟲爬上木頭……';
  const s = sumo;
  Promise.all([smLoad('me', mf), smLoad('foe', foeFighter(g))]).then(() => {
    if (sumo !== s) return;
    arena.reset(); arena.place(0, true); sumoSnap = true;
    arena.intro();
    sumoDraw();
    // 開場：鏡頭繞過來推近，「預備……開始！」
    smSfx.drum(); $('smSay').textContent = g.kind === 'stage' && SUMO_STAGES[g.n].hi ? SUMO_STAGES[g.n].title + '「' + SUMO_STAGES[g.n].nick + '」：' + SUMO_STAGES[g.n].hi.replace(/^「|」$/g, '') : '兩隻甲蟲在木頭上面對面……';   // 道場對手有自己的個性和台詞
    setTimeout(() => { if (sumo === s){ smPopShow('<b>預備……</b>', ''); smSfx.drum(); } }, 500);
    setTimeout(() => { if (sumo === s){ smPopShow('<b>開始！</b>', 'good'); smSfx.go(); } }, 1450);
    setTimeout(() => { if (sumo === s) nextRound(); }, 2050);
  });
}
function sumoDraw(){
  const p = sumo.pos / 100;
  $('smMeter').style.setProperty('--p', p.toFixed(3));
  $('smRound').textContent = sumo.phase === 'end' ? '共 ' + sumo.round + ' 回合' : '第 ' + Math.min(sumo.round + 1, SUMO_ROUNDS) + ' / ' + SUMO_ROUNDS + ' 回合';
  $('smPips').innerHTML = Array.from({ length:SUMO_ROUNDS }, (x, k) => '<i class="' + (k < sumo.round ? 'done' : k === sumo.round ? 'now' : '') + '"></i>').join('');
  // 最近 3 回合的出招紀錄：你 vs 對手，贏的那邊亮起來
  let lg = $('smLog'); if (!lg){ lg = document.createElement('div'); lg.id = 'smLog'; lg.className = 'sm-log'; $('smPips').after(lg); }
  lg.innerHTML = (sumo.log || []).slice(-3).map(r => '<span class="' + (r[2] ? 'w' : 'l') + '"><b class="mv-' + r[0] + '">' + SUMO_MOVES[r[0]].name + '</b>vs<b class="mv-' + r[1] + '">' + SUMO_MOVES[r[1]].name + '</b></span>').join('');
}
function nextRound(){
  const s = sumo;
  if (!s) return;
  // 對手出招：一半用拿手招，其他隨機；架勢依對手程度，可能是假動作
  const keys = Object.keys(SUMO_MOVES);
  s.foeMove = Math.random() < 0.5 ? s.foeSty : keys[Math.floor(Math.random() * 3)];
  const tell = Math.random() < s.g.honest ? s.foeMove : keys.filter(k => k !== s.foeMove)[Math.floor(Math.random() * 2)];
  s.phase = 'move';
  arena.pose('foe', tell); arena.pose('me', null);
  $('smSay').innerHTML = '對手' + SUMO_TELL[tell] + '……<b class="mv-' + tell + '">看起來想「' + SUMO_MOVES[tell].name + '」</b>';
  // 第一場的教學：前兩回合把剋制的招標出來
  const ctr = Object.keys(SUMO_MOVES).find(k => SUMO_MOVES[k].beats === tell);
  const tut = s.tut && s.round < 2;
  if (tut) $('smSay').innerHTML += '<span class="sm-tut"><i>1</i>看架勢：牠想「' + SUMO_MOVES[tell].name + '」，用「' + SUMO_MOVES[ctr].name + '」剋牠（挑剋夾、夾剋推、推剋挑）</span>';
  smSfx.stance();
  // 25. 出招時旁邊一直有剋制圖：挑 → 夾 → 推 → 挑
  if (!$('smCyc')){ const c = document.querySelector('#smPick .sm-cycle'); if (c){ const d = c.cloneNode(true); d.id = 'smCyc'; d.classList.add('sm-cyc-fight'); $('smMoves').before(d); } }
  if ($('smCyc')) $('smCyc').hidden = false;
  $('smMoves').hidden = false; $('smTiming').hidden = true;
  [...$('smMoves').children].forEach(b => { b.disabled = false; b.classList.remove('chosen'); b.classList.toggle('sig', b.dataset.mv === s.meSty); b.classList.toggle('tip', tut && b.dataset.mv === ctr); });
  sumoDraw();
  // 出招倒數：12 秒內沒選，就自動出拿手招（第一場教學不倒數）
  let cd = $('smCd'); if (!cd){ cd = document.createElement('div'); cd.id = 'smCd'; cd.className = 'sm-cd'; cd.innerHTML = '<i></i>'; $('smMoves').before(cd); }
  clearTimeout(s.cdT); cd.hidden = tut; cd.classList.remove('go'); void cd.offsetWidth;
  if (!tut){ cd.classList.add('go'); const r = s.round; s.cdT = setTimeout(() => { if (sumo === s && s.phase === 'move' && s.round === r) sumoPickMove(s.meSty || 'push'); }, 12000); }
}
function sumoPickMove(mv){
  const s = sumo;
  if (!s || s.phase !== 'move') return;
  s.myMove = mv; s.phase = 'timing'; sfx.tap();
  if ($('smCyc')) $('smCyc').hidden = true;
  clearTimeout(s.cdT); if ($('smCd')) $('smCd').hidden = true;
  arena.pose('me', mv);
  [...$('smMoves').children].forEach(b => { b.disabled = true; b.classList.remove('tip'); b.classList.toggle('chosen', b.dataset.mv === mv); });
  $('smTiming').hidden = false;
  $('smSay').innerHTML = '你擺出「<b class="mv-' + mv + '">' + SUMO_MOVES[mv].name + '</b>」的架勢，指針到中間時發力！'
    + (s.tut && s.round < 2 ? '<span class="sm-tut"><i>2</i>抓時機：指針跑到中間的亮區時，按下發力條或點畫面任何地方（空白鍵也可以）</span>' : '');
  smSfx.stance();
  // 第一場教學時指針慢一點
  const t0 = performance.now(), per = 1150 / s.g.speed * (s.tut && s.round < 2 ? 1.4 : 1), cur = $('smCur');
  let side = 0;
  s.tT0 = t0; s.tPer = per;
  const tick = now => {
    if (!sumo || sumo.phase !== 'timing') return;
    const x = 0.5 - 0.5 * Math.cos((now - t0) / per * Math.PI);   // 0→1→0 來回
    const sd = Math.sign(x - 0.5); if (side && sd !== side) smSfx.center(); side = sd;
    s.x = x; cur.style.left = (x * 100) + '%';
    s.raf = requestAnimationFrame(tick);
  };
  s.raf = requestAnimationFrame(tick);
}
function sumoStrike(at){
  const s = sumo;
  if (!s || s.phase !== 'timing') return;
  cancelAnimationFrame(s.raf);
  // 用按下那一刻的時間算指針位置（不是上一幀畫面上的位置）：手機掉幀時判定也準
  if (s.tT0){ const t = at && at > s.tT0 && at <= performance.now() + 5 ? at : performance.now(); s.x = 0.5 - 0.5 * Math.cos((t - s.tT0) / s.tPer * Math.PI); }
  s.phase = 'anim';
  let q = 1 - Math.min(1, Math.abs((s.x || 0) - 0.5) * 2);   // 1 = 正中間
  if (s.agile) q = Math.min(1, q * 1.12 + 0.04);   // 23. 母蟲靈巧：發力時機比較寬
  const perfect = q > 0.9, good = q > 0.62;
  const myT = 0.6 + 0.8 * q;
  const foeT = 0.6 + 0.8 * Math.min(1, s.g.skill + (Math.random() - 0.5) * 0.4);
  const rel = s.myMove === s.foeMove ? 0 : SUMO_MOVES[s.myMove].beats === s.foeMove ? 1 : -1;
  const my = s.mePow * (rel > 0 ? 1.5 : rel < 0 ? 0.6 : 1) * (s.myMove === s.meSty ? 1.2 : 1) * myT;
  const foe = s.foePow * (rel < 0 ? 1.5 : rel > 0 ? 0.6 : 1) * (s.foeMove === s.foeSty ? 1.2 : 1) * foeT;
  let push = Math.max(-42, Math.min(42, (my - foe) * 0.72));   // 數值用模擬校過：會看架勢的新手甲蟲，五關勝率約 100/97/84/55/29%
  if (s.agile && push < 0) push *= 0.85;   // 23. 母蟲腳抓得穩：被推退得比較少
  // 26. 決勝的一擊（推出木頭或最後一回合）放慢動作
  const decisive = Math.abs(s.pos + push) >= 100 || s.round + 1 >= SUMO_ROUNDS;
  if (decisive && !matchMedia('(prefers-reduced-motion: reduce)').matches){ smSlowUntil = performance.now() + 1500; s.slow = 1; }
  arena.pose('me', null); arena.pose('foe', null);
  arena.clash({ move:s.myMove, win:push >= 0 }, { move:s.foeMove, win:push < 0 }, () => {
    s.pos = Math.max(-100, Math.min(100, s.pos + push));
    (s.log = s.log || []).push([s.myMove, s.foeMove, push >= 0]);
    arena.place(s.pos);
    tone(rel > 0 ? 330 : 220, 0, 0.14, 'square', 0.045); tone(110, 0, 0.18, 'triangle', 0.06); buzz(rel !== 0 ? 22 : 10);
    const pop = $('smPop');
    pop.innerHTML = '<b>' + (rel > 0 ? '剋制！' : rel < 0 ? '被剋了…' : '硬碰硬！') + '</b><small>' + (perfect ? '完美發力' : good ? '時機不錯' : '慢了一點') + '</small>';
    pop.className = 'sm-pop show ' + (push >= 0 ? 'good' : 'bad');
    if (perfect) tone(1319, 0.05, 0.22, 'sine', 0.05);
    $('smSay').innerHTML = '你「<b class="mv-' + s.myMove + '">' + SUMO_MOVES[s.myMove].name + '</b>」，對手「<b class="mv-' + s.foeMove + '">' + SUMO_MOVES[s.foeMove].name + '</b>」— '
      + (push >= 0 ? '把對手往後推了 ' + Math.round(push) + ' 步' : '被推回 ' + Math.round(-push) + ' 步')
      + (s.tut && s.round === 0 ? '<span class="sm-tut"><i>3</i>把對手推出木頭盡頭就贏；' + SUMO_ROUNDS + ' 回合後還沒分出來，看誰推得遠</span>' : '');
    sumoDraw();
  });
  $('smTiming').hidden = true; $('smMoves').hidden = true;
  setTimeout(() => {
    if (sumo !== s) return;
    s.round++;
    sumoDraw();
    const out = Math.abs(s.pos) >= 100;
    if (out || s.round >= SUMO_ROUNDS) endBout(out);
    else setTimeout(() => { if (sumo === s) nextRound(); }, 300);
  }, s.slow ? 2600 : 1500);
  if (s.slow) document.body.classList.add('sm-slow'), setTimeout(() => document.body.classList.remove('sm-slow'), 1500);
}
$('smMoves').addEventListener('click', e => { const b = e.target.closest('.sm-mv'); if (b && !b.disabled) sumoPickMove(b.dataset.mv); });
$('smTap').addEventListener('pointerdown', e => { if (sumo && sumo.phase === 'timing'){ e.preventDefault(); sumoStrike(e.timeStamp); } });
$('smTiming').addEventListener('pointerdown', e => { e.preventDefault(); sumoStrike(e.timeStamp); });

function endBout(out){
  const s = sumo;
  if (!s) return;
  s.phase = 'end';
  sumoDraw();
  const win = s.pos > 0, draw = s.pos === 0;
  const st = sumoState(), lgMsg = s.tut ? '' : leagueAfter(win, draw, out);
  $('smMoves').hidden = true; $('smTiming').hidden = true; if ($('smCyc')) $('smCyc').hidden = true;
  if (s.tut){ save.sumoTut = 1; s.tut = false; }
  if (!draw){
    if (out){ arena.fall(win ? 'foe' : 'me'); smSfx.fall(); } else arena.pose(win ? 'foe' : 'me', 'sad');
    arena.pose(win ? 'me' : 'foe', 'win');
  }
  let html, reward = 0, xp = 0;
  const fspec = specimens[s.fi];
  if (win){
    const k = s.g.kind;
    const first = k === 'stage' ? s.g.n === st.clear : k === 'week' ? st.wk !== sumoWeekNo() : !(st.fr && st.fr[s.g.code]);
    if (first){
      reward = s.g.spores; xp = s.g.xp;
      if (k === 'stage') st.clear++;
      else if (k === 'week') st.wk = sumoWeekNo();
      else { st.fr = st.fr || {}; st.fr[s.g.code] = 1; }
    }
    else if (st.n < SUMO_DAILY){ st.n++; reward = SUMO_REPEAT.spores; xp = SUMO_REPEAT.xp; }
    st.wins = (st.wins || 0) + 1;
    if (s.bred) st.bredWin = 1;
    const fname = foeHidden(s.g) ? '「？？？」（收集到牠就能看清真面目）' : '「' + esc(fspec.short || fspec.name) + '」';
    html = '<b class="ok">' + (out ? '推下去了！' : '判定勝！') + '</b>'
      + '<span>' + (!first ? '贏了一場練習賽' : k === 'week' ? '打贏本週挑戰者' + fname + '，下週一會換新的挑戰者！' : k === 'friend' ? '打贏朋友的' + fname + '！把戰績傳回去給他看看' : '打贏' + s.g.title + fname + (st.clear >= SUMO_STAGES.length ? '，整個道場都被你踢完了！' : '，下一位對手解鎖！')) + '</span>'
      + (k === 'stage' && SUMO_STAGES[s.g.n] && SUMO_STAGES[s.g.n].sad ? '<span class="sm-line">' + SUMO_STAGES[s.g.n].nick + '：' + SUMO_STAGES[s.g.n].sad + '</span>' : '')
      + (reward ? '<em>+' + reward + ' 孢子 · 館長經驗 +' + xp + '</em>' : '<em>今天的勝場獎勵拿完了</em>');
    sfx.open(first ? 'SSR' : 'SR'); setTimeout(smSfx.cheer, 350);
    if (first && k === 'stage' && sumoStage < SUMO_STAGES.length - 1) sumoStage++;
  } else {
    const counter = Object.keys(SUMO_MOVES).find(k => SUMO_MOVES[k].beats === s.foeSty);
    html = '<b class="bad">' + (draw ? '平手' : out ? '被推下去了…' : '判定輸了') + '</b><span>牠最常用拿手的「' + SUMO_MOVES[s.foeSty].name + '」，用「' + SUMO_MOVES[counter].name + '」剛好剋牠。看架勢、抓時機再來一次！</span>' + (s.g.kind === 'stage' && SUMO_STAGES[s.g.n].taunt ? '<span class="sm-line">' + SUMO_STAGES[s.g.n].nick + '：' + SUMO_STAGES[s.g.n].taunt + '</span>' : '') + (s.foePow - s.mePow >= 2 ? '<span class="sm-grow">力量比牠少 ' + Math.round(s.foePow - s.mePow) + '：抽到體長更大的個體、重複抽到升等級、或在飼育室養出大隻的，力量都會變強</span>' : '');
    sfx.wrong();
  }
  persist();
  if (reward) addSpores(reward);
  if (xp) addXp(xp);
  renderSumoBtn();
  checkAch();
  setTimeout(() => {
    if (sumo !== s) return;
    $('smRes').innerHTML = html + lgMsg;
    $('smAgain').textContent = win && s.g.kind === 'stage' && sumoStage !== s.g.n ? '挑戰下一位' : '再來一場';
    s.won = win;
    $('smEnd').hidden = false;
    smWallet();
    $('smAgain').focus({ preventScroll:true });
  }, out ? 1500 : 900);
}
function sumoKey(e){
  if (e.key === 'Escape'){ e.preventDefault(); $('smQuit').click(); return; }
  if (!sumo) return;
  if (sumo.phase === 'move' && ['1', '2', '3'].includes(e.key)){ sumoPickMove(['lift', 'pinch', 'push'][+e.key - 1]); return; }
  if (sumo.phase === 'timing' && (e.key === ' ' || e.key === 'Enter')){ e.preventDefault(); sumoStrike(e.timeStamp); }
}
// 挑戰書／戰績分享：有系統分享就用，沒有就複製到剪貼簿
function dareUrl(i, r){ return location.origin + location.pathname + '?vs=' + dareCode(i, r); }
function shareText(text, url){
  if (navigator.share) return navigator.share({ title:'素樞 SKELIO 甲蟲相撲', text, url }).catch(() => {});
  const all = text + ' ' + url;
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(all).then(() => toast('已複製挑戰書連結，貼給朋友就能對戰', 3000), () => prompt('複製這段文字傳給朋友', all));
  else prompt('複製這段文字傳給朋友', all);
}
$('smDare').addEventListener('click', () => {
  sfx.tap();
  const spec = specimens[sumoPickI], pw = Math.round(sumoPower(sumoPickI, level(sumoPickI), sumoPickR));
  shareText('我的「' + (spec.short || spec.name) + '」' + (sumoPickR ? sumoPickR.mm.toFixed(1) + 'mm ' : '') + '力 ' + pw + '，敢來木頭上推推看嗎？', dareUrl(sumoPickI, sumoPickR));
});
$('smShare').addEventListener('click', () => {
  sfx.tap();
  const s = sumo; if (!s) return;
  const me = specimens[s.me], fo = specimens[s.fi], name = x => x === fo && s.g.kind === 'week' && foeHidden(s.g) ? '神秘甲蟲' : x.short || x.name;
  const how = s.won ? (Math.abs(s.pos) >= 100 ? s.round + ' 回合就把' : '判定贏了') : (Math.abs(s.pos) >= 100 ? '被' : '輸給了');
  const txt = s.won ? '我的「' + name(me) + '」' + how + (s.g.kind === 'friend' ? '你的' : s.g.title) + '「' + name(fo) + '」' + (Math.abs(s.pos) >= 100 ? '推下木頭！' : '！')
    : '我的「' + name(me) + '」' + how + (s.g.kind === 'friend' ? '你的' : s.g.title) + '「' + name(fo) + '」' + (Math.abs(s.pos) >= 100 ? '推下木頭了…' : '…');
  shareText(txt + ' 換你來挑戰我：', dareUrl(s.me, sumoPickR));
});
// 打開別人的挑戰書連結：存起來，收集過甲蟲的話直接開相撲應戰
(function(){
  const v = new URLSearchParams(location.search).get('vs');
  if (!v || !parseDare(v)) return;
  sumoState().dare = v; persist();
  try { const u = new URL(location.href); u.searchParams.delete('vs'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e){}
  const go = () => {
    if (!specimens.some((s, i) => owned(i))){ toast('朋友對你下了相撲挑戰書！先開箱收集一隻甲蟲，再到「相撲」應戰', 4600); return; }
    if (pulling || quiz || coachOn){ setTimeout(go, 1500); return; }
    sumoStage = 'friend'; openSumo(); if (!sumoEl.hidden){ sumoStage = 'friend'; sumoShowPick(); toast('朋友對你下了挑戰書！選一隻甲蟲應戰', 3200); }
  };
  setTimeout(go, save.tutorial ? 1600 : 400);
})();
window.addEventListener('popstate', () => { if (!sumoEl.hidden) closeSumo(true); });
// 手機的「返回」也能關掉視窗、標本櫃、猜剪影和飼育室（跟相撲、燈誘一樣），不會直接離開網站
{ let pushed = false;
  const open = () => { const c = document.body.classList; return c.contains('modal-open') || c.contains('cab-on') || c.contains('quizzing') || c.contains('room-on'); };
  const push = () => { pushed = true; try { history.pushState({ skUi:1 }, ''); } catch (e){} };
  new MutationObserver(() => {
    const o = open();
    if (o && !pushed) push();
    else if (!o && pushed){ pushed = false;
      // 等一下再退：如果是接著打開相撲之類（它們自己會推一層），就不要把它們那層退掉
      setTimeout(() => { if (!pushed && history.state && history.state.skUi) try { history.back(); } catch (e){} }, 150); }
  }).observe(document.body, { attributes:true, attributeFilter:['class'] });
  window.addEventListener('popstate', e => {
    if (!pushed || (e.state && e.state.skUi)) return;   // 退掉的是別人那層（相撲、飼育箱…）
    pushed = false;
    window.dispatchEvent(new KeyboardEvent('keydown', { key:'Escape', bubbles:true }));
    setTimeout(() => { if (open() && !pushed) push(); }, 80);
  });
}
$('sumoBtn').addEventListener('click', openSumo);

/* ── 標本製作（整姿）：甲蟲放在保麗龍板上，先釘主針，再把每一隻腳、觸角、大顎擺回自然姿勢，用珠針固定 ── */
const PIN_DAILY = 3, PIN_TIME = 120, PIN_REWARD = { S:80, A:50, B:30, C:12 }, PIN_XP = { S:20, A:14, B:10, C:6 };
const PIN_W = { leg:1, ant:0.7, jaw:0.5 }, PIN_NAME = { leg:'腳', ant:'觸角', jaw:'大顎' };
function pinState(){
  if (!save.pin) save.pin = { day:'', n:0, best:{}, total:0, s:0, last:'' };
  if (save.pin.day !== dayStr(0)){ save.pin.day = dayStr(0); save.pin.n = 0; }
  return save.pin;
}
function pinGrade(sc){ return sc >= 92 ? 'S' : sc >= 80 ? 'A' : sc >= 65 ? 'B' : 'C'; }
const PIN_GRADE_TXT = { S:'博物館級', A:'精緻', B:'端正', C:'還算整齊' };
function pinLeftN(){ return Math.max(0, PIN_DAILY - pinState().n); }
function renderPinBtn(){ const n = pinLeftN(); $('pinLeft').textContent = n ? String(n) : ''; }

/* 3D 整姿台：木桌上一塊保麗龍板，鏡頭從正上方稍微斜一點往下看 */
const board = (function(){
  const sc = new THREE.Scene();
  sc.environment = scene.environment;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const key = new THREE.DirectionalLight(0xfff4e2, envOn ? 1.0 : 1.2); key.position.set(-4, 9, 3); sc.add(key);
  const fill = new THREE.DirectionalLight(0xdfe6ff, 0.45); fill.position.set(5, 6, 4); sc.add(fill);
  const back = new THREE.DirectionalLight(0xffe7c0, 0.5); back.position.set(2, 5, -7); sc.add(back);
  sc.add(new THREE.HemisphereLight(0xfffdf6, 0x6b5238, 0.45));
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 木桌
  const wood = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#7b5434'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 120; k++){ g.fillStyle = 'rgba(' + (40 + Math.random() * 40 | 0) + ',' + (22 + Math.random() * 20 | 0) + ',10,' + rnd(0.15, 0.4).toFixed(2) + ')'; g.fillRect(0, rnd(0, h), w, rnd(1, 5)); }
    for (let k = 0; k < 40; k++){ g.fillStyle = 'rgba(220,170,110,0.12)'; g.fillRect(0, rnd(0, h), w, rnd(1, 2)); }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(2, 2);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ map:wood, roughness:0.85 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -0.62; sc.add(table);
  // 保麗龍板：米白、淡淡的方格線（每格 1 公分）
  const BW = 15, BD = 11, BT = 0.6;
  const foamTex = canvasTex(1024, 768, (g, w, h) => {
    g.fillStyle = '#f3f0e6'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 2600; k++){ g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.6)' : 'rgba(200,192,170,0.25)'; const r = rnd(1, 3); g.beginPath(); g.arc(rnd(0, w), rnd(0, h), r, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(120,150,170,0.22)'; g.lineWidth = 1;
    const step = w / BW / 2;
    for (let x = step; x < w; x += step){ g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = step; y < h; y += step){ g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(120,150,170,0.4)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();   // 中線：對稱的參考
  });
  const foamSide = new THREE.MeshStandardMaterial({ color:lin(0xe4ddcb), roughness:1 });
  const foam = new THREE.Mesh(new THREE.BoxGeometry(BW, BT, BD), [foamSide, foamSide, new THREE.MeshStandardMaterial({ map:foamTex, roughness:1 }), foamSide, foamSide, foamSide]);
  foam.position.y = -BT / 2 - 0.02; sc.add(foam);
  // 標籤卡：種名、學名、日期
  const lblC = document.createElement('canvas'); lblC.width = 512; lblC.height = 256;
  const lblT = new THREE.CanvasTexture(lblC); lblT.encoding = THREE.sRGBEncoding;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map:lblT, roughness:0.9 }));
  label.rotation.x = -Math.PI / 2; label.position.set(BW / 2 - 2.1, 0.005, BD / 2 - 1.3); sc.add(label);
  function writeLabel(spec, mm){
    const g = lblC.getContext('2d'), w = 512, h = 256;
    g.fillStyle = '#fbf8ee'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3c3220'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#2a2318'; g.textBaseline = 'top';
    { const nm = String(spec.name || ''); let fz = 40; g.font = '40px "Huninn", "Noto Serif TC", serif'; while (g.measureText(nm).width > w - 60 && fz > 24){ fz -= 2; g.font = fz + 'px "Huninn", "Noto Serif TC", serif'; } g.fillText(nm, 30, 34 + (40 - fz) / 2); }
    g.font = 'italic 26px Georgia, serif'; g.fillText(String(spec.latin || '').slice(0, 30), 30, 94);
    g.font = '24px "Huninn", sans-serif'; g.fillStyle = '#5a4c34';
    const d = new Date();
    // 37. 標籤：產地、體長、製作日期
    g.fillText('產地 ' + String(spec.origin || '不明').slice(0, 16), 30, 138);
    g.fillText((mm ? mm.toFixed(1) + ' mm · ' : '') + d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate(), 30, 174);
    g.font = '18px "Huninn", sans-serif'; g.fillStyle = '#8a7a5a'; g.fillText('SKELIO 素樞 標本館', 30, 212);
    lblT.needsUpdate = true;
  }
  // 角落的針插和散落的珠針（裝飾）
  const pinGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.15, 6); pinGeo.translate(0, 0.575 - 0.32, 0);
  const headGeo = new THREE.SphereGeometry(0.075, 12, 8);
  const steel = new THREE.MeshStandardMaterial({ color:lin(0xc9ccd2), metalness:0.9, roughness:0.28 });
  const headMats = [0x1d1d1d, 0xd8443a, 0x2f6fc0, 0xe0b23a, 0x3f9a5a, 0xf2f2f2].map(c => new THREE.MeshStandardMaterial({ color:lin(c), roughness:0.35, metalness:0.1 }));
  function makePin(mat){
    const p = new THREE.Group(), s = new THREE.Mesh(pinGeo, steel), hd = new THREE.Mesh(headGeo, mat);
    hd.position.y = 0.575 * 2 - 0.32; p.add(s, hd); return p;
  }
  // 桌上的工具（AI 模型）：第一次打開整姿台才下載，不拖慢開場
  let decorOn = false, tweez = null;
  function decor(){
    if (decorOn) return; decorOn = true;
    // [模型, 寬, x, z, 轉向, 底部高度]：都放在保麗龍板的角落和邊緣，甲蟲在中間不會被擋到
    [['p_cushion', 1.15, -6.1, -3.1, 0.4, 0], ['p_pinbox', 1.35, 6.1, -3.1, -0.25, 0],
     ['p_lens', 2.0, -6.0, 1.9, 0.7, 0], ['p_notebook', 2.6, BW / 2 + 2.2, BD / 2 - 3.6, 0.15, -0.62],
     ['p_jar', 1.5, -BW / 2 - 1.4, -BD / 2 + 3.4, 0, -0.62], ['p_lamp', 2.6, BW / 2 + 1.9, -BD / 2 - 0.4, -2.3, -0.62]]
      .forEach(([n, w, x, z, ry, y]) => propAt(sc, n, w, x, y, z, ry));
    // 鑷子：拖曳腳的時候夾在腳尖上；平常斜放在板子右邊
    propAt(sc, 'p_tweezers', 3.0, 6.1, 0.01, 0.9, Math.PI / 2 + 0.12).then(g => { if (!g) return; tweez = g;
      g.traverse(o => { if (o.isMesh){ o.material = o.material.clone(); o.material.color.setRGB(0.2, 0.21, 0.24); o.material.roughness = 0.5; } });   // 銀色在白板上看不見，調深一點
      const sz = new THREE.Box3().setFromObject(g.children[0]).getSize(new THREE.Vector3()); Object.assign(g.userData, { rest:g.position.clone(), ry:g.rotation.y, len:Math.max(sz.x, sz.z), ax:sz.x >= sz.z }); });
  }
  // 鑷子跟著拖曳中的部位末端走；放開就回到原位
  const twTgt = new THREE.Vector3();
  function tweezersTo(tip, dir, dt){   // tip：腳尖（世界座標）；dir：從根部指向腳尖的水平方向
    if (!tweez) return;
    const u = tweez.userData;
    if (tip){
      const ang = u.ax ? Math.atan2(-dir.z, dir.x) : Math.atan2(dir.x, dir.z);
      twTgt.copy(tip).addScaledVector(dir, u.len * 0.42); twTgt.y = 0.3;   // 鑷子尖端夾在腳尖，柄往外伸
      tweez.position.lerp(twTgt, Math.min(1, dt * 18)); tweez.rotation.y += wrapAng(ang - tweez.rotation.y) * Math.min(1, dt * 12);
    }
    else { tweez.position.lerp(u.rest, Math.min(1, dt * 6)); tweez.rotation.y += wrapAng(u.ry - tweez.rotation.y) * Math.min(1, dt * 6); }
  }
  const wrapAng = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  // 腳尖的提示環：越接近自然姿勢越綠
  const ringGeo = new THREE.RingGeometry(0.11, 0.16, 24); ringGeo.rotateX(-Math.PI / 2);
  const shadowTex = radialTexture([[0, 'rgba(40,30,15,0.38)'], [1, 'rgba(40,30,15,0)']]);
  let cur = null;
  const pins = [];
  function clearPins(keepMain){ for (let k = pins.length - 1; k >= 0; k--){ if (keepMain && pins[k].userData.main) continue; sc.remove(pins[k]); pins.splice(k, 1); } }
  function addPin(pos, main, tilt, yEnd){
    const p = makePin(main ? headMats[0] : headMats[1 + (pins.length % 5)]);
    p.position.copy(pos); p.userData = { main:!!main, t:0, y0:1.6, y1:yEnd || 0 };
    if (tilt) p.rotation.set(tilt.x, 0, tilt.z);
    p.position.y = p.userData.y1 + 1.6; sc.add(p); pins.push(p); return p;
  }
  function removePin(p){ const k = pins.indexOf(p); if (k >= 0){ pins.splice(k, 1); sc.remove(p); } }
  function mount(group, spec, mm){
    unmount();
    const d = group.userData.dims, alongX = d.x >= d.z;
    group.rotation.y = alongX ? 0 : Math.PI / 2;                 // 頭朝 +X（跟相撲台一樣）
    const k = 5.6 / Math.max(d.x, d.z);
    group.scale.setScalar(k);
    const holder = new THREE.Group(); holder.rotation.y = Math.PI / 2;   // +X 轉到 -Z：頭朝畫面上方
    holder.add(group); sc.add(holder);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(d.x, d.z) * k * 1.1, Math.max(d.x, d.z) * k * 0.95), new THREE.MeshBasicMaterial({ map:shadowTex, transparent:true, depthWrite:false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.004; sc.add(sh);
    holder.updateMatrixWorld(true);
    writeLabel(spec, mm);
    cur = { holder, model:group, shadow:sh, k, R:Math.max(d.x, d.z) * k * 0.62, H:d.y * k, rings:[] };
    return cur;
  }
  function addRings(parts){
    cur.rings.forEach(r => { sc.remove(r); r.material.dispose(); });
    cur.rings = parts.map(() => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color:0xff5544, transparent:true, opacity:0.9, depthTest:false })); m.renderOrder = 10; m.visible = false; sc.add(m); return m; });
    return cur.rings;
  }
  function unmount(){
    clearPins();
    if (!cur) return;
    sc.remove(cur.holder); sc.remove(cur.shadow); cur.shadow.geometry.dispose(); cur.shadow.material.dispose();
    cur.rings.forEach(r => { sc.remove(r); r.material.dispose(); });
    dispose(cur.model); cur = null;
  }
  let camD = 14, camY = 0;
  // 視角：yaw 繞著板子轉、tilt 從正上方往下傾斜的角度（0 = 正上方）；拖曳空白處可以轉，看得出甲蟲是立體的
  const view = { yaw:0, tilt:0.85, ty:0, tt:0.85, spin:0 };
  function frame(dt, insets, snap){
    const w = vpW, h = vpH;   // 快取的視窗大小（每幀讀 innerWidth 會強制重排版面）
    cam.aspect = w / h;
    const R = cur ? cur.R : 3.4, avH = Math.max(120, h - insets.top - insets.bottom), avW = w - 16;
    const t = Math.tan(cam.fov * Math.PI / 360);
    const need = Math.max(R / t * (h / avH), R / (t * cam.aspect) * (w / avW)) * 1.04;
    camD = snap ? need : camD + (need - camD) * Math.min(1, dt * 4);
    if (view.spin) view.ty += dt * view.spin;
    const kk = snap ? 1 : Math.min(1, dt * 7);
    view.yaw += (view.ty - view.yaw) * kk; view.tilt += (view.tt - view.tilt) * kk;
    const tilt = view.tilt, lookY = cur ? cur.H * 0.35 * Math.sin(tilt) : 0;
    cam.position.set(Math.sin(tilt) * Math.sin(view.yaw) * camD, Math.cos(tilt) * camD + lookY, Math.sin(tilt) * Math.cos(view.yaw) * camD);
    cam.lookAt(0, lookY, 0);
    camY = (insets.bottom - insets.top) / 2;
    cam.setViewOffset(w, h, 0, camY, w, h);
    cam.updateProjectionMatrix();
    // 珠針落下
    pins.forEach(p => { const u = p.userData; if (u.t < 1){ u.t = Math.min(1, u.t + dt / 0.14); p.position.y = u.y1 + u.y0 * (1 - u.t * u.t); } });
  }
  return { sc, cam, mount, unmount, frame, addPin, removePin, clearPins, addRings, decor, tweezersTo, view, get cur(){ return cur; }, pins };
})();

/* ── 整姿頁面 ── */
const pinEl = $('pin');
let pinG = null, pinPickI = -1, pinPickR = null, pinSnap = true, pinLoadTok = 0, pinShown = '';
const PN_UP = new THREE.Vector3(0, 1, 0), pnV = new THREE.Vector3(), pnV2 = new THREE.Vector3(), pnQ = new THREE.Quaternion(), pnQ2 = new THREE.Quaternion(), pnRay = new THREE.Raycaster();
function pinInsets(){
  const vis = el => el && !el.hidden && el.offsetParent !== null;
  let top = $('pnTopBar').getBoundingClientRect().bottom;
  if (vis($('pnHud'))) top = Math.max(top, $('pnHud').getBoundingClientRect().bottom);
  let bot = innerHeight;
  ['pnDockPick', 'pnDockWork'].concat(innerHeight > 560 ? ['pnEnd'] : []).forEach(id => { const el = $(id); if (vis(el)) bot = Math.min(bot, el.getBoundingClientRect().top); });
  return { top:top + 4, bottom:innerHeight - bot + 4 };
}
// 把一個部位擺成目前的角度
function pinApply(p){
  const z = p.pz, up = PN_UP;
  pnQ.setFromAxisAngle(up, z.y); pnQ2.setFromAxisAngle(p.ax, z.l); p.b0.quaternion.copy(pnQ).multiply(pnQ2);
  if (p.b1){
    if (p.kind === 'ant'){ pnQ.setFromAxisAngle(up, z.k); p.b1.quaternion.copy(pnQ); }
    else { pnQ.setFromAxisAngle(p.ax, z.k); p.b1.quaternion.copy(pnQ); }
  }
}
function pinTipWorld(p, out){ return p.tipObj.getWorldPosition(out); }
function pinProject(v){ const q = v.clone().project(board.cam); return { x:(q.x + 1) / 2 * innerWidth, y:(1 - q.y) / 2 * innerHeight }; }
function pinPartErr(p){ return Math.abs(p.pz.y); }
function pinPartScore(p){
  const z = p.pz, e = Math.max(0, Math.abs(z.y) - 0.03), kb = Math.min(1, Math.abs(z.k) / 0.7);
  return Math.max(0, 1 - e / 0.42) * (1 - 0.4 * kb) * (z.pin ? 1 : 0.5);
}
function pinFrame(now, dt){
  const g = pinG;
  if (g && g.phase === 'soft'){
    g.soft = Math.min(1, g.soft + dt / 2.6);
    const bar = document.querySelector('.pn-soft i'); if (bar) bar.style.width = (g.soft * 100).toFixed(0) + '%';
    const go = $('pnSoftGo'); if (go) go.classList.toggle('ready', g.soft >= 0.7);
    if (g.soft >= 1 && !g.softEnd) g.softEnd = now; else if (g.softEnd && now - g.softEnd > 700) pinSoftDone();
  }
  // 34. 第一次製作：在理想的主針位置放一個會呼吸的光圈
  if (g && g.guide && g.phase === 'body'){
    if (!g.gRing){ const rig = g.rig, right = new THREE.Vector3().crossVectors(rig.fwd, rig.up); const lp = rig.bodyC.clone().addScaledVector(right, 0.42 * rig.hw).addScaledVector(rig.fwd, -0.12 * rig.halfLen); lp.y = rig.bodyTop * 0.95;
      const wp = rig.base.localToWorld(lp); g.gRing = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.15, 28), new THREE.MeshBasicMaterial({ color:0x3fae2a, depthTest:false, side:THREE.DoubleSide })); g.gRing.rotation.x = -Math.PI / 2; g.gRing.position.copy(wp); g.gRing.renderOrder = 11; board.sc.add(g.gRing); }
    const k = 1 + Math.sin(now / 180) * 0.25; g.gRing.scale.setScalar(k);
  } else if (g && g.gRing){ board.sc.remove(g.gRing); g.gRing.geometry.dispose(); g.gRing.material.dispose(); g.gRing = null; }
  if (g && g.phase === 'relax'){
    g.t += dt / 0.8; const e = Math.min(1, g.t), s = e * e * (3 - 2 * e);
    g.parts.forEach(p => { const z = p.pz; z.y = z.ty * s; z.k = z.tk * s; z.l = z.tl * s; pinApply(p); });
    if (e >= 1){ g.phase = 'body'; g.el = 0; pinSay(); $('pnHud').hidden = false; }
  }
  if (g && (g.phase === 'body' || g.phase === 'pose')){
    g.el += dt;   // 用每一幀的時間累加：切到別的 App（畫面暫停）時不會偷扣時間
    const left = Math.max(0, PIN_TIME - g.el);
    g.left = left;
    const tx = Math.ceil(left) + '';
    if (g.lastT !== tx){ g.lastT = tx; $('pnTime').textContent = '⏱ ' + tx; $('pnTime').classList.toggle('low', left < 20); if (left < 10 && left > 0) sfx.tap(); }
    if (left <= 0){ toast('時間到！', 1600); pinFinish(); }
    // 提示環
    g.parts.forEach((p, k) => {
      const r = g.rings[k]; if (!r) return;
      r.visible = !p.pz.pin && g.phase === 'pose';
      if (!r.visible) return;
      pinTipWorld(p, pnV); r.position.set(pnV.x, 0.03, pnV.z);
      const er = Math.min(1, pinPartErr(p) / 0.6);
      r.material.color.setHSL((1 - er) * 0.33, 0.85, 0.5);
      const sel = g.drag && g.drag.p === p; r.scale.setScalar(sel ? 1.5 : 1);
    });
  }
  if (g && g.drag && g.drag.moved && !g.drag.p.pz.pin){
    pinTipWorld(g.drag.p, pnV); g.drag.p.b0.getWorldPosition(pnV2);
    const d = pnV2.subVectors(pnV, pnV2).setY(0); if (d.lengthSq() > 1e-6) d.normalize();
    board.tweezersTo(pnV, d, dt);
  } else board.tweezersTo(null, null, dt);
  board.frame(dt, pinInsetsC(pinSnap), pinSnap);
  pinSnap = false;
  renderMain(board.sc, board.cam);
}
function pinSay(t){
  const g = pinG; if (!g) return;
  if (t){ $('pnSay').innerHTML = t; return; }
  const left = g.parts.filter(p => !p.pz.pin).length;
  $('pnSay').innerHTML = g.phase === 'body' ? (g.guide ? '<span class="pn-guide">第一次做標本</span>點<b>綠色光圈</b>的位置釘上主針（右翅鞘、偏前面）' : '先點<b>右翅鞘</b>（身體右半邊、偏前面），釘上主針')
    : g.guide && left === g.parts.length ? '<span class="pn-guide">接下來</span>按住一隻<b>腳</b>，繞著根部轉，提示環<b>變綠</b>就是擺正了；放開後<b>點一下</b>釘上珠針'
    : left ? '拖曳<b>腳、觸角、大顎</b>擺回自然姿勢（提示環變綠），點一下釘上珠針 · 還剩 <b>' + left + '</b> 處'
    : '全部釘好了！按<b>完成</b>看評分，或點珠針拔起來重新調整';
  $('pnProg').textContent = '📌 ' + (g.parts.length - left) + ' / ' + g.parts.length;
  $('pnDone').classList.toggle('ready', !left && g.phase === 'pose');
}
function pinSnd(main){
  tone(main ? 1900 : 2600, 0, 0.05, 'triangle', 0.028, 0.08);
  nz(0, 0.03, 0.07, 'highpass', 3200, 0.7, 0.05);
  tone(main ? 140 : 200, 0.012, 0.09, 'sine', 0.06, 0.02);
}
function pinWallet(){ $('pnWallet').innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-33.png)"></i>' + save.spores; }
function pinLoad(){
  const i = pinPickI, r = pinPickR, spec = specimens[i];
  if (!spec) return Promise.resolve(false);
  const id = (r ? 'r' + save.breed.raised.indexOf(r) : 'i' + i);
  if (pinShown === id && board.cur) return Promise.resolve(true);
  const tok = ++pinLoadTok;
  $('pnLoad').hidden = false; $('pnStart').disabled = true;
  return loadModel(spec).then(entry => {
    if (tok !== pinLoadTok || pinEl.hidden){ dispose(entry.group); return false; }
    if (!r && shinyShown(i)) setShiny(entry.group, tintOf(i)[1]);
    const mm = r ? r.mm : specMm(spec);
    const c = board.mount(entry.group, spec, mm);
    c.rig = window.__noRig ? null : rigBeetle(entry.group);
    if (r && r.gn) applyGenes(entry.group, r.gn, c.rig);
    if (r && r.bad) warpBad(entry.group);
    pinShown = id; pinSnap = true;
    return true;
  }).catch(() => { if (tok === pinLoadTok) toast('模型載入失敗，請檢查網路後再試一次', 2600); return false; })
    .finally(() => { if (tok === pinLoadTok){ $('pnLoad').hidden = true; $('pnStart').disabled = false; } });
}
function pinPickable(){
  const mine = specimens.map((s, i) => i).filter(owned);
  const rf = save.breed.raised.filter(r => !r.bad && specimens.some(s => s.code === r.code)).sort((a, b) => b.pct - a.pct).slice(0, 10);
  return { mine, rf };
}
// 37. 博物館風格的標本標籤
function pinLabelHtml(spec, mm, d){
  return '<div class="pn-tag"><b>' + esc(spec.name) + '</b><i>' + esc(spec.latin || '') + '</i><span>產地：' + esc(spec.origin || '不明') + '</span><span>體長：' + (+mm).toFixed(1) + ' mm　製作：' + d + '</span></div>';
}
// 36. 標本盒：做過的標本排在盒子裡
function pinBoxHtml(){
  const st = pinState(), box = st.box || {}, keys = Object.keys(box);
  if (!keys.length) return '';
  return '<details class="pn-box"><summary>🗃️ 我的標本盒（' + keys.length + ' 件）</summary><div class="pn-box-grid">' + keys.sort((a, b) => box[b].s - box[a].s).map(k => { const i = specimens.findIndex(s => keyOf(s) === k), sp = specimens[i]; if (!sp) return ''; const x = box[k], gr = pinGrade(x.s);
    return '<span class="pn-cell"><i class="ico" style="--i:url(assets/icons/icon-' + iconOf(sp, i) + '.png)"></i><em class="pn-g g' + gr + '">' + gr + '</em><b>' + esc(sp.short || sp.name) + '</b><small>' + esc((sp.origin || '').split(' ')[0]) + ' · ' + (+x.mm).toFixed(0) + 'mm</small><small>' + x.d + '</small></span>'; }).join('') + '</div></details>';
}
function pinShowPick(){
  pinG = null;
  board.clearPins();
  $('pnDockPick').hidden = false; $('pnDockWork').hidden = true; $('pnEnd').hidden = true; $('pnHud').hidden = true;
  $('pnTitleSub').textContent = '標本台';
  pinView('pick');
  const st = pinState(), left = pinLeftN(), { mine, rf } = pinPickable();
  $('pnDaily').textContent = (left ? '今天再做 ' + left + ' 件有孢子獎勵' : '今天的獎勵拿完了 · 還是可以練習、刷新紀錄') + ' · 已完成 ' + Object.keys(st.best).length + ' 種';
  const badge = key => { const b = st.best[key]; return b ? '<em class="pn-g g' + pinGrade(b) + '">' + pinGrade(b) + ' ' + b + '</em>' : '<em class="pn-g">未製作</em>'; };
  $('pnRoster').innerHTML = mine.map(i => {
    const spec = specimens[i], on = !pinPickR && i === pinPickI;
    return '<button type="button" class="sm-pk' + (on ? ' on' : '') + (shinyShown(i) ? ' shiny' : '') + '" data-i="' + i + '" aria-pressed="' + on + '" style="--rc:' + RARITY[rarityOf(spec)].color + '">'
      + '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, i) + '.png)"></i>'
      + '<b>' + esc(spec.short || spec.name) + '</b><span>' + badge(keyOf(spec)) + '</span></button>';
  }).join('') + rf.map(r => {
    const i = specimens.findIndex(s => s.code === r.code), spec = specimens[i], on = pinPickR === r;
    return '<button type="button" class="sm-pk bred' + (on ? ' on' : '') + '" data-r="' + save.breed.raised.indexOf(r) + '" aria-pressed="' + on + '" title="飼育室養大的個體" style="--rc:' + RARITY[rarityOf(spec)].color + '">'
      + '<i class="ico" style="--i:url(assets/icons/icon-' + iconOf(spec, i) + '.png)"></i>'
      + '<b>' + esc(spec.short || spec.name) + ' <small>' + r.mm.toFixed(1) + 'mm</small></b><span>' + badge(keyOf(spec)) + ' · 飼 F' + (r.gen || 1) + '</span></button>';
  }).join('');
  const pk = $('pnRoster').querySelector('.sm-pk.on'); if (pk) pk.scrollIntoView({ block:'nearest', inline:'center' });
  { let bx = $('pnBox'); if (!bx){ bx = document.createElement('div'); bx.id = 'pnBox'; $('pnRoster').after(bx); } bx.innerHTML = pinBoxHtml() + modeTip('pn'); }
  scrollFade($('pnRoster'));
  pinSnap = true;
  pinShown = ''; pinLoad();
}
function openPin(){
  if (pulling || quiz || coachOn || !pinEl.hidden || !sumoEl.hidden || !ltEl.hidden || !nestEl.hidden) return;
  const { mine } = pinPickable();
  if (!mine.length){ sfx.wrong(); toast('先開箱收集一隻甲蟲，才能做標本！', 2600); return; }
  sfx.tap();
  if (cabOpen) setCab(false);
  const st = pinState();
  const li = specimens.findIndex(s => keyOf(s) === st.last);
  pinPickR = null;
  pinPickI = li >= 0 && owned(li) ? li : (owned(active) ? active : mine[0]);
  pinEl.hidden = false; pinEl.setAttribute('aria-hidden', 'false');
  try { history.pushState({ skPin:1 }, ''); } catch (e){}
  requestAnimationFrame(() => pinEl.classList.add('on'));
  document.body.classList.add('sumo-on', 'pin-on');
  pinWallet();
  board.decor();
  pinShowPick();
  setTimeout(() => $('pnStart').focus({ preventScroll:true }), 60);
}
function closePin(fromPop){
  if (pinEl.hidden) return;
  if (!fromPop && history.state && history.state.skPin) try { history.back(); } catch (e){}
  pinG = null; pinLoadTok++;
  pinEl.classList.remove('on'); pinEl.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('sumo-on', 'pin-on');
  board.unmount(); pinShown = '';
  pinEl.hidden = true;
  renderPinBtn();
  resize();
}
function pinStart(){
  pinLoad().then(ok => {
    if (!ok || pinEl.hidden) return;
    const c = board.cur, rig = c && c.rig;
    const parts = rig ? rig.parts.filter(p => p.kind !== 'tiny' && p.len >= rig.bodyLen * 0.12) : [];   // 太小的碎片（藏在頭下面）點不到，不列入
    if (!rig || parts.length < 2){ sfx.wrong(); toast('這隻的模型太精細，暫時無法做成標本，換一隻試試', 2800); return; }
    sfx.dig();
    const sgn = () => Math.random() < 0.5 ? -1 : 1;
    parts.forEach(p => {
      const z = p.pz = { y:0, k:0, l:0, pin:null };
      if (p.kind === 'leg'){ z.ty = sgn() * rnd2(0.45, 1.0); z.tk = -rnd2(0.45, 0.85); z.tl = rnd2(0.02, 0.1); }
      else if (p.kind === 'ant'){ z.ty = sgn() * rnd2(0.4, 0.85); z.tk = sgn() * rnd2(0.3, 0.7); z.tl = 0; }
      else { z.ty = p.op * (Math.random() < 0.5 ? -rnd2(0.12, 0.22) : rnd2(0.2, 0.38)); z.tk = 0; z.tl = 0; }
      if (!p.tipObj){
        const o = new THREE.Object3D(), KN = 0.45;
        if (p.b1) o.position.set(p.dx * p.len * (1 - KN), 0, p.dz * p.len * (1 - KN)); else o.position.set(p.dx * p.len, 0, p.dz * p.len);
        (p.b1 || p.b0).add(o); p.tipObj = o;
      }
    });
    board.clearPins();
    const rings = board.addRings(parts);
    const st0 = pinState();
    pinG = { phase:'soft', soft:0, t:0, t0:0, parts, rings, rig, main:null, bodyScore:0, left:PIN_TIME, drag:null, spec:specimens[pinPickI], r:pinPickR, i:pinPickI, guide:!(st0.total || 0) || !!save.pinGuideAgain };
    if (save.pinGuideAgain){ delete save.pinGuideAgain; persist(); }
    $('pnDockPick').hidden = true; $('pnDockWork').hidden = false; $('pnEnd').hidden = true;
    $('pnTitleSub').textContent = '製作中';
    pinView('work');
    // 38. 軟化：乾燥的標本要先在軟化箱裡悶軟，關節才能擺動（軟化到七成以上點「取出」，或等它自己好）
    pinSay('🫧 放進軟化箱，讓關節慢慢變軟…<span class="pn-soft"><i></i></span><button type="button" class="btn pn-softgo" id="pnSoftGo">取出</button>');
    $('pnProg').textContent = ''; $('pnTime').textContent = '⏱ ' + PIN_TIME;
    pinSnap = true;
  });
}
function pinSoftDone(){
  const g = pinG; if (!g || g.phase !== 'soft') return;
  g.phase = 'relax'; g.t = 0;
  pinSay('從軟化箱取出…腳和觸角都縮起來了');
}
document.addEventListener('click', e => {
  if (!e.target.closest || !e.target.closest('#pnSoftGo')) return;
  const g = pinG; if (!g || g.phase !== 'soft') return;
  if (g.soft < 0.7){ sfx.wrong(); toast('還太硬，硬扳會把腳折斷！再等一下', 1600); return; }
  sfx.tap(); pinSoftDone();
});
const rnd2 = (a, b) => a + Math.random() * (b - a);
// 指標底下的部位：投影到螢幕上，找離「根部→腳尖」線段最近的
function pinHit(x, y){
  const g = pinG; let best = null, bd = Math.max(26, Math.min(48, innerWidth * 0.05));
  g.parts.forEach(p => {
    const a = pinProject(p.b0.getWorldPosition(pnV)), b = pinProject(pinTipWorld(p, pnV2));
    const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1;
    let t = ((x - a.x) * vx + (y - a.y) * vy) / L2; t = Math.max(0.25, Math.min(1.08, t));
    const d = Math.hypot(a.x + vx * t - x, a.y + vy * t - y) + (p.pz.pin ? 14 : 0) - t * 4;   // 沒釘的、靠近末端的優先
    if (d < bd){ bd = d; best = p; }
  });
  return best;
}
const angOf = (c, x, y) => Math.atan2(y - c.y, x - c.x);
const wrapA = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// 視角：選甲蟲時慢慢轉一圈；開始製作後轉回正面、斜斜往下看；「俯視」切到正上方方便對準
let pnTop = false, pnOrbit = null;
function pinView(mode){
  const v = board.view; v.yaw = wrapA(v.yaw); v.ty = wrapA(v.ty);
  if (mode === 'pick'){ v.spin = 0.32; v.tt = 0.85; }
  else { v.spin = 0; v.ty = 0; v.tt = pnTop ? 0.1 : 0.78; }
  const b = $('pnView'); if (b){ b.classList.toggle('on', pnTop); b.setAttribute('aria-pressed', pnTop); b.textContent = pnTop ? '斜看' : '俯視'; }
}
function pinOrbitStart(e, tap){
  const v = board.view;
  pnOrbit = { x:e.clientX, y:e.clientY, yaw:v.ty, tilt:v.tt, moved:false, tap, id:e.pointerId };
  try { $('pnTap').setPointerCapture(e.pointerId); } catch (err){}
}
function pinBodyTap(e){
  const g = pinG;
  {
    // 模型的頂點可能是壓縮過的，內建的射線檢測抓不到；改成射到身體頂部高度的水平面，再用身體的輪廓（橢圓）判斷
    const r = $('pnTap').getBoundingClientRect(), rig = g.rig;
    pnRay.setFromCamera({ x:(e.clientX - r.left) / r.width * 2 - 1, y:-(e.clientY - r.top) / r.height * 2 + 1 }, board.cam);
    const topW = rig.base.localToWorld(pnV.set(rig.bodyC.x, rig.bodyTop * 0.92, rig.bodyC.z)).y;
    const pt = new THREE.Vector3();
    if (!pnRay.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -topW), pt)){ return; }
    const lp = rig.base.worldToLocal(pt.clone()).sub(rig.bodyC), right = pnV2.crossVectors(rig.fwd, rig.up);
    const al = lp.dot(rig.fwd) / rig.halfLen, la = lp.dot(right) / rig.hw;
    if (al * al + la * la > 1.15){ sfx.wrong(); pinSay('要釘在<b>甲蟲身上</b>：點身體的右半邊、偏前面的翅鞘'); return; }
    // 理想位置：右翅鞘的前段（身體中心稍後、往右四成）
    const dist = Math.hypot(la - 0.42, (al + 0.12) * 1.3);
    let s = Math.max(0, 1 - Math.max(0, dist - 0.14) / 0.55);
    if (la < 0) s *= 0.35;
    const onLeft = la < 0;
    g.bodyScore = s; g.main = board.addPin(pt, true, null, pt.y - 0.22); pinSnd(true);
    g.phase = 'pose';
    toast(s > 0.85 ? '主針位置完美！' : s > 0.55 ? '主針釘好了' : onLeft ? '習慣上主針釘在右翅鞘喔' : '主針有點偏', 1500);
    pinSay();
    return;
  }
}
function pinDown(e){
  const g = pinG;
  if (!g || g.phase !== 'pose'){ pinOrbitStart(e, g && g.phase === 'body'); return; }
  const p = pinHit(e.clientX, e.clientY);
  if (!p){ pinOrbitStart(e, false); return; }
  const c = pinProject(p.b0.getWorldPosition(pnV));
  // 量一下：這個部位轉正角度時，在螢幕上是順時針還是逆時針、轉多少
  const y0 = p.pz.y, t0 = pinProject(pinTipWorld(p, pnV2));
  p.pz.y = y0 + 0.08; pinApply(p); p.b0.updateMatrixWorld(true);
  const t1 = pinProject(pinTipWorld(p, pnV2));
  p.pz.y = y0; pinApply(p); p.b0.updateMatrixWorld(true);
  const da = wrapA(angOf(c, t1.x, t1.y) - angOf(c, t0.x, t0.y));
  let ratio = Math.abs(da) > 1e-4 ? 0.08 / da : 1;
  ratio = Math.sign(ratio) * Math.min(1.8, Math.max(0.55, Math.abs(ratio)));
  g.drag = { p, c, a0:angOf(c, e.clientX, e.clientY), last:angOf(c, e.clientX, e.clientY), y0, ratio, x0:e.clientX, y0p:e.clientY, moved:false, id:e.pointerId };
  try { $('pnTap').setPointerCapture(e.pointerId); } catch (err){}
}
function pinMove(e){
  const o = pnOrbit;
  if (o){
    const dx = e.clientX - o.x, dy = e.clientY - o.y;
    if (!o.moved && Math.hypot(dx, dy) < 7) return;
    o.moved = true;
    const v = board.view; v.spin = 0;
    v.ty = o.yaw - dx * 0.009; v.tt = Math.max(0.05, Math.min(1.2, o.tilt - dy * 0.007));
    return;
  }
  const g = pinG, d = g && g.drag; if (!d) return;
  if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0p) < 7) return;
  if (!d.moved){
    d.moved = true;
    if (d.p.pz.pin){ pinSay('這裡已經釘住了：<b>點一下</b>把珠針拔起來才能再調整'); g.drag = null; return; }
  }
  const a = angOf(d.c, e.clientX, e.clientY), step = wrapA(a - d.last); d.last = a;
  const z = d.p.pz, dy = step * d.ratio;
  z.y = Math.max(-1.6, Math.min(1.6, z.y + dy));
  const f = Math.exp(-Math.abs(dy) * 4.5);                       // 擺動時順便把縮起來的脛節、觸角末端拉直
  z.k *= f; z.l *= f;
  pinApply(d.p);
  if (Math.abs(z.y) < 0.04 && !d.snd){ d.snd = true; tone(1320, 0, 0.05, 'sine', 0.02, 0.05); }
  if (Math.abs(z.y) > 0.08) d.snd = false;
}
function pinUp(e){
  const o = pnOrbit;
  if (o){ pnOrbit = null; if (!o.moved && o.tap && pinG && pinG.phase === 'body') pinBodyTap(e); return; }
  const g = pinG, d = g && g.drag; if (!d) return;
  g.drag = null;
  if (d.moved) return;
  const p = d.p, z = p.pz;
  if (z.pin){ board.removePin(z.pin); z.pin = null; sfx.tap(); pinSay(); return; }
  // 釘珠針：腳釘在脛節旁邊、觸角和大顎釘在末端旁邊
  p.b1 ? p.b1.getWorldPosition(pnV) : p.b0.getWorldPosition(pnV);
  pinTipWorld(p, pnV2);
  const m = pnV.clone().lerp(pnV2, p.kind === 'leg' ? 0.45 : 0.7);
  const side = new THREE.Vector3(pnV2.z - pnV.z, 0, -(pnV2.x - pnV.x)).normalize().multiplyScalar(0.09);
  if (side.x * m.x < 0) side.negate();
  m.add(side);
  z.pin = board.addPin(m, false, { x:(Math.random() - 0.5) * 0.25, z:(Math.random() - 0.5) * 0.25 });
  pinSnd(false);
  const left = g.parts.filter(q => !q.pz.pin).length;
  if (!left){ sfx.up(); }
  pinSay();
}
function pinFinish(){
  const g = pinG; if (!g || g.phase === 'end') return;
  if (g.phase === 'relax') return;
  g.phase = 'end'; g.drag = null;
  // 35. 每個部位的分數：完成後提示環留著，用顏色標出擺得好不好
  g.parts.forEach((p, k) => { const r = g.rings[k]; if (!r) return; const sc = pinPartScore(p); pinTipWorld(p, pnV); r.position.set(pnV.x, 0.03, pnV.z); r.scale.setScalar(0.8); r.material.color.setHSL(sc * 0.33, 0.85, 0.5); r.visible = true; });
  setTimeout(() => { if (pinG === g) g.rings.forEach(r => { r.visible = false; }); }, 4000);
  let sw = 1.5, ss = 1.5 * g.bodyScore;
  const by = { leg:[0, 0, 0], ant:[0, 0, 0], jaw:[0, 0, 0] };
  g.parts.forEach(p => { const w = PIN_W[p.kind] || 0.5, s = pinPartScore(p); sw += w; ss += w * s; const b = by[p.kind]; if (b){ b[0] += s; b[1]++; if (p.pz.pin) b[2]++; } });
  const acc = ss / sw, used = PIN_TIME - g.left;
  const bonus = 12 * Math.min(1, Math.max(0, g.left / (PIN_TIME - 30))) * Math.min(1, Math.max(0, (acc - 0.5) / 0.4));
  const score = Math.max(0, Math.min(100, Math.round(acc * 88 + bonus))), gr = pinGrade(score);
  const st = pinState(), key = keyOf(g.spec), prev = st.best[key] || 0, isNew = score > prev;
  if (isNew) st.best[key] = score;
  // 36. 標本盒：每種留最好的一件（產地、體長、日期、評價）
  st.box = st.box || {};
  if (!st.box[key] || score >= st.box[key].s) st.box[key] = { s:score, mm:g.r ? g.r.mm : specMm(g.spec), d:dayStr(0) };
  st.total = (st.total || 0) + 1; if (gr === 'S') st.s = (st.s || 0) + 1; st.last = key;
  const paid = st.n < PIN_DAILY; if (paid) st.n++;
  persist();
  const sp = paid ? PIN_REWARD[gr] + (isNew && prev ? 10 : 0) : 0, xp = paid ? PIN_XP[gr] : 2;
  $('pnHud').hidden = true; $('pnDockWork').hidden = true; $('pnEnd').hidden = false;
  $('pnTitleSub').textContent = '完成';
  const row = k => by[k][1] ? '<span>' + PIN_NAME[k] + ' <b>' + Math.round(by[k][0] / by[k][1] * 100) + '</b>' + (by[k][2] < by[k][1] ? '<small>（' + (by[k][1] - by[k][2]) + ' 處沒釘）</small>' : '') + '</span>' : '';
  $('pnRes').innerHTML = '<i class="pn-stamp g' + gr + '">' + gr + '</i>'
    + '<b class="pn-nm">' + esc(g.spec.name) + (g.r ? ' <small>' + g.r.mm.toFixed(1) + 'mm · F' + (g.r.gen || 1) + '</small>' : '') + '</b>'
    + '<i class="pn-lat">' + esc(g.spec.latin || '') + '</i>'
    + '<div class="pn-score"><b>' + score + '</b><span>' + PIN_GRADE_TXT[gr] + '</span></div>'
    + '<div class="pn-rows"><span>主針 <b>' + Math.round(g.bodyScore * 100) + '</b></span>' + row('leg') + row('ant') + row('jaw') + '<span>用時 <b>' + Math.round(used) + '</b> 秒' + (bonus >= 1 ? '<small>（速度 +' + Math.round(bonus) + '）</small>' : '') + '</span></div>'
    + '<div class="pn-parts" aria-label="每個部位的分數">' + g.parts.map(p => { const v = Math.round(pinPartScore(p) * 100); return '<i class="' + (v >= 85 ? 'a' : v >= 60 ? 'b' : 'c') + '" title="' + PIN_NAME[p.kind] + ' ' + v + '">' + PIN_NAME[p.kind][0] + '<b>' + v + '</b></i>'; }).join('') + '</div>'
    + pinLabelHtml(g.spec, g.r ? g.r.mm : specMm(g.spec), dayStr(0))
    + '<div class="pn-rec">' + (isNew ? (prev ? '★ 新紀錄！（原本 ' + prev + '）' : '★ 第一次做這種標本') : '最佳紀錄 ' + prev) + '</div>'
    + '<div class="pn-rw">' + (paid ? '+' + sp + ' 孢子 · +' + xp + ' 館長經驗' : '今天的獎勵拿完了 · +' + xp + ' 館長經驗') + '</div>';
  setTimeout(() => { if (gr === 'S') sfx.open('SR'); else if (gr === 'A') sfx.up(); else sfx.coin(); }, 120);
  if (sp) setTimeout(() => { addSpores(sp, $('pnRes')); pinWallet(); }, 500);
  addXp(xp);
  srSay('標本完成，' + score + ' 分，評價 ' + gr);
  checkAch();
  renderPinBtn();
  pinSnap = true;
  pinG.score = score; pinG.grade = gr;
  Object.assign(board.view, { spin:0.25, tt:0.75 });   // 做好的標本慢慢轉一圈給你看
}
function pinKey(e){
  if (e.key === 'Escape'){ e.preventDefault(); $('pnQuit').click(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && pinG && pinG.phase === 'pose' && pinG.parts.every(p => p.pz.pin)){ e.preventDefault(); pinFinish(); }
}
$('pnTap').addEventListener('pointerdown', pinDown);
$('pnTap').addEventListener('pointermove', pinMove);
$('pnTap').addEventListener('pointerup', pinUp);
$('pnTap').addEventListener('pointercancel', () => { pnOrbit = null; if (pinG) pinG.drag = null; });
$('pnView').addEventListener('click', () => { sfx.tap(); pnTop = !pnTop; pinView('work'); });
$('pnQuit').addEventListener('click', () => {
  if (pinG && (pinG.phase === 'body' || pinG.phase === 'pose')){ if (!confirm('標本還沒做完，確定要離開嗎？')) return; }
  sfx.tap(); closePin();
});
$('pnStart').addEventListener('click', () => { sfx.tap(); pinStart(); });
$('pnDone').addEventListener('click', () => {
  const g = pinG; if (!g || g.phase !== 'pose') { if (g && g.phase === 'body'){ sfx.wrong(); pinSay('先在右翅鞘釘上<b>主針</b>'); } return; }
  const left = g.parts.filter(p => !p.pz.pin).length;
  if (left && !confirm('還有 ' + left + ' 處沒釘，沒釘的部位只算一半分數。確定完成嗎？')) return;
  pinFinish();
});
$('pnUndo').addEventListener('click', () => {
  const g = pinG; if (!g || g.phase !== 'pose') return;
  g.parts.forEach(p => { if (p.pz.pin){ board.removePin(p.pz.pin); p.pz.pin = null; } });
  sfx.tap(); pinSay();
});
$('pnAgain').addEventListener('click', () => { sfx.tap(); pinStart(); });
$('pnBack').addEventListener('click', () => { sfx.tap(); pinShowPick(); });
$('pnShare').addEventListener('click', () => {
  sfx.tap(); const g = pinG; if (!g || g.score == null) return;
  shareText('我在素樞 SKELIO 把「' + g.spec.name + '」做成標本，評價 ' + g.grade + '（' + g.score + ' 分）！', location.origin + location.pathname);
});
$('pnRoster').addEventListener('click', e => {
  const b = e.target.closest('.sm-pk'); if (!b) return;
  sfx.tap();
  if (b.dataset.r != null){ pinPickR = save.breed.raised[+b.dataset.r]; pinPickI = specimens.findIndex(s => s.code === pinPickR.code); }
  else { pinPickR = null; pinPickI = +b.dataset.i; }
  $('pnRoster').querySelectorAll('.sm-pk').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
  pinLoad();
});
window.addEventListener('popstate', () => { if (!pinEl.hidden) closePin(true); });
$('pinBtn').addEventListener('click', openPin);
if (/[?&]pindbg/.test(location.search)) window.__skPin = { board, g:() => pinG, info:() => pinG && pinG.parts.map(p => ({ k:p.kind, y:p.pz.y, kn:p.pz.k, pin:!!p.pz.pin, c:pinProject(p.b0.getWorldPosition(new THREE.Vector3())), t:pinProject(pinTipWorld(p, new THREE.Vector3())) })), body:() => { const rg = board.cur.rig, rt = new THREE.Vector3().crossVectors(rg.fwd, rg.up); return pinProject(rg.base.localToWorld(rg.bodyC.clone().addScaledVector(rt, rg.hw * 0.42).addScaledVector(rg.fwd, -rg.halfLen * 0.12).setY(rg.bodyTop * 0.92))); } };
renderPinBtn();
renderSumoBtn();

/* ── 夜間燈誘採集：森林裡架起白布和燈，甲蟲飛來停在布上，用網子撈起來 ── */
const LT_DAILY = 3, LT_TIME = 45, LT_MAXG = 2;
function ltState(){
  if (!save.lt) save.lt = { day:'', n:0, best:0, bestN:0, total:0, gold:0, caught:0 };
  if (save.lt.day !== dayStr(0)){ save.lt.day = dayStr(0); save.lt.n = 0; }
  return save.lt;
}
function ltLeftN(){ return Math.max(0, LT_DAILY - ltState().n); }
const ltNight = () => { const h = new Date().getHours(); return h >= 19 || h < 5; };
// 18. 季節：夏天甲蟲和蟬最多；冬天甲蟲少、飛蛾多，沒有蟬
function ltSeason(){ const m = new Date().getMonth() + 1; return m >= 6 && m <= 8 ? { id:'s', name:'夏夜', bug:1.15, moth:0.85, ci:1.4 } : m >= 3 && m <= 5 ? { id:'p', name:'春夜', bug:1, moth:1, ci:0.5 } : m >= 9 && m <= 11 ? { id:'a', name:'秋夜', bug:0.95, moth:1.1, ci:0.6 } : { id:'w', name:'冬夜', bug:0.8, moth:1.35, ci:0 }; }
// 21. 天氣：每天固定（照日期算）。悶熱的晚上蟲最多；下雨飛來的少，但金色甲蟲比較常出現
function ltWeather(){ let x = 0; const d = dayStr(0); for (let k = 0; k < d.length; k++) x = (x * 33 + d.charCodeAt(k)) | 0; const r = (x >>> 2) % 10; return r < 3 ? { id:'hot', name:'悶熱', ico:'🌡️', spawn:1.2, gold:1 } : r < 5 ? { id:'rain', name:'小雨', ico:'🌧️', spawn:0.85, gold:1.6 } : { id:'clear', name:'晴朗', ico:'🌙', spawn:1, gold:1 }; }
// 20. 燈具：白光燈（預設）、水銀燈（蟲多但飛蛾、虎頭蜂也多）、黑光燈（甲蟲和金色甲蟲比較多）
const LT_LAMPS = {
  w:{ name:'白光燈', need:0, col:0xe8e2ff, spawn:1, moth:1, h:1, gold:1, desc:'標準' },
  m:{ name:'水銀燈', need:3, col:0xdff2ff, spawn:1.25, moth:1.35, h:1.4, gold:1, desc:'蟲最多，飛蛾和虎頭蜂也多' },
  u:{ name:'黑光燈', need:8, col:0xb49cff, spawn:0.95, moth:1.1, h:1, gold:1.7, desc:'金色甲蟲比較常來' }
};
const ltLamp = () => { const k = save.ltLamp || 'w', L = LT_LAMPS[k]; return L && (ltState().total || 0) >= L.need ? k : 'w'; };

const night = (function(){
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(0x0a1022);
  sc.fog = new THREE.Fog(0x0a1022, 14, 34);
  const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  sc.add(new THREE.HemisphereLight(0x5a6aa0, 0x10120c, 0.55));
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0.35); moon.position.set(-6, 10, 4); sc.add(moon);
  const lamp = new THREE.PointLight(0xe8e2ff, 2.2, 16, 1.6); sc.add(lamp);
  const glowTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(225,215,255,0.85)'], [0.5, 'rgba(170,150,255,0.25)'], [1, 'rgba(120,100,255,0)']]);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, fog:false }));
  glow.scale.set(3.4, 3.4, 1); sc.add(glow);
  // 地面：暗暗的草地
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ color:0x1d2a18, roughness:1 }));
  ground.rotation.x = -Math.PI / 2; sc.add(ground);
  // 白布在地面上的光暈
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({ map:radialTexture([[0, 'rgba(210,200,255,0.35)'], [1, 'rgba(210,200,255,0)']]), transparent:true, depthWrite:false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.01, 1.2); sc.add(pool);
  // 星星
  { const n = 260, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++){ const a = Math.random() * Math.PI - Math.PI, r = 40, e = 0.12 + Math.random() * 0.9; pos[k * 3] = Math.cos(a) * Math.cos(e) * r; pos[k * 3 + 1] = Math.sin(e) * r * 0.7 + 4; pos[k * 3 + 2] = Math.sin(a) * Math.cos(e) * r * 0.6 - 8; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sc.add(new THREE.Points(g, new THREE.PointsMaterial({ color:0xdfe6ff, size:0.12, fog:false, transparent:true, opacity:0.8 }))); }
  // 遠處的樹影
  const treeMat = new THREE.MeshBasicMaterial({ color:0x070b14 });
  for (let k = 0; k < 16; k++){
    const h = 6 + Math.random() * 7, x = (k / 15 - 0.5) * 46 + (Math.random() - 0.5) * 3, z = -10 - Math.random() * 8;
    const t = new THREE.Mesh(new THREE.ConeGeometry(1.4 + Math.random(), h, 7), treeMat); t.position.set(x, h / 2, z); sc.add(t);
  }
  // 螢火蟲：草叢上方一閃一閃（每隻各自的節奏）
  const ffTex = radialTexture([[0, 'rgba(235,255,150,1)'], [0.25, 'rgba(200,255,120,0.6)'], [1, 'rgba(160,255,90,0)']]);
  // 15. 全部螢火蟲合成一個 Points（一次繪製）；亮暗用頂點顏色（加法混色，黑色＝看不見）
  const FF = 22, ffP = new Float32Array(FF * 3), ffC = new Float32Array(FF * 3), fireflies = [];
  for (let k = 0; k < FF; k++){
    const side = k % 2 ? 1 : -1;
    fireflies.push({ x:side * (4.5 + Math.random() * 7), y:0.3 + Math.random() * 2.4, z:-4 + Math.random() * 7, ph:Math.random() * 20, sp:0.25 + Math.random() * 0.4, f:0.6 + Math.random() * 0.8 });
  }
  const ffG = new THREE.BufferGeometry(); ffG.setAttribute('position', new THREE.BufferAttribute(ffP, 3)); ffG.setAttribute('color', new THREE.BufferAttribute(ffC, 3));
  const ffPts = new THREE.Points(ffG, new THREE.PointsMaterial({ map:ffTex, size:0.93, vertexColors:true, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, fog:false }));
  ffPts.frustumCulled = false; sc.add(ffPts);
  // 21. 雨夜：一條條細雨（線段），只在下雨的日子出現
  const RN = 260, rnP = new Float32Array(RN * 6), rnS = [];
  for (let k = 0; k < RN; k++) rnS.push({ x:(Math.random() - 0.5) * 26, y:Math.random() * 12, z:-6 + Math.random() * 14, v:7 + Math.random() * 3 });
  const rnG = new THREE.BufferGeometry(); rnG.setAttribute('position', new THREE.BufferAttribute(rnP, 3));
  const rain = new THREE.LineSegments(rnG, new THREE.LineBasicMaterial({ color:0xaab8e8, transparent:true, opacity:0.32, depthWrite:false }));
  rain.frustumCulled = false; rain.visible = false; sc.add(rain);
  // 燈下的小飛蟲群：一大團細小的蚊蚋繞著燈亂飛
  const MID = 70, midP = new Float32Array(MID * 3), midS = [];
  for (let k = 0; k < MID; k++) midS.push({ a:Math.random() * 7, b:Math.random() * 7, r:0.2 + Math.random() * 1.1, sa:(Math.random() - 0.5) * 6, sb:(Math.random() - 0.5) * 5 });
  const midG = new THREE.BufferGeometry(); midG.setAttribute('position', new THREE.BufferAttribute(midP, 3));
  const midges = new THREE.Points(midG, new THREE.PointsMaterial({ color:0xf4eedc, size:0.035, transparent:true, opacity:0.85, depthWrite:false }));
  midges.frustumCulled = false; sc.add(midges);
  // 燈光照向白布的光錐
  const beamTex = canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(235,230,255,0.55)'); gr.addColorStop(1, 'rgba(235,230,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.2, 28, 1, true), new THREE.MeshBasicMaterial({ map:beamTex, transparent:true, opacity:0.22, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false }));
  beam.geometry.translate(0, -2.1, 0); beam.geometry.rotateY(Math.PI); sc.add(beam);
  // 地面的薄霧
  const mistTex = radialTexture([[0, 'rgba(150,170,220,0.28)'], [1, 'rgba(150,170,220,0)']]);
  const mists = [];
  for (let k = 0; k < 7; k++){ const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshBasicMaterial({ map:mistTex, transparent:true, depthWrite:false, opacity:0.7 })); m.position.set((k - 3) * 6 + Math.random() * 2, 0.5 + Math.random() * 0.4, -3 - Math.random() * 6); m.userData.ph = Math.random() * 7; sc.add(m); mists.push(m); }
  // 白布的範圍（模型載入後量出來）
  const S = { w:7, x0:-2.9, x1:2.9, y0:1.0, y1:4.6, z:0, cy:3 };
  const decorG = new THREE.Group(); sc.add(decorG);
  let decorP = null;
  const ambient = [];   // 繞著燈飛的飛蛾（裝飾）
  function decor(){
    if (decorP) return decorP;
    const jobs = [];
    jobs.push(propAt(decorG, 'lt_sheet', S.w, 0, 0, 0, 0).then(g => {
      if (!g) return;
      // 量布面：中間一帶的頂點，取 z 的中位數當作布的平面
      g.updateMatrixWorld(true);
      const zs = [], v = new THREE.Vector3(), bb = new THREE.Box3().setFromObject(g), H = bb.max.y;
      S.y0 = H * 0.24; S.y1 = H * 0.8; S.x0 = -S.w * 0.32; S.x1 = S.w * 0.32; S.cy = (S.y0 + S.y1) / 2; S.top = H;
      // 布有皺褶：切成小格，每格記下最前面（z 最大）的頂點，甲蟲停在那個深度
      const GX = 14, GY = 12, grid = new Float32Array(GX * GY).fill(-99);
      g.traverse(o => {
        if (!o.isMesh) return;
        const a = o.geometry.attributes.position;
        for (let i = 0; i < a.count; i++){
          v.set(rigAttr(a, i, 0), rigAttr(a, i, 1), rigAttr(a, i, 2)).applyMatrix4(o.matrixWorld);
          if (Math.abs(v.x) < S.w * 0.25 && v.y > H * 0.35 && v.y < H * 0.75) zs.push(v.z);
          const gx = Math.floor((v.x - S.x0) / (S.x1 - S.x0) * GX), gy = Math.floor((v.y - S.y0) / (S.y1 - S.y0) * GY);
          if (gx >= 0 && gx < GX && gy >= 0 && gy < GY && v.z > grid[gy * GX + gx]) grid[gy * GX + gx] = v.z;
        }
      });
      zs.sort((a, b) => a - b);
      S.z = zs.length ? zs[zs.length >> 1] : 0;
      for (let k = 0; k < grid.length; k++) if (grid[k] < -50 || grid[k] > S.z + 0.8) grid[k] = S.z;
      S.zAt = (x, y) => { const gx = Math.max(0, Math.min(GX - 1, Math.floor((x - S.x0) / (S.x1 - S.x0) * GX))), gy = Math.max(0, Math.min(GY - 1, Math.floor((y - S.y0) / (S.y1 - S.y0) * GY))); return grid[gy * GX + gx]; };
      lamp.position.set(0, H * 0.98, S.z + 1.3); glow.position.copy(lamp.position);
      if (window.__ltDbg) window.__ltDbg.S = S;
    }));
    jobs.push(propAt(decorG, 'lt_lamp', 0.9, 0, 0, 0, 0).then(g => { if (g){ g.userData.lamp = 1; } }));
    jobs.push(propAt(decorG, 'lt_generator', 1.3, 5.6, 0, 1.6, -0.6));
    jobs.push(propAt(decorG, 'lt_tent', 4.8, -8.2, 0, -3.6, 0.5));
    jobs.push(propAt(decorG, 'lt_box', 1.2, -4.6, 0, 1.9, 0.35));
    jobs.push(propAt(decorG, 'lt_trunk', 2.2, 7.4, 0, -2.4, 0.4, 6));
    jobs.push(propAt(decorG, 'lt_net', 1, -5.6, 0, 0.6, 0.6, 2.6));
    // 森林：中景的樹、樹樁、草叢和蕨類（AI 模型）
    const dim = k => g => { if (g) g.traverse(o => { if (o.isMesh){ o.material = o.material.clone(); o.material.color.multiplyScalar(k); } }); return g; };   // 夜裡的樹和草要暗一點
    [[-13, -13, 9, 'tree_a'], [12.5, -14, 10, 'tree_b'], [-20, -16, 11, 'tree_b'], [20, -15, 10, 'tree_a']].forEach(([x, z, h, n], k) => jobs.push(propAt(decorG, n, 0, x, 0, z, k * 1.7, h).then(dim(0.28))));
    jobs.push(propAt(decorG, 'lt_stump', 1.6, 4.2, 0, -0.6, 0.8).then(dim(0.7)));
    [[-3.6, 1.2, 1.1], [3.4, 1.8, 0.9], [-7.2, -1.5, 1.4], [6.6, 0.9, 1.2], [9.5, -2.5, 1.5]].forEach(([x, z, w], k) => jobs.push(propAt(decorG, k % 3 ? 'lt_grass' : 'fern', w, x, 0, z, k * 2.3).then(dim(0.55))));
    decorP = Promise.all(jobs).then(() => {
      // 燈掛在布的上緣前面
      decorG.children.forEach(g => { if (g.userData.lamp){ g.position.set(0, 0, 0); g.children[0].position.y += lamp.position.y - 0.6 - new THREE.Box3().setFromObject(g).max.y + 0.6; g.position.z = lamp.position.z; } });
      const opt = n => loadProp(n).catch(() => null);
      return Promise.all([loadProp('lt_moth1'), loadProp('lt_moth2'), loadProp('lt_hornet'), opt('lt_chafer'), opt('lt_cicada'), opt('lt_katydid'), opt('lt_mantis')]).then(([m1, m2, hn, ch, ci, ka, ma]) => {
        protos.m1 = mothProto(m1); protos.m2 = mothProto(m2); protos.h = flatProto(hn, 0.75);
        const lay = o => { o.rotation.z = Math.PI / 2; const g = new THREE.Group(); g.add(o); return g; };   // 這兩隻模型是背朝 +x 立著的，先放倒成背朝上
        if (ch){ protos.c = flatProto(lay(ch), 0.42); addWings(protos.c, 0.42, 0xd8f0c0); }   // 小金龜：也是甲蟲，飛的時候打開後翅
        if (ci){ protos.ci = flatProto(lay(ci), 0.8); }
        if (ka){ protos.k = flatProto(ka, 0.85); }
        if (ma){ const m = fitProp(ma, 0, 0, 0.95); mantis = new THREE.Group(); mantis.add(m); sc.add(mantis); placeMantis(); }   // 螳螂守在布框角落
        for (let k = 0; k < 4; k++){ const o = (k % 2 ? protos.m1 : protos.m2).clone(); o.scale.multiplyScalar(0.8); o.userData = { a:Math.random() * 7, r:0.6 + Math.random() * 0.9, s:(1.2 + Math.random()) * (k % 2 ? 1 : -1), y:(Math.random() - 0.5) * 0.8 }; sc.add(o); ambient.push(o); }
      });
    }).catch(() => {});
    return decorP;
  }
  const protos = {};
  // 飛蛾的模型是直立的（翅膀張在 yz 平面），轉 90° 讓翅膀朝鏡頭攤開，大小約 0.75
  function mothProto(o){
    const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const k = 0.8 / Math.max(sz.x, sz.y, sz.z);
    o.scale.multiplyScalar(k); o.position.set(-c.x * k, -c.y * k, -c.z * k);
    const g = new THREE.Group(); g.add(o); g.rotation.y = Math.PI / 2;
    const w = new THREE.Group(); w.add(g); return w;
  }
  // 平放的模型（虎頭蜂、甲蟲）：背朝鏡頭貼在布上
  function flatProto(o, L){
    const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const k = L / Math.max(sz.x, sz.z);
    o.scale.multiplyScalar(k); o.position.set(-c.x * k, -b.min.y * k, -c.z * k);
    const tilt = new THREE.Group(); tilt.add(o); tilt.rotation.x = Math.PI / 2;
    const w = new THREE.Group(); w.add(tilt); return w;
  }
  function beetleProto(group){
    const d = group.userData.dims;
    group.rotation.y = d.x >= d.z ? 0 : Math.PI / 2;
    group.scale.setScalar(0.95 / Math.max(d.x, d.z));
    const tilt = new THREE.Group(); tilt.add(group); tilt.rotation.x = Math.PI / 2;
    const w = new THREE.Group(); w.add(tilt); addWings(w, 0.95, 0xe8d6b0); return w;
  }
  // 甲蟲飛行時從鞘翅下面伸出來的半透明後翅（有翅脈），停下來就收起來
  const wingTex = canvasTex(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(w * 0.5, 0); g.bezierCurveTo(w * 1.02, h * 0.25, w * 0.95, h * 0.8, w * 0.55, h); g.bezierCurveTo(w * 0.2, h * 0.85, 0, h * 0.4, w * 0.5, 0); g.fill();
    g.strokeStyle = 'rgba(70,50,30,0.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.5, 0); g.quadraticCurveTo(w * 0.85, h * 0.4, w * 0.62, h * 0.96); g.stroke();
    g.lineWidth = 1.6; [[0.42, 0.5], [0.5, 0.75], [0.58, 0.9]].forEach(([a, b]) => { g.beginPath(); g.moveTo(w * 0.5, h * 0.06); g.quadraticCurveTo(w * a, h * b * 0.6, w * (a - 0.12), h * b); g.stroke(); });
    g.lineWidth = 1; for (let k = 0; k < 5; k++){ g.beginPath(); g.moveTo(w * 0.72, h * (0.3 + k * 0.12)); g.lineTo(w * 0.4, h * (0.36 + k * 0.12)); g.stroke(); }
  });
  function addWings(w, L, col){
    const tilt = w.children[0]; tilt.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(tilt.children[0]), m = new THREE.Matrix4().copy(tilt.matrixWorld).invert();
    b.applyMatrix4(m);   // 換回 tilt 自己的座標：x 是身體長軸（頭朝 +x），y 是背
    const mat = new THREE.MeshBasicMaterial({ map:wingTex, color:col, transparent:true, side:THREE.DoubleSide, depthWrite:false, opacity:0.9 });
    const geo = new THREE.PlaneGeometry(L * 0.34, L * 0.72); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, L * 0.36);   // 翅根在 z=0，往側邊伸出去
    const x0 = b.min.x + (b.max.x - b.min.x) * 0.6, y0 = b.max.y * 0.92;
    [1, -1].forEach(sd => {
      const piv = new THREE.Group(); piv.name = 'wing' + (sd > 0 ? 'L' : 'R'); piv.position.set(x0, y0, 0);
      const wm = new THREE.Mesh(geo, mat); wm.rotation.y = sd > 0 ? 0.35 : Math.PI - 0.35; wm.userData.wing = 1; piv.add(wm);
      piv.visible = false; tilt.add(piv);
    });
  }
  let mantis = null;
  function placeMantis(){ if (!mantis || !S.top) return; mantis.position.set(S.x1 + 0.2, S.top * 0.985, S.z + 0.05); mantis.rotation.y = -Math.PI / 2 - 0.5; }
  let camD = 12;
  function frame(dt, insets, snap, t){
    const w = vpW, h = vpH;   // 快取的視窗大小（每幀讀 innerWidth 會強制重排版面）
    cam.aspect = w / h;
    const avH = Math.max(140, h - insets.top - insets.bottom), tn = Math.tan(cam.fov * Math.PI / 360);
    const hh = (S.top || 5.6) * 0.56, hw = S.w * 0.58;
    const need = Math.max(hh / tn * (h / avH), hw / (tn * cam.aspect));
    camD = snap ? need : camD + (need - camD) * Math.min(1, dt * 4);
    const cy = (S.top || 5.6) * 0.5;
    cam.position.set(0, cy + 0.6, S.z + camD);
    cam.lookAt(0, cy, S.z);
    cam.setViewOffset(w, h, 0, (insets.bottom - insets.top) / 2, w, h);
    cam.updateProjectionMatrix();
    // 燈光微微閃爍，飛蛾繞燈
    lamp.intensity = 2.2 + Math.sin(t * 13) * 0.06 + Math.sin(t * 3.1) * 0.08;
    glow.material.opacity = 0.85 + Math.sin(t * 9) * 0.05;
    fireflies.forEach((u, k) => { const a = Math.max(0, Math.sin(t * u.f + u.ph)) ** 3 * 0.95; ffC[k * 3] = a; ffC[k * 3 + 1] = a; ffC[k * 3 + 2] = a; ffP[k * 3] = u.x + Math.sin(t * u.sp + u.ph) * 0.8; ffP[k * 3 + 1] = u.y + Math.sin(t * u.sp * 1.3 + u.ph) * 0.35; ffP[k * 3 + 2] = u.z + Math.cos(t * u.sp * 0.7 + u.ph) * 0.6; });
    ffG.attributes.position.needsUpdate = true; ffG.attributes.color.needsUpdate = true;
    for (let k = 0; k < MID; k++){ const m = midS[k]; m.a += m.sa * dt; m.b += m.sb * dt; midP[k * 3] = lamp.position.x + Math.cos(m.a) * m.r; midP[k * 3 + 1] = lamp.position.y - 0.25 + Math.sin(m.b) * m.r * 0.5; midP[k * 3 + 2] = lamp.position.z + Math.sin(m.a) * m.r * 0.6; }
    midG.attributes.position.needsUpdate = true;
    if (rain.visible){ for (let k = 0; k < RN; k++){ const r = rnS[k]; r.y -= r.v * dt; if (r.y < 0) r.y += 12; rnP[k * 6] = r.x; rnP[k * 6 + 1] = r.y; rnP[k * 6 + 2] = r.z; rnP[k * 6 + 3] = r.x - 0.04; rnP[k * 6 + 4] = r.y - 0.35; rnP[k * 6 + 5] = r.z; } rnG.attributes.position.needsUpdate = true; }
    beam.position.copy(lamp.position); beam.rotation.x = 0.35; beam.material.opacity = 0.2 + Math.sin(t * 9) * 0.01;
    mists.forEach(m => { m.position.x += Math.sin(t * 0.1 + m.userData.ph) * dt * 0.15; m.material.opacity = 0.55 + Math.sin(t * 0.3 + m.userData.ph) * 0.15; m.lookAt(cam.position.x, m.position.y, cam.position.z); });
    if (mantis){ placeMantis(); mantis.children[0].rotation.y = Math.sin(t * 0.6) * 0.12; }
    ambient.forEach(o => { const u = o.userData; u.a += dt * u.s; o.position.set(lamp.position.x + Math.cos(u.a) * u.r, lamp.position.y - 0.3 + u.y + Math.sin(u.a * 2.3) * 0.25, lamp.position.z + Math.sin(u.a) * u.r * 0.6); o.rotation.y = -u.a * Math.sign(u.s); o.children[0].scale.x = 0.55 + Math.abs(Math.sin(t * 30 + u.a)) * 0.45; });
  }
  // 20. 換燈具：光的顏色跟著變
  function setLamp(c){ lamp.color.setHex(c); glow.material.color.setHex(c); }
  function setRain(on){ rain.visible = !!on; sc.fog.far = on ? 26 : 34; }
  return { sc, cam, S, decor, frame, protos, beetleProto, flatProto, lamp, setLamp, setRain };
})();

/* ── 燈誘頁面 ── */
const ltEl = $('lt');
const pinInsetsC = insetMemo(pinInsets);
let ltG = null, ltSnap = true, ltT = 0, ltTok = 0, ltBeetles = null;   // ltBeetles：[{ i, proto, orig }]
const ltV = new THREE.Vector3(), ltV2 = new THREE.Vector3();
function ltInsets(){
  const vis = el => el && !el.hidden && el.offsetParent !== null;
  let top = $('ltTopBar').getBoundingClientRect().bottom;
  if (vis($('ltHud'))) top = Math.max(top, $('ltHud').getBoundingClientRect().bottom);
  let bot = innerHeight;
  ['ltDockPick'].concat(innerHeight > 560 ? ['ltEnd'] : []).forEach(id => { const el = $(id); if (vis(el)) bot = Math.min(bot, el.getBoundingClientRect().top); });
  return { top:top + 4, bottom:innerHeight - bot + 4 };
}
function ltProject(v){ const q = v.clone().project(night.cam); return { x:(q.x + 1) / 2 * innerWidth, y:(1 - q.y) / 2 * innerHeight }; }
function ltWallet(){ $('ltWallet').innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-33.png)"></i>' + save.spores; }
const goldMat = new THREE.MeshStandardMaterial({ color:0xffc83a, metalness:0.95, roughness:0.22, emissive:0x5a3a00, emissiveIntensity:0.6 });
// 載入要飛來的甲蟲：目前選的那隻，加上另一種收集到的（最多 2 種，避免手機記憶體不夠）
function ltLoadBeetles(){
  if (ltBeetles) return Promise.resolve(ltBeetles);
  const mine = specimens.map((s, i) => i).filter(owned);
  const pick = [owned(active) ? active : mine[0]];
  const others = mine.filter(i => i !== pick[0]);
  if (others.length) pick.push(others[Math.floor(Math.random() * others.length)]);
  const tok = ++ltTok;
  return Promise.all(pick.map(i => loadLow(specimens[i]).then(g => ({ i, orig:g })).catch(() => null))).then(list => {   // 低面數版：同時飛來好幾隻也不卡
    list = list.filter(Boolean);
    if (tok !== ltTok || ltEl.hidden){ list.forEach(x => dispose(x.orig)); return null; }
    list.forEach(x => { if (shinyShown(x.i)) setShiny(x.orig, tintOf(x.i)[1]); x.proto = night.beetleProto(x.orig); });
    ltBeetles = list.length ? list : null;
    return ltBeetles;
  });
}
// 先把每種蟲（含金色、翅膀、影子）的著色器編好：第一次飛來時才不會卡一下
function ltWarm(){
  try {
    const g = new THREE.Group(), P = night.protos;
    ltBeetles.forEach(x => { const o = x.proto.clone(); o.traverse(m => { if (m.name && m.name.startsWith('wing')) m.visible = true; }); g.add(o); });
    const gold = ltBeetles[0].proto.clone(); gold.traverse(o => { if (o.isMesh && !o.userData.wing) o.material = goldMat; }); g.add(gold);
    ['m1', 'm2', 'h', 'c', 'ci', 'k'].forEach(k => { if (P[k]) g.add(P[k].clone()); });
    g.add(new THREE.Mesh(ltShadowGeo, new THREE.MeshBasicMaterial({ map:ltShadowTex, transparent:true, depthWrite:false })));
    g.position.set(0, night.S.cy || 3, night.S.z); night.sc.add(g);
    renderer.compile(night.sc, night.cam);
    night.sc.remove(g);
  } catch (e){}
}
function ltFreeBeetles(){ ltTok++; if (ltBeetles) ltBeetles.forEach(x => dispose(x.orig)); ltBeetles = null; }
function ltShowPick(){
  ltClearBugs();
  ltG = null;
  $('ltDockPick').hidden = false; $('ltEnd').hidden = true; $('ltHud').hidden = true;
  $('ltTitleSub').textContent = '夜晚的森林';
  const st = ltState(), left = ltLeftN();
  const se = ltSeason(), wx = ltWeather();
  $('ltDaily').textContent = (left ? '今天再玩 ' + left + ' 次有獎勵' : '今天的獎勵拿完了 · 還是可以練習') + (st.best ? ' · 最高 ' + st.best + ' 分' : '') + ' · ' + wx.ico + ' ' + se.name + '・' + wx.name + (wx.id === 'hot' ? '（蟲很多）' : wx.id === 'rain' ? '（金色甲蟲較常見）' : '') + (ltNight() ? ' · 夜裡飛來的甲蟲比較多' : '');
  ltLampsUI();
  night.setLamp(LT_LAMPS[ltLamp()].col); night.setRain(wx.id === 'rain');
  $('ltPause').hidden = true; $('ltPaused').hidden = true;
  ltSnap = true;
}
// 各玩法的小知識：燈誘、相撲、標本製作的準備畫面底下輪流出一則
const MODE_TIPS = {
  lt:['月亮越暗，趨光的蟲越多；滿月的晚上會少一點', '悶熱、快下雨的晚上，昆蟲特別愛飛', '紫外光燈最能吸引甲蟲，但也會引來很多飛蛾', '燈誘要在燈後面掛白布，蟲停在布上比較好找', '抓到的蟲看完記得放回去，只帶走真正要養的'],
  sm:['兜蟲用角把對手挑起來，鍬形蟲用大顎夾住對手', '野外的甲蟲打架多半是在搶樹液和母蟲', '體型大不一定贏，抓住時機發力更重要', '母蟲比較靈巧：發力時機比較寬，也比較不容易被推退'],
  pn:['標本做之前要先軟化，關節才不會斷', '腳要一節一節擺好，左右對稱看起來最漂亮', '主針插在右邊翅鞘的前段，是國際通用的位置', '做好的標本要放乾燥劑和防蟲劑，才保存得久', '標籤寫下產地、日期，標本才有研究價值']
};
function putTip(after, id, k){ if (!after) return; let el = $(id); if (!el){ el = document.createElement('div'); el.id = id; after.after(el); } el.innerHTML = modeTip(k); }
const modeTip = k => { const a = MODE_TIPS[k]; return a ? '<p class="mode-tip">小知識 · ' + a[Math.floor(Math.random() * a.length)] + '</p>' : ''; };
function ltLampsUI(){
  const tot = ltState().total || 0, cur = ltLamp();
  $('ltLamps').innerHTML = Object.keys(LT_LAMPS).map(k => { const L = LT_LAMPS[k], ok = tot >= L.need;
    return '<button type="button" role="radio" data-lamp="' + k + '" aria-checked="' + (k === cur) + '" class="' + (k === cur ? 'on' : '') + (ok ? '' : ' lock') + '"' + (ok ? '' : ' aria-disabled="true"') + ' style="--lc:#' + L.col.toString(16).padStart(6, '0') + '"><i></i><b>' + L.name + '</b><small>' + (ok ? L.desc : '燈誘 ' + L.need + ' 次解鎖（' + tot + '/' + L.need + '）') + '</small></button>'; }).join('');
  putTip($('ltLamps'), 'ltTip', 'lt');
}
$('ltLamps').addEventListener('click', e => {
  const b = e.target.closest('[data-lamp]'); if (!b) return;
  const L = LT_LAMPS[b.dataset.lamp];
  if ((ltState().total || 0) < L.need){ sfx.wrong(); toast(L.name + '：燈誘 ' + L.need + ' 次後解鎖', 2000); return; }
  sfx.tap(); save.ltLamp = b.dataset.lamp; persist(); ltLampsUI(); night.setLamp(L.col);
});
// 22. 暫停：切到別的 App 也會自動暫停
function ltSetPause(on){
  const g = ltG; if (!g || (g.phase !== 'play' && g.phase !== 'pause')) return;
  g.phase = on ? 'pause' : 'play';
  $('ltPaused').hidden = !on; $('ltPause').setAttribute('aria-pressed', on);
  if (!on) ltSnap = true;
}
$('ltPause').addEventListener('click', () => { sfx.tap(); ltSetPause(true); });
$('ltResume').addEventListener('click', () => { sfx.tap(); ltSetPause(false); });
$('ltPQuit').addEventListener('click', () => { sfx.tap(); closeLt(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ltG && ltG.phase === 'play') ltSetPause(true); });
function openLt(){
  if (pulling || quiz || coachOn || !ltEl.hidden || !pinEl.hidden || !sumoEl.hidden || !nestEl.hidden) return;
  if (!specimens.some((s, i) => owned(i))){ sfx.wrong(); toast('先開箱收集一隻甲蟲，才能去燈誘！', 2600); return; }
  sfx.tap();
  if (cabOpen) setCab(false);
  if (exModal.classList.contains('on')) closeEx();
  ltEl.hidden = false; ltEl.setAttribute('aria-hidden', 'false');
  try { history.pushState({ skLt:1 }, ''); } catch (e){}
  requestAnimationFrame(() => ltEl.classList.add('on'));
  document.body.classList.add('sumo-on', 'lt-on');
  ltWallet();
  $('ltLoad').hidden = false; $('ltStart').disabled = true;
  Promise.all([night.decor(), ltLoadBeetles()]).then(() => {
    if (ltEl.hidden) return;
    $('ltLoad').hidden = true; $('ltStart').disabled = false;
    if (!ltBeetles){ toast('模型載入失敗，請檢查網路後再試一次', 2600); return; }
    ltWarm();
  });
  ltShowPick();
  setTimeout(() => $('ltStart').focus({ preventScroll:true }), 60);
}
function closeLt(fromPop){
  if (ltEl.hidden) return;
  if (!fromPop && history.state && history.state.skLt) try { history.back(); } catch (e){}
  ltClearBugs(); ltG = null;
  ltEl.classList.remove('on'); ltEl.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('sumo-on', 'lt-on');
  ltFreeBeetles();
  ltEl.hidden = true;
  $('ltPops').innerHTML = '';
  renderExBtn();
  resize();
}
const LT_KIND = { b:'甲蟲', g:'金色甲蟲', m:'飛蛾', h:'虎頭蜂', c:'小金龜', ci:'蟬', k:'螽斯' };
const ltShadowGeo = new THREE.PlaneGeometry(1, 1);
const ltShadowTex = radialTexture([[0, 'rgba(0,0,0,0.55)'], [0.6, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0)']]);
let ltBugs = [];
function ltClearBugs(){ ltBugs.forEach(b => { night.sc.remove(b.obj); if (b.sh){ night.sc.remove(b.sh); b.sh.material.dispose(); } }); ltBugs = []; if (ltNet) ltNet.visible = false; }
function ltSpawn(g){
  const S = night.S, el = g.el;
  let kind = 'b';
  const r = Math.random();
  const se = g.season, L = LT_LAMPS[g.lamp], pm = 0.28 * se.moth * L.moth / se.bug, ph = Math.min(0.14, 0.05 + el * 0.003) * L.h;
  if (g.gold < LT_MAXG && el > 6 && r < 0.035 * L.gold * g.wx.gold) kind = 'g';
  else if (r < pm) kind = 'm';
  else if (el > 7 && r < pm + ph) kind = 'h';
  else if (r > 0.86 && night.protos.c) kind = 'c';
  else if (r > 0.8 && r <= 0.86) kind = night.protos.ci && Math.random() < 0.5 * se.ci ? 'ci' : night.protos.k ? 'k' : 'b';
  let obj;
  if (kind === 'b' || kind === 'g'){
    const src = ltBeetles[Math.floor(Math.random() * ltBeetles.length)];
    obj = src.proto.clone(); obj.userData.i = src.i;
    if (kind === 'g') obj.traverse(o => { if (o.isMesh && !o.userData.wing) o.material = goldMat; });
  } else if (kind === 'm'){
    const p = Math.random() < 0.5 ? night.protos.m1 : night.protos.m2; if (!p) return;
    obj = p.clone();
  } else if (kind === 'c' || kind === 'ci' || kind === 'k'){ obj = night.protos[kind].clone(); obj.rotation.set(0, 0, 0); }
  else { if (!night.protos.h) return; obj = night.protos.h.clone(); }
  // 從畫面外飛進來，停在布上的隨機位置
  const land = new THREE.Vector3();
  // 不要跟別隻停太近
  for (let k = 0; k < 7; k++){ land.set(S.x0 + Math.random() * (S.x1 - S.x0), S.y0 + Math.random() * (S.y1 - S.y0), 0); if (!ltBugs.some(b => b.land.distanceTo(land) < 0.9)) break; }
  land.z = ltZ(land.x, land.y);
  const side = Math.random() < 0.5 ? -1 : 1;
  const from = new THREE.Vector3(side * (S.w * 0.9 + Math.random() * 2), S.y0 + Math.random() * (S.top || 5) * 1.1, S.z + 2 + Math.random() * 3);
  const ctrl = from.clone().lerp(land, 0.5).add(new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 1.5, 1.2));
  const head = Math.random() * Math.PI * 2;
  obj.position.copy(from); obj.rotation.z = head;
  night.sc.add(obj);
  // 影子：停在布上時投在布面
  const sh = new THREE.Mesh(ltShadowGeo, new THREE.MeshBasicMaterial({ map:ltShadowTex, transparent:true, depthWrite:false, opacity:0 }));
  const bb = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()); sh.scale.set(Math.max(bb.x, bb.y) * 0.95, Math.max(bb.x, bb.y) * 0.75, 1); sh.renderOrder = 1; night.sc.add(sh);
  const wl = obj.getObjectByName('wingL'), wr = obj.getObjectByName('wingR');
  const fast = Math.min(1, el / LT_TIME);
  ltBugs.push({ kind, obj, sh, wl, wr, st:'in', t:0, dur:1 + Math.random() * 0.6, from, ctrl, land, head, stay:(kind === 'h' ? 1.6 + Math.random() : kind === 'm' || kind === 'ci' || kind === 'k' ? 2.2 + Math.random() * 1.4 : 2.4 + Math.random() * 1.3) * (1 - fast * 0.3) * (kind === 'g' ? 0.75 : 1), spd:0.1 + Math.random() * 0.15, ph:Math.random() * 7 });
}
function ltWings(b, t, open){
  if (!b.wl) return;
  b.wo = (b.wo || 0) + ((open ? 1 : 0) - (b.wo || 0)) * Math.min(1, 0.016 * 14 + (open ? 0.1 : 0));
  const on = b.wo > 0.05; b.wl.visible = b.wr.visible = on; if (!on) return;
  const f = Math.sin(t * 46 + b.ph) * 0.9 * b.wo;   // 一秒拍好多下
  b.wl.rotation.x = -0.25 - f; b.wr.rotation.x = 0.25 + f; b.wl.scale.setScalar(b.wo); b.wr.scale.setScalar(b.wo);
}
function ltShadow(b){
  const sh = b.sh; if (!sh) return;
  const o = b.obj, S = night.S, L = night.lamp.position, zs = ltZ(o.position.x, o.position.y) - 0.02, dz = Math.max(0, o.position.z - zs);
  if (b.st === 'net' || dz > 3){ sh.material.opacity = 0; return; }
  // 燈在上方：影子往遠離燈的方向偏，離布越遠越淡、越散
  const ax = o.position.x - L.x, ay = o.position.y - L.y, al = Math.hypot(ax, ay) || 1;
  sh.position.set(o.position.x + ax / al * (0.05 + dz * 0.45), o.position.y + ay / al * (0.05 + dz * 0.45), zs);
  sh.material.opacity = Math.max(0, 1 - dz / 2.5) * 0.9 * (b.st === 'out' ? 1 - Math.min(1, b.t) : 1);
  const k = 1 + dz * 0.5; sh.scale.z = 1; sh.userData.k = k; sh.rotation.z = o.rotation.z;
}
function ltBugFrame(b, dt, t){
  const o = b.obj, S = night.S;
  ltWings(b, t, b.st === 'in' ? b.t < 0.97 : b.st === 'out' || b.st === 'flee');
  if (b.st === 'in'){
    b.t += dt / b.dur; const e = Math.min(1, b.t), u = 1 - e;
    o.position.set(u * u * b.from.x + 2 * u * e * b.ctrl.x + e * e * b.land.x, u * u * b.from.y + 2 * u * e * b.ctrl.y + e * e * b.land.y, u * u * b.from.z + 2 * u * e * b.ctrl.z + e * e * b.land.z);
    o.position.y += Math.sin(t * 9 + b.ph) * 0.06 * u;
    o.rotation.x = -0.6 * u; o.rotation.z = b.head + Math.sin(t * 5 + b.ph) * 0.3 * u;
    if (b.kind === 'm' || b.kind === 'h' || b.kind === 'ci' || b.kind === 'k') o.children[0].scale.x = 0.55 + Math.abs(Math.sin(t * 34 + b.ph)) * 0.45 * (u > 0.02 ? 1 : 0);
    if (e >= 1){ b.st = 'land'; b.t = 0; o.rotation.x = 0; if (o.children[0].scale.x < 1) o.children[0].scale.x = b.kind === 'm' ? 0.95 : 1; }
  } else if (b.st === 'land'){
    b.t += dt;
    if (b.kind !== 'm' && b.kind !== 'ci'){
      // 在布上慢慢爬，偶爾轉向
      if (Math.random() < dt * 0.6) b.head += (Math.random() - 0.5) * 1.6;
      const vx = Math.cos(b.head), vy = Math.sin(b.head);
      o.position.x = Math.max(S.x0, Math.min(S.x1, o.position.x + vx * b.spd * dt));
      o.position.y = Math.max(S.y0, Math.min(S.y1, o.position.y + vy * b.spd * dt));
      if (o.position.x <= S.x0 || o.position.x >= S.x1 || o.position.y <= S.y0 || o.position.y >= S.y1) b.head += Math.PI * 0.6;
      o.position.z += (ltZ(o.position.x, o.position.y) - o.position.z) * Math.min(1, dt * 6);
      o.rotation.z += wrapA2(b.head - o.rotation.z) * Math.min(1, dt * 4);
      if (b.kind === 'h') o.children[0].scale.x = 0.9 + Math.abs(Math.sin(t * 40)) * 0.1;
    } else o.rotation.z = b.head + Math.sin(t * 2 + b.ph) * 0.05;
    if (b.t > b.stay) ltFlyOff(b);
  } else if (b.st === 'flee'){
    b.t += dt;
    const j = Math.max(0, 1 - b.t / 0.45) * 0.05;
    o.position.set(b.fx.x + (Math.random() - 0.5) * j, b.fx.y + (Math.random() - 0.5) * j, b.fx.z + b.t * 0.25);
    o.rotation.z += Math.sin(t * 40) * 0.08;
    if (o.children[0] && (b.kind === 'm' || b.kind === 'h' || b.kind === 'ci' || b.kind === 'k')) o.children[0].scale.x = 0.55 + Math.abs(Math.sin(t * 50 + b.ph)) * 0.45;
    if (b.t > 0.45) ltFlyOff(b);
  } else if (b.st === 'out'){
    b.t += dt / 0.8; const e = Math.min(1, b.t);
    o.position.lerpVectors(b.from, b.land, e * e);
    o.rotation.x = -0.7 * e;
    if (o.children[0]) o.children[0].scale.x = b.kind === 'm' || b.kind === 'h' || b.kind === 'ci' || b.kind === 'k' ? 0.55 + Math.abs(Math.sin(t * 34 + b.ph)) * 0.45 : 1;
    if (e >= 1) b.dead = true;
  } else if (b.st === 'net'){
    // 被網子撈走：跟著網子縮小
    b.t += dt / 0.3; const e = Math.min(1, b.t);
    o.scale.setScalar(Math.max(0.01, 1 - e));
    o.position.z = b.land.z + e * 0.8;
    if (e >= 1) b.dead = true;
  }
}
const ltZ = (x, y) => (night.S.zAt ? night.S.zAt(x, y) : night.S.z) + 0.03;
// 17. 撈錯：先嚇一跳、在布上拍翅亂抖一下，才飛走
function ltFlee(b){ b.st = 'flee'; b.t = 0; b.fx = b.obj.position.clone(); }
// 16. 停在布上的蟲互相避開，不要疊在一起
function ltSep(dt){
  const L = ltBugs.filter(b => b.st === 'land');
  for (let a = 0; a < L.length; a++) for (let c = a + 1; c < L.length; c++){
    const p = L[a].obj.position, q = L[c].obj.position, dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy), mn = 0.75;
    if (d > 1e-4 && d < mn){
      const k = (mn - d) * Math.min(1, dt * 3) / d;
      if (L[a].kind !== 'm' && L[a].kind !== 'ci'){ p.x += dx * k; p.y += dy * k; L[a].head = Math.atan2(dy, dx); }
      if (L[c].kind !== 'm' && L[c].kind !== 'ci'){ q.x -= dx * k; q.y -= dy * k; L[c].head = Math.atan2(-dy, -dx); }
    }
  }
}
const wrapA2 = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
function ltFlyOff(b){
  const S = night.S;
  b.st = 'out'; b.t = 0;
  b.from = b.obj.position.clone();
  const side = b.obj.position.x < 0 ? -1 : 1;
  b.land = new THREE.Vector3(side * (S.w + 2), (S.top || 5) + 2 + Math.random() * 2, S.z + 3);
}
// 網子：從畫面右下角揮過去
let ltNet = null;
function ltNetObj(){
  if (ltNet) return ltNet;
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 28), new THREE.MeshStandardMaterial({ color:0x8a8f96, metalness:0.6, roughness:0.4 }));
  const bag = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 18, 1, true), new THREE.MeshStandardMaterial({ color:0xf2efe6, transparent:true, opacity:0.55, side:THREE.DoubleSide, roughness:1 }));
  bag.rotation.x = -Math.PI / 2; bag.position.z = 0.45;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 3.2, 8), new THREE.MeshStandardMaterial({ color:0x9a6a3a, roughness:0.8 }));
  pole.position.set(0.42 + 1.5, -0.2, 0.1); pole.rotation.z = Math.PI / 2 - 0.15;
  g.add(rim, bag, pole);
  g.visible = false; night.sc.add(g); ltNet = g; return g;
}
function ltSwing(target){
  const n = ltNetObj(), S = night.S;
  n.visible = true;
  n.userData = { t:0, from:new THREE.Vector3(S.x1 + 3, S.y0 - 1.5, S.z + 3.5), to:target.clone().setZ(S.z + 0.35) };
  n.position.copy(n.userData.from);
  nz(0, 0.18, 0.06, 'bandpass', 900, 1.2, 0.05);
}
function ltNetFrame(dt){
  const n = ltNet; if (!n || !n.visible) return;
  const u = n.userData; u.t += dt / 0.42;
  const e = u.t < 0.45 ? u.t / 0.45 : Math.max(0, 1 - (u.t - 0.6) / 0.4);
  const s = e * e * (3 - 2 * e);
  n.position.lerpVectors(u.from, u.to, s);
  n.rotation.set(0, 0, (1 - s) * -0.7);
  if (u.t >= 1) n.visible = false;
}
function ltPop(x, y, txt, cls){
  const d = document.createElement('i'); d.className = 'lt-pop' + (cls ? ' ' + cls : ''); d.textContent = txt;
  d.style.left = Math.round(x) + 'px'; d.style.top = Math.round(y) + 'px';
  $('ltPops').appendChild(d); setTimeout(() => d.remove(), 1100);
}
function ltStart(){
  if (!ltBeetles || !night.protos.m1){ ltLoadBeetles().then(() => { if (ltBeetles) ltStart(); }); return; }
  ltClearBugs();
  sfx.up();
  ltG = { el:0, n:0, gold:0, score:0, combo:0, maxC:0, moth:0, sting:0, spawnT:0.4, left:LT_TIME, by:{}, phase:'play', busy:0, chirp:0, lamp:ltLamp(), season:ltSeason(), wx:ltWeather(), bestI:-1 };
  night.setLamp(LT_LAMPS[ltG.lamp].col); night.setRain(ltG.wx.id === 'rain');
  $('ltPause').hidden = false;
  $('ltDockPick').hidden = true; $('ltEnd').hidden = true; $('ltHud').hidden = false;
  $('ltTitleSub').textContent = '採集中';
  ltHud(); ltSnap = true;
}
function ltHud(){
  const g = ltG; if (!g) return;
  $('ltN').textContent = '🪲 ' + g.n;
  $('ltCombo').textContent = g.combo >= 2 ? '連擊 ×' + g.combo : '';
}
function ltFrame(now, dt){
  ltT += dt;
  const g = ltG;
  if (g && g.phase === 'play'){
    g.el += dt;
    const left = Math.max(0, LT_TIME - g.el - g.sting * 3); g.left = left;
    const tx = Math.ceil(left) + '';
    if (g.lastT !== tx){ g.lastT = tx; $('ltTime').textContent = '⏱ ' + tx; $('ltTime').classList.toggle('low', left < 10); if (left < 6 && left > 0) sfx.tap(); }
    g.spawnT -= dt * (ltNight() ? 1.15 : 1) * g.wx.spawn * LT_LAMPS[g.lamp].spawn * g.season.bug;
    if (g.spawnT <= 0 && ltBugs.filter(b => b.st !== 'out').length < 9){ ltSpawn(g); g.spawnT = Math.max(0.42, 1.05 - g.el * 0.014) * (0.7 + Math.random() * 0.6); }
    g.busy = Math.max(0, g.busy - dt);
    g.chirp -= dt; if (g.chirp <= 0){ g.chirp = 0.9 + Math.random() * 1.6; for (let k = 0; k < 3; k++) tone(4300 + Math.random() * 200, k * 0.07, 0.04, 'sine', 0.006, 0.05); }
    if (left <= 0) ltFinish();
  }
  if (g && g.phase === 'pause'){ night.frame(0, ltInsetsC(ltSnap), ltSnap, ltT); ltSnap = false; renderMain(night.sc, night.cam); return; }
  ltBugs.forEach(b => { ltBugFrame(b, dt, ltT); ltShadow(b); });
  ltSep(dt);
  for (let k = ltBugs.length - 1; k >= 0; k--) if (ltBugs[k].dead){ const b = ltBugs[k]; night.sc.remove(b.obj); if (b.sh){ night.sc.remove(b.sh); b.sh.material.dispose(); } ltBugs.splice(k, 1); }
  ltNetFrame(dt);
  night.frame(dt, ltInsetsC(ltSnap), ltSnap, ltT);
  ltSnap = false;
  renderMain(night.sc, night.cam);
}
function ltDown(e){
  const g = ltG; if (!g || g.phase !== 'play' || g.busy > 0) return;
  const x = e.clientX, y = e.clientY;
  let best = null, bd = Math.max(34, Math.min(58, innerWidth * 0.07));
  ltBugs.forEach(b => {
    if (!(b.st === 'land' || (b.st === 'in' && b.t > 0.75))) return;
    const p = ltProject(b.obj.getWorldPosition(ltV));
    const d = Math.hypot(p.x - x, p.y - y) - (b.kind === 'g' ? 10 : 0);
    if (d < bd){ bd = d; best = b; }
  });
  g.busy = 0.3;
  if (!best){
    // 揮空：網子還是揮過去
    const r = $('ltTap').getBoundingClientRect(), ray = new THREE.Raycaster(), pt = new THREE.Vector3();
    ray.setFromCamera({ x:(x - r.left) / r.width * 2 - 1, y:-(y - r.top) / r.height * 2 + 1 }, night.cam);
    if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -night.S.z), pt)) ltSwing(pt);
    return;
  }
  ltSwing(best.obj.position);
  if (best.kind === 'c'){
    // 小金龜：也是甲蟲，分數少一點，連擊不斷
    best.st = 'net'; best.t = 0; best.land = best.obj.position.clone();
    g.combo++; g.maxC = Math.max(g.maxC, g.combo); g.chafer = (g.chafer || 0) + 1;
    const pts = Math.round(4 * (1 + Math.min(10, g.combo - 1) * 0.1)); g.score += pts;
    tone(1500, 0, 0.06, 'triangle', 0.03, 0.06); ltPop(x, y, '小金龜 +' + pts);
  } else if (best.kind === 'ci' || best.kind === 'k'){
    ltFlee(best); g.moth++;
    ltPop(x, y, (best.kind === 'ci' ? '是蟬…' : '是螽斯…') + (g.combo >= 2 ? '連擊中斷' : ''), 'bad');
    g.combo = 0; sfx.wrong();
  } else if (best.kind === 'b' || best.kind === 'g'){
    best.st = 'net'; best.t = 0; best.land = best.obj.position.clone();
    g.combo++; g.maxC = Math.max(g.maxC, g.combo); g.n++;
    const mult = 1 + Math.min(10, g.combo - 1) * 0.1, pts = Math.round((best.kind === 'g' ? 60 : 10) * mult);
    g.score += pts;
    const i = best.obj.userData.i; g.by[i] = (g.by[i] || 0) + 1;
    if (best.kind === 'g') g.bestG = i; if (g.bestI < 0 || RARITY[rarityOf(specimens[i])].stars > RARITY[rarityOf(specimens[g.bestI])].stars) g.bestI = i;
    if (best.kind === 'g'){ g.gold++; sfx.open('SR'); ltPop(x, y, '金色甲蟲！+' + pts, 'gold'); }
    else { tone(1200 + Math.min(10, g.combo) * 90, 0, 0.08, 'triangle', 0.035, 0.08); tone(1800 + Math.min(10, g.combo) * 120, 0.05, 0.1, 'sine', 0.025, 0.1); ltPop(x, y, '+' + pts + (g.combo >= 3 ? ' ×' + g.combo : '')); }
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (err){}
  } else if (best.kind === 'm'){
    ltFlee(best); g.moth++;
    if (g.combo >= 2) ltPop(x, y, '飛蛾！連擊中斷', 'bad'); else ltPop(x, y, '是飛蛾…', 'bad');
    g.combo = 0; sfx.wrong();
  } else {
    ltFlee(best); g.sting++; g.combo = 0;
    ltPop(x, y, '被螫了！-3 秒', 'bad');
    tone(180, 0, 0.25, 'sawtooth', 0.05, 0.05); nz(0, 0.2, 0.08, 'bandpass', 600, 4, 0.05);
    const f = $('ltFlash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    if (navigator.vibrate) try { navigator.vibrate([30, 40, 30]); } catch (err){}
  }
  ltHud();
}
function ltFinish(){
  const g = ltG; if (!g || g.phase !== 'play') return;
  g.phase = 'end';
  ltBugs.forEach(b => { if (b.st === 'land' || b.st === 'in' || b.st === 'flee') ltFlyOff(b); });
  $('ltPause').hidden = true; $('ltPaused').hidden = true;
  const st = ltState(), paid = st.n < LT_DAILY;
  const isNew = g.score > (st.best || 0), prev = st.best || 0;
  if (isNew) st.best = g.score;
  st.bestN = Math.max(st.bestN || 0, g.n); st.total = (st.total || 0) + 1; st.gold = (st.gold || 0) + g.gold; st.caught = (st.caught || 0) + g.n;
  if (paid) st.n++;
  const sp = paid ? Math.min(240, 15 + g.n * 5 + g.gold * 40 + Math.floor(g.maxC / 5) * 10) : 0, xp = paid ? 6 + g.n : 2;
  // 帶回卵：撈得越多機會越高，金色甲蟲幾乎一定有
  let eggTxt = '';
  if (paid && g.n >= 5 && save.breed.eggs.length < EGG_MAX && Math.random() < Math.min(0.9, 0.2 + g.n * 0.02 + g.gold * 0.35)){
    const ids = Object.keys(g.by).map(Number).filter(i => breedable(specimens[i]));
    const pool = ids.length ? ids : specimens.map((s, i) => i).filter(i => owned(i) && breedable(specimens[i]));
    if (pool.length){
      const spec = specimens[pool[Math.floor(Math.random() * pool.length)]];
      const egg = { code:spec.code, grade:g.gold || g.n >= 20 ? 'x' : g.n >= 12 ? 'g' : 'n' };
      if (g.gold && Math.random() < 0.2) egg.sh = Math.floor(Math.random() * 4);
      save.breed.eggs.push(egg);
      eggTxt = '帶回一顆' + EGG_GRADES[egg.grade].name + '「' + esc(spec.short || spec.name) + '」' + (egg.sh != null ? '（有異色血統！）' : '');
    }
  }
  persist();
  $('ltHud').hidden = true; $('ltEnd').hidden = false;
  $('ltTitleSub').textContent = '收工';
  const gr = g.score >= 300 ? 'S' : g.score >= 190 ? 'A' : g.score >= 100 ? 'B' : 'C';
  const names = Object.keys(g.by).map(i => esc(specimens[i].short || specimens[i].name) + ' ×' + g.by[i]).join('、');
  $('ltRes').innerHTML = '<i class="pn-stamp g' + gr + '">' + gr + '</i>'
    + '<b class="pn-nm">今晚的收穫</b>'
    + '<div class="pn-score"><b>' + g.score + '</b><span>分</span></div>'
    + '<div class="pn-rows"><span>甲蟲 <b>' + g.n + '</b></span>' + (g.gold ? '<span>金色 <b>' + g.gold + '</b></span>' : '') + '<span>最高連擊 <b>' + g.maxC + '</b></span>' + (g.chafer ? '<span>小金龜 <b>' + g.chafer + '</b></span>' : '') + (g.moth ? '<span>撈錯 <b>' + g.moth + '</b></span>' : '') + (g.sting ? '<span>被螫 <b>' + g.sting + '</b></span>' : '') + '</div>'
    + (g.bestI >= 0 ? '<div class="lt-best"><i class="ico" style="--i:url(assets/icons/icon-' + iconOf(specimens[g.bestI], g.bestI) + '.png)"></i><span>今晚最佳<b>' + (g.bestG != null ? '✦ 金色 ' : '') + esc(specimens[g.bestG != null ? g.bestG : g.bestI].name) + '</b><small>' + rarityOf(specimens[g.bestG != null ? g.bestG : g.bestI]) + '</small></span></div>' : '')
    + (names ? '<div class="pn-rows lt-names">' + names + '</div>' : '')
    + '<div class="lt-cond">' + g.wx.ico + ' ' + g.season.name + '・' + g.wx.name + '・' + LT_LAMPS[g.lamp].name + '</div>'
    + '<div class="pn-rec">' + (isNew ? (prev ? '★ 新紀錄！（原本 ' + prev + '）' : '★ 第一次燈誘') : '最高紀錄 ' + prev) + '</div>'
    + (eggTxt ? '<div class="pn-rw">' + eggTxt + '</div>' : '')
    + '<div class="pn-rw">' + (paid ? '+' + sp + ' 孢子 · +' + xp + ' 館長經驗' : '今天的獎勵拿完了 · +' + xp + ' 館長經驗') + '</div>';
  setTimeout(() => { if (gr === 'S') sfx.open('SR'); else if (gr === 'A') sfx.up(); else sfx.coin(); }, 120);
  if (sp) setTimeout(() => { addSpores(sp, $('ltRes')); ltWallet(); }, 500);
  addXp(xp);
  srSay('燈誘結束，撈到 ' + g.n + ' 隻甲蟲，' + g.score + ' 分');
  checkAch();
  renderExBtn();
  ltSnap = true;
}
function ltKey(e){
  if ((e.key === 'p' || e.key === 'P') && ltG && (ltG.phase === 'play' || ltG.phase === 'pause')){ e.preventDefault(); ltSetPause(ltG.phase === 'play'); return; }
  if (e.key === 'Escape'){ e.preventDefault(); $('ltQuit').click(); }
}
$('ltTap').addEventListener('pointerdown', ltDown);
$('ltQuit').addEventListener('click', () => {
  if (ltG && ltG.phase === 'play'){ if (!confirm('燈誘還沒結束，確定要離開嗎？')) return; }
  sfx.tap(); closeLt();
});
$('ltStart').addEventListener('click', () => { sfx.tap(); ltStart(); });
$('ltAgain').addEventListener('click', () => { sfx.tap(); ltStart(); });
$('ltBack').addEventListener('click', () => { sfx.tap(); closeLt(); });
$('ltShare').addEventListener('click', () => {
  sfx.tap(); const g = ltG; if (!g) return;
  shareText('我在素樞 SKELIO 夜間燈誘撈到 ' + g.n + ' 隻甲蟲' + (g.gold ? '（還有金色甲蟲！）' : '') + '，' + g.score + ' 分！', location.origin + location.pathname);
});
window.addEventListener('popstate', () => { if (!ltEl.hidden) closeLt(true); });
if (/[?&]ltdbg/.test(location.search)) window.__ltDbg = { night, g:() => ltG, bugs:() => ltBugs.map(b => ({ k:b.kind, st:b.st, p:ltProject(b.obj.getWorldPosition(new THREE.Vector3())), w:b.obj.position.toArray().map(x => +x.toFixed(2)), bb:new THREE.Box3().setFromObject(b.obj).getSize(new THREE.Vector3()).toArray().map(x => +x.toFixed(2)) })), beetles:() => !!ltBeetles };

/* ── 培育室：專門用來配對和做基因實驗的房間。桌上一個玻璃交配箱，選好的 ♂ 和 ♀ 在裡面面對面；
      配對成功後牠們靠近、冒出愛心，卵一顆顆埋進產卵木旁邊的木屑裡 ── */
const nestSc = (function(){
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(0x241a12);
  sc.fog = new THREE.Fog(0x241a12, 14, 30);
  sc.environment = scene.environment;
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
  const key = new THREE.DirectionalLight(0xffeedd, 0.85); key.position.set(-4, 8, 5); sc.add(key);
  const fill = new THREE.DirectionalLight(0xd8e4ff, 0.3); fill.position.set(5, 4, 3); sc.add(fill);
  sc.add(new THREE.HemisphereLight(0xfff2de, 0x3a2818, 0.5));
  const warm = new THREE.PointLight(0xffa860, 1.3, 9, 1.6); warm.position.set(2.3, 2.6, -0.4); sc.add(warm);   // 保溫燈
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 木桌、後面的牆和一塊溫暖的光暈
  const wood = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#6e4a2c'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 120; k++){ g.fillStyle = 'rgba(' + (34 + Math.random() * 40 | 0) + ',' + (20 + Math.random() * 18 | 0) + ',8,' + rnd(0.15, 0.4).toFixed(2) + ')'; g.fillRect(0, rnd(0, h), w, rnd(1, 5)); }
    for (let k = 0; k < 40; k++){ g.fillStyle = 'rgba(230,180,120,0.1)'; g.fillRect(0, rnd(0, h), w, rnd(1, 2)); }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(3, 2);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.MeshStandardMaterial({ map:wood, roughness:0.8 }));
  table.rotation.x = -Math.PI / 2; sc.add(table);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshStandardMaterial({ color:lin(0x4a3a2c), roughness:1 }));
  wall.position.set(0, 8, -4.2); sc.add(wall);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ map:radialTexture([[0, 'rgba(255,190,120,0.32)'], [1, 'rgba(255,190,120,0)']]), transparent:true, depthWrite:false }));
  halo.position.set(0.6, 2.4, -4.15); sc.add(halo);
  // 小小的繁殖箱：玻璃、木屑、苔蘚、樹皮窩、落葉床、水盤
  const W = 3.6, D = 2.3, H = 1.65, SUB = 0.42;
  const box = new THREE.Group(); sc.add(box);
  const soil = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#5b3c22'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 2600; k++){ g.fillStyle = Math.random() < 0.5 ? 'rgba(140,96,54,0.5)' : 'rgba(30,18,8,0.45)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 3)); }
  });
  const sub = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, SUB, D - 0.06), new THREE.MeshStandardMaterial({ map:soil, roughness:1 }));
  sub.position.y = SUB / 2; box.add(sub);
  const glass = new THREE.MeshStandardMaterial({ color:0xdcefff, transparent:true, opacity:0.08, roughness:0.05, metalness:0, depthWrite:false, side:THREE.DoubleSide });
  // 前面那片玻璃不畫：鏡頭從前面看進去，不會有反光擋住
  [[W, H, 0.02, 0, -D / 2], [0.02, H, D, W / 2, 0], [0.02, H, D, -W / 2, 0]].forEach(([a, b, c, x, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), glass); m.position.set(x, H / 2, z); m.renderOrder = 5; box.add(m); });
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)), new THREE.LineBasicMaterial({ color:0xeaf4ff, transparent:true, opacity:0.4 }));
  edges.position.y = H / 2; box.add(edges);
  { const rimM = new THREE.MeshStandardMaterial({ color:lin(0x5a4026), roughness:0.6 });
    [[W + 0.08, 0.06, 0.06, 0, D / 2], [W + 0.08, 0.06, 0.06, 0, -D / 2], [0.06, 0.06, D, W / 2, 0], [0.06, 0.06, D, -W / 2, 0]].forEach(([a, b, c, x, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), rimM); m.position.set(x, H, z); box.add(m); }); }
  // 卵：埋在落葉床前面的木屑表面（有 AI 模型就用模型）
  let eggProto = null;
  const eggGeo = new THREE.SphereGeometry(0.075, 14, 10); eggGeo.scale(1, 0.82, 1.2);
  const eggMat = new THREE.MeshStandardMaterial({ color:lin(0xf3ead2), roughness:0.45 });
  const eggs = [];
  function clearEggs(){ eggs.forEach(e => box.remove(e)); eggs.length = 0; }
  function addEgg(i){
    const e = eggProto ? eggProto.clone() : new THREE.Mesh(eggGeo, eggMat);
    e.position.set((i - 1.5) * 0.22 + rnd(-0.05, 0.05), SUB + 0.02, -0.4 + rnd(-0.06, 0.06));
    e.rotation.y = rnd(0, 6); e.scale.setScalar(0.01); e.userData.t = 0; box.add(e); eggs.push(e); return e;
  }
  // 培養皿（實驗室分頁）：箱子前面
  const dish = new THREE.Group(); dish.position.set(0, 0, 2.0); dish.visible = false; sc.add(dish);
  { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.14, 40, 1, true), new THREE.MeshStandardMaterial({ color:0xe8f4ff, transparent:true, opacity:0.35, side:THREE.DoubleSide, depthWrite:false }));
    m.position.y = 0.07; dish.add(m);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.02, 40), new THREE.MeshStandardMaterial({ color:0xf4fbff, transparent:true, opacity:0.5 })); b.position.y = 0.01; dish.add(b);
    const agar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.05, 40), new THREE.MeshStandardMaterial({ color:lin(0xe9dfae), roughness:0.3, transparent:true, opacity:0.85 })); agar.position.y = 0.04; dish.add(agar); }
  const bigEgg = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 20), new THREE.MeshStandardMaterial({ color:lin(0xf3ead2), roughness:0.35 }));
  bigEgg.scale.set(1, 0.8, 1.25); bigEgg.position.y = 0.28; dish.add(bigEgg);
  const glowTex = radialTexture([[0, 'rgba(160,255,200,0.7)'], [1, 'rgba(160,255,200,0)']]);
  const eggGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }));
  eggGlow.scale.set(1.5, 1.5, 1); eggGlow.position.y = 0.3; dish.add(eggGlow);
  let bigEggM = null, dishE = null; const bigEggMats = [];
  function setDishEgg(e){
    dish.visible = !!e; dishE = e; if (!e) return;
    bigEgg.material.color.copy(lin(0xf3ead2)); if (e.sh != null) bigEgg.material.color.lerp(lin(SHINY_TINTS[e.sh][1]), 0.45);
    bigEggMats.forEach(m => { m.color.setRGB(1, 1, 1); if (e.sh != null) m.color.lerp(lin(SHINY_TINTS[e.sh][1]), 0.5); });
    eggGlow.visible = !!e.seq;
  }
  // 愛心
  const heartTex = canvasTex(128, 128, (g) => { g.fillStyle = '#ff6f8f'; g.font = '100px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♥', 64, 70); });
  const hearts = [];
  function addHeart(x){
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:heartTex, transparent:true, depthWrite:false }));
    s.scale.setScalar(0.26); s.position.set(x + rnd(-0.2, 0.2), SUB + 0.45, 0.35 + rnd(-0.1, 0.1)); s.userData = { t:0, vx:rnd(-0.12, 0.12) };
    box.add(s); hearts.push(s);
  }
  // 道具（AI 模型）
  let decorP = null;
  function decor(){
    if (decorP) return decorP;
    decorP = Promise.all([
      propAt(box, 'ns_moss', 0.85, -1.3, SUB - 0.03, -0.72, 0.3),
      propAt(box, 'ns_bark', 0.85, 1.3, SUB - 0.04, -0.75, -0.25),
      propAt(box, 'ns_leafbed', 0.8, 0, SUB - 0.03, -0.85, 0),
      propAt(box, 'ns_dish', 0.36, 1.45, SUB - 0.02, 0.78, 0),
      propAt(box, 'jelly', 0.26, -1.5, SUB - 0.02, 0.78, 0.4),
      propAt(sc, 'ns_heater', 0.95, 2.35, 0, -1.45, -0.6),
      propAt(sc, 'potplant', 1.1, -2.9, 0, -1.2, 0.3),
      propAt(sc, 'g_books', 1.1, -2.7, 0, -1.6, 0.25),
      loadProp('ns_egg').then(o => {
        eggProto = fitProp(o, 0, 0, 0.15);
        // 培養皿上的大顆卵也換成 AI 模型（材質複製一份，才能幫異色卵上色）
        const big = fitProp(o.clone(), 0, 0.05, 0.5); big.traverse(m => { if (m.isMesh){ m.material = m.material.clone(); bigEggMats.push(m.material); } });
        big.rotation.z = Math.PI / 2; big.position.y = 0.3; dish.add(big); bigEggM = big; bigEgg.visible = false; if (dishE) setDishEgg(dishE);
      }).catch(() => {})
    ]).catch(() => {});
    return decorP;
  }
  // ♀ 的模型：用各品種真正母蟲的照片（iNaturalist、倫敦自然史博物館，CC 授權）交給 Tripo AI 做成 3D。
  // 找不到可靠母蟲照片的品種（巴拉望、蘇門答臘巨扁、兔子、傑森暴龍、巨人柱）用 Tripo 依母蟲外形特徵的文字描述生成；
  // 吉丁蟲公母外觀幾乎一樣（母的比較大），沿用原本的模型
  const FEM = { '1000':'1000', '1601':'1601', JBF:'JBF', HXM:'HXM', '0800':'0800', '1500':'1500', REX:'REX', SAG:'SAG', BNY:'BNY', LLC:'LLC', '1200':'1200', '1100':'1100', RBB:'RBB', RGR:'RGR', TLS:'TLS' };
  const FEM_CREDIT = {"1000": "commoncarp · CC BY-NC", "1601": "", "JBF": "", "HXM": "John P · CC BY-NC", "0800": "Bill Crins · CC BY-NC", "1500": "", "REX": "", "SAG": "", "BNY": "Joss Carr · CC BY", "LLC": "riana60 · CC BY-NC", "1200": "The Trustees of the Natural History Museum, London · CC BY", "1100": "Kym Dragonfly · CC BY-NC", "RBB": "Kai Squires · CC BY", "RGR": "Carol Deane · CC BY-NC", "TLS": "助手君 · CC BY-NC"};
  const FEM_RY = {};   // 各模型的頭朝向（弧度，讓頭轉到 +X）
  const FEM_MAT = { '1200':{ c:1, m:0.2, r:0.38 }, '1100':{ c:0.85, m:0.5, r:0.32 }, HXM:{ c:1, m:0.35, r:0.28 }, '0800':{ c:1, m:0.15, r:0.6 }, '1500':{ c:1, m:0.25, r:0.32 }, REX:{ c:1, m:0.3, r:0.32 }, SAG:{ c:1, m:0.3, r:0.34 }, '1601':{ c:1, m:0.35, r:0.3 }, JBF:{ c:1, m:0.3, r:0.36 }, RBB:{ c:1, m:0.55, r:0.3 }, RGR:{ c:0.95, m:0.5, r:0.32 }, TLS:{ c:0.62, m:0.35, r:0.3 } };   // 照片上的金屬光澤被拍成淡色：調暗、加金屬感
  // 手機（或已經降畫質）用 512 貼圖的版本：檔案小一半、顯示記憶體少四分之三
  const FEM_SMALL = lowPerf || window.matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
  function loadFemale(code){
    return new Promise((res, rej) => gltfLoader.load('assets/females/f_' + FEM[code] + (FEM_SMALL ? '.s' : '') + '.glb?v=8', g => {
      const o = g.scene, b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      o.position.set(-c.x, -b.min.y, -c.z);
      o.traverse(m => { if (m.isMesh){ m.material.roughness = 0.72; m.material.envMapIntensity = 0.6; const k = FEM_MAT[FEM[code]]; if (k){ m.material.color.multiplyScalar(k.c); m.material.metalness = k.m; m.material.roughness = k.r; m.material.envMapIntensity = 1; } } });
      const w = new THREE.Group(); w.add(o); w.rotation.y = FEM_RY[code] || 0;
      const outer = new THREE.Group(); outer.add(w);
      outer.userData.dims = { x:sz.x, y:sz.y, z:sz.z };   // 轉過之後，長軸由下面判斷
      outer.userData.fem = 1;
      res(outer);
    }, undefined, rej));
  }
  // 兩隻甲蟲：♂ 在左、♀ 在右，面對面
  const slots = { m:{ x:-0.82, dir:0, holder:null, model:null, key:'', tok:0, L:1 }, f:{ x:0.82, dir:Math.PI, holder:null, model:null, key:'', tok:0, L:1 } };
  function clearSlot(sx){
    const s = slots[sx]; s.tok++; s.key = '';
    if (s.holder){ box.remove(s.holder); dispose(s.model); s.holder = s.model = s.rig = null; }
  }
  function setSlot(sx, r, L){
    const s = slots[sx], key = r ? save.breed.raised.indexOf(r) + '|' + r.code + '|' + (r.sh != null ? r.sh : '') : '';
    if (key === s.key){ s.L = L; return Promise.resolve(); }
    clearSlot(sx); s.key = key; s.L = L;
    if (!r) return Promise.resolve();
    const spec = specByCode(r.code); if (!spec) return Promise.resolve();
    const tok = s.tok;
    const load = sx === 'f' && FEM[r.code] ? loadFemale(r.code).catch(() => loadModel(spec).then(e => e.group)) : loadModel(spec).then(e => e.group);
    return load.then(g => {
      if (tok !== s.tok){ dispose(g); return; }
      const d = g.userData.dims;
      applyGenes(g, genome(r), null);
      // 14. 沒有專屬母蟲模型的種類（例如吉丁蟲公母長得很像）：母蟲顏色稍微偏一點、比較霧，看得出是另一隻
      if (sx === 'f' && !g.userData.fem) g.traverse(o => { if (!o.isMesh || !o.material) return; o.material = [].concat(o.material).map(m => { if (!m.color) return m; const c = m.clone(); c.color.offsetHSL(0.035, -0.08, -0.03); if (c.roughness != null) c.roughness = Math.min(1, c.roughness * 1.15 + 0.05); return c; }); if (o.material.length === 1) o.material = o.material[0]; });
      if (r.sh != null) setShiny(g, SHINY_TINTS[r.sh][1]);
      if (!g.userData.fem) g.rotation.y = d.x >= d.z ? 0 : Math.PI / 2;   // 頭朝 +X
      g.scale.multiplyScalar(1 / Math.max(d.x, d.z));
      // 自動加骨架：走路時腳會一步一步划、觸角會晃（跟展示缸同一套）
      let rig = null;
      if (!window.__noRig){ rig = rigBeetle(g); if (rig){ const f = rig.fwd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); if (f.x < 0) g.rotation.y += Math.PI; } }
      const h = new THREE.Group(); h.add(g); h.rotation.y = s.dir; h.position.set(s.x, SUB, 0.25);
      h.userData = { ph:Math.random() * 6, x:s.x, z:0.25, a:s.dir, tx:s.x, tz:0.25, wait:rnd(0.6, 2.5), sp:rnd(0.16, 0.24) };
      box.add(h); s.holder = h; s.model = g; s.rig = rig;
    }).catch(() => {});
  }
  // 配對後卵直接冒出來（不演交配動作）
  function layEggs(n){ clearEggs(); for (let i = 0; i < n; i++) setTimeout(() => { addEgg(i); tone(900 + i * 120, 0, 0.08, 'sine', 0.03, 0.05); }, 200 + i * 260); }
  function stopAnim(){ hearts.forEach(h => { box.remove(h); h.material.dispose(); }); hearts.length = 0; }
  // 箱子裡能走的範圍（避開後面的苔蘚、樹皮、落葉床和前面的果凍、餵食盤）
  const WX = W / 2 - 0.3, WZ0 = -0.42, WZ1 = 0.62;
  // 視角：拖曳 3D 畫面可以左右轉、上下看
  const view = { yaw:0, el:0.36, ty:0, te:0.36, drag:false };
  let camD = 8;
  function frame(dt, insets, snap, t){
    const w = vpW, h = vpH;   // 快取的視窗大小（每幀讀 innerWidth 會強制重排版面）
    cam.aspect = w / h;
    const avH = Math.max(140, h - insets.top - insets.bottom), avW = Math.max(160, w - insets.right);
    const tn = Math.tan(cam.fov * Math.PI / 360);
    const showDish = dish.visible, hw = W * 0.52, hh = showDish ? 1.9 : 1.1;
    const need = Math.max(hh / tn * (h / avH), hw / (tn * cam.aspect) * (w / avW));
    camD = snap ? need : camD + (need - camD) * Math.min(1, dt * 4);
    const kk = snap ? 1 : Math.min(1, dt * 7);
    if (!view.drag){ const k2 = Math.min(1, dt * 0.5); view.ty += (0 - view.ty) * k2; view.te += (0.36 - view.te) * k2; }   // 放開後慢慢回到正面
    view.yaw += (view.ty - view.yaw) * kk; view.el += (view.te - view.el) * kk;
    const cz = showDish ? 0.8 : 0, ly = showDish ? H * 0.25 : SUB + 0.35, yaw = view.yaw + Math.sin(t * 0.15) * 0.03;
    cam.position.set(Math.sin(yaw) * Math.cos(view.el) * camD, ly + Math.sin(view.el) * camD, cz + Math.cos(yaw) * Math.cos(view.el) * camD);
    cam.lookAt(0, ly, cz);
    cam.setViewOffset(w, h, insets.right / 2, (insets.bottom - insets.top) / 2, w, h);
    cam.updateProjectionMatrix();
    warm.intensity = 1.25 + Math.sin(t * 1.3) * 0.05;
    // 兩隻在箱子裡自己走來走去：挑一個點慢慢爬過去，停一下（觸角晃晃）再找下一個點
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    ['m', 'f'].forEach((sx, n) => {
      const s = slots[sx], hd = s.holder; if (!hd) return;
      const L = s.L, u = hd.userData, half = L / 2;
      hd.scale.setScalar(L);
      const x0 = -WX + half * 0.9, x1 = WX - half * 0.9, z0 = WZ0 + half * 0.75, z1 = Math.max(z0, WZ1 - half * 0.5);   // 轉向後面時大顎不會戳進苔蘚、樹皮
      const dx = u.tx - u.x, dz = u.tz - u.z, dist = Math.hypot(dx, dz);
      if (dist > 0.04){
        const want = Math.atan2(-dz, dx), da = ((want - u.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const turn = Math.max(-dt * 1.5, Math.min(dt * 1.5, da)); u.a += turn;
        const go = Math.abs(da) < 0.9, sp = u.sp * L * (reduce ? 0.5 : 1);
        if (go){ u.x += Math.cos(u.a) * sp * dt; u.z -= Math.sin(u.a) * sp * dt; }
        if (s.rig){ s.rig.drive(dt, t, { v:go ? sp / L : 0, w:turn / Math.max(dt, 1e-3) }); s.model.rotation.z = s.rig.roll; }
        else s.model.position.y = Math.abs(Math.sin(t * 9 + n)) * 0.004;
      } else {
        // 10. 停下來時：觸角慢慢張合、抬高；碰到對方時轉過去用觸角互相碰一碰（不做交配動作）
        // 11. 母蟲停著時觸角也會動：偶爾抖一抖、左右探
        const os = slots[sx === 'm' ? 'f' : 'm'], oh = os.holder;
        const ip = { idle:true, antYaw:0.2 + Math.sin(t * 0.6 + u.ph) * 0.18, antLift:Math.max(0, Math.sin(t * 0.41 + u.ph)) * 0.3 };
        if (sx === 'f'){ ip.antYaw += Math.sin(t * 1.1 + u.ph * 2) * 0.12; if (Math.sin(t * 0.83 + u.ph) > 0.9) ip.antTrem = 0.7; }
        if (u.touch > 0 && oh){
          u.touch -= dt;
          const ou = oh.userData, want = Math.atan2(-(ou.z - u.z), ou.x - u.x), da = ((want - u.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          u.a += Math.max(-dt * 1.2, Math.min(dt * 1.2, da));
          ip.antSweep = 0.7; ip.antLift = 0.45; ip.antYaw = 0.5;
        }
        if (s.rig) s.rig.drive(dt, t, ip); else s.model.position.y = 0;
        if (u.meet && dist <= 0.04){ u.meet = 0; u.touch = rnd(1.8, 3); u.wait = u.touch + rnd(0.5, 1.5); if (oh){ oh.userData.touch = Math.max(oh.userData.touch || 0, u.touch * 0.8); oh.userData.wait = Math.max(oh.userData.wait, u.touch); } }
        if ((u.wait -= dt) <= 0){
          u.wait = rnd(1.5, 5);
          // 三成機率走去對方旁邊，到了就互碰觸角
          if (oh && !reduce && Math.random() < 0.3){ const ou = oh.userData, ang = rnd(0, Math.PI * 2), r0 = (half + os.L / 2) * 0.95; u.tx = Math.max(x0, Math.min(x1, ou.x + Math.cos(ang) * r0)); u.tz = Math.max(z0, Math.min(z1, ou.z + Math.sin(ang) * r0)); u.meet = 1; }
          else { u.tx = rnd(x0, x1); u.tz = rnd(z0, z1); u.meet = 0; }
        }
      }
      // 不要互相穿過去
      const o = slots[sx === 'm' ? 'f' : 'm'].holder;
      if (o){ const ou = o.userData, ex = u.x - ou.x, ez = u.z - ou.z, d2 = Math.hypot(ex, ez), mn = (half + slots[sx === 'm' ? 'f' : 'm'].L / 2) * 0.75;
        if (d2 > 1e-4 && d2 < mn){ u.x += ex / d2 * (mn - d2) * 0.5; u.z += ez / d2 * (mn - d2) * 0.5; if (!u.meet && !(u.touch > 0) && (!u.dodge || t - u.dodge > 1.5)){ u.dodge = t; u.tx = u.x + ex / d2 * rnd(0.5, 1.0); u.tz = rnd(z0, z1); u.wait = rnd(0.5, 2); } } }   // 撞到就轉身往另一邊走
      u.x = Math.max(x0, Math.min(x1, u.x)); u.z = Math.max(z0, Math.min(z1, u.z));
      hd.position.set(u.x, SUB, u.z); hd.rotation.y = u.a;
    });
    for (let k = hearts.length - 1; k >= 0; k--){
      const s = hearts[k], u = s.userData; u.t += dt;
      s.position.y += dt * 0.5; s.position.x += u.vx * dt; s.material.opacity = Math.max(0, 1 - u.t / 1.4);
      if (u.t > 1.4){ box.remove(s); s.material.dispose(); hearts.splice(k, 1); }
    }
    eggs.forEach(e => { const u = e.userData; if (u.t < 1){ u.t = Math.min(1, u.t + dt / 0.35); const s = u.t < 0.7 ? u.t / 0.7 * 1.25 : 1.25 - (u.t - 0.7) / 0.3 * 0.25; e.scale.setScalar(Math.max(0.01, s)); } });
    if (dish.visible){ bigEgg.rotation.y += dt * 0.5; if (bigEggM) bigEggM.rotation.y += dt * 0.5; eggGlow.material.opacity = 0.55 + Math.sin(t * 3) * 0.2; }
  }
  return { sc, cam, decor, frame, setSlot, clearSlot, layEggs, stopAnim, setDishEgg, clearEggs, view, FEM, FEM_RY, FEM_CREDIT, slots, busy:false };
})();

const nestEl = $('nest');
let nestTab = 'pair', nestFrom = '', nestT = 0, nestSnap = true;
function nestInsets(){
  const top = $('nsTopBar').getBoundingClientRect().bottom + 4, d = $('nsDock').getBoundingClientRect();
  const side = (innerWidth >= 900 && innerWidth > innerHeight * 1.15) || (innerWidth > innerHeight && innerHeight <= 560);
  return side ? { top, bottom:4, right:innerWidth - d.left + 8 } : { top, bottom:innerHeight - d.top + 4, right:0 };
}
function nestWallet(){ $('nsWallet').innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-33.png)"></i>' + save.spores; }
// 3D：配對頁顯示選好的兩隻；實驗室顯示培養皿上的卵
function nestSync(){
  if (nestTab === 'pair' && !nestSc.busy){
    pairPick();
    const R = save.breed.raised, m = R[pairM], f = R[pairF];
    const big = Math.max(m ? m.mm : 0, f ? f.mm : 0) || 1, L = r => 1.0 * Math.max(0.42, r.mm / big);   // 小一點，箱子裡才有空間走動
    nestSc.setSlot('m', m || null, m ? L(m) : 1); nestSc.setSlot('f', f || null, f ? L(f) : 1);
  }
  if (nestTab !== 'pair'){ nestSc.stopAnim(); nestSc.clearSlot('m'); nestSc.clearSlot('f'); }
  nestSc.setDishEgg(nestTab === 'lab' ? save.breed.eggs[labEgg] || null : null);
  nestSnap = true;
}
// 6. 卵的父母：配對產下的卵記得爸媽多大
const eggPar = e => e.par && e.par.length === 2 ? ' · ♂' + Math.round(e.par[0]) + '×♀' + Math.round(e.par[1]) : '';
// 9. 照顧紀錄時間軸（最新的在上面）
function logHtml(b){
  const L = (b.log || []).slice(-12).reverse();
  if (!L.length) return '';
  const when = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const txt = e => e.k[0] === 's' ? '進入「' + (STAGES[+e.k.slice(1)] || {}).name + '」' : e.k[0] === 'f' ? '換上' + ((FOODS[e.k.slice(1)] || {}).name || '食材') : e.k === 't' ? '調整溫度' : e.k === 'd' ? '掀開蛹室看了一眼' : e.k === 'p' ? '放進飼育瓶' : '';
  return '<details class="bx-log"><summary>照顧紀錄（' + (b.log.length) + '）</summary><ol>' + L.map(e => '<li class="k-' + e.k[0] + '"><time>' + when(e.t) + '</time>' + txt(e) + '</li>').join('') + '</ol></details>';
}
function nestLabHtml(){
  const E = save.breed.eggs;
  let h = '<div class="pr-intro"><b>基因實驗室</b><span>挑一顆卵放上培養皿：定序看出隱性基因、誘變照射改變數值，或把基因庫裡的等位基因剪接進去。</span></div>';
  if (!E.length) return h + '<div class="fact">卵盒裡沒有卵。配對產卵、開箱或到飼育室領養，都可以拿到卵。</div>';
  if (!E[labEgg]) labEgg = -1;
  h += labEgg >= 0 ? labHtml() : '<div class="gene-lab pick">🔬 點下面一顆卵放上培養皿</div>';
  h += '<div class="eggs ns-eggs">' + E.map((e, n) => { const s = specByCode(e.code);
    return '<button type="button" data-egg="' + n + '" class="' + (n === labEgg ? 'on' : '') + '" aria-pressed="' + (n === labEgg) + '"><span class="egg-dot ' + e.grade + (e.stage === 'larva' ? ' larva' : '') + '"></span>' + esc(s ? s.name : e.code)
      + (e.gen > 1 ? ' <em class="egg-gen">F' + e.gen + '</em>' : '') + (e.sh != null ? ' <em class="egg-sh">✦</em>' : '') + (e.seq ? ' <em class="egg-dna">DNA</em>' : '') + '<small>' + EGG_GRADES[e.grade].name + eggPar(e) + '</small></button>'; }).join('') + '</div>';
  return h;
}
function renderNest(){
  if (nestEl.hidden) return;
  const tabs = [['pair', '💞 配對', pairsReady() ? pairCount() + ' 組可配' : ''], ['lab', '🔬 實驗室', save.breed.eggs.length ? '卵 ' + save.breed.eggs.length : ''], ['dex', '🧬 圖鑑', GENE_DEX.filter(d => geneBank().dex[d[0]]).length + '/' + GENE_DEX.length]];
  $('nsTabs').innerHTML = tabs.map(([k, t, s]) => '<button type="button" role="tab" data-ntab="' + k + '" class="' + (k === nestTab ? 'on' : '') + '" aria-selected="' + (k === nestTab) + '">' + t + (s ? '<small>' + s + '</small>' : '') + '</button>').join('');
  const body = $('nsBody'), st = body.scrollTop;
  const fc = nestTab === 'pair' && nestSc.FEM[pairCode] ? '<div class="m-sub ns-credit">' + (nestSc.FEM_CREDIT[nestSc.FEM[pairCode]] ? '♀ 模型依真實母蟲照片製作（' + esc(nestSc.FEM_CREDIT[nestSc.FEM[pairCode]]) + '）' : '♀ 模型依這個種類母蟲的外形特徵製作（找不到可用的母蟲照片）') + '</div>' : '';
  body.innerHTML = nestTab === 'pair' ? pairHtml().replace('到卡冊點牠的卡「定序基因」', '到飼育室的卡冊點牠的卡「定序基因」') + fc
    : nestTab === 'lab' ? nestLabHtml() : geneDexHtml().replace('<details class="gene-dex">', '<details class="gene-dex" open>');
  body.scrollTop = st;
  $('nsTitleSub').textContent = { pair:'交配箱', lab:'培養皿', dex:'基因圖鑑' }[nestTab];
  nestWallet();
  nestSync();
}
function openNest(from, tab){
  if (pulling || quiz || coachOn || !nestEl.hidden || !pinEl.hidden || !sumoEl.hidden || !ltEl.hidden) return;
  sfx.tap();
  nestFrom = from || '';
  if (from === 'room' || breedModal.classList.contains('on') || roomOn()) closeBreed();
  if (cabOpen) setCab(false);
  if (tab) nestTab = tab;
  nestEl.hidden = false; nestEl.setAttribute('aria-hidden', 'false'); nestFold(false);
  try { history.pushState({ skNest:1 }, ''); } catch (e){}
  requestAnimationFrame(() => nestEl.classList.add('on'));
  document.body.classList.add('sumo-on', 'nest-on');
  $('nsLoad').hidden = false;
  nestSc.decor().then(() => { $('nsLoad').hidden = true; });
  nestSnap = true;
  renderNest();
}
function closeNest(fromPop){
  if (nestEl.hidden) return;
  if (!fromPop && history.state && history.state.skNest) try { history.back(); } catch (e){}
  nestEl.classList.remove('on'); nestEl.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('sumo-on', 'nest-on');
  nestSc.clearSlot('m'); nestSc.clearSlot('f'); nestSc.clearEggs(); nestSc.setDishEgg(null);
  nestEl.hidden = true;
  renderBreedBadge();
  resize();
  if (nestFrom === 'room' && !fromPop) setTimeout(openBreed, 30);
}
const ltInsetsC = insetMemo(ltInsets), nestInsetsC = insetMemo(nestInsets);
function nestFrame(now, dt){
  nestT += dt;
  nestSc.frame(dt, nestInsetsC(nestSnap), nestSnap, nestT);
  nestSnap = false;
  renderMain(nestSc.sc, nestSc.cam);
}
function nestFold(mini){
  const d = $('nsDock'), b = $('nsFold'); d.classList.toggle('ns-folded', mini);
  b.textContent = mini ? '展開 ▴' : '收起 ▾'; b.setAttribute('aria-expanded', String(!mini));
}
$('nsFold').addEventListener('click', () => { sfx.tap(); nestFold(!$('nsDock').classList.contains('ns-folded')); });
$('nsTabs').addEventListener('click', e => {
  const t = e.target.closest('[data-ntab]'); if (!t) return;
  if ($('nsDock').classList.contains('ns-folded')){ nestFold(false); if (t.dataset.ntab === nestTab){ sfx.tap(); return; } }
  if (t.dataset.ntab === nestTab) return;
  sfx.tap(); nestTab = t.dataset.ntab; $('nsBody').scrollTop = 0; renderNest();
});
$('nsBody').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const R = save.breed.raised;
  if (t.dataset.pkind){ if (pairCode !== t.dataset.pkind){ pairCode = t.dataset.pkind; pairM = pairF = -1; } sfx.tap(); renderNest(); }
  else if (t.dataset.pmate != null){ const n = +t.dataset.pmate, r = R[n]; if (!r) return; if (sexOf(r) === 'm') pairM = n; else pairF = n; sfx.tap(); renderNest(); }
  else if (t.dataset.dopair){
    const m = R[pairM], f = R[pairF]; if (!m || !f) return;
    const n0 = save.breed.eggs.length;
    pairBreed(m, f);
    nestSc.layEggs(save.breed.eggs.length - n0);
  }
  else if (t.dataset.ntabgo){ sfx.tap(); nestTab = t.dataset.ntabgo; $('nsBody').scrollTop = 0; renderNest(); }
  else if (t.dataset.goroom){ sfx.tap(); nestFrom = 'room'; closeNest(); }
  else if (t.dataset.egg != null){ labEgg = +t.dataset.egg; sfx.tap(); renderNest(); }
  else if (t.dataset.labx){ labEgg = -1; sfx.tap(); renderNest(); }
  else if (t.dataset.lab){ labAct(t.dataset.lab); }
  else if (t.dataset.spl){ labAct('spl', t.dataset.spl); }
});
// 拖曳 3D 畫面：左右轉、上下看；放開後慢慢回正
let nsOrb = null;
$('nsTap').addEventListener('pointerdown', e => { const v = nestSc.view; v.drag = true; nsOrb = { x:e.clientX, y:e.clientY, yaw:v.ty, el:v.te }; try { $('nsTap').setPointerCapture(e.pointerId); } catch (err){} });
$('nsTap').addEventListener('pointermove', e => { if (!nsOrb) return; const v = nestSc.view; v.ty = Math.max(-0.65, Math.min(0.65, nsOrb.yaw - (e.clientX - nsOrb.x) * 0.008)); v.te = Math.max(0.12, Math.min(1.1, nsOrb.el + (e.clientY - nsOrb.y) * 0.006)); });
['pointerup', 'pointercancel'].forEach(k => $('nsTap').addEventListener(k, () => { nsOrb = null; nestSc.view.drag = false; }));
$('nsQuit').addEventListener('click', () => { if (nestSc.busy) return; sfx.tap(); closeNest(); });
function nestKey(e){ if (e.key === 'Escape'){ e.preventDefault(); $('nsQuit').click(); } }
window.addEventListener('popstate', () => { if (!nestEl.hidden) closeNest(true); });
if (/[?&]nestdbg/.test(location.search)) window.__nest = { sc:nestSc, open:openNest, tab:() => nestTab };

/* ── 成就 ── */
const ACH = [
  { id:'first',   icon:'19', name:'第一次開箱',   desc:'完成第一次開箱',            reward:100,  test:() => save.pulls >= 1 },
  { id:'dex3',    icon:'14', name:'小小收藏家',   desc:'收集 3 種標本',             reward:150,  test:() => ownedCount() >= 3 },
  { id:'dex6',    icon:'13', name:'標本櫃半滿',   desc:'收集 ' + Math.ceil(N / 2) + ' 種標本',             reward:300,  test:() => ownedCount() >= Math.ceil(N / 2) },
  { id:'dexAll',  icon:'57', name:'圖鑑完成',     desc:'收集全部 ' + N + ' 種標本', reward:1000, test:() => ownedCount() === N },
  { id:'ssr',     icon:'36', name:'閃耀時刻',     desc:'抽到一隻 SSR 標本',         reward:200,  test:() => save.ssr >= 1 },
  { id:'max',     icon:'43', name:'完全體',       desc:'把任一標本升到 Lv.MAX',     reward:300,  test:() => specimens.some((s, i) => level(i) >= MAX_LV) },
  { id:'quiz10',  icon:'28', name:'剪影達人',     desc:'猜剪影答對 10 次',          reward:200,  test:() => save.quizRight >= 10 },
  { id:'streak3', icon:'44', name:'每天來報到',   desc:'連續簽到 3 天',             reward:200,  test:() => save.streak >= 3 },
  { id:'pull30',  icon:'33', name:'開箱狂熱',     desc:'累計開箱 30 次',            reward:300,  test:() => save.pulls >= 30 },
  { id:'shroom20', icon:'17', name:'採菇人',      desc:'採 20 朵孢子菇',            reward:200,  test:() => save.shrooms >= 20 },
  { id:'perfect10', icon:'52', name:'羽化大師',    desc:'完美羽化 10 次',            reward:200,  test:() => save.perfects >= 10 },
  { id:'shiny1',  icon:'48', name:'異色獵人',     desc:'得到第一隻異色個體',        reward:150,  test:() => Object.keys(save.shiny).length >= 1 },
  { id:'breed1',  icon:'54', name:'小小飼育員',   desc:'第一次把卵養到成蟲出土',    reward:200,  test:() => save.breed.count >= 1 },
  { id:'breedBig', icon:'44', name:'大型個體',    desc:'養出達到該種 90% 最大體型的個體', reward:300, test:() => save.breed.raised.some(r => r.pct >= 0.9) },
  { id:'shiny4',  icon:'39', name:'七彩標本櫃',   desc:'收集 4 種異色個體',         reward:500,  test:() => Object.keys(save.shiny).length >= 4 },
  { id:'sumo1',   icon:'20', name:'初上木頭',     desc:'甲蟲相撲贏第一場',          reward:100,  test:() => !!(save.sumo && save.sumo.wins >= 1) },
  { id:'sumo10',  icon:'14', name:'木頭上的常勝軍', desc:'甲蟲相撲累計贏 10 場',     reward:250,  test:() => !!(save.sumo && save.sumo.wins >= 10) },
  { id:'sumoAll', icon:'50', name:'踢館成功',     desc:'打贏道場全部 ' + SUMO_STAGES.length + ' 位對手', reward:500, test:() => !!(save.sumo && save.sumo.clear >= SUMO_STAGES.length) },
  { id:'sumoWeek', icon:'40', name:'本週最強',    desc:'打贏一次本週挑戰者',        reward:200,  test:() => !!(save.sumo && save.sumo.wk) },
  { id:'sumoBred', icon:'24', name:'自己養的最強', desc:'用飼育室養大的個體贏一場相撲', reward:200, test:() => !!(save.sumo && save.sumo.bredWin) },
  { id:'sumoDare', icon:'47', name:'接下挑戰書',   desc:'打贏朋友的挑戰書',          reward:150,  test:() => !!(save.sumo && save.sumo.fr && Object.keys(save.sumo.fr).length) },
  { id:'ex1',     icon:'25', name:'出發探險',     desc:'第一次遠征回來',            reward:100,  test:() => !!(save.ex && save.ex.back >= 1) },
  { id:'ex20',    icon:'41', name:'探險隊長',     desc:'遠征回來 20 次',            reward:400,  test:() => !!(save.ex && save.ex.back >= 20) },
  { id:'lgSilver', icon:'17', name:'聯賽銀牌',    desc:'相撲聯賽打到銀牌',          reward:250,  test:() => !!(save.lg && save.lg.peak >= 15) },
  { id:'lgTop',   icon:'50', name:'大關',         desc:'相撲聯賽打到最高段位「大關」', reward:800, test:() => !!(save.lg && save.lg.peak >= 42) },
  { id:'vis1k',   icon:'39', name:'人氣標本館',   desc:'標本館累計收到 1,000 孢子門票', reward:300, test:() => !!(save.vis && save.vis.total >= 1000) },
  { id:'moon',    icon:'37', name:'月光下的異色', desc:'得到一隻月光異色',          reward:300,  test:() => Object.values(save.shinyT || {}).some(m => m & (1 << 4)) },
  { id:'shinyBred', icon:'48', name:'異色血統',   desc:'養出一隻異色個體',          reward:300,  test:() => save.breed.raised.some(r => r.sh != null) },
  { id:'pin1',    icon:'45', name:'第一件標本',   desc:'完成一件標本',          reward:100,  test:() => !!(save.pin && save.pin.total >= 1) },
  { id:'pinS',    icon:'36', name:'博物館級',     desc:'標本拿到 S 評價',           reward:300,  test:() => !!(save.pin && save.pin.s >= 1) },
  { id:'pin10',   icon:'56', name:'標本師',       desc:'把 10 種甲蟲做成標本',      reward:400,  test:() => !!(save.pin && Object.keys(save.pin.best).length >= 10) },
  { id:'lt1',     icon:'25', name:'點燈的夜晚',   desc:'完成一次夜間燈誘採集',      reward:100,  test:() => !!(save.lt && save.lt.total >= 1) },
  { id:'lt20',    icon:'33', name:'燈下高手',     desc:'一次燈誘撈到 20 隻甲蟲',    reward:250,  test:() => !!(save.lt && save.lt.bestN >= 20) },
  { id:'ltGold',  icon:'36', name:'金色的訪客',   desc:'燈誘時撈到金色甲蟲',        reward:300,  test:() => !!(save.lt && save.lt.gold >= 1) }
];
const ACH_PROG = {
  dex3:() => [ownedCount(), 3], dex6:() => [ownedCount(), Math.ceil(N / 2)], dexAll:() => [ownedCount(), N],
  quiz10:() => [save.quizRight || 0, 10], streak3:() => [save.streak || 0, 3], pull30:() => [save.pulls || 0, 30],
  shroom20:() => [save.shrooms || 0, 20], perfect10:() => [save.perfects || 0, 10], shiny4:() => [Object.keys(save.shiny).length, 4],
  sumo10:() => [(save.sumo && save.sumo.wins) || 0, 10], ex20:() => [(save.ex && save.ex.back) || 0, 20], vis1k:() => [(save.vis && save.vis.total) || 0, 1000],
  lgSilver:() => [(save.lg && save.lg.peak) || 0, 15], pin10:() => [save.pin ? Object.keys(save.pin.best).length : 0, 10], lgTop:() => [(save.lg && save.lg.peak) || 0, 42], sumoAll:() => [(save.sumo && save.sumo.clear) || 0, SUMO_STAGES.length]
};
function taskState(){
  if (save.taskDay !== dayStr(0) || !save.task){ save.taskDay = dayStr(0); save.task = { view:[], quiz:0, share:0, ig:0, got:{} }; }
  return save.task;
}
const taskProgress = t => { const s = taskState(); return Math.min(t.goal, t.id === 'view' ? s.view.length : s[t.id]); };
function bumpTask(id, key){
  const s = taskState();
  if (s.got[id]) return;
  if (id === 'view'){ if (s.view.includes(key)) return; s.view.push(key); }
  else s[id]++;
  persist();
  checkTasks();
}
function checkTasks(){
  const s = taskState();
  TASKS.forEach(t => {
    if (s.got[t.id] || taskProgress(t) < t.goal) return;
    s.got[t.id] = 1;
    persist();
    sfx.up();
    toast('每日任務完成「' + t.name + '」· +' + t.reward + ' 孢子', 2800);
    addSpores(t.reward);
  });
  if (!s.got.bonus && TASKS.every(t => s.got[t.id])){
    s.got.bonus = 1;
    persist();
    setTimeout(() => { sfx.open('SR'); exLoot('今日任務全部完成！', ['寶箱 +' + TASK_BONUS + ' 孢子'], true, 1); addSpores(TASK_BONUS); }, 700);
  }
  renderAchCount();
}
function renderAchCount(){
  const s = taskState(), done = TASKS.filter(t => s.got[t.id]).length;
  let ready = 0; try { const st = reqState(); ready = st.list.filter(q => !st.done[q.id] && reqFind(q).ok).length; } catch (e){}   // 可以交付的委託
  const n = TASKS.length - done + ready;
  $('achCount').textContent = n ? String(n) : '';
  $('achBtn').title = '每日任務與成就 · 今天完成 ' + done + '/' + TASKS.length + (ready ? ' · 有 ' + ready + ' 件委託可以交付' : '');
}
// 同一時間解鎖好幾個成就（例如老玩家改版後第一次打開）：合併成一則提示，不用一個一個等
let achPend = [], achPendT = 0;
function flushAch(){
  const list = achPend.splice(0);
  if (!list.length) return;
  sfx.up();
  const sum = list.reduce((n, a) => n + a.reward, 0);
  if (list.length === 1) toast('成就解鎖「' + list[0].name + '」· +' + sum + ' 孢子', 3000);
  else toast('解鎖 ' + list.length + ' 個成就 · 共 +' + sum + ' 孢子（在「任務」裡看）', 3600);
}
function checkAch(){
  ACH.forEach(a => {
    if (save.ach[a.id] || !a.test()) return;
    save.ach[a.id] = Date.now();
    persist();
    addSpores(a.reward);
    achPend.push(a);
    clearTimeout(achPendT); achPendT = setTimeout(flushAch, 350);
  });
  SERIES.forEach(s => {
    if (!seriesIdx(s).length || !seriesIdx(s).every(owned)) return;
    const more = seriesMore(s);
    if (save.series[s.id] && !more) return;
    const gain = save.series[s.id] ? more * SERIES_NEW : s.reward;
    save.series[s.id] = Date.now();
    save.seriesN = save.seriesN || {}; save.seriesN[s.id] = seriesIdx(s).length;
    persist();
    sfx.up();
    toast((more && gain !== s.reward ? '新成員收齊「' : '系列收齊「') + s.name + '」· +' + gain + ' 孢子', 3000);
    addSpores(gain);
  });
  renderAchCount();
}
function seriesIdx(s){ return s.codes.map(c => specimens.findIndex(sp => sp.code === c)).filter(i => i >= 0); }
// 系列加了新標本：之前已經收齊領過獎的人，這個系列重新打開，收齊新成員再送每隻 SERIES_NEW 孢子
const SERIES_NEW = 100;
function seriesMore(s){
  if (!save.series[s.id]) return 0;
  const n = (save.seriesN && save.seriesN[s.id]) || s.was || seriesIdx(s).length;
  return Math.max(0, seriesIdx(s).length - n);
}
const achModal = $('achModal');
/* ── 委託：每天三件，把多出來的卵、養大的個體交給委託人換孢子（重複抽到的東西有地方去） ── */
const REQ_CLIENTS = ['標本商 老周', '昆蟲館研究員', '小學自然課', '甲蟲同好會', '素樞標本室'];
const REQ_EGG = { R:15, SR:30, SSR:60 };
function reqRand(seed){ let s = 0; for (let k = 0; k < seed.length; k++) s = (s * 31 + seed.charCodeAt(k)) | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function reqState(){
  const d = dayStr(0);
  if (!save.req || save.req.day !== d) save.req = { day:d, list:makeReqs(d), done:{} };
  return save.req;
}
function makeReqs(d){
  const rn = reqRand('req' + d), pick = a => a[Math.floor(rn() * a.length)];
  const breedable = specimens.filter((s, i) => !s.retired && owned(i) && !breedInfo(s).no).map(s => s.code);
  const pool = breedable.length ? breedable : specimens.filter(s => !s.retired && !breedInfo(s).no).map(s => s.code);
  const cnt = {}; save.breed.eggs.forEach(e => { if (!e.stage) cnt[e.code] = (cnt[e.code] || 0) + 1; });
  const eggCodes = Object.keys(cnt).filter(c => cnt[c] >= 2);   // 卵盒裡有兩顆以上的種類優先
  const who = REQ_CLIENTS.slice().sort(() => rn() - 0.5);       // 三件委託各來自不同的人
  const bredCodes = [...new Set(save.breed.raised.filter(r => !r.bad).map(r => r.code))];
  const list = [];
  const ec = pick(eggCodes.length ? eggCodes : pool), en = cnt[ec] >= 2 ? Math.min(cnt[ec], 2 + Math.floor(rn() * 3)) : 2 + Math.floor(rn() * 3);
  list.push({ id:'egg', who:who[0], code:ec, n:en, reward:en * (REQ_EGG[rarityOf(specByCode(ec))] || 15) + 20 });
  const bc = pick(bredCodes.length ? bredCodes : pool), info = breedInfo(specByCode(bc));
  const mm = Math.round((info.min + (info.max - info.min) * (0.3 + rn() * 0.3)) * 10) / 10;
  list.push({ id:'bred', who:who[1], code:bc, mm, reward:90 + Math.round((REQ_EGG[rarityOf(specByCode(bc))] || 15) * 2) });
  list.push({ id:'good', who:who[2], reward:60 });
  return list;
}
function reqFind(q){
  if (q.id === 'egg'){ const ix = save.breed.eggs.map((e, n) => n).filter(n => !save.breed.eggs[n].stage && save.breed.eggs[n].code === q.code); return { have:ix.length, ok:ix.length >= q.n, take:ix.sort((a, b) => 'nxg'.indexOf(save.breed.eggs[a].grade) - 'nxg'.indexOf(save.breed.eggs[b].grade)).slice(0, q.n) }; }
  if (q.id === 'bred'){ const c = save.breed.raised.filter(r => r.code === q.code && !r.bad && r.mm >= q.mm).sort((a, b) => a.mm - b.mm); return { have:c.length, ok:!!c.length, card:c[0] }; }
  const ix = save.breed.eggs.map((e, n) => n).filter(n => save.breed.eggs[n].grade !== 'n'); return { have:ix.length, ok:ix.length > 0, take:ix.slice(0, 1) };
}
function reqText(q){
  const nm = c => { const s = specByCode(c); return s ? (s.short || s.name) : c; };
  return q.id === 'egg' ? nm(q.code) + '的卵 ×' + q.n : q.id === 'bred' ? '自己養的' + nm(q.code) + ' ' + q.mm.toFixed(1) + ' mm 以上' : '優良或極品的卵 ×1';
}
function renderReqs(){
  const st = reqState(), done = st.list.filter(q => st.done[q.id]).length;
  $('reqSub').textContent = '每天換三件：多出來的卵、養大的成蟲，交給委託人換孢子。' + (done === st.list.length ? '今天的委託都完成了，明天再來。' : '三件都交再 +50。');
  $('reqList').innerHTML = st.list.map(q => {
    const f = reqFind(q), got = st.done[q.id];
    return '<li class="req' + (got ? ' done' : f.ok ? ' ok' : '') + '"><div><small>' + esc(q.who) + '</small><b>' + esc(reqText(q)) + '</b><span>' + (got ? '已交付' : q.id === 'egg' ? '卵盒裡有 ' + f.have + ' 顆' : q.id === 'bred' ? (f.ok ? '可以交 ' + f.card.mm.toFixed(1) + ' mm 那隻' : '卡冊裡還沒有夠大的') : '卵盒裡有 ' + f.have + ' 顆') + '</span></div>'
      + '<em>+' + q.reward + '</em><button type="button" class="btn' + (f.ok && !got ? ' go' : '') + '" data-req="' + q.id + '"' + (got || !f.ok ? ' disabled' : '') + '>' + (got ? '完成' : '交付') + '</button></li>';
  }).join('');
}
$('reqList').addEventListener('click', e => {
  const b = e.target.closest('[data-req]'); if (!b || b.disabled) return;
  const st = reqState(), q = st.list.find(x => x.id === b.dataset.req), f = q && reqFind(q);
  if (!q || st.done[q.id] || !f.ok) return;
  if (q.id === 'bred'){ save.breed.raised.splice(save.breed.raised.indexOf(f.card), 1); breedCard = -1; }
  else f.take.sort((a, c) => c - a).forEach(n => save.breed.eggs.splice(n, 1));
  st.done[q.id] = 1;
  const all = st.list.every(x => st.done[x.id]), sp = q.reward + (all ? 50 : 0);
  addSpores(sp); addXp(10);
  persist(); sfx.up();
  toast(q.who + '收下了「' + reqText(q) + '」 · +' + sp + ' 孢子' + (all ? '（三件全交 +50）' : ''), 3200);
  renderReqs(); renderBreedBadge(); renderAchCount();
});
let achFoldOpen = false;
function openAch(){
  sfx.tap();
  const list = $('achList');
  list.innerHTML = '';
  // 還沒完成的排前面（越接近完成越前面）；已完成的收在最後，點一下才展開
  const prog = a => { const p = ACH_PROG[a.id] ? ACH_PROG[a.id]() : null; return p ? Math.min(1, p[0] / p[1]) : 0; };
  const todo = ACH.filter(a => !save.ach[a.id]).sort((a, b) => prog(b) - prog(a)), done = ACH.filter(a => save.ach[a.id]);
  const addAch = a => {
    const li = document.createElement('li');
    li.className = 'ach' + (save.ach[a.id] ? ' done' : '');
    li.innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-' + a.icon + '.png)"></i><div><b></b><small></small></div><span class="rw"></span>';
    li.querySelector('b').textContent = a.name;
    const pg = !save.ach[a.id] && ACH_PROG[a.id] ? ACH_PROG[a.id]() : null;
    li.querySelector('small').innerHTML = esc(a.desc) + (pg ? '　<span class="pg">目前 ' + Math.min(pg[0], pg[1]) + '/' + pg[1] + '</span><i class="ach-bar"><i style="width:' + Math.round(Math.min(1, pg[0] / pg[1]) * 100) + '%"></i></i>' : '');
    li.querySelector('.rw').textContent = save.ach[a.id] ? '已領取' : '+' + a.reward;
    if (save.ach[a.id]) li.classList.add('ach-old');
    list.appendChild(li);
  };
  // 收齊獎勵牆：每個系列一排圖示，收齊的亮起來、領過的蓋章
  { const w = document.createElement('li'); w.className = 'ser-wall';
    w.innerHTML = '<b>收齊獎勵牆</b>' + SERIES.map(x => { const idx = seriesIdx(x), got = idx.filter(owned).length, full = idx.length && got === idx.length;
      return '<div class="sw-row' + (full ? ' full' : '') + '"><span class="sw-n">' + esc(x.name) + '<small>' + got + '/' + idx.length + '</small></span><span class="sw-ic">'
        + idx.map(j => '<i class="ico' + (owned(j) ? '' : ' off') + '" title="' + esc(owned(j) ? specimens[j].name : '？？？') + '" style="--i:url(assets/icons/icon-' + iconOf(specimens[j], j) + '.png)"></i>').join('')
        + '</span><em>' + (save.series[x.id] ? '已領 ✓' : '+' + x.reward) + '</em></div>'; }).join('');
    list.appendChild(w); }
  todo.forEach(addAch);
  if (done.length){
    const t = document.createElement('li'); t.className = 'ach-fold';
    t.innerHTML = '<button type="button" aria-expanded="' + achFoldOpen + '"><span>已完成 ' + done.length + ' 個</span><i aria-hidden="true">▾</i></button>';
    t.querySelector('button').addEventListener('click', e => {
      achFoldOpen = !achFoldOpen; sfx.tap();
      list.classList.toggle('show-old', achFoldOpen); e.currentTarget.setAttribute('aria-expanded', achFoldOpen);
    });
    list.appendChild(t);
    done.forEach(addAch);
  }
  list.classList.toggle('show-old', achFoldOpen);
  renderReqs();
  const tl = $('taskList'), ts = taskState();
  tl.innerHTML = '';
  TASKS.concat([{ id:'bonus', icon:'19', name:'全部完成 · 寶箱', goal:0, reward:TASK_BONUS }]).forEach(t => {
    const li = document.createElement('li');
    const canGo = !ts.got[t.id] && t.id !== 'bonus';
    li.className = 'ser' + (ts.got[t.id] ? ' done' : '') + (t.id === 'bonus' ? ' bonus' : '') + (canGo ? ' go' : '');
    if (canGo){ li.dataset.go = t.id; li.setAttribute('role', 'button'); li.tabIndex = 0; }
    li.innerHTML = '<i class="ico" style="--i:url(assets/icons/icon-' + t.icon + '.png)"></i><b></b><span class="tp"></span><span class="rw"></span>';
    li.querySelector('b').textContent = t.name;
    li.querySelector('.tp').textContent = t.goal > 1 ? (ts.got[t.id] ? t.goal : Math.min(t.goal, taskProgress(t))) + '/' + t.goal : '';
    li.querySelector('.rw').textContent = ts.got[t.id] ? '已領取' : '+' + t.reward;
    if (canGo) li.insertAdjacentHTML('beforeend', '<span class="gochev" aria-hidden="true">›</span>');
    tl.appendChild(li);
  });
  const sl = $('seriesList');
  sl.innerHTML = '';
  SERIES.forEach(s => {
    const idx = seriesIdx(s);
    if (!idx.length) return;
    const got = idx.filter(owned).length;
    const li = document.createElement('li');
    const more = seriesMore(s), done = save.series[s.id] && !more;
    li.className = 'ser' + (done ? ' done' : '') + (more ? ' fresh' : '');
    li.innerHTML = '<b></b><span class="icos">' + idx.map(i => '<i class="ico' + (owned(i) ? ' got' : '') + '" style="--i:url(assets/icons/icon-' + iconOf(specimens[i], i) + '.png)"></i>').join('') + '</span><span class="rw"></span>';
    li.querySelector('b').innerHTML = '<span class="sn">' + esc(s.name) + '</span> <small class="sc">' + got + '/' + idx.length + '</small>';
    li.querySelector('.rw').textContent = done ? '已領取' : '+' + (more ? more * SERIES_NEW : s.reward);
    if (more) li.querySelector('b').insertAdjacentHTML('beforeend', ' <small class="snew">新成員</small>');
    sl.appendChild(li);
  });
  // 一長串統計拆成幾格，掃一眼就看得到
  const stat = (k, v, u) => '<span class="st-c"><b>' + v + '</b><small>' + (u || '') + '</small><em>' + k + '</em></span>';
  $('achSub').innerHTML = '<div class="st-grid">' + stat('成就', ACH.filter(a => save.ach[a.id]).length, '/' + ACH.length) + stat('連續簽到', save.streak, '天')
    + stat('今日採菇', shroomsToday(), '/' + SHROOM_DAILY) + stat('剪影答對', save.quizRight, '次') + stat('累計開箱', save.pulls, '次') + '</div>'
    // 簽到日曆：連續 7 天的獎勵，已經簽到的天數亮起來
    + '<div class="daily-cal" aria-label="連續簽到獎勵">' + Array.from({ length:7 }, (x, k) => { const on = k < Math.min(save.streak || 0, 7); const today = k === Math.min(save.streak || 1, 7) - 1 && save.lastDaily === dayStr(0); return '<span class="' + (on ? 'on' : '') + (k === 6 ? ' big' : '') + (today ? ' today' : '') + '" aria-label="第 ' + (k + 1) + ' 天 +' + (DAILY_BASE + DAILY_STEP * k) + ' 孢子' + (on ? '，已簽到' : '') + '"><small>' + (today ? '今天' : k + 1) + '</small><b>' + (DAILY_BASE + DAILY_STEP * k) + '</b></span>'; }).join('') + '</div><div class="daily-cal-k">連續簽到天數 · 孢子</div>';
  achModal.classList.add('on');
  document.body.classList.add('modal-open');
  achModal.setAttribute('aria-hidden', 'false');
}
function closeAch(){ document.body.classList.remove('modal-open'); achModal.classList.remove('on'); achModal.setAttribute('aria-hidden', 'true'); }
$('achBtn').addEventListener('click', openAch);
$('achClose').addEventListener('click', closeAch);
/* ── 機率說明：直接從遊戲設定產生，改了數值這裡會跟著變 ── */
const ratesModal = $('ratesModal');
const pctTxt = x => (Math.round(x * 1000) / 10) + '%';
function openRates(){
  sfx.tap();
  const counts = { R:0, SR:0, SSR:0 };
  specimens.forEach(s => counts[rarityOf(s)]++);
  const sr = RARITY.SR.rate, ssr = RARITY.SSR.rate;
  const row = (a, b, c) => '<tr><td>' + a + '</td><td class="n">' + b + '</td>' + (c !== undefined ? '<td class="n">' + c + '</td>' : '') + '</tr>';
  const eggRow = (j, label) => { const up = j === 'perfect' ? 0.12 : j === 'good' ? 0.05 : 0; return row(label, pctTxt(1 - (0.3 + up * 2)) + ' / ' + pctTxt(0.3 + up * 2 - (0.05 + up)) + ' / ' + pctTxt(0.05 + up)); };
  $('ratesBody').innerHTML = '<div class="m-sec">抽到什麼</div><table class="rt"><tr><th>階段</th><th class="n">機率</th><th>去哪裡</th></tr>'
    + row('<span class="tg st-adult">成蟲</span>', pctTxt(STAGE_ODDS.adult), '直接收進圖鑑') + row('<span class="tg st-larva">幼蟲</span>', pctTxt(STAGE_ODDS.larva), '卵盒 → 飼育室') + row('<span class="tg st-egg">卵</span>', pctTxt(1 - STAGE_ODDS.adult - STAGE_ODDS.larva), '卵盒 → 飼育室')
    + '</table><p class="rt-note">新手優待：前 ' + NEWBIE_PULLS + ' 抽成蟲機率提高到 ' + pctTxt(NEWBIE_ADULT) + '（目前已抽 ' + save.pulls + ' 次）。成蟲沒有保底（稀有度的保底照舊，在下面）。第一次開箱、還有無法飼育的種類，一定是成蟲。卵和幼蟲養到出土，收進標本櫃時就會進圖鑑。</p>'
    + '<div class="m-sec">點擊升級</div><table class="rt"><tr><th>羽化時機</th><th class="n">直接變成蟲</th><th class="n">卵變幼蟲</th></tr>'
    + row('完美羽化', pctTxt(STAGE_UP.perfect.adult), pctTxt(STAGE_UP.perfect.larva)) + row('不錯', pctTxt(STAGE_UP.good.adult), pctTxt(STAGE_UP.good.larva)) + row('沒對準', '—', '—')
    + '</table><p class="rt-note">開箱時光圈對得越準，每一個卵和幼蟲都有機會升級；十連抽的每一隻都各自擲一次。</p>'
    + '<div class="m-sec">稀有度</div><table class="rt"><tr><th>稀有度</th><th class="n">機率</th><th class="n">種類數</th></tr>'
    + ['SSR', 'SR', 'R'].map(r => row('<span class="tg" style="--rc:' + RARITY[r].color + '">' + r + '</span> ' + '★'.repeat(RARITY[r].stars), pctTxt(RARITY[r].rate), counts[r] + ' 種')).join('')
    + '</table><p class="rt-note">同一稀有度裡每一種機率相同。抽到已經有的標本時，若同稀有度還有沒收集到的，會有一半機率重抽一次，收集比較順。</p>'
    + '<div class="m-sec">保底</div><p class="rt-note" style="margin-top:0">連續 ' + (PITY - 1) + ' 抽都是 R 的話，第 ' + PITY + ' 抽一定是 SR 以上（SR ' + pctTxt(sr / (sr + ssr)) + '、SSR ' + pctTxt(ssr / (sr + ssr)) + '）。十連抽一定有一隻 SR 以上；第一次開箱也保證 SR 以上。</p>'
    + '<div class="m-sec">異色個體</div><table class="rt"><tr><th>羽化時機</th><th class="n">每隻的機率</th><th class="n">額外孢子</th></tr>'
    + row('完美羽化', pctTxt(SHINY_RATE.perfect), '+' + JUDGE_SPORES.perfect) + row('不錯', pctTxt(SHINY_RATE.good), '+' + JUDGE_SPORES.good) + row('沒對準', pctTxt(SHINY_RATE.miss), '—')
    + '</table><div class="m-sec">卵的等級</div><table class="rt"><tr><th>羽化時機</th><th class="n">普通 / 優良 / 極品</th></tr>'
    + eggRow('perfect', '完美羽化') + eggRow('good', '不錯') + eggRow('miss', '沒對準')
    + '</table><p class="rt-note">卵和幼蟲放在卵盒裡（最多 ' + EGG_MAX + ' 個），滿了會換成 ' + FULL_EGG_SPORES + ' 孢子。優良卵體型 +' + Math.round(EGG_GRADES.g.bonus * 100) + '%、極品卵 +' + Math.round(EGG_GRADES.x.bonus * 100) + '% 的加成。</p>';
  $('ratesBody').innerHTML += '<div class="m-sec">個體與紀錄</div><p class="rt-note" style="margin-top:0">每隻抽到的成蟲都有自己的體長（小型～極大）。打破這一種的最大紀錄，R +' + RECORD_SPORES.R + '、SR +' + RECORD_SPORES.SR + '、SSR +' + RECORD_SPORES.SSR + ' 孢子。羽化時機越準，越容易抽到大的；最頂端的尺寸只有自己飼育才養得出來；養出破紀錄的個體，孢子獎勵加倍。</p>'
    + '<div class="m-sec">累代飼育</div><p class="rt-note" style="margin-top:0">養到出土的成蟲有公有母。同種的一公一母可以在「培育室」配對，產下 2～4 顆下一代的卵（F2、F3…）。每多一代，體型上限 +2.5%（到 F7 為止）；父母越大，卵越優良。</p>'
    + '<div class="m-sec">基因培養</div><p class="rt-note" style="margin-top:0">每隻個體都有一組基因，一半來自父、一半來自母。外觀基因有黑化（顯性）、紅化（隱性）、白化（隱性、稀有）、光澤（Gg 有光澤、GG 強光澤）；數值基因有體型潛力、大顎／角、體寬、力量、耐力。隱性性狀要父母都帶著才會出現。<br>定序（' + SEQ_COST + ' 孢子）可以看到隱性基因，配對前會顯示後代預測。卵盒的「🔬 實驗室」可以定序卵、誘變照射（' + MUT_COST + '）、把基因庫裡的等位基因剪接進卵（' + SPLICE_COST + '）。養出新性狀會收進基因圖鑑，每種 +' + GENE_DEX_REWARD + ' 孢子。</p>'
    + '<div class="m-sec">標本製作</div><p class="rt-note" style="margin-top:0">首頁的「標本」：選一隻收集到的甲蟲（或飼育室養大的個體）放上保麗龍板。先在右翅鞘釘主針，再把縮起來的腳、觸角、大顎拖回自然姿勢（腳尖的提示環越綠越準），點一下釘上珠針。限時 ' + PIN_TIME + ' 秒，分數看主針位置、每個部位的角度、脛節有沒有拉直，越快完成還有速度加分；沒釘的部位只算一半。S（92 分以上）+' + PIN_REWARD.S + '、A +' + PIN_REWARD.A + '、B +' + PIN_REWARD.B + '、C +' + PIN_REWARD.C + ' 孢子，每天前 ' + PIN_DAILY + ' 件有獎勵；每一種的最佳分數都會記錄下來。</p>'
    + '<div class="m-sec">館長等級</div><table class="rt"><tr><th>做什麼</th><th class="n">經驗</th></tr>' + row('收到新種', '+40') + row('抽到重複的成蟲', '+8') + row('打破體長紀錄', '+15') + row('收到新顏色的異色', '+30') + row('養到出土', '+20 起（代數越高越多）')
    + '</table><p class="rt-note">' + WOODS.map(w => 'Lv.' + w[2] + ' ' + w[1]).join('、') + '。點標本櫃右上角的館長牌換木材。</p>'
    + '<div class="m-sec">委託</div><p class="rt-note" style="margin-top:0">任務裡每天有三件委託：交出某種的卵、交出自己養到一定體長的成蟲、交出一顆優良以上的卵。交付後拿孢子和館長經驗，三件都交再 +50。多出來的卵和種蟲可以在這裡換成孢子。</p>'
    + '<div class="m-sec">本週主題</div><p class="rt-note" style="margin-top:0">每週一換一種主題甲蟲。抽到牠那個稀有度時，有 30% 的機率直接是牠。異色每一種有 ' + SHINY_TINTS.length + ' 種顏色可以收：' + SHINY_TINTS.map(t => t[0]).join('、') + '（月光只在晚上 7 點到清晨 5 點出現）。週末開箱抽到 R 時，有 15% 機率升級成 SR。</p><p class="rt-note">下週主題預告：<b>' + esc(weeklyNext()) + '</b></p>';
  {
    const H = save.hist || [], byK = {}; specimens.forEach(x => { byK[keyOf(x)] = x; });
    const cnt = { R:0, SR:0, SSR:0 }; H.forEach(h => { cnt[h[1]] = (cnt[h[1]] || 0) + 1; });
    const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? '剛剛' : m < 60 ? m + ' 分鐘前' : m < 1440 ? Math.round(m / 60) + ' 小時前' : Math.round(m / 1440) + ' 天前'; };
    $('ratesBody').innerHTML += '<div class="m-sec">開箱紀錄</div>' + (H.length
      ? '<p class="rt-note" style="margin-top:0">最近 ' + H.length + ' 抽：SSR ' + cnt.SSR + ' · SR ' + cnt.SR + ' · R ' + cnt.R + '　（總共開箱 ' + save.pulls + ' 次）</p><ol class="hist">' + H.map(h => { const x = byK[h[0]]; return '<li class="r-' + h[1] + '"><i>' + h[1] + '</i><b>' + esc(x ? (owned(specimens.indexOf(x)) ? (x.short || x.name) : '？？？') : h[0]) + '</b><span>' + (STAGE_NAME[h[2]] || '') + '</span><small>' + ago(h[3]) + '</small></li>'; }).join('') + '</ol>'
      : '<p class="rt-note" style="margin-top:0">還沒有紀錄。從這一版開始，每次開箱都會記在這裡（最多 50 筆）。</p>');
  }
  // 分頁：抽到什麼＋點擊升級｜稀有度＋保底｜異色與卵｜長期目標
  {
    const body = $('ratesBody'), parts = body.innerHTML.split('<div class="m-sec">').filter(Boolean);
    const TABS = [['stage', '抽到什麼', ['抽到什麼', '點擊升級']], ['rar', '稀有度與保底', ['稀有度', '保底']], ['more', '異色與卵', ['異色個體', '卵的等級']], ['goal', '長期目標', ['個體與紀錄', '累代飼育', '基因培養', '標本製作', '館長等級', '委託', '本週主題']], ['hist', '開箱紀錄', ['開箱紀錄']]];
    const pick = t => parts.filter(p => TABS.find(x => x[0] === t)[2].some(n => p.startsWith(n + '<'))).map(p => '<div class="m-sec">' + p).join('');
    const cur = openRates.tab || 'stage';
    body.innerHTML = '<div class="rt-tabs" role="tablist">' + TABS.map(([k, t]) => '<button type="button" role="tab" data-rtab="' + k + '" aria-selected="' + (k === cur) + '">' + t + '</button>').join('') + '</div>'
      + TABS.map(([k]) => '<div class="rt-pane" data-pane="' + k + '" role="tabpanel"' + (k === cur ? '' : ' hidden') + '>' + pick(k) + '</div>').join('');
  }
  ratesModal.classList.add('on');
  ratesModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}
function closeRates(){ document.body.classList.remove('modal-open'); ratesModal.classList.remove('on'); ratesModal.setAttribute('aria-hidden', 'true'); }
$('ratesBtn').addEventListener('click', openRates);
$('ratesBody').addEventListener('click', e => {
  const b = e.target.closest('[data-rtab]'); if (!b) return;
  openRates.tab = b.dataset.rtab; sfx.tap();
  $('ratesBody').querySelectorAll('[data-rtab]').forEach(x => x.setAttribute('aria-selected', x === b));
  $('ratesBody').querySelectorAll('.rt-pane').forEach(p => p.hidden = p.dataset.pane !== b.dataset.rtab);
  $('ratesBody').closest('.sheet') && ($('ratesBody').closest('.sheet').scrollTop = 0);
});
$('ratesClose').addEventListener('click', () => { sfx.tap(); closeRates(); });
ratesModal.addEventListener('click', e => { if (e.target === ratesModal) closeRates(); });
/* 存檔備份：整份存檔轉成一串備份碼，可以貼到別的裝置還原 */
const BK_PREFIX = 'SKELIO1.';
function bkEncode(){ return BK_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(save)))); }
function bkDecode(text){
  const s = String(text || '').replace(/\s+/g, '');
  if (!s.startsWith(BK_PREFIX)) throw new Error('prefix');
  const data = JSON.parse(decodeURIComponent(escape(atob(s.slice(BK_PREFIX.length)))));
  if (!data || typeof data !== 'object' || !data.owned || typeof data.owned !== 'object') throw new Error('shape');
  return data;
}
$('bkExport').addEventListener('click', () => {
  save.bkAt = Date.now();
  persist();
  hideBkNag();
  if ($('bkLast')){ $('bkLast').textContent = bkLastText(); $('bkLast').classList.remove('old'); }
  const t = $('bkText'), code = bkEncode();
  t.hidden = false; $('bkApplyRow').hidden = true; t.readOnly = true; t.value = code;
  t.focus(); t.select();
  const done = () => toast('備份碼已複製，貼到記事本或傳給自己保存', 2600);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => toast('請長按或 Ctrl+C 複製上面的備份碼', 2600));
  else toast('請長按或 Ctrl+C 複製上面的備份碼', 2600);
  sfx.tap();
});
// 備份檔：下載成一個文字檔；還原時選那個檔案。另外還有每天的自動備份、錯誤紀錄
{ const row = document.createElement('div'); row.className = 'bk-row';
  row.innerHTML = '<button class="btn" id="bkFile" type="button" title="把備份碼存成檔案，放雲端硬碟或傳給自己">下載備份檔</button><button class="btn" id="bkOpen" type="button" title="選一個之前下載的備份檔來還原">從檔案還原</button><input type="file" id="bkPick" accept=".txt,text/plain" hidden>';
  $('bkLink').parentNode.after(row);
  const row2 = document.createElement('div'); row2.className = 'bk-row bk-more';
  row2.innerHTML = '<button class="btn" id="bkAuto" type="button" hidden></button><button class="btn" id="bkErr" type="button" title="遊戲出問題時，把這份紀錄傳給我們（只存在這台裝置）">複製錯誤紀錄</button>';
  row.after(row2);
  const syncAuto = () => { let a = null; try { a = JSON.parse(localStorage.getItem('skelio.auto') || 'null'); } catch (e){}
    const b = $('bkAuto'); b.hidden = !a; if (a){ const dd = new Date(a.t); b.textContent = '自動備份 ' + (dd.getMonth() + 1) + '/' + dd.getDate(); b.title = '每天自動留一份，收藏了 ' + Object.keys(a.s.owned || {}).length + ' 種'; } };
  syncAuto(); $('bkBtn').addEventListener('click', syncAuto);
  $('bkFile').addEventListener('click', () => {
    save.bkAt = Date.now(); persist(); hideBkNag();
    if ($('bkLast')){ $('bkLast').textContent = bkLastText(); $('bkLast').classList.remove('old'); }
    const d = new Date(), name = 'skelio-backup-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.txt';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bkEncode()], { type:'text/plain' })); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); sfx.tap(); toast('已下載備份檔 ' + name, 2600); });
  $('bkOpen').addEventListener('click', () => { sfx.tap(); $('bkPick').click(); });
  $('bkPick').addEventListener('change', () => { const f = $('bkPick').files[0]; if (!f) return; f.text().then(t => {
    const ta = $('bkText'); ta.hidden = false; ta.readOnly = false; ta.value = t.trim(); $('bkApplyRow').hidden = false; $('bkPick').value = ''; $('bkApply').click(); }); });
  $('bkAuto').addEventListener('click', async () => { let a = null; try { a = JSON.parse(localStorage.getItem('skelio.auto') || 'null'); } catch (e){} if (!a) return;
    if (!(await askSure('還原自動備份？', '會回到 ' + new Date(a.t).toLocaleString() + ' 的進度（收藏了 ' + Object.keys(a.s.owned || {}).length + ' 種），之後的進度會不見。', '還原', true))) return;
    saveLocked = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(a.s)); } catch (e){ saveLocked = false; return; } location.reload(); });
  $('bkErr').addEventListener('click', () => { let a = []; try { a = JSON.parse(localStorage.getItem('skelio.errs') || '[]'); } catch (e){}
    const txt = 'SKELIO 錯誤紀錄 · ' + navigator.userAgent + '\n' + (a.length ? a.map(x => x.t + (x.n > 1 ? ' ×' + x.n : '') + ' [' + x.v + '] ' + x.m + (x.w ? '\n    ' + x.w : '')).join('\n') : '（沒有錯誤）');
    const ta = $('bkText'); ta.hidden = false; ta.readOnly = true; ta.value = txt; $('bkApplyRow').hidden = true; sfx.tap();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast(a.length ? '已複製 ' + a.length + ' 筆錯誤紀錄' : '目前沒有錯誤紀錄', 2200), () => {}); else toast('請長按複製上面的紀錄', 2200); });
}
$('bkImport').addEventListener('click', () => {
  const t = $('bkText');
  t.hidden = false; t.readOnly = false; t.value = ''; t.focus();
  $('bkApplyRow').hidden = false;
  sfx.tap();
});
$('bkApply').addEventListener('click', async () => {
  let data;
  try { data = bkDecode($('bkText').value); }
  catch (e){ sfx.wrong(); toast('這不是有效的備份碼，請確認有完整貼上', 2600); return; }
  const n = Object.keys(data.owned).length;
  const br = data.breed || {}, hasBreed = (br.boxes || []).some(Boolean) || (br.raised || []).length > 0;
  // 沒養過東西的存檔本來就沒有這些紀錄，不算舊版
  const old = hasBreed && data.roomTut == null && !(br.boxes || []).some(b => b && (b.start || b.wts)) && !(br.raised || []).some(r => r.days != null || r.wts);
  const note = old ? '\n\n這份備份來自比較舊的版本，裡面沒有：飼育天數、體重曲線、蟲害紀錄、飼育室教學進度。這些會從還原之後開始記錄，原本的收藏、孢子和飼育卡都會保留。' : '';
  if (!(await askSure('用備份還原？', '還原後會覆蓋目前這個瀏覽器的進度（備份裡收藏了 ' + n + ' 種）。' + esc(note).replace(/\n/g, '<br>'), '還原', true))) return;
  saveLocked = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e){ saveLocked = false; toast('瀏覽器不允許寫入存檔', 2600); return; }
  location.reload();
});
achModal.addEventListener('click', e => { if (e.target === achModal) closeAch(); });
// 還沒完成的今日任務點一下就帶去做
function goTask(id){
  closeAch();
  setTimeout(() => {
    if (id === 'quiz') $('quizBtn').click();
    else if (id === 'share') $('share').click();
    else if (id === 'ig'){ if (!$('buy').hidden) $('buy').click(); else toast('在有「購買」按鈕的標本頁點一下就完成', 2600); }
    else toast('點下面標本櫃裡不同的標本，看 3 隻就完成', 2600);
  }, 200);
}
$('taskList').addEventListener('click', e => { const li = e.target.closest('li[data-go]'); if (li) goTask(li.dataset.go); });
$('taskList').addEventListener('keydown', e => { const li = e.target.closest('li[data-go]'); if (li && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); goTask(li.dataset.go); } });
// 轉移連結：把存檔壓縮進網址（#sk=…），在別的裝置打開就能匯入。沒有伺服器，資料只在網址裡
const b64u = u8 => { let s = ''; for (let k = 0; k < u8.length; k += 8192) s += String.fromCharCode.apply(null, u8.subarray(k, k + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const ub64u = t => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return u; };
async function skPack(){
  const raw = new TextEncoder().encode(JSON.stringify(save));
  if (window.CompressionStream){ const z = await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return 'z' + b64u(new Uint8Array(z)); }
  return 'r' + b64u(raw);
}
async function skUnpack(t){
  const u = ub64u(t.slice(1));
  const raw = t[0] === 'z' ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : u;
  const data = JSON.parse(new TextDecoder().decode(raw));
  if (!data || typeof data !== 'object' || !data.owned) throw new Error('shape');
  return data;
}
$('bkLink').addEventListener('click', async () => {
  sfx.tap(); save.bkAt = Date.now(); persist(); hideBkNag();
  const url = location.origin + location.pathname + '#sk=' + await skPack();
  if (navigator.share && matchMedia('(pointer:coarse)').matches) return navigator.share({ title:'素樞 SKELIO 轉移連結', text:'在新的裝置打開這個連結，就能接著玩（不要傳給別人）', url }).catch(() => {});
  const t = $('bkText'); t.hidden = false; $('bkApplyRow').hidden = true; t.readOnly = true; t.value = url; t.focus(); t.select();
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('轉移連結已複製：在新的裝置打開它就能接著玩', 3000), () => {});
});
if (location.hash.startsWith('#sk=')){
  const t = location.hash.slice(4);
  history.replaceState(null, '', location.pathname + location.search);
  setTimeout(async () => {
    let data; try { data = await skUnpack(t); } catch (e){ toast('這個轉移連結壞掉了，請重新產生一次', 3000); return; }
    if (!(await askSure('從轉移連結匯入進度？', '會覆蓋這個瀏覽器目前的進度（連結裡收藏了 ' + Object.keys(data.owned).length + ' 種、' + (data.spores || 0) + ' 孢子）。', '匯入', true))) return;
    saveLocked = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e){ saveLocked = false; toast('瀏覽器不允許寫入存檔', 2600); return; }
    location.reload();
  }, 1500);
}
const bkModal = $('bkModal');
function bkLastText(){
  if (!save.bkAt) return '還沒有備份過' + ((save.pulls || 0) >= 5 ? '，建議現在備份一次' : '');
  const d = Math.floor((Date.now() - save.bkAt) / 864e5);
  return '上次備份：' + (d <= 0 ? '今天' : d + ' 天前') + (d >= 7 ? '，該再備份一次了' : '');
}
function openBk(){ const l = $('bkLast'); if (l){ l.textContent = bkLastText(); l.classList.toggle('old', !save.bkAt || Date.now() - save.bkAt > 7 * 864e5); } sfx.tap(); $('bkText').hidden = true; $('bkApplyRow').hidden = true; bkModal.classList.add('on'); document.body.classList.add('modal-open'); bkModal.setAttribute('aria-hidden', 'false'); }
function closeBk(){ document.body.classList.remove('modal-open'); bkModal.classList.remove('on'); bkModal.setAttribute('aria-hidden', 'true'); }
$('bkClose').addEventListener('click', () => { sfx.tap(); closeBk(); });
bkModal.addEventListener('click', e => { if (e.target === bkModal) closeBk(); });

/* ══ 探險：遠征、相撲聯賽、標本館參觀、時段限定 ══
   讓玩家「離開一陣子回來有收穫」（遠征、參觀者）、「每週有目標」（聯賽）、「不同時間打開有新鮮感」（時段限定） */
const FESTS = { '01-01':'元旦', '02-14':'情人節', '04-04':'兒童節', '08-08':'父親節', '10-31':'萬聖節', '12-24':'平安夜', '12-25':'聖誕節', '12-31':'跨年夜' };
function timeBuff(){
  const d = new Date(), h = d.getHours(), wd = d.getDay(), md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  return { night:h >= 19 || h < 5, weekend:wd === 0 || wd === 6, fest:FESTS[md] || '' };
}
/* ── 夜晚（晚上 7 點～清晨 5 點）：首頁展台四周有螢火蟲，畫面稍微暗一點；網址加 ?hour=21 可以預覽 ── */
(function fireflies(){
  const fh = new URLSearchParams(location.search).get('hour');
  const isNight = () => { const h = fh != null ? +fh : new Date().getHours(); return h >= 19 || h < 5; };
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,200,1)'); gr.addColorStop(0.18, 'rgba(240,235,40,1)'); gr.addColorStop(0.45, 'rgba(150,200,20,.5)'); gr.addColorStop(1, 'rgba(120,180,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(cv), grp = new THREE.Group(); tex.encoding = THREE.sRGBEncoding; scene.add(grp);
  const flies = [];
  for (let k = 0; k < 16; k++){
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, transparent:true, depthWrite:false, fog:false, toneMapped:false, opacity:0 }));   // 背景是淺色：用一般混合，加法混合會看不到
    m.renderOrder = 8; grp.add(m);
    flies.push([m, Math.random() * 6.28, 1.6 + Math.random() * 1.8, 0.2 + Math.random() * 1.8, 0.3 + Math.random() * 0.5, Math.random() * 6.28]);
  }
  let op = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const on = isNight() && !document.hidden && !document.body.matches('.room-on, .sumo-on, .quizzing');
    document.documentElement.classList.toggle('night', isNight());
    op += ((on ? 0.95 : 0) - op) * 0.05; grp.visible = op > 0.01;
    if (!grp.visible) return;
    const t = performance.now() / 1000;
    flies.forEach(([m, a, r, y, sp, ph]) => { const an = a + t * sp * 0.3, tw = 0.55 + 0.45 * Math.sin(t * 2.6 + ph * 3);
      m.position.set(Math.cos(an) * r + Math.sin(t * 0.7 + ph) * 0.2, y + Math.sin(t * sp * 1.7 + ph) * 0.25, Math.sin(an) * r);
      m.material.opacity = op * tw; m.scale.setScalar(0.3 + 0.12 * tw); });
  };
  requestAnimationFrame(tick);
})();
const MOON_TINT = 4;   // 月光異色：只有晚上 7 點到清晨 5 點開箱、羽化才會出現
/* ── 遠征 ── */
const EX_SITES = [
  { id:'creek', name:'溪谷倒木', hrs:1, base:50,  egg:0.12, icon:'25', desc:'離標本室最近，一小時就回來' },
  { id:'rain',  name:'熱帶雨林', hrs:4, base:200, egg:0.4,  icon:'41', desc:'路比較遠，常常帶回卵' },
  { id:'lamp',  name:'夜間燈火', hrs:8, base:400, egg:0.7,  icon:'36', desc:'燈下聚集很多甲蟲，好卵和意外收穫最多；睡前派出去剛好' }
];
const RAR_BONUS = { R:0, SR:0.15, SSR:0.3 };
function exState(){
  const ex = save.ex || (save.ex = { trips:[null, null, null], sent:0 });
  if (!ex.trips) ex.trips = [null, null, null];
  return ex;
}
const exSlots = () => curLevel().lv >= 5 ? 3 : 2;
function exFactor(i){ const spec = specimens[i]; return 1 + 0.08 * level(i) + RAR_BONUS[rarityOf(spec)] + (shinyHas(i) ? 0.1 : 0); }
const exDone = t => t && Date.now() >= t.end;
function exReady(){ return exState().trips.slice(0, exSlots()).filter(exDone).length; }
function exSend(slot, site, i){
  const ex = exState(), s = EX_SITES.find(x => x.id === site), spec = specimens[i];
  if (!s || !spec || ex.trips[slot]) return;
  ex.trips[slot] = { site, code:keyOf(spec), start:Date.now(), end:Date.now() + s.hrs * 36e5 };
  ex.sent = (ex.sent || 0) + 1;
  persist(); sfx.up();
  toast('「' + (spec.short || spec.name) + '」出發去' + s.name + '了，' + s.hrs + ' 小時後回來', 2600);
  renderEx(); renderExBtn();
}
// 遠征收穫：一張卡片，收穫一項一項跳出來；點一下或 2.6 秒後收起
function exLoot(title, got, gold, icon){
  const m = document.createElement('div'); m.className = 'ex-loot' + (gold ? ' gold' : ''); m.setAttribute('role', 'status');
  m.innerHTML = (icon ? '<i class="ex-chest" aria-hidden="true"></i>' : '') + '<b>' + esc(title) + '</b><ul>' + got.map((g, k) => '<li style="--d:' + (k * 220 + 250) + 'ms">' + esc(g) + '</li>').join('') + '</ul><small>點一下收下</small>';
  document.body.appendChild(m); srSay(title + '：' + got.join('、'));
  got.forEach((g, k) => setTimeout(() => tone(660 + k * 180, 0, 0.12, 'triangle', 0.04), k * 220 + 250));
  let done = false; const end = () => { if (done) return; done = true; m.classList.add('out'); setTimeout(() => m.remove(), 300); };
  m.addEventListener('click', end); setTimeout(end, 2600 + got.length * 400);
}
// 39. 遠征途中的事件：照出發時間固定（重新打開也一樣），走到那一段才看得到；「找到樹液」那種會多帶回一點
const EX_EVENTS = {
  creek:[['沿著溪邊找倒木', 0], ['翻開一塊樹皮，底下有幼蟲', 0.1], ['溪水暴漲，繞路走', 0], ['在苔蘚上發現一隻小鍬形', 0.1]],
  rain:[['走進雨林深處', 0], ['遇到一棵流著樹液的大樹', 0.15], ['午後雷陣雨，躲在大葉子下', 0], ['在朽木堆裡找到好多蟲', 0.15], ['迷路了一下，又找到路', 0]],
  lamp:[['架好燈和白布', 0], ['天黑了，第一批飛蛾來了', 0], ['半夜有大型甲蟲撞上白布！', 0.2], ['起霧了，蟲變少', 0], ['天亮前又飛來一批', 0.1]]
};
function exEvents(t){
  const L = EX_EVENTS[t.site] || EX_EVENTS.creek; let x = t.start | 0; const rnd = () => ((x = (x * 1103515245 + 12345) | 0) >>> 8) / 16777216;
  const pick = L.slice(1).sort(() => rnd() - 0.5).slice(0, 2);
  return [[L[0][0], L[0][1], 0.05], [pick[0][0], pick[0][1], 0.35 + rnd() * 0.15], [pick[1][0], pick[1][1], 0.65 + rnd() * 0.2]];
}
// 42. 預估收穫：孢子範圍和帶回卵的機會
function exExpect(site, i){ const s = EX_SITES.find(x => x.id === site), f = exFactor(i), m = timeBuff().fest ? 2 : 1; return { lo:Math.round(s.base * f * 0.9 * m), hi:Math.round(s.base * f * 1.15 * m * 1.2), egg:Math.round(s.egg * 100) }; }
function exClaim(slot){
  const ex = exState(), t = ex.trips[slot];
  if (!exDone(t)) return;
  const s = EX_SITES.find(x => x.id === t.site) || EX_SITES[0], i = specimens.findIndex(sp => keyOf(sp) === t.code);
  const f = i >= 0 ? exFactor(i) : 1, tb = timeBuff();
  const evb = exEvents(t).reduce((a, e) => a + e[1], 0);
  const spores = Math.round(s.base * f * (0.9 + Math.random() * 0.25) * (tb.fest ? 2 : 1) * (1 + evb));
  const got = ['+' + spores + ' 孢子' + (evb ? '（路上的好運 +' + Math.round(evb * 100) + '%）' : '')];
  // 帶回卵：優先帶回自己這一種，不能飼育的種類改帶回其他收集過的種類
  if (Math.random() < s.egg && save.breed.eggs.length < EGG_MAX){
    let spec = i >= 0 && breedable(specimens[i]) ? specimens[i] : null;
    if (!spec){ const pool = specimens.filter((sp, j) => owned(j) && breedable(sp)); spec = pool[Math.floor(Math.random() * pool.length)]; }
    if (spec){
      const x = Math.random() + (f - 1) * 0.3;
      const egg = { code:spec.code, grade:x > 1.05 ? 'x' : x > 0.65 ? 'g' : 'n' };
      if (s.id === 'lamp' && Math.random() < 0.03) egg.sh = Math.floor(Math.random() * 4);
      save.breed.eggs.push(egg);
      got.push((EGG_GRADES[egg.grade] || EGG_GRADES.n).name + '「' + (spec.short || spec.name) + '」' + (egg.sh != null ? '（帶著異色血統！）' : ''));
    }
  }
  let bonus = 0;
  if (Math.random() < (s.id === 'creek' ? 0.04 : 0.1)){ bonus = SHROOM_GOLD; got.push('撿到金孢子菇 +' + bonus); }
  ex.trips[slot] = null;
  ex.back = (ex.back || 0) + 1;
  persist();
  addSpores(spores + bonus); addXp(Math.round(s.hrs * 6));
  sfx.open(bonus ? 'SSR' : 'SR');
  exLoot(s.name + '遠征回來了', got, !!bonus);
  if (typeof renderBreedBadge === 'function') renderBreedBadge();
  renderEx(); renderExBtn(); checkAch();
}
/* ── 相撲聯賽：每週一個賽季，贏一場 +3 分、推下去再 +1、輸 -1（不會掉段） ── */
const LG_RANKS = [['木牌', 0, 50], ['銅牌', 6, 150], ['銀牌', 15, 300], ['金牌', 27, 600], ['大關', 42, 1000]];
const lgRankOf = pts => { let r = 0; LG_RANKS.forEach((x, n) => { if (pts >= x[1]) r = n; }); return r; };
function lgState(){
  const wk = sumoWeekNo(), g = save.lg || (save.lg = { wk, pts:0, peak:0 });
  if (g.wk !== wk){
    if (g.peak > 0) g.pend = { rank:lgRankOf(g.peak) };
    // 27. 聯賽歷史：留最近 8 季
    if (g.peak > 0 || g.pts > 0){ (g.hist = g.hist || []).unshift({ wk:g.wk, peak:g.peak, rank:lgRankOf(g.peak) }); g.hist.length = Math.min(g.hist.length, 8); }
    g.wk = wk; g.pts = 0; g.peak = 0;
    persist();
  }
  return g;
}
function leagueAfter(win, draw, out){
  const g = lgState(), before = lgRankOf(g.pts), floor = LG_RANKS[before][1];
  const d = win ? 3 + (out ? 1 : 0) : draw ? 1 : -1;
  g.pts = Math.max(floor, g.pts + d); g.peak = Math.max(g.peak, g.pts);
  const after = lgRankOf(g.pts);
  persist();
  if (after > before) setTimeout(() => { sfx.open('SSR'); toast('聯賽晉升「' + LG_RANKS[after][0] + '」！本季結束時照最高段位發獎勵', 3600); }, 1600);
  return '<small class="lg-line">聯賽 ' + (d > 0 ? '+' : '') + d + ' 分 · ' + LG_RANKS[after][0] + ' ' + g.pts + ' 分</small>';
}
function lgClaim(){
  const g = lgState(); if (!g.pend) return;
  const r = LG_RANKS[g.pend.rank]; delete g.pend; persist();
  addSpores(r[2]); addXp(20 + 10 * LG_RANKS.indexOf(r)); sfx.open('SSR');
  toast('上季聯賽「' + r[0] + '」獎勵 +' + r[2] + ' 孢子', 3000);
  renderEx(); renderExBtn();
}
/* ── 標本館參觀：收藏越完整、等級越高，參觀者越多；孢子每小時累積，最多存 10 小時 ── */
const VIS_CAP_H = 10;
function museumScore(){
  let s = 0;
  specimens.forEach((sp, i) => { if (owned(i)) s += { R:1, SR:2, SSR:4 }[rarityOf(sp)] * (1 + level(i) * 0.5) + shinyN(i) * 2; });
  SERIES.forEach(se => { if (seriesIdx(se).every(i => owned(i))) s += 5; });
  return Math.round(s);
}
// 40. 標本館每週主題展：輪流展出一個系列，收藏這個系列的每一種，參觀者 +8%
const museumTheme = () => { const se = SERIES[sumoWeekNo() % SERIES.length], n = se.codes.filter(c => specimens.some((sp, i) => sp.code === c && owned(i))).length; return { se, n, bonus:n * 0.08 }; };
const visRate = () => Math.round((3 + museumScore() * 0.5) * (1 + museumTheme().bonus));
function visState(){ const v = save.vis || (save.vis = { t:Date.now(), total:0 }); return v; }
function visPending(){ const v = visState(), h = Math.min(VIS_CAP_H, (Date.now() - v.t) / 36e5); return Math.floor(h * visRate() * (timeBuff().fest ? 2 : 1)); }
function visClaim(){
  const n = visPending(); if (n < 1) return;
  const v = visState(); v.t = Date.now(); v.total = (v.total || 0) + n; persist();
  addSpores(n); sfx.up();
  toast('參觀者留下了 ' + n + ' 孢子的門票錢', 2400);
  renderEx(); renderExBtn();
}
/* ── 介面 ── */
const exModal = $('exModal');
let exTab = 'trip', exPick = null, exTimer = 0;
// 探險畫面的小插圖：第一次打開時，把 AI 3D 模型各拍一張低解析度的像素圖，之後重複使用
const EX_ART = {}, EX_ART_FOR = { creek:'creek', rain:'buttress', lamp:'lamp', museum:'cabinet', trip:'backpack' };
let exArtBusy = false;
// 拍好的插圖存在手機裡：之後打開網頁直接拿來用，不必再開一個 3D 畫面重拍（重拍會卡一下）。道具模型換了就把 v2 往上加
const EX_ART_KEY = 'skelio.exart.v2';
try { const s = JSON.parse(localStorage.getItem(EX_ART_KEY) || 'null'); if (s && Object.values(EX_ART_FOR).every(n => s[n])) Object.assign(EX_ART, s); } catch (e){}
function makeExArt(){
  if (Object.values(EX_ART_FOR).every(n => EX_ART[n])) return;
  if (exArtBusy) return; exArtBusy = true;
  let r;
  try { r = new THREE.WebGLRenderer({ antialias:false, alpha:true, preserveDrawingBuffer:true }); } catch (e){ return; }
  const S = 72; r.setPixelRatio(1); r.setSize(S, S, false); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0, 0);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  sc.add(new THREE.HemisphereLight(0xfffbe8, 0x4a3a22, 0.9));
  const k = new THREE.DirectionalLight(0xfff0d6, 1.5); k.position.set(2, 4, 3); sc.add(k);
  cam.position.set(2.1, 1.6, 2.6); cam.lookAt(0, 0.3, 0);
  const names = Object.values(EX_ART_FOR);
  Promise.all(names.map(n => loadProp(n).then(o => {
    const g = fitProp(o, 1.25, 0); sc.add(g);
    const b = new THREE.Box3().setFromObject(g); cam.lookAt(0, (b.max.y) * 0.42, 0);
    r.render(sc, cam); EX_ART[n] = r.domElement.toDataURL('image/png'); sc.remove(g);
  }).catch(() => {}))).then(() => { r.dispose(); if (r.forceContextLoss) r.forceContextLoss(); try { if (Object.values(EX_ART_FOR).every(n => EX_ART[n])) localStorage.setItem(EX_ART_KEY, JSON.stringify(EX_ART)); } catch (e){} renderEx(); });
}
const exArt = (key, cls) => EX_ART[EX_ART_FOR[key]] ? '<img class="ex-art' + (cls ? ' ' + cls : '') + '" src="' + EX_ART[EX_ART_FOR[key]] + '" alt="" aria-hidden="true">' : '';
const fmtLeft = ms => { const m = Math.max(0, Math.ceil(ms / 6e4)); return m >= 2880 ? Math.floor(m / 1440) + ' 天 ' + Math.floor(m % 1440 / 60) + ' 小時' : m >= 60 ? Math.floor(m / 60) + ' 小時 ' + (m % 60) + ' 分' : m + ' 分'; };
function renderExBtn(){
  const n = exReady() + (ltLeftN() ? 1 : 0) + (lgState().pend ? 1 : 0) + (visPending() >= visRate() * VIS_CAP_H * 0.6 ? 1 : 0);
  const el = $('exLeft'); if (el) el.textContent = n ? String(n) : '';
}
function renderEx(){
  if (!exModal.classList.contains('on')) return;
  const tb = timeBuff();
  $('exTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === exTab));
  let h = '';
  if (exTab === 'trip'){
    const ex = exState(), n = exSlots(), ltl = ltLeftN();
    h += '<div class="ex-slot lt-card' + (ltl ? ' done' : '') + '"><i class="ico" style="--i:url(assets/icons/icon-25.png)"></i><div class="ex-mid"><b>夜間燈誘採集</b><small>' + (ltl ? '今天還有 ' + ltl + ' 次獎勵' : '今天的獎勵拿完了，可以練習') + (ltNight() ? ' · 現在是夜晚，甲蟲比較多' : '') + '</small></div><button type="button" class="btn go" id="ltGo">出發</button></div>';
    h += '<div class="ex-intro">' + exArt('trip', 'ex-hero') + '<p class="m-sub">派收集到的甲蟲出門，時間到回來收成：孢子、卵，偶爾還有意外收穫。等級越高、越稀有，帶回越多。' + '</p></div>';
    if (n < 3){ const c = curLevel(); let need = 0; for (let l = c.lv; l < 5; l++) need += xpNeed(l); need -= c.x; const tot = [1, 2, 3, 4].reduce((a, l) => a + xpNeed(l), 0);
      h += '<div class="ex-slot ex-lock3"><span>🔒 第 3 支遠征隊</span><div class="ex-mid"><div class="ex-bar"><i style="width:' + Math.max(2, (1 - need / tot) * 100).toFixed(1) + '%"></i></div><small>館長 Lv.' + c.lv + ' → Lv.5，還差 ' + need + ' 經驗（開箱、遠征、做標本、相撲都會加）</small></div></div>'; }
    for (let k = 0; k < n; k++){
      const t = ex.trips[k];
      if (!t){
        if (exPick && exPick.slot === k){
          if (!exPick.site){
            h += '<div class="ex-slot pick"><b>遠征隊 ' + (k + 1) + '：要去哪裡？</b><div class="ex-sites">' + EX_SITES.map(s => '<button type="button" class="ex-site" data-site="' + s.id + '">' + (exArt(s.id) || '<i class="ico" style="--i:url(assets/icons/icon-' + s.icon + '.png)"></i>') + '<b>' + s.name + '</b><small>' + s.hrs + ' 小時 · 約 ' + s.base + ' 孢子起</small><em>' + s.desc + '</em></button>').join('') + '</div><button type="button" class="btn" data-cancel="1">取消</button></div>';
          } else {
            const busy = ex.trips.filter(Boolean).map(x => x.code);
            const list = specimens.map((s, i) => i).filter(i => owned(i) && !busy.includes(keyOf(specimens[i]))).sort((a, b) => exFactor(b) - exFactor(a));
            const site = EX_SITES.find(s => s.id === exPick.site);
            h += '<div class="ex-slot pick"><b>派誰去' + site.name + '？</b><div class="ex-bugs">' + (list.length ? list.map(i => '<button type="button" class="ex-bug" data-bug="' + i + '" style="--rc:' + RARITY[rarityOf(specimens[i])].color + '"><i class="ico" style="--i:url(assets/icons/icon-' + iconOf(specimens[i], i) + '.png)"></i><b>' + esc(specimens[i].short || specimens[i].name) + '</b><small>Lv.' + level(i) + ' · 收穫 ×' + exFactor(i).toFixed(2) + '</small><small class="ex-exp">約 ' + exExpect(exPick.site, i).lo + '～' + exExpect(exPick.site, i).hi + ' 孢子 · 卵 ' + exExpect(exPick.site, i).egg + '%</small></button>').join('') : '<p class="m-sub">收集到的甲蟲都出門了。</p>') + '</div><button type="button" class="btn" data-cancel="1">取消</button></div>';
          }
        } else h += '<div class="ex-slot empty"><span>遠征隊 ' + (k + 1) + ' · 待命中</span><button type="button" class="btn go" data-new="' + k + '">派出遠征隊</button></div>';
      } else {
        const s = EX_SITES.find(x => x.id === t.site) || EX_SITES[0], i = specimens.findIndex(sp => keyOf(sp) === t.code), spec = specimens[i];
        const p = Math.min(1, (Date.now() - t.start) / (t.end - t.start)), done = exDone(t);
        const evs = exEvents(t).filter(e => p >= e[2]), ev = evs[evs.length - 1];
        h += '<div class="ex-slot' + (done ? ' done' : '') + '"><i class="ico" style="--i:url(assets/icons/icon-' + (spec ? iconOf(spec, i) : s.icon) + '.png)"></i><div class="ex-mid"><b>' + esc(spec ? spec.short || spec.name : '') + ' · ' + s.name + '</b><div class="ex-bar"><i style="width:' + (p * 100).toFixed(1) + '%"></i>' + '<span class="ex-marks">' + exEvents(t).map(e => '<i style="left:' + (e[2] * 100).toFixed(0) + '%" class="' + (p >= e[2] ? 'on' : '') + '"></i>').join('') + '</span>' + '</div><small>' + (done ? '回來了！' : '還要 ' + fmtLeft(t.end - Date.now())) + '</small>' + (ev ? '<small class="ex-ev">' + (ev[1] ? '✨ ' : '・') + ev[0] + '</small>' : '') + '</div>'
          + (done ? '<button type="button" class="btn go" data-claim="' + k + '">收成</button>' : '') + '</div>';
      }
    }
  } else if (exTab === 'league'){
    const g = lgState(), r = lgRankOf(g.pts), nx = LG_RANKS[r + 1], left = 7 - ((Math.floor(Date.now() / 864e5) + 3) % 7);
    h += '<p class="m-sub">每週一個賽季。相撲贏一場 +3 分、把對手推下去再 +1、平手 +1、輸了 -1（不會掉段）。賽季結束照這季的最高段位發獎勵。</p>';
    h += '<div class="lg-now"><span class="lg-rank r' + r + '">' + LG_RANKS[r][0] + '</span><b>' + g.pts + ' 分</b><small>' + (nx ? '再 ' + (nx[1] - g.pts) + ' 分升「' + nx[0] + '」' : '已經是最高段位了！') + ' · 本季還有 ' + left + ' 天</small></div>';
    h += '<div class="lg-ladder">' + LG_RANKS.map((x, n) => '<div class="lg-step' + (n <= lgRankOf(g.peak) ? ' got' : '') + (n === r ? ' on' : '') + '"><b>' + x[0] + '</b><small>' + x[1] + ' 分</small><em>+' + x[2] + '</em></div>').join('') + '</div>';
    if (g.pend) h += '<div class="ex-slot done"><span>上一季打到「' + LG_RANKS[g.pend.rank][0] + '」</span><button type="button" class="btn go" id="lgClaim">領取 +' + LG_RANKS[g.pend.rank][2] + '</button></div>';
    if (g.hist && g.hist.length) h += '<div class="m-sec">歷屆賽季</div><div class="lg-hist">' + g.hist.map((x, n) => '<span><small>' + (n === 0 ? '上季' : n + 1 + ' 季前') + '</small><i class="lg-rank r' + x.rank + '">' + LG_RANKS[x.rank][0] + '</i><b>' + x.peak + ' 分</b></span>').join('') + '</div>';
    h += '<div class="ex-row"><button type="button" class="btn go" id="lgGo">去相撲</button></div>';
  } else if (exTab === 'museum'){
    const sc = museumScore(), rate = visRate(), pend = visPending(), v = visState(), cap = rate * VIS_CAP_H;
    h += '<div class="ex-intro">' + exArt('museum', 'ex-hero') + '<p class="m-sub">標本收得越多、等級越高、異色越多、系列收齊，標本館的名氣就越大。參觀者會留下門票錢，最多累積 ' + VIS_CAP_H + ' 小時，記得常回來收。</p></div>';
    // 參觀人潮：名氣越高，走過的小人越多（最多 8 個）
    { const nv = Math.max(1, Math.min(8, Math.round(rate / 6) + 1)); h += '<div class="mu-walk" aria-hidden="true">' + Array.from({ length:nv }, (x, k) => '<i style="--d:' + (-k * 1.7).toFixed(1) + 's;--s:' + (9 + (k * 7) % 5) + 's;--c:' + ['#c0442a', '#3a7bc8', '#e2a326', '#7a4fc0', '#58a63a'][k % 5] + '"></i>').join('') + '</div>'; }
    { const th = museumTheme(), wl = 7 - ((Math.floor(Date.now() / 864e5) + 3) % 7);
      h += '<div class="mu-theme"><b>本週主題展：' + th.se.name + '</b><span>' + th.se.codes.map(c => { const j = specimens.findIndex(sp => sp.code === c); return j < 0 ? '' : '<i class="ico' + (owned(j) ? '' : ' off') + '" title="' + esc(owned(j) ? specimens[j].name : '？？？') + '" style="--i:url(assets/icons/icon-' + iconOf(specimens[j], j) + '.png)"></i>'; }).join('') + '</span><small>收藏了 ' + th.n + ' / ' + th.se.codes.length + ' 種 · 參觀者 +' + Math.round(th.bonus * 100) + '% · ' + wl + ' 天後換展</small></div>'; }
    h += '<div class="mu-stats"><span><b>' + sc + '</b><small>名氣</small></span><span><b>' + rate + '</b><small>每小時孢子</small></span><span><b>' + (v.total || 0).toLocaleString('en-US') + '</b><small>累計門票</small></span></div>';
    h += '<div class="ex-slot' + (pend >= 1 ? ' done' : '') + '"><div class="ex-mid"><b>門票箱 ' + pend + ' / ' + cap + '</b><div class="ex-bar"><i style="width:' + Math.min(100, pend / cap * 100).toFixed(1) + '%"></i></div><small>' + (pend >= cap ? '箱子滿了，再不收就浪費了！' : '大約有 ' + Math.max(1, Math.round(pend / 3)) + ' 位參觀者來過') + '</small></div>'
      + '<button type="button" class="btn go" id="visClaim"' + (pend < 1 ? ' disabled' : '') + '>收門票</button></div>';
    h += '<p class="m-sub">提高名氣：收集新種類、升到滿級、收集異色顏色、收齊一個系列（每個 +5）。</p>';
  } else {
    const row = (on, t, d) => '<div class="tb-row' + (on ? ' on' : '') + '"><b>' + t + '</b><span>' + d + '</span><em>' + (on ? '進行中' : '') + '</em></div>';
    // 41. 倒數：夜間、週末、下一個節日、每週換季
    const now = new Date(), hh = now.getHours(), toH = hh2 => { const d = new Date(now); d.setHours(hh2, 0, 0, 0); if (d <= now) d.setDate(d.getDate() + 1); return d - now; };
    const wd = now.getDay(), toWkend = (() => { if (wd === 6 || wd === 0){ const d = new Date(now); d.setDate(d.getDate() + (wd === 6 ? 2 : 1)); d.setHours(0, 0, 0, 0); return -(d - now); } const d = new Date(now); d.setDate(d.getDate() + (6 - wd)); d.setHours(0, 0, 0, 0); return d - now; })();
    let fest = null; for (let k = 0; k < 370 && !fest; k++){ const d = new Date(now); d.setDate(d.getDate() + k); const md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (FESTS[md]) fest = [FESTS[md], k]; }
    const wkLeft = 7 - ((Math.floor(Date.now() / 864e5) + 3) % 7);
    h += '<div class="tb-cd">'
      + '<span><small>' + (tb.night ? '夜間還有' : '離夜間還有') + '</small><b>' + fmtLeft(tb.night ? toH(5) : toH(19)) + '</b></span>'
      + '<span><small>' + (toWkend < 0 ? '週末還有' : '離週末還有') + '</small><b>' + fmtLeft(Math.abs(toWkend)) + '</b></span>'
      + (fest ? '<span><small>' + (fest[1] ? '下一個節日' : '今天是') + '</small><b>' + fest[0] + (fest[1] ? '・' + fest[1] + ' 天' : '') + '</b></span>' : '')
      + '<span><small>每週換季</small><b>' + wkLeft + ' 天後</b></span></div>';
    h += '<p class="m-sub">不同時間打開標本室，會遇到不一樣的事。</p>'
      + row(tb.night, '夜間 19:00～05:00', '開箱和羽化有機會出現只在夜裡發光的「月光」異色（第 5 種顏色）')
      + row(tb.weekend, '週末', '開箱抽到 R 時，有 15% 機率升級成 SR')
      + row(!!tb.fest, '節日' + (tb.fest ? '：' + tb.fest : ''), '遠征和標本館的孢子收入加倍（元旦、情人節、兒童節、父親節、萬聖節、平安夜、聖誕節、跨年夜）')
      + row(true, '每週主題', '每週一換一種主題甲蟲，抽到機率提高；聯賽也同一天換季');
  }
  $('exBody').innerHTML = h;
}
function openEx(tab){
  if (tab) exTab = tab;
  exPick = null; sfx.tap(); dismissAway();
  exModal.classList.add('on'); exModal.setAttribute('aria-hidden', 'false'); document.body.classList.add('modal-open');
  renderEx();
  makeExArt();
  clearInterval(exTimer); exTimer = setInterval(() => { if (!exPick) renderEx(); }, 15000);
}
function closeEx(){ clearInterval(exTimer); document.body.classList.remove('modal-open'); exModal.classList.remove('on'); exModal.setAttribute('aria-hidden', 'true'); renderExBtn(); }
$('exBtn').addEventListener('click', () => openEx());
$('exClose').addEventListener('click', () => { sfx.tap(); closeEx(); });
exModal.addEventListener('click', e => {
  if (e.target === exModal){ closeEx(); return; }
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.tab){ exTab = t.dataset.tab; exPick = null; sfx.tap(); renderEx(); }
  else if (t.dataset.new != null){ exPick = { slot:+t.dataset.new }; sfx.tap(); renderEx(); }
  else if (t.dataset.site){ exPick.site = t.dataset.site; sfx.tap(); renderEx(); }
  else if (t.dataset.bug != null){ const p = exPick; exPick = null; exSend(p.slot, p.site, +t.dataset.bug); }
  else if (t.dataset.cancel){ exPick = null; sfx.tap(); renderEx(); }
  else if (t.dataset.claim != null) exClaim(+t.dataset.claim);
  else if (t.id === 'lgClaim') lgClaim();
  else if (t.id === 'visClaim') visClaim();
  else if (t.id === 'lgGo'){ closeEx(); setTimeout(() => $('sumoBtn').click(), 150); }
  else if (t.id === 'ltGo'){ closeEx(); setTimeout(openLt, 150); }
});
setInterval(renderExBtn, 60000);

/* ══ 飼育：從卵養到成蟲出土 ══
   以下飼育知識與體型範圍為初稿，請以實際飼育資料校正。
   新增標本時不需要改這裡：會依系列或名稱判斷類群（鍬形蟲／兜蟲／天牛），用體長推算體型範圍；
   要精確設定，可在 specimens.js 該標本加上 breed:{ group:'stag'|'rhino'|'longhorn', min, max }，或 breed:{ no:'不能飼育的原因' }。 */
const BREED_GROUPS = {
  stag:     { name:'鍬形蟲', foods:{ fungus:1, wood:0.8, humus:0.35 }, temp:[20, 24], real:'鍬形蟲的幼蟲期大約 6～12 個月' },
  rhino:    { name:'兜蟲',   foods:{ humus:1, wood:0.6, fungus:0.4 }, temp:[20, 25], real:'兜蟲的幼蟲期大約 1～2 年，大型種更久' },
  longhorn: { name:'天牛',   foods:{ wood:1, fungus:0.55, humus:0.3 }, temp:[20, 25], real:'天牛幼蟲在木頭裡鑽食，幼蟲期大約 1～3 年' }
};
const FOODS = {
  fungus:{ name:'菌絲瓶', cost:20, color:'#c4a575', desc:'木屑接種菇菌' },
  wood:  { name:'朽木屑', cost:0,  color:'#a9825a', desc:'腐朽的闊葉樹木屑' },
  humus: { name:'腐植土', cost:0,  color:'#5b4632', desc:'發酵過的腐葉與木屑' }
};
const BREED_BY_CODE = {
  // min/max 是公蟲（含大顎、角）；f 是母蟲的範圍。母蟲沒有大顎和角，體長大約只有公蟲的一半
  '1000':{ min:45, max:118, f:[35, 58] }, 'JBF':{ min:40, max:100, f:[35, 55] }, '1601':{ min:45, max:111, f:[36, 54] }, 'HXM':{ min:50, max:117, f:[41, 52] },
  '1100':{ min:35, max:70, f:[25, 46] }, 'RBB':{ min:35, max:70, f:[25, 46] }, 'RGR':{ min:35, max:70, f:[25, 46] },
  'JWL':{ group:'longhorn', min:45, max:80, f:[50, 85] },   // 吉丁蟲反過來，母的比較大
  'GRB':{ no:'步行蟲的幼蟲在土裡獵食其他小蟲，不吃木屑，這裡沒辦法飼育。' },
  'BNY':{ min:55, max:105, f:[45, 60] }, '0800':{ min:70, max:130, f:[50, 72] }, '1500':{ min:40, max:70, f:[30, 45] }, 'REX':{ min:70, max:175, f:[45, 70] }, 'SAG':{ min:40, max:72, f:[38, 58] },
  'LLC':{ group:'longhorn', min:40, max:80, f:[40, 78] },   // 天牛公母體長差不多，公的觸角比較長
  '1200':{ no:'泰坦天牛的幼蟲至今沒有在野外被找到過，沒有人知道牠怎麼長大，所以無法飼育。' },
  'SCP':{ no:'帝王蠍不是昆蟲，沒有蛹期：小蠍子出生後趴在媽媽背上，之後靠一次次蛻皮長大。' },
  'TLA':{ no:'台灣長臂金龜是保育類，不能任意採集、飼養，所以這裡只收藏標本。' },
  'TLS':{ min:42, max:82, f:[30, 42] }
};
// 遊戲裡的成長時間：下面 STAGES 寫的是原本設計的小時數，實際除以 BREED_SPEED。
// 目標是 15 分鐘內能體驗完整個遊戲：完全不管（木屑吃完、溫度飄走）從卵到出土約 11 分鐘；
// 換木屑、把溫度調回適合範圍會再往前推（CARE_BOOST），照顧得勤快大約 6 分鐘。要調快或調慢，改這幾個數字
const BREED_SPEED = 240, BREED_H = h => h / BREED_SPEED;
const CARE_BOOST = { refill:40, temp:20 };   // 單位：秒，等於多長了這麼久
// 飼育工具：花孢子買一次，之後所有瓶子都有效（新玩家一開始有 500 孢子，第一輪就買得起一兩樣）
const BREED_TOOLS = {
  books:  { name:'甲蟲書架',   cost:60,  color:'#6a3a2a', desc:'點書架翻一頁甲蟲小知識', use:'點它翻一頁小知識。' },
  plants: { name:'盆栽組',     cost:80,  color:'#5ea03e', desc:'每天澆一次水，拿 5 孢子', use:'點盆栽澆水，每天一次。' },
  hygro:  { name:'牆上溫度計', cost:90,  color:'#c9a24a', desc:'指針是三瓶的平均溫度，點了看每一瓶', use:'點它看每一瓶的溫度。' },
  mist:   { name:'噴霧瓶',     cost:120, color:'#5aa8d8', desc:'推近瓶子按「噴霧」：之後 20 分鐘長快 15%', use:'推近瓶子就能按「噴霧」。' },
  feed:   { name:'大容量飼料桶', cost:150, color:'#3a6aa8', desc:'木屑多撐一半的時間，少換幾次', use:'放在下層，木屑會撐比較久。' },
  radio:  { name:'收音機',     cost:160, color:'#c8a878', desc:'點收音機換台，飼育室的配樂跟著換', use:'點它就能換台。' },
  lens:   { name:'放大鏡',     cost:180, color:'#9ab8c8', desc:'推近瓶子按「觀察」：看預估體型，還可能撿到蛻皮換孢子', use:'推近有幼蟲的瓶子，按「觀察」。' },
  thermo: { name:'恆溫墊',     cost:200, color:'#e0915a', desc:'溫度幾乎不會飄，很少需要調', use:'墊在瓶子底下，溫度不容易亂飄。' },
  lamp:   { name:'生長燈',     cost:300, color:'#e8c95a', desc:'所有瓶子長得快 25%', use:'掛在牆架下面，三個瓶子都長得比較快。' }
};
// 飼育室的牆面顏色：用孢子買，買過的可以隨時換回來
const WALL_THEMES = {
  sage:  { name:'鼠尾草綠', cost:0,   wall:'#c3d1a2', wains:0x9fb27c, strip:0x95a876 },
  cream: { name:'奶茶米',   cost:150, wall:'#e6d6b6', wains:0xb89a72, strip:0xa98c66 },
  mist:  { name:'霧藍',     cost:150, wall:'#bccbd6', wains:0x7f97a6, strip:0x7590a0 },
  rose:  { name:'乾燥玫瑰', cost:200, wall:'#ddbfb2', wains:0xa8786a, strip:0x9a6e60 },
  forest:{ name:'深林',     cost:250, wall:'#8fa486', wains:0x56704f, strip:0x4d6547 }
};
const wallNow = () => WALL_THEMES[save.roomWall] ? save.roomWall : 'sage';
const wallOwn = k => k === 'sage' || !!(save.walls && save.walls[k]);
function buyTool(k){
  const tl = BREED_TOOLS[k];
  if (hasTool(k)){ toast(tl.name + '已經在用了', 1600); return false; }
  if (save.spores < tl.cost){ sfx.wrong(); toast(tl.name + '需要 ' + tl.cost + ' 孢子，還差 ' + (tl.cost - save.spores), 2400); return false; }
  addSpores(-tl.cost);
  save.breed.tools = Object.assign({}, save.breed.tools, { [k]:1 });
  persist(); sfx.up();
  return true;
}
const hasTool = k => !!(save.breed.tools && save.breed.tools[k]);
const STAGES = [
  { id:'egg',   name:'卵',     short:'卵',   hrs:BREED_H(2),  eats:false, fact:'雌蟲把卵產在朽木或土裡，大約 2～4 週後孵化。' },
  { id:'l1',    name:'1 齡幼蟲', short:'1齡', hrs:BREED_H(4),  eats:true,  fact:'幼蟲靠蛻皮長大，每蛻一次皮就多一「齡」。' },
  { id:'l2',    name:'2 齡幼蟲', short:'2齡', hrs:BREED_H(6),  eats:true,  fact:'食量開始變大。吃的東西對不對、溫度穩不穩，都會影響之後的體型。' },
  { id:'l3',    name:'3 齡幼蟲', short:'3齡', hrs:BREED_H(10), eats:true,  fact:'最後一齡，體重大多在這時累積。成蟲有多大在幼蟲期就決定了，羽化後不會再長大。' },
  { id:'pre',   name:'前蛹',   short:'前蛹', hrs:BREED_H(2),  eats:false, fact:'幼蟲停止進食，用身體壓出一個橢圓形的「蛹室」，身體縮短、變黃。' },
  { id:'pupa',  name:'蛹',     short:'蛹',   hrs:BREED_H(6),  eats:false, fact:'最脆弱的時期。翻動蛹室可能讓牠羽化不完全，請盡量別打擾。' },
  { id:'adult', name:'剛羽化的成蟲', short:'羽化', hrs:BREED_H(2), eats:false, fact:'剛羽化時鞘翅又軟又淡，要在蛹室裡待一陣子，等身體變硬、顏色變深才會出土。' },
  { id:'out',   name:'成蟲出土', short:'出土', hrs:0, eats:false, fact:'身體變硬後，成蟲自己挖開土爬出地面。牠的體型從此固定。' }
];
const EGG_GRADES = { n:{ name:'普通卵', bonus:0 }, g:{ name:'優良卵', bonus:0.08 }, x:{ name:'極品卵', bonus:0.16 } };
const EGG_COST = 120, FOOD_HOURS = BREED_H(8), ROOM_TEMP = 27, EGG_MAX = 40;
const breedModal = $('breedModal');
let breedPeek = 0;
const specByCode = code => specimens.find(s => s.code === code);
function breedInfo(spec){
  const b = Object.assign({}, BREED_BY_CODE[spec.code] || {}, spec.breed || {});
  if (!b.group && !b.no){
    const s = SERIES.find(x => x.codes.includes(spec.code));
    b.group = s && s.id === 'stag' ? 'stag' : s && s.id === 'rhino' ? 'rhino'
      : /鍬/.test(spec.name || '') ? 'stag' : /天牛/.test(spec.name || '') ? 'longhorn' : 'rhino';
  }
  const sz = parseFloat(spec.size) || 60;   // 體型範圍：放著不管會長到 min～max 的 35%，照顧得好才更大
  if (!b.min) b.min = Math.round(sz * 0.55);
  if (!b.max) b.max = Math.round(sz * 1.12);   // 不能飼育的種類也給範圍：舊存檔或活動送的個體卡片才不會顯示 undefined
  if (!b.f) b.f = [Math.round(b.min * 0.75), Math.round(b.max * 0.55)];
  return b;
}
// 依公母取體型範圍：母蟲用 f
const sexRange = (info, sex) => sex === 'f' ? { min:info.f[0], max:info.f[1] } : { min:info.min, max:info.max };
// 公蟲尺度的體長換成母蟲尺度（落在範圍裡的相對位置不變）
const toFemMm = (info, mm) => Math.round((info.f[0] + (mm - info.min) / (info.max - info.min) * (info.f[1] - info.f[0])) * 10) / 10;
// 舊存檔：以前母蟲和公蟲用同一個體型範圍，換算成母蟲的尺寸（只做一次）
try { if (save.breed && save.breed.raised) save.breed.raised.forEach(r => { const sp = specByCode(r.code); if (!sp || r.fx || sexOf(r) !== 'f') return; r.mm = Math.max(1, toFemMm(breedInfo(sp), r.mm)); r.fx = 1; }); } catch (e){}
const breedable = spec => !breedInfo(spec).no;
const freeAdopt = () => !save.breed.free && specimens.some((s, i) => owned(i) && breedable(s));   // 第一顆卵免費領養
// 沒有懲罰、只有加速：忘了餵、溫度不對只會長得慢，體型最少也有「基本體型」；照顧得好、卵的等級高才往上加
const BASE_PCT = 0.35;   // 基本體型落在這個種類體型範圍的哪裡
// 9. 照顧紀錄：飼育筆記裡的時間軸（同樣的事 30 分鐘內只記一次）
function bLog(b, k, t){
  const L = b.log || (b.log = []), now = t || Date.now(), last = L[L.length - 1];
  if (last && last.k === k && now - last.t < 30 * 60e3) return;
  L.push({ t:now, k }); if (L.length > 40) L.splice(0, L.length - 40);
}
const DISTURB_BAD = 4;   // 蛹期打擾幾次以上會羽化不全（唯一的風險）
function breedBase(info){ return info.min + (info.max - info.min) * BASE_PCT; }
// 累代：每多一代，體型上限多 2.5%（最多到 F7），父母的體型潛力也會加進來
const genCap = (info, gen) => info.max * (1 + 0.025 * Math.min(6, Math.max(0, (gen || 1) - 1)));
function breedSize(b){
  const info0 = breedInfo(specByCode(b.code)), info = Object.assign({}, info0, { max:genCap(info0, b.gen) }), base = breedBase(info0);
  const care = Math.max(0, ((b.n ? b.nutr / b.n : 0.5) - 0.3) / 0.7);   // 平均照顧品質：0（放著不管）～1（完美）
  let bonus = Math.min(1, Math.pow(care, 1.1) + EGG_GRADES[b.grade || 'n'].bonus + (b.pot || 0) + (b.gn ? (b.gn.q.sz - 0.5) * 0.2 : 0)) - Math.min(0.15, b.disturb * 0.04);   // 體型潛力基因：±10%
  bonus = Math.max(0, bonus);
  let mm = base + (info.max - base) * bonus + Math.random() * 1.5;
  if (b.disturb >= DISTURB_BAD) mm = base - Math.random() * 1.5;   // 羽化不全：翅膀沒展開，只比基本體型小一點點
  return Math.round(Math.min(info.max, mm) * 10) / 10;
}
// 依經過的時間一步一步模擬（每 5 秒一步，成長加快後才不會一步就跳過整個階段）；關掉網頁期間也會照算
function breedSim(now){ save.breed.boxes.forEach((b, n) => { if (b) simBox(b, n, now); }); }
function simBox(b, n, now){
  const spec = specByCode(b.code);
  if (!spec){ save.breed.boxes[n] = null; return; }
  if (STAGES[b.si].id === 'out'){ b.last = now; return; }
  const g = BREED_GROUPS[breedInfo(spec).group], stepMs = 5000, sh = stepMs / 3600e3;
  let steps = Math.min(30000, Math.floor((now - b.last) / stepMs));
  while (steps-- > 0){
    b.last += stepMs;
    // 7. 室溫比較高，溫度會慢慢往上飄（約幾分鐘調一次）；有恆溫器時幾乎不會飄
    const th = hasTool('thermo');
    b.temp += (ROOM_TEMP - b.temp) * (th ? 0.004 : 0.012) + (Math.random() - 0.5) * (th ? 0.04 : 0.1);
    const d = b.temp < g.temp[0] ? g.temp[0] - b.temp : b.temp > g.temp[1] ? b.temp - g.temp[1] : 0;
    const tf = Math.max(0.35, 1 - d * 0.18), st = STAGES[b.si];
    let rate;
    if (st.eats){
      b.food.amt = Math.max(0, b.food.amt - 100 * sh / FOOD_HOURS * (hasTool('feed') ? 0.67 : 1));
      const ff = (b.food.amt > 0 ? (g.foods[b.food.type] || 0.3) : 0.15) * [1, 0.85, 0.7, 0.55][pestLv(b)];
      b.nutr += ff * tf; b.n++;
      rate = 0.45 + 0.55 * ff * tf;
    } else rate = 0.6 + 0.4 * tf;
    b.prog += sh / st.hrs * rate * (hasTool('lamp') ? 1.25 : 1) * (b.mist && b.last < b.mist ? 1.15 : 1) * (save.breed.gold && save.breed.gold[n] ? 1.1 : 1);
    if (b.prog >= 1){
      b.si++; b.prog = 0; bLog(b, 's' + b.si, b.last);
      // 化蛹時就看得出公母（公蟲的蛹有大顎的形狀），這時先決定性別
      if (STAGES[b.si].id === 'pupa'){ if (!b.sex) b.sex = Math.random() < 0.5 ? 'm' : 'f'; b.pw = 1; }
      if (STAGES[b.si].id === 'out'){ b.mm = breedSize(b); if (!b.sex) b.sex = Math.random() < 0.5 ? 'm' : 'f'; if (b.sex === 'f' && !b.fx){ b.mm = toFemMm(breedInfo(spec), b.mm); b.fx = 1; } b.last = now; break; }
    }
  }
}
// 照顧加速：換木屑、把溫度調回來，牠就多長一點（直接加進度；換階段留給模擬，長大動畫才會正常播）
function careBoost(b, sec){
  const st = STAGES[b.si];
  if (!st.hrs || st.id === 'out') return false;
  b.prog = Math.min(0.98, b.prog + sec / 3600 / st.hrs);
  return true;
}
const tempOff = (b, g) => b.temp < g.temp[0] ? g.temp[0] - b.temp : b.temp > g.temp[1] ? b.temp - g.temp[1] : 0;
function boxNeed(b){
  if (!b) return save.breed.eggs.length ? 'egg' : '';
  const st = STAGES[b.si], g = BREED_GROUPS[breedInfo(specByCode(b.code)).group];
  if (st.id === 'out') return 'out';
  if (b.pest) return 'pest';
  if (st.eats && b.food.amt < 25) return 'food';
  if (b.temp < g.temp[0] - 0.5 || b.temp > g.temp[1] + 0.5) return 'temp';
  return '';
}
function breedNeeds(){
  const needs = save.breed.boxes.map(boxNeed);
  return ['out', 'pest', 'food', 'temp', 'egg'].find(k => needs.includes(k)) || '';
}
// 偶發事件：每分鐘最多擲一次，同一瓶至少隔 3 分鐘（一輪大約遇到一次）
function rollPests(){
  const now = Date.now();
  if (now - (save.breed.pestRoll || 0) < 60e3) return;
  save.breed.pestRoll = now;
  save.breed.boxes.forEach(b => { if (b && STAGES[b.si].eats && !b.pest && now - (b.pestT || 0) > 180e3 && Math.random() < 0.1){ b.pest = Math.random() < 0.5 ? 'mite' : 'mold'; b.pestT = now; } });
  persist();
}
// 蟲害等級：剛長 1、放超過 3 分鐘 2、超過 9 分鐘 3
function pestLv(b){ if (!b || !b.pest) return 0; const hr = (Date.now() - (b.pestT || Date.now())) / 3600e3; return hr < 0.05 ? 1 : hr < 0.15 ? 2 : 3; }
const PEST_TXT = { mite:['瓶壁上爬了一些小蟎', '蟎越來越多了', '整個瓶壁都是蟎'], mold:['木屑表面長了一點霉', '霉斑越長越大', '整個表面都發霉了'] };
function eggBadge(){
  const nL = save.breed.eggs.filter(e => e.stage === 'larva').length, nE = save.breed.eggs.length - nL;
  return (nE ? '卵' + nE : '') + (nE && nL ? ' ' : '') + (nL ? '幼' + nL : '');
}
function renderBreedBadge(){
  { const d = document.getElementById('brPairDot'); if (d) d.hidden = !pairsReady(); }
  rollPests();
  const need = breedNeeds(), el = $('breedCount'), busy = save.breed.boxes.filter(Boolean).length;
  el.classList.toggle('alert', !!need && need !== 'egg');
  const urgent = save.breed.boxes.some(b => pestLv(b) >= 3);
  el.classList.toggle('urgent', urgent);
  $('breedBtn').classList.toggle('urgent', urgent);
  const pb = save.breed.boxes.find(b => b && b.pest), fresh = save.breed.boxes.some(b => b && b.seen != null && b.si > b.seen);
  el.textContent = need === 'out' ? '出土' : need === 'pest' ? (pb && pb.pest === 'mite' ? '有蟎' : '發霉') : need === 'food' ? '餵食' : need === 'temp' ? '溫度'
    : fresh ? '長大' : pairsReady() ? '配對' : '';
  $('breedBtn').title = '飼育箱：從卵養到出土' + (save.breed.eggs.length ? ' · 卵盒 ' + eggBadge() : '') + (busy ? ' · 飼育中 ' + busy + '/3' : '');
  el.classList.toggle('fresh', !need && (fresh || pairsReady()));
  if (urgent) el.textContent = save.breed.boxes.find(b => pestLv(b) >= 3).pest === 'mite' ? '蟎很多' : '霉很多';
}
let breedSel = 0, breedView = 'box';   // breedView：'box' 飼育箱、'cards' 卡冊
// 飼育卡：每隻養出來的個體一張。體長就是力量，照顧品質換成星等，羽化不全會蓋章
function cardStats(r){
  const spec = specByCode(r.code), info = spec ? breedInfo(spec) : { group:'rhino' };
  const pct = Math.max(0, Math.min(1, r.pct || 0));
  return {
    spec, rar: spec ? rarityOf(spec) : 'R', group: BREED_GROUPS[info.group] ? BREED_GROUPS[info.group].name : '',
    pow: Math.round(r.mm),
    grade: Math.min(5, 1 + Math.floor(pct * 5)),
    vig: Math.round((r.bad ? 35 : 60) + pct * 40)   // 活力：照顧越好越高，羽化不全扣分
  };
}
let breedCard = -1, breedSort = 'pow', breedStack = '', eggSort = 'grade', breedSex = '', breedCmp = [];
// 依目前的排序把同一種收成一疊；展開的那疊前面放一個「收起」標頭
function stackList(list){
  const groups = new Map();
  list.forEach(x => { if (!groups.has(x.r.code)) groups.set(x.r.code, []); groups.get(x.r.code).push(x); });
  const out = [];
  groups.forEach((g, code) => {
    if (g.length === 1) out.push(Object.assign({ cnt:1 }, g[0]));
    else if (breedStack === code){ out.push(Object.assign({ head:true, cnt:g.length }, g[0])); g.forEach(x => out.push(Object.assign({ cnt:1 }, x))); }
    else out.push(Object.assign({ cnt:g.length }, g[0]));
  });
  return out;
}
const CARD_SORTS = [['pow', '力量'], ['mm', '體長'], ['new', '最新'], ['kind', '種類']];
function cardSexBar(){
  return '<div class="bc-sort-btns bc-sex">' + [['', '全部'], ['m', '♂ 公'], ['f', '♀ 母']].map(([k, t]) => '<button type="button" data-csex="' + k + '" class="' + (breedSex === k ? 'on' : '') + '" aria-pressed="' + (breedSex === k) + '">' + t + '</button>').join('') + '</div>';
}
// 比較：最多 3 張並排看數值，最好的那格標綠
function cmpHtml(){
  breedCmp = breedCmp.filter(n => save.breed.raised[n]);
  if (breedCmp.length < 2) return breedCmp.length ? '<div class="m-sub bc-cmp-tip">已選 1 張比較，再選一張（打開卡片按「比較」）</div>' : '';
  const rs = breedCmp.map(n => ({ n, r:save.breed.raised[n], s:cardStats(save.breed.raised[n]) }));
  const row = (k, f, hi) => { const v = rs.map(f), best = hi == null ? null : Math.max(...v.map(Number));
    return '<tr><th>' + k + '</th>' + v.map(x => '<td' + (best != null && Number(x) === best ? ' class="best"' : '') + '>' + x + '</td>').join('') + '</tr>'; };
  return '<div class="bc-cmp"><div class="bcd-head"><b>比較 ' + rs.length + ' 張</b><button type="button" class="btn" data-cmpclr="1">清除</button></div><table>'
    + '<tr><th></th>' + rs.map(x => '<td><b>' + esc(x.s.spec ? (x.s.spec.short || x.s.spec.name) : x.r.code) + '</b> ' + (sexOf(x.r) === 'm' ? '♂' : '♀') + '</td>').join('') + '</tr>'
    + row('體長', x => x.r.mm.toFixed(1), 1) + row('力量', x => x.s.pow, 1) + row('活力', x => x.s.vig, 1) + row('星等', x => x.s.grade, 1) + row('代數', x => 'F' + (x.r.gen || 1))
    + '</table></div>';
}
function cardDetail(r){
  const s = specByCode(r.code), info = sexRange(breedInfo(s), sexOf(r)), pct = Math.max(0, Math.min(1, (r.mm - info.min) / (info.max - info.min)));
  const ci = save.breed.raised.indexOf(r), inC = breedCmp.includes(ci);
  return '<div class="bc-detail"><div class="bcd-head"><b>' + esc(s ? s.name : r.code) + '</b><span>' + r.date + ' 收進標本櫃</span><button type="button" class="btn bc-cmpb' + (inC ? ' on' : '') + '" data-cmp="' + ci + '" aria-pressed="' + inC + '">' + (inC ? '取消比較' : '比較') + '</button></div>'
    + '<div class="bcd-row"><span><small>花了</small>' + (r.days ? r.days + ' 天' : '—') + '</span><span><small>卵</small>' + (EGG_GRADES[r.grade || 'n'] || EGG_GRADES.n).name + '</span><span><small>打擾</small>' + (r.disturb != null ? r.disturb + ' 次' : '—') + '</span></div>'
    + '<div class="bcd-size"><small>體長落點　' + info.min + '～' + info.max + ' mm</small><div class="bcd-bar"><i style="left:' + (pct * 100).toFixed(1) + '%"></i></div><b>' + r.mm.toFixed(1) + ' mm</b>' + (r.pct >= 0.9 ? '<em>大型個體</em>' : '') + '</div>'
    + (r.wts && r.wts.length ? weightChart(r.wts, r.code) : '<div class="m-sub">這隻沒有秤重紀錄。下次在飼育室用磅秤秤一秤，就會留下成長曲線。</div>')
    + (r.bad ? '<div class="m-sub">蛹期被打擾太多次，羽化不全。</div>' : '')
    + geneHtml(r)
    + lineageHtml(r)
    + '</div>';
}
/* ── 基因培養 ──
   每隻個體有一組基因（存在卵、飼育瓶、成蟲卡上，配對時一半來自父、一半來自母）：
   ・外觀基因（孟德爾遺傳，一對等位基因）：黑化 M（顯性）、紅化 r（隱性）、白化 a（隱性，很稀有）、金屬光澤 G（不完全顯性：GG 強、Gg 中）
   ・數值基因（多基因，取父母平均再加一點隨機）：體型潛力、大顎／角長、體寬、力量、耐力
   沒有定序前只看得到外觀（表現型），定序後才知道帶了哪些隱性基因；定序過的等位基因會收進基因庫，實驗室可以把它剪接進卵裡 */
const LOCI = [
  { k:'M', name:'黑化', A:'M', a:'m', p:0.1, kind:'dom', tag:'黑化', desc:'顯性：只要帶一個 M 就會變黑' },
  { k:'R', name:'紅化', A:'R', a:'r', p:0.72, kind:'rec', tag:'紅化', desc:'隱性：兩個 r 才會變紅' },
  { k:'W', name:'白化', A:'W', a:'w', p:0.92, kind:'rec', tag:'白化', desc:'隱性而且稀有：兩個 w 才會變成乳白色' },
  { k:'G', name:'光澤', A:'G', a:'g', p:0.25, kind:'inc', tag:'光澤', desc:'不完全顯性：Gg 有光澤、GG 強烈金屬光澤' }
];
const QG = [['sz', '體型潛力'], ['jw', '大顎／角'], ['bd', '體寬'], ['pw', '力量'], ['st', '耐力']];
const GENE_DEX = [
  ['黑化', '全身變成深黑色'], ['紅化', '帶紅褐色調'], ['白化', '乳白色的稀有個體'], ['光澤', '表面有金屬光澤'], ['強光澤', '像鍍了一層金屬'],
  ['暗紅', '黑化＋紅化：深酒紅色'], ['珍珠', '白化＋強光澤：珍珠般的光'], ['巨顎', '大顎／角特別長'], ['寬體', '身體特別寬厚'], ['怪力', '力量基因頂尖']
];
const GENE_DEX_REWARD = 60, SEQ_COST = 40, MUT_COST = 80, SPLICE_COST = 150;
const gRnd = () => { let s = 0; for (let k = 0; k < 4; k++) s += Math.random(); return (s - 2) / 2; };   // 近似常態分布，約 -1～1
const clamp01 = x => Math.max(0, Math.min(1, x));
function wildGenome(){
  const gn = { q:{} };
  LOCI.forEach(L => { gn[L.k] = [0, 1].map(() => Math.random() < L.p ? L.A : L.a).sort().join(''); });
  QG.forEach(([k]) => { gn.q[k] = Math.round(clamp01(0.5 + gRnd() * 0.22) * 100) / 100; });
  return gn;
}
function genome(o){ if (!o.gn){ o.gn = wildGenome(); persist(); } return o.gn; }
// 配對：每個外觀基因從父母各隨機拿一個；1% 機率突變。數值基因＝父母平均＋隨機，偶爾大突變
function crossGenome(a, b){
  const gn = { q:{} };
  LOCI.forEach(L => {
    let x = a[L.k][Math.random() < 0.5 ? 0 : 1], y = b[L.k][Math.random() < 0.5 ? 0 : 1];
    if (Math.random() < 0.01) x = x === L.A ? L.a : L.A;
    gn[L.k] = [x, y].sort().join('');
  });
  QG.forEach(([k]) => { let v = (a.q[k] + b.q[k]) / 2 + gRnd() * 0.09; if (Math.random() < 0.04) v += (Math.random() < 0.5 ? -1 : 1) * 0.25; gn.q[k] = Math.round(clamp01(v) * 100) / 100; });
  return gn;
}
// 表現型：這組基因看起來是什麼樣子
function phenoOf(gn){
  const has = (L, al) => gn[L].indexOf(al) >= 0, two = (L, al) => gn[L] === al + al;
  const t = { mel:has('M', 'M'), red:two('R', 'r'), pale:two('W', 'w'), gloss:two('G', 'G') ? 2 : has('G', 'G') ? 1 : 0, q:gn.q };
  const tags = [];
  if (t.pale) tags.push(t.gloss === 2 ? '珍珠' : '白化');
  else if (t.mel && t.red) tags.push('暗紅');
  else { if (t.mel) tags.push('黑化'); if (t.red) tags.push('紅化'); }
  if (t.gloss === 2 && !(t.pale)) tags.push('強光澤'); else if (t.gloss === 1) tags.push('光澤');
  if (gn.q.jw >= 0.8) tags.push('巨顎');
  if (gn.q.bd >= 0.8) tags.push('寬體');
  if (gn.q.pw >= 0.85) tags.push('怪力');
  t.tags = tags; return t;
}
// 沒定序時看得出來的基因型：隱性性狀表現出來＝一定是兩個隱性；其他的打問號
function shownGeno(gn, seq){
  return LOCI.map(L => {
    const g = gn[L.k];
    if (seq) return g;
    if (L.kind === 'rec') return g === L.a + L.a ? g : L.A + '?';
    if (L.kind === 'dom') return g.indexOf(L.A) >= 0 ? L.A + '?' : L.a + L.a;
    return g;   // 不完全顯性：外觀就看得出來
  });
}
// 一個親代在某個基因上「傳給下一代 A 的機率」：定序過就照實際；沒定序就用族群頻率推（顯性外觀時可能是 AA 或 Aa）
function passA(gn, seq, L){
  const g = gn[L.k];
  if (seq || L.kind === 'inc') return (g[0] === L.A ? 0.5 : 0) + (g[1] === L.A ? 0.5 : 0);
  if (L.kind === 'rec'){ if (g === L.a + L.a) return 0; const p = L.p, q = 1 - p, hom = p * p / (p * p + 2 * p * q); return hom + (1 - hom) * 0.5; }
  if (g.indexOf(L.A) < 0) return 0;
  const p = L.p, q = 1 - p, hom = p * p / (p * p + 2 * p * q); return hom + (1 - hom) * 0.5;
}
// 配對預測：每個外觀性狀出現的機率，數值基因的預估值
function predictCross(a, b){
  const ga = genome(a), gb = genome(b), out = [];
  LOCI.forEach(L => {
    const pa = passA(ga, a.seq, L), pb = passA(gb, b.seq, L), AA = pa * pb, aa = (1 - pa) * (1 - pb), Aa = 1 - AA - aa;
    if (L.kind === 'dom') out.push([L.tag, AA + Aa]);
    else if (L.kind === 'rec') out.push([L.tag, aa]);
    else { out.push(['光澤', Aa]); out.push(['強光澤', AA]); }
  });
  const q = {}; QG.forEach(([k]) => { q[k] = (ga.q[k] + gb.q[k]) / 2; });
  return { odds:out, q };
}
function geneBank(){
  if (!save.genes){   // 第一次啟用基因系統：已經養過的個體也算進圖鑑（不另外發孢子）
    save.genes = { bank:{}, dex:{} };
    (save.breed && save.breed.raised || []).forEach(r => phenoOf(genome(r)).tags.forEach(t => { if (GENE_DEX.some(d => d[0] === t)) save.genes.dex[t] = save.genes.dex[t] || r.date || dayStr(0); }));
    persist();
  }
  return save.genes;
}
function bankAlleles(gn){ const g = geneBank(); LOCI.forEach(L => { gn[L.k].split('').forEach(al => { g.bank[al] = 1; }); }); }
// 收集基因圖鑑：新的表現型第一次出現時給孢子
function noteGeneDex(gn){
  const g = geneBank(), got = phenoOf(gn).tags.filter(t => !g.dex[t] && GENE_DEX.some(d => d[0] === t));
  got.forEach(t => { g.dex[t] = dayStr(0); });
  if (got.length){ persist(); setTimeout(() => { toast('🧬 基因圖鑑新收錄：' + got.join('、') + '　+' + GENE_DEX_REWARD * got.length + ' 孢子', 3400); addSpores(GENE_DEX_REWARD * got.length); }, 900); }
}
// 3D 外觀：體色、光澤、體寬、大顎長度（大顎要有骨架才能拉長）
// 13. 羽化不全：背上的鞘翅微微撐開、有一點皺（不管頭朝哪邊都適用：只動上半身，往兩側張開）
function warpBad(g){
  if (!g || g.userData.warped) return; g.userData.warped = 1;
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), v = new THREE.Vector3(), lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9);
  const meshes = [];
  g.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes.position) meshes.push(o); });
  meshes.forEach(o => { const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), P = o.geometry.attributes.position; o.userData.rel = rel;
    for (let k = 0; k < P.count; k += 3){ v.fromBufferAttribute(P, k).applyMatrix4(rel); lo.min(v); hi.max(v); } });
  const sz = new THREE.Vector3().subVectors(hi, lo), mid = (lo.y + hi.y) / 2, cx = (lo.x + hi.x) / 2, cz = (lo.z + hi.z) / 2, big = Math.max(sz.x, sz.z), long = sz.x >= sz.z;
  meshes.forEach(o => {
    o.geometry = o.geometry.clone();
    const P = o.geometry.attributes.position, rel = o.userData.rel, back = new THREE.Matrix4().copy(rel).invert();
    for (let k = 0; k < P.count; k++){
      v.fromBufferAttribute(P, k).applyMatrix4(rel);
      const h = (v.y - mid) / Math.max(1e-6, hi.y - mid);
      if (h > 0){
        const lat = long ? v.z - cz : v.x - cx, along = long ? v.x - cx : v.z - cz;
        const open = h * h * big * 0.035 * Math.sign(lat), wr = Math.sin(along / big * 31) * Math.sin(lat / big * 23) * h * big * 0.012;
        if (long) v.z += open; else v.x += open;
        v.y += wr + h * Math.abs(lat) / big * big * 0.04;
      }
      v.applyMatrix4(back); P.setXYZ(k, v.x, v.y, v.z);
    }
    P.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere();
    delete o.userData.rel;
  });
}
function applyGenes(g, gn, rig){
  if (!g || !gn) return;
  const t = phenoOf(gn);
  g.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map(m => {
      if (!m.color) return m;
      const c = m.clone();
      if (t.pale){ c.color.setRGB(2.1, 1.95, 1.7); if (c.emissive) c.emissive.setRGB(0.09, 0.08, 0.065); }
      else if (t.mel && t.red) c.color.setRGB(0.75, 0.22, 0.16);
      else if (t.mel) c.color.multiplyScalar(0.32);
      else if (t.red) c.color.setRGB(1.55, 0.6, 0.38);
      if (t.gloss && c.roughness != null){ c.roughness *= t.gloss === 2 ? 0.3 : 0.6; c.metalness = Math.min(1, (c.metalness || 0) + (t.gloss === 2 ? 0.55 : 0.25)); if (c.envMapIntensity != null) c.envMapIntensity = (c.envMapIntensity || 1) * (t.gloss === 2 ? 1.8 : 1.3); }
      return c;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  });
  const bw = 0.92 + 0.16 * gn.q.bd;
  if (rig && rig.fwd){ if (Math.abs(rig.fwd.x) > 0.5) g.scale.z *= bw; else g.scale.x *= bw; }
  if (rig) rig.parts.forEach(p => { if (p.kind === 'jaw') p.b0.scale.setScalar(0.82 + 0.45 * gn.q.jw); });
}
const qBar = (k, v) => '<div class="gq"><small>' + QG.find(x => x[0] === k)[1] + '</small><span><i style="width:' + Math.round(v * 100) + '%"></i></span><b>' + Math.round(v * 100) + '</b></div>';
const geneTags = t => t.tags.length ? t.tags.map(x => '<span class="g-tag">' + x + '</span>').join('') : '<span class="g-tag plain">野生型</span>';
// 卡冊裡每隻的基因欄
function geneHtml(r){
  const gn = genome(r), t = phenoOf(gn), sg = shownGeno(gn, r.seq);
  return '<div class="gene-box"><div class="gene-head"><span class="m-sec">🧬 基因</span>' + geneTags(t) + '</div>'
    + '<div class="geno">' + LOCI.map((L, n) => '<span title="' + L.desc + '"><small>' + L.name + '</small><b>' + sg[n].split('').map(c => c === '?' ? '<i>?</i>' : c).join('') + '</b></span>').join('') + '</div>'
    + '<div class="gqs">' + QG.map(([k]) => qBar(k, gn.q[k])).join('') + '</div>'
    + (r.seq ? '<div class="m-sub">已定序：等位基因已收進基因庫，可以在實驗室剪接進卵裡。</div>'
      : '<button type="button" class="btn" data-seq="' + save.breed.raised.indexOf(r) + '">定序基因（' + SEQ_COST + ' 孢子）</button><div class="m-sub">定序後會知道牠帶了哪些隱性基因（打問號的地方），配對預測也會更準。</div>')
    + '</div>';
}
// 配對預測（在配對按鈕上方）
function crossHtml(r, mate){
  const pr = predictCross(r, mate), show = pr.odds.filter(x => x[1] >= 0.005);
  return '<div class="gene-cross"><b>後代預測</b><div class="gc-odds">' + (show.length ? show.map(([t, p]) => '<span><em>' + t + '</em>' + (p >= 0.995 ? '100' : Math.max(1, Math.round(p * 100))) + '%</span>').join('') : '<span>大多是野生型外觀</span>') + '</div>'
    + '<div class="gc-q">' + QG.map(([k, nm]) => nm + ' ≈' + Math.round(pr.q[k] * 100)).join(' · ') + '</div>'
    + (!r.seq || !mate.seq ? '<div class="m-sub">有一方還沒定序，機率是用常見基因頻率估的。</div>' : '') + '</div>';
}
// 基因圖鑑
function geneDexHtml(){
  const g = geneBank(), n = GENE_DEX.filter(d => g.dex[d[0]]).length;
  return '<details class="gene-dex"><summary><span class="gd-t">🧬 基因圖鑑 <b>' + n + '</b> / ' + GENE_DEX.length + '</span> <span class="gd-bank">基因庫 ' + Object.keys(g.bank).length + ' 種等位基因</span></summary><div class="gd-grid">'
    + GENE_DEX.map(([t, d]) => '<span class="' + (g.dex[t] ? 'on' : '') + '"><b>' + (g.dex[t] ? t : '？？') + '</b><small>' + (g.dex[t] ? d : '還沒養出來') + '</small></span>').join('')
    + '</div><div class="m-sub">養出新的性狀（出土時）就會收錄，每種第一次 +' + GENE_DEX_REWARD + ' 孢子。隱性性狀要父母都帶著才會出現：先定序，找出帶因的個體再配對。</div></details>';
}
// 實驗室：對卵操作（定序、誘變、剪接）
let labEgg = -1, labMode = false;
function labHtml(){
  const e = save.breed.eggs[labEgg];
  if (!e) return '';
  const gn = genome(e), t = phenoOf(gn), s = specByCode(e.code), bank = geneBank().bank;
  const sg = shownGeno(gn, e.seq);
  return '<div class="gene-lab"><div class="gene-head"><span class="m-sec">🔬 基因實驗室</span><b>' + esc(s ? s.name : e.code) + (e.gen > 1 ? ' F' + e.gen : '') + '</b><button type="button" class="btn" data-labx="1">關閉</button></div>'
    + '<div class="geno">' + LOCI.map((L, n) => '<span title="' + L.desc + '"><small>' + L.name + '</small><b>' + sg[n].split('').map(c => c === '?' ? '<i>?</i>' : c).join('') + '</b>'
      + (e.seq ? '<em>' + [0, 1].map(slot => { const cur = gn[L.k][slot], alt = cur === L.A ? L.a : L.A; return bank[alt] ? '<button type="button" class="g-spl" data-spl="' + L.k + slot + '" title="把這一個 ' + cur + ' 換成 ' + alt + '（' + SPLICE_COST + ' 孢子）">' + cur + '→' + alt + '</button>' : ''; }).join('') + '</em>' : '') + '</span>').join('') + '</div>'
    + '<div class="gene-head">預計外觀 ' + (e.seq ? geneTags(t) : '<span class="g-tag plain">定序後才知道</span>') + '</div>'
    + (e.seq ? '<div class="gqs">' + QG.map(([k]) => qBar(k, gn.q[k])).join('') + '</div>' : '')
    + '<div class="lab-acts">'
    + (e.seq ? '' : '<button type="button" class="btn go" data-lab="seq">定序（' + SEQ_COST + ' 孢子）</button>')
    + '<button type="button" class="btn" data-lab="mut">誘變照射（' + MUT_COST + ' 孢子）</button></div>'
    + '<div class="m-sub">誘變：隨機改變一項數值基因（可能變好也可能變差），還有 15% 機率讓一個外觀基因突變。<br>剪接：定序後，把基因庫裡有的等位基因換進來（基因庫來自定序過的個體）。每次換一個，' + SPLICE_COST + ' 孢子。</div></div>';
}
function labAct(kind, arg){
  const e = save.breed.eggs[labEgg]; if (!e) return;
  const gn = genome(e), cost = kind === 'seq' ? SEQ_COST : kind === 'mut' ? MUT_COST : SPLICE_COST;
  if (save.spores < cost){ sfx.wrong(); toast('需要 ' + cost + ' 孢子，還差 ' + (cost - save.spores), 2400); return; }
  addSpores(-cost);
  if (kind === 'seq'){ e.seq = 1; bankAlleles(gn); sfx.up(); toast('定序完成，等位基因收進基因庫了', 2200); }
  else if (kind === 'mut'){
    const [k, nm] = QG[Math.floor(Math.random() * QG.length)], d = gRnd() * 0.3;
    gn.q[k] = Math.round(clamp01(gn.q[k] + d) * 100) / 100;
    let msg = nm + (d >= 0 ? ' +' : ' ') + Math.round(d * 100);
    if (Math.random() < 0.15){ const L = LOCI[Math.floor(Math.random() * LOCI.length)], slot = Math.random() < 0.5 ? 0 : 1, al = gn[L.k].split(''); al[slot] = al[slot] === L.A ? L.a : L.A; gn[L.k] = al.sort().join(''); msg += '，' + L.name + '基因突變了！'; }
    bugVoice.buzz(0, 0.5); bell(1800, 0.3, 0.6, 0.03); toast('照射完成：' + msg, 2600);
  } else {
    const L = LOCI.find(x => x.k === arg[0]), slot = +arg[1], al = gn[L.k].split(''), alt = al[slot] === L.A ? L.a : L.A;
    if (!geneBank().bank[alt]){ addSpores(cost); return; }
    al[slot] = alt; gn[L.k] = al.sort().join(''); sfx.up(); toast(L.name + '基因剪接完成：現在是 ' + gn[L.k], 2400);
  }
  persist(); renderBreed();
}

/* ── 累代飼育：同種的 ♂ 和 ♀ 配對產卵，下一代（F2、F3…）體型上限更高；父母越大，卵越好 ── */
// 舊紀錄沒有公母：用這張卡自己的資料算出固定的公母，不會每次打開都變
function sexOf(r){
  if (!r.sex){ let x = 0; const s = r.code + '|' + r.mm + '|' + r.date + '|' + (r.days || 0); for (let k = 0; k < s.length; k++) x = (x * 31 + s.charCodeAt(k)) | 0; r.sex = (x >>> 3) % 2 ? 'm' : 'f'; persist(); }
  return r.sex;
}
function pairCount(){ const c = {}; save.breed.raised.forEach(r => { if (!r.used && !r.bad){ const k = c[r.code] || (c[r.code] = {}); k[sexOf(r)] = 1; } }); return Object.values(c).filter(k => k.m && k.f).length; }
function pairsReady(){ return save.breed.raised.some(r => !r.used && !r.bad && mateFor(r)); }
const SEX = { m:'♂ 公', f:'♀ 母' };
function mateFor(r){
  const want = sexOf(r) === 'm' ? 'f' : 'm';
  return save.breed.raised.filter(x => x !== r && x.code === r.code && !x.used && !x.bad && sexOf(x) === want).sort((a, b) => b.mm - a.mm)[0] || null;
}
function lineageHtml(r){
  const gen = r.gen || 1, mate = !r.used && !r.bad ? mateFor(r) : null, next = Math.max(gen, mate ? mate.gen || 1 : 1) + 1;
  const info = breedInfo(specByCode(r.code));
  let act;
  if (r.bad) act = '<div class="m-sub">羽化不全的個體不能配對。</div>';
  else if (r.used) act = '<div class="m-sub">這隻已經配對產過卵了。</div>';
  else if (mate) act = '<button type="button" class="btn go" data-gopair="' + save.breed.raised.indexOf(r) + '">去培育室配對 ›</button><span class="m-sub">有同種的' + (sexOf(r) === 'm' ? ' ♀ 母' : ' ♂ 公') + '可以配對</span>'
    + '<div class="m-sub">會產下 2～4 顆 F' + next + ' 的卵。F' + next + ' 最大可以長到 ' + genCap(info, next).toFixed(1) + ' mm。</div>';
  else act = '<div class="m-sub">再養出一隻' + (sexOf(r) === 'm' ? ' ♀ 母' : ' ♂ 公') + '的同種，就能配對產下一代。</div>';
  return '<div class="bcd-line"><span class="sx sx-' + sexOf(r) + '">' + SEX[sexOf(r)] + '</span><span class="gen">F' + gen + '</span><small>第 ' + gen + ' 代</small>' + (r.sh != null ? '<span class="sh-tag">✦ ' + SHINY_TINTS[r.sh][0] + '異色</span>' : '') + '</div>'
    + (r.sh != null && !r.used && !r.bad ? '<div class="m-sub">異色會遺傳：配對產下的卵有 30% 帶著牠的顏色（兩隻都是異色 55%）。</div>' : '')
    + (r.par ? '<div class="bcd-ped"><span>血統</span>♂ 父 <b>' + r.par[0].toFixed(1) + '</b> mm　×　♀ 母 <b>' + r.par[1].toFixed(1) + '</b> mm' + (r.mm > Math.max(r.par[0], r.par[1]) ? '<em>超越父母</em>' : '') + '</div>' : '') + act;
}
function pairBreed(r, pick){
  const mate = pick || mateFor(r);
  if (!mate || r.used || r.bad || mate.used || mate.bad || mate.code !== r.code || sexOf(mate) === sexOf(r)) return;
  const room = EGG_MAX - save.breed.eggs.length;
  if (room <= 0){ sfx.wrong(); toast('卵盒滿了（' + EGG_MAX + ' 個），先把一些卵放進飼育瓶', 2600); return; }
  const info = breedInfo(specByCode(r.code)), frac = x => { const g = sexRange(info, sexOf(x)); return Math.max(0, Math.min(1.2, (x.mm - g.min) / (g.max - g.min))); };
  const avg = (frac(r) + frac(mate)) / 2, gen = Math.max(r.gen || 1, mate.gen || 1) + 1;
  const n = Math.min(room, 2 + Math.floor(Math.random() * 3));
  let shEggs = 0;
  for (let k = 0; k < n; k++){
    const x = Math.random() * 0.25 + avg;
    const dad = sexOf(r) === 'm' ? r : mate, mom = dad === r ? mate : r;
    const egg = { code:r.code, par:[dad.mm, mom.mm], grade:x > 0.95 ? 'x' : x > 0.7 ? 'g' : 'n', gen, pot:Math.round(Math.max(0, Math.min(0.15, (avg - 0.5) * 0.3)) * 100) / 100, gn:crossGenome(genome(dad), genome(mom)) };
    // 異色遺傳：父母有一隻是異色 30%、兩隻都是 55% 會遺傳到其中一隻的顏色；都不是也有 2% 突變
    const tints = [r.sh, mate.sh].filter(t => t != null);
    if (tints.length && Math.random() < (tints.length > 1 ? 0.55 : 0.3)){ egg.sh = tints[Math.floor(Math.random() * tints.length)]; shEggs++; }
    else if (Math.random() < 0.02){ egg.sh = Math.floor(Math.random() * 4); shEggs++; }
    save.breed.eggs.push(egg);
  }
  r.used = mate.used = 1;
  persist(); sfx.up();
  toast('配對成功！產下 ' + n + ' 顆 F' + gen + ' 的卵' + (shEggs ? '，其中 ' + shEggs + ' 顆帶著異色血統 ✦' : '') + '，放進卵盒了', 3200);
  renderBreed(); renderBreedBadge();
}
/* ── 配對頁：獨立的一頁，選種類 → 挑一隻 ♂、一隻 ♀ → 看後代預測 → 配對 ── */
let pairCode = '', pairM = -1, pairF = -1;
const pairable = r => !r.used && !r.bad;
function pairPick(){
  const R = save.breed.raised, kinds = {};
  R.forEach(r => { if (!pairable(r)) return; const k = kinds[r.code] || (kinds[r.code] = { m:0, f:0, bm:0, bf:0 }), sx = sexOf(r); k[sx]++; k['b' + sx] = Math.max(k['b' + sx], r.mm); });
  const codes = Object.keys(kinds).sort((a, b) => (Math.min(kinds[b].m, kinds[b].f) > 0) - (Math.min(kinds[a].m, kinds[a].f) > 0));
  if (!kinds[pairCode]) pairCode = codes[0] || '';
  const best = sx => R.filter(r => r.code === pairCode && pairable(r) && sexOf(r) === sx).sort((a, b) => b.mm - a.mm)[0];
  const ok = (n, sx) => { const r = R[n]; return r && r.code === pairCode && pairable(r) && sexOf(r) === sx; };
  if (!ok(pairM, 'm')){ const b = best('m'); pairM = b ? R.indexOf(b) : -1; }
  if (!ok(pairF, 'f')){ const b = best('f'); pairF = b ? R.indexOf(b) : -1; }
  return { kinds, codes };
}
function pairHtml(){
  const R = save.breed.raised, { kinds, codes } = pairPick();
  let h = '<div class="pr-intro"><b>累代配對</b><span>挑同種的一隻 ♂ 公、一隻 ♀ 母（都要是從卵養到出土的成蟲），產下 2～4 顆下一代的卵。父母越大，卵越好；外觀基因一半來自父、一半來自母。</span></div>';
  if (!codes.length){
    const used = R.filter(r => r.used).length;
    return h + '<div class="fact">還沒有可以配對的成蟲。<br>把卵養到出土，就會得到有公有母的成蟲；同種的一公一母就能在這裡配對。' + (used ? '<br><small>（已經配對過的 ' + used + ' 隻不能再配）</small>' : '') + '</div>';
  }
  h += '<div class="pr-kinds">' + codes.map(c => { const sp = specByCode(c), k = kinds[c], ready = k.m && k.f;
    return '<button type="button" data-pkind="' + c + '" class="' + (c === pairCode ? 'on' : '') + (ready ? ' ready' : '') + '"><b>' + esc(sp ? sp.short || sp.name : c) + '</b><small>♂ ' + k.m + (k.bm ? '（' + Math.round(k.bm) + '）' : '') + ' · ♀ ' + k.f + (k.bf ? '（' + Math.round(k.bf) + '）' : '') + '</small></button>'; }).join('') + '</div>';
  const row = (sx, sel) => {
    const list = R.map((r, n) => ({ r, n })).filter(x => x.r.code === pairCode && pairable(x.r) && sexOf(x.r) === sx).sort((a, b) => b.r.mm - a.r.mm);
    if (!list.length){
      // 5. 還缺哪一邊：卵盒裡有同種的卵就帶去實驗室看，沒有就回飼育室養
      const eggs = save.breed.eggs.filter(e => e.code === pairCode).length, inBox = save.breed.boxes.filter(b => b && b.code === pairCode && STAGES[b.si].id !== 'out').length;
      return '<div class="pr-none">還缺一隻 ' + (sx === 'm' ? '♂' : '♀') + '<small>' + (inBox ? '飼育瓶裡有 ' + inBox + ' 隻同種正在長大，養到出土就知道公母' : eggs ? '卵盒裡有 ' + eggs + ' 顆同種的卵，放進飼育瓶養大' : '再養出一隻同種的' + (sx === 'm' ? '公' : '母') + '就能配對') + '</small>'
        + '<button type="button" class="btn pr-need" data-' + (eggs && !inBox ? 'ntabgo="lab"' : 'goroom="1"') + '>' + (eggs && !inBox ? '去看卵 ›' : '去飼育室 ›') + '</button></div>';
    }
    return list.map(({ r, n }) => { const tags = phenoOf(genome(r)).tags;
      return '<button type="button" data-pmate="' + n + '" class="pr-mate sx-' + sx + (n === sel ? ' on' : '') + '" aria-pressed="' + (n === sel) + '"><b>' + r.mm.toFixed(1) + '<i>mm</i></b><span>F' + (r.gen || 1) + (r.sh != null ? ' · ✦' + SHINY_TINTS[r.sh][0] : '') + (r.seq ? ' · 🧬已定序' : '') + '</span>' + (tags.length ? '<em>' + tags.map(esc).join('・') + '</em>' : '') + '</button>'; }).join('');
  };
  h += '<div class="pr-cols"><div class="pr-col"><div class="pr-h sx-m">♂ 父</div>' + row('m', pairM) + '</div><div class="pr-x">×</div><div class="pr-col"><div class="pr-h sx-f">♀ 母</div>' + row('f', pairF) + '</div></div>';
  const m = R[pairM], f = R[pairF];
  if (m && f){
    const info = breedInfo(specByCode(pairCode)), next = Math.max(m.gen || 1, f.gen || 1) + 1;
    const frac = x => { const g = sexRange(info, sexOf(x)); return Math.max(0, Math.min(1.2, (x.mm - g.min) / (g.max - g.min))); }, avg = (frac(m) + frac(f)) / 2;
    const grade = avg + 0.125 > 0.95 ? '極品卵為主' : avg + 0.125 > 0.7 ? '優良卵為主' : '普通卵為主';
    const sh = [m.sh, f.sh].filter(t => t != null).length;
    h += crossHtml(m, f)
      + '<div class="pr-sum"><span>下一代 <b>F' + next + '</b></span><span>最大可長到 <b>' + genCap(info, next).toFixed(1) + '</b> mm</span><span>' + grade + '</span>' + (sh ? '<span>異色遺傳 <b>' + (sh > 1 ? 55 : 30) + '%</b></span>' : '') + '</div>'
      + (!m.seq || !f.seq ? '<div class="m-sub">想知道牠們帶了哪些隱性基因？到卡冊點牠的卡「定序基因」。</div>' : '')
      + '<div class="pr-go"><button type="button" class="btn go" data-dopair="1">配對產卵（卵盒還能放 ' + Math.max(0, EGG_MAX - save.breed.eggs.length) + ' 顆）</button></div>';
  }
  return h;
}
function cardsHtml(){
  const nm = x => x.s.spec ? x.s.spec.name : x.r.code;
  const cmp = { pow:(a, b) => b.s.pow - a.s.pow || a.n - b.n, mm:(a, b) => b.r.mm - a.r.mm || a.n - b.n, new:(a, b) => a.n - b.n, kind:(a, b) => nm(a).localeCompare(nm(b), 'zh-Hant') || b.r.mm - a.r.mm }[breedSort];
  const list = save.breed.raised.map((r, n) => ({ r, n, s:cardStats(r) })).filter(x => !breedSex || sexOf(x.r) === breedSex).sort(cmp);
  if (!list.length && breedSex) return cardSexBar() + '<div class="fact">沒有' + (breedSex === 'm' ? '公' : '母') + '的飼育卡。</div>';
  if (!list.length) return '<div class="fact">還沒有飼育卡。<br>把卵養到出土、收進標本櫃，就會得到牠的卡：體長就是力量，照顧得越好，星等越高。</div>';
  const sel = save.breed.raised[breedCard];
  const big = save.breed.raised.reduce((m, r) => !m || r.mm > m.mm ? r : m, null), bs = specByCode(big.code);
  const dl = save.breed.raised.filter(r => r.days), avgD = dl.length ? Math.round(dl.reduce((s, r) => s + r.days, 0) / dl.length) : null;
  const kinds = new Set(save.breed.raised.map(r => r.code)).size;
  const summary = '<div class="bc-sum"><button type="button" class="bc-big" data-card="' + save.breed.raised.indexOf(big) + '" title="看這隻的紀錄"><small>最大一隻 ›</small><b>' + big.mm.toFixed(1) + '<i>mm</i></b><em>' + esc(bs ? bs.name : big.code) + '</em></button>'
    + '<span><small>平均花了</small><b>' + (avgD != null ? avgD + '<i>天</i>' : '—') + '</b><em>' + (dl.length ? dl.length + ' 隻有紀錄' : '之後收的才有') + '</em></span>'
    + '<span><small>養過</small><b>' + kinds + '<i>種</i></b><em>共 ' + save.breed.raised.length + ' 隻</em></span></div>';
  return summary + geneDexHtml() + '<div class="bc-sort"><span>共 ' + list.length + ' 張 · 點卡片看紀錄</span><span class="bc-sort-btns">' + CARD_SORTS.map(([k, t]) => '<button type="button" data-csort="' + k + '" class="' + (k === breedSort ? 'on' : '') + '" aria-pressed="' + (k === breedSort) + '">' + t + '</button>').join('') + '</span></div>' + cardSexBar() + cmpHtml() + (sel ? cardDetail(sel) : '') + '<div class="bcards">' + stackList(list).map(({ r, n, s, cnt, head }) => {
    if (head) return '<button type="button" class="bc-stack-head" data-stack="' + r.code + '"><b>' + esc(s.spec ? s.spec.name : r.code) + '</b> · ' + cnt + ' 張<span>收起 ▴</span></button>';
    const i = s.spec ? specimens.indexOf(s.spec) : -1, best = save.breed.best[r.code] === r.mm;
    return '<button type="button" ' + (cnt > 1 ? 'data-stack="' + r.code + '" aria-label="' + esc(s.spec ? s.spec.name : r.code) + '，' + cnt + ' 張，點一下展開"' : 'data-card="' + n + '"') + ' class="bcard' + (r.bad ? ' bad' : '') + (cnt > 1 ? ' stacked' : '') + (n === breedCard ? ' sel' : '') + '" style="--rc:' + RARITY[s.rar].color + '">' + (cnt > 1 ? '<span class="bc-count">×' + cnt + '</span>' : '')
      + '<div class="bc-top"><span class="bc-rar">' + s.rar + '</span><span class="bc-grade">' + '★'.repeat(s.grade) + '<i>' + '★'.repeat(5 - s.grade) + '</i></span></div>'
      + '<i class="ico bc-ico" style="--i:url(assets/icons/icon-' + (i >= 0 ? iconOf(s.spec, i) : '44') + '.png)"></i>'
      + '<b class="bc-name">' + esc(s.spec ? s.spec.name : r.code) + (best ? ' <em>最大</em>' : '') + '</b>'
      + '<span class="bc-line"><i class="sx-' + sexOf(r) + '">' + (sexOf(r) === 'm' ? '♂' : '♀') + '</i><i class="g">F' + (r.gen || 1) + '</i>' + (phenoOf(genome(r)).tags.length ? '<i class="gt">' + phenoOf(genome(r)).tags[0] + '</i>' : '') + (r.used ? '<i class="u">已配對</i>' : !r.bad && mateFor(r) ? '<i class="ok">可配對</i>' : '') + '</span>'
      + '<span class="bc-sub">' + esc(s.group) + ' · ' + r.date + '</span>'
      + '<div class="bc-stats"><span><small>力量</small>' + s.pow + '</span><span><small>體長</small>' + r.mm.toFixed(1) + '<small>mm</small></span><span><small>活力</small>' + s.vig + '</span></div>'
      + (r.bad ? '<span class="bc-stamp">羽化不全</span>' : '')
      + '</button>';
  }).join('') + '</div>';
}
const hrsText = h => h >= 1 ? '約 ' + Math.max(1, Math.round(h)) + ' 小時' : h * 60 >= 10 ? '約 ' + Math.round(h * 60 / 5) * 5 + ' 分鐘' : h * 60 < 1 ? '不到 1 分鐘' : '約 ' + Math.round(h * 60) + ' 分鐘';
/* ── 立體飼育箱：壓克力箱、食材層、貼著箱壁的幼蟲隧道與蛹室，出土後換成真的標本模型 ── */
// 飼育箱和飼育室各要一個 3D 畫布：第一次打開飼育才建立，開網頁時不用多等
let breed3d = null, breedRoom = null, breedMade = false;
function makeBreedScenes(){
  if (breedMade) return;
  breedMade = true;
  breed3d = makeBreed3d();
  breedRoom = makeBreedRoom();
}
const makeBreed3d = function(){
  const canvas = document.createElement('canvas');
  canvas.className = 'bx3d';
  let r4;
  try { r4 = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true }); }
  catch (e){ return null; }
  r4.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r4.outputEncoding = THREE.sRGBEncoding;
  r4.toneMapping = THREE.ACESFilmicToneMapping;
  r4.setClearColor(0x000000, 0);
  const sc = new THREE.Scene();
  sc.environment = studioEnv(r4);
  const hemi = new THREE.HemisphereLight(0xfffbee, 0x3a2a18, sc.environment ? 0.45 : 0.7); sc.add(hemi);
  const key = new THREE.DirectionalLight(0xfff0d6, 1.1); key.position.set(3, 5, 5); sc.add(key);
  const rim = new THREE.DirectionalLight(0xe8ffd0, 0.5); rim.position.set(-4, 3, -3); sc.add(rim);
  const cam = new THREE.PerspectiveCamera(28, 16 / 10, 0.1, 50);
  cam.position.set(0, 2.15, 7.4);
  cam.lookAt(0, 0.92, 0);
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();

  const W = 3.0, D = 1.25, HS = 1.42, HC = 1.95, ZF = D / 2;   // 箱寬、深、食材高、箱高、食材正面
  const rig = new THREE.Group(); sc.add(rig);

  // 影子
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.6), new THREE.MeshBasicMaterial({ map:radialTexture([[0, 'rgba(40,30,20,0.38)'], [0.55, 'rgba(40,30,20,0.12)'], [1, 'rgba(40,30,20,0)']]), transparent:true, depthWrite:false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; rig.add(shadow);

  // 食材的顆粒貼圖：一般木屑和長滿白色菌絲的兩種
  function grainTex(fungus){
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 2600; k++){
      const v = Math.random();
      g.fillStyle = v < 0.5 ? 'rgba(60,45,30,' + (0.15 + Math.random() * 0.35) + ')' : 'rgba(255,250,235,' + (0.1 + Math.random() * 0.3) + ')';
      const w = 1 + Math.random() * (fungus ? 2 : 4), h = 1 + Math.random() * 2;
      g.save(); g.translate(Math.random() * 256, Math.random() * 256); g.rotate(Math.random() * 3); g.fillRect(-w / 2, -h / 2, w, h); g.restore();
    }
    if (fungus){
      for (let k = 0; k < 40; k++){
        const x = Math.random() * 256, y = Math.random() * 256, r = 8 + Math.random() * 26;
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, 'rgba(255,255,255,0.75)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  const texPlain = grainTex(false), texFungus = grainTex(true);
  const subMat = new THREE.MeshStandardMaterial({ map:texPlain, roughness:1, envMapIntensity:0.4 });
  const subRim = new THREE.MeshStandardMaterial({ roughness:1, envMapIntensity:0.3 });
  const caveMat = new THREE.MeshStandardMaterial({ color:lin(0x2a1c10), roughness:1, side:THREE.DoubleSide, envMapIntensity:0.2 });

  // 食材：上表面有起伏，正面另外做（要挖隧道和蛹室的洞）
  const sub = new THREE.Group(); rig.add(sub);
  const topGeo = new THREE.PlaneGeometry(W, D, 36, 14);
  topGeo.rotateX(-Math.PI / 2);
  const tp = topGeo.attributes.position;
  for (let k = 0; k < tp.count; k++){
    const x = tp.getX(k), z = tp.getZ(k);
    tp.setY(k, HS + 0.035 * Math.sin(x * 4.3 + z * 2.1) + 0.025 * Math.cos(x * 9.7 - z * 6.3) - (Math.abs(z - ZF) < 0.01 ? 0.02 : 0));
  }
  topGeo.computeVertexNormals();
  const topUv = topGeo.attributes.uv;
  for (let k = 0; k < topUv.count; k++) topUv.setXY(k, topUv.getX(k) * W * 0.5, topUv.getY(k) * D * 0.5);
  sub.add(new THREE.Mesh(topGeo, subMat));
  [[W, HS, 0, HS / 2, -D / 2, 0], [D, HS, -W / 2, HS / 2, 0, -Math.PI / 2], [D, HS, W / 2, HS / 2, 0, Math.PI / 2]].forEach(p => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p[0], p[1]), subMat);
    m.position.set(p[2], p[3], p[4]); m.rotation.y = p[5]; if (p[4] < 0) m.rotation.y = 0;
    sub.add(m);
  });
  let front = null;
  function buildFront(holes){
    if (front){ sub.remove(front); front.geometry.dispose(); }
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, HS - 0.02); sh.lineTo(-W / 2, HS - 0.02); sh.lineTo(-W / 2, 0);
    holes.forEach(h => { const p = new THREE.Path(); p.absellipse(h.x, h.y, h.rx, h.ry, 0, Math.PI * 2, true); sh.holes.push(p); });
    const geo = new THREE.ShapeGeometry(sh, 32);
    const uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.5, uv.getY(k) * 0.5);
    front = new THREE.Mesh(geo, subMat);
    front.position.z = ZF;
    sub.add(front);
  }

  // 洞的內壁（半顆橢圓球往箱內凹），封起來的蛹室用一片蓋子＋淡色輪廓
  const caveGeo = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); caveGeo.rotateX(-Math.PI / 2);
  const caves = new THREE.Group(); sub.add(caves);
  function cave(h, depth){
    const m = new THREE.Mesh(caveGeo, caveMat);
    m.scale.set(h.rx, h.ry, depth); m.position.set(h.x, h.y, ZF);
    caves.add(m);
  }
  const lidMat = new THREE.MeshStandardMaterial({ map:texPlain, roughness:1, transparent:true, opacity:0.9 });
  const cover = new THREE.Mesh(new THREE.CircleGeometry(1, 40), lidMat); cover.position.z = ZF + 0.004; sub.add(cover);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.04, 48), new THREE.MeshBasicMaterial({ color:0xf4ecd8, transparent:true, opacity:0.85, depthWrite:false }));
  ring.position.z = ZF + 0.006; sub.add(ring);

  // 出口：出土後上面留一個洞
  const exitHole = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), caveMat);
  exitHole.rotation.x = -Math.PI / 2; sub.add(exitHole);

  // 壓克力箱、蓋子、透氣孔、標籤貼紙
  const caseGeo = new THREE.BoxGeometry(W + 0.08, HC, D + 0.08);
  const caseMat = new THREE.MeshPhysicalMaterial({ color:0xffffff, roughness:0.04, metalness:0, transparent:true, opacity:0.13, envMapIntensity:1.4, depthWrite:false, side:THREE.DoubleSide });
  const box = new THREE.Mesh(caseGeo, caseMat); box.position.y = HC / 2; box.renderOrder = 2; rig.add(box);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(caseGeo), new THREE.LineBasicMaterial({ color:0xb9c2be, transparent:true, opacity:0.9 }));
  edges.position.y = HC / 2; rig.add(edges);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(W + 0.18, 0.09, D + 0.18), new THREE.MeshStandardMaterial({ color:lin(0x2c4219), roughness:0.55, envMapIntensity:0.5 }));
  lid.position.y = HC + 0.045; rig.add(lid);
  const ventGeo = new THREE.CircleGeometry(0.028, 10), ventMat = new THREE.MeshBasicMaterial({ color:0x15200c });
  for (let a = 0; a < 9; a++) for (let c = 0; c < 3; c++){
    const v = new THREE.Mesh(ventGeo, ventMat);
    v.rotation.x = -Math.PI / 2; v.position.set(-1.0 + a * 0.25, HC + 0.092, -0.25 + c * 0.25); rig.add(v);
  }
  const tagCan = document.createElement('canvas'); tagCan.width = 512; tagCan.height = 160;
  const tagTex = new THREE.CanvasTexture(tagCan); tagTex.encoding = THREE.sRGBEncoding; tagTex.anisotropy = 4;
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.36), new THREE.MeshBasicMaterial({ map:tagTex, transparent:true }));
  sticker.position.set(W / 2 - 0.66, 0.27, ZF + 0.045); sticker.renderOrder = 3; rig.add(sticker);
  function drawTag(l1, l2, warn){
    const g = tagCan.getContext('2d'), f = getComputedStyle(document.body).fontFamily;
    g.clearRect(0, 0, 512, 160);
    g.fillStyle = 'rgba(253,253,251,0.94)'; g.beginPath(); g.roundRect ? g.roundRect(4, 4, 504, 152, 26) : g.rect(4, 4, 504, 152); g.fill();
    g.fillStyle = '#7fc241'; g.fillRect(4, 4, 16, 152);
    g.fillStyle = '#2c4219'; let fz = 50; g.font = '600 50px ' + f; while (g.measureText(l1).width > 450 && fz > 28){ fz -= 2; g.font = '600 ' + fz + 'px ' + f; } g.fillText(l1, 40, 70);
    g.fillStyle = warn ? '#c0392b' : '#3f4743'; g.font = '500 40px ' + f; g.fillText(l2, 40, 128);
    tagTex.needsUpdate = true;
  }

  // 幼蟲：一節一節的球排成 C 字，尾端透出灰藍色的腸道，頭是橘褐色
  const N = 13;
  const grubMat = new THREE.MeshStandardMaterial({ color:lin(0xf3ead2), roughness:0.45, envMapIntensity:0.5 });
  const gutMat = new THREE.MeshStandardMaterial({ color:lin(0x8e979c), roughness:0.4, envMapIntensity:0.5 });
  const headMat = new THREE.MeshStandardMaterial({ color:lin(0xb8662a), roughness:0.35, envMapIntensity:0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color:lin(0x2a1a0c), roughness:0.5 });
  const segGeo = new THREE.SphereGeometry(1, 18, 12);
  const grub = new THREE.Group(); sub.add(grub);
  const segs = [];
  for (let k = 0; k < N; k++){ const m = new THREE.Mesh(segGeo, k < 3 ? gutMat : grubMat); grub.add(m); segs.push(m); }
  const head = new THREE.Mesh(segGeo, headMat); grub.add(head);
  const jaws = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 6), darkMat); head.add(m); m.userData.s = s; return m; });
  const legs = [];
  for (let k = 0; k < 6; k++){ const m = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 5), headMat); grub.add(m); legs.push(m); }
  function poseGrub(base, R, span, prepupa){
    const rad = k => base * (prepupa ? 1.05 - 0.15 * k / N : 1.25 - 0.45 * Math.pow(k / N, 1.4));
    for (let k = 0; k <= N; k++){
      const a = -span / 2 + span * k / N, m = k < N ? segs[k] : head;
      m.position.set(R * Math.sin(a), -R * Math.cos(a), 0);
      const r = k < N ? rad(k) : base * 0.95;
      m.scale.set(r, r, r * 0.92);
      if (k === N){
        m.rotation.z = a;
        jaws.forEach(j => { j.position.set(j.userData.s * 0.3, 0.75, 0.2); j.rotation.z = -j.userData.s * 0.35; });
      }
    }
    legs.forEach((l, k) => {
      const seg = N - 1 - Math.floor(k / 2), a = -span / 2 + span * seg / N, s = k % 2 ? 1 : -1;
      l.position.set((R - rad(seg) * 0.7) * Math.sin(a), -(R - rad(seg) * 0.7) * Math.cos(a), s * base * 0.55);
      l.scale.setScalar(base);
      l.rotation.set(s * 0.5, 0, a + Math.PI);
      l.visible = !prepupa;
    });
  }

  // 卵
  const egg = new THREE.Mesh(segGeo, new THREE.MeshStandardMaterial({ color:lin(0xfbf7ec), roughness:0.25, envMapIntensity:0.8 }));
  sub.add(egg);

  // 蛹：旋轉成形的身體、腹部環節、翅芽，依類群加上角芽或大顎芽
  const pupa = new THREE.Group(); sub.add(pupa);
  const pupaMat = new THREE.MeshStandardMaterial({ color:lin(0xdcae63), roughness:0.32, envMapIntensity:0.7 });
  const prof = [[0.001, 0], [0.12, 0.08], [0.22, 0.2], [0.31, 0.38], [0.38, 0.58], [0.42, 0.8], [0.44, 1.0], [0.43, 1.15], [0.38, 1.3], [0.27, 1.42], [0.12, 1.49], [0.001, 1.51]].map(p => new THREE.Vector2(p[0], p[1]));
  const pBody = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), pupaMat); pupa.add(pBody);
  for (let k = 0; k < 5; k++){
    const rr = [0.2, 0.28, 0.35, 0.4, 0.43][k];
    const t = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.022, 6, 28), pupaMat);
    t.rotation.x = Math.PI / 2; t.position.y = 0.15 + k * 0.17; pupa.add(t);
  }
  const pHead = new THREE.Mesh(segGeo, pupaMat); pHead.scale.setScalar(0.27); pHead.position.y = 1.62; pupa.add(pHead);
  const pads = [-1, 1].map(s => { const m = new THREE.Mesh(segGeo, pupaMat); m.scale.set(0.12, 0.42, 0.2); m.position.set(s * 0.33, 0.95, 0.2); m.rotation.z = s * 0.15; pupa.add(m); return m; });
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.7, 10), pupaMat); horn.position.set(0, 1.95, 0.08); horn.rotation.x = 0.35; pupa.add(horn);
  const mand = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.55, 8), pupaMat); m.position.set(s * 0.13, 1.92, 0.05); m.rotation.z = -s * 0.3; pupa.add(m); return m; });
  const ant = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 24, Math.PI * 1.2), pupaMat); m.position.set(s * 0.2, 1.4, 0.3); m.rotation.set(0, s * 0.5, s > 0 ? -0.6 : Math.PI + 0.6); pupa.add(m); return m; });

  // 真的標本模型（出土後、或掀開看到剛羽化的成蟲）
  const beetle = new THREE.Group(); sub.add(beetle);
  let beetleCode = '', beetleGroup = null, beetleReq = 0;
  // 箱子裡的標本模型：視窗開著時留著同一份，換別隻或關掉視窗就整份釋放
  // （主展台和飼育箱是兩個獨立的 WebGL 畫面，模型不能直接共用，所以這裡另外載入一份）
  function releaseBeetle(){
    ++beetleReq;
    if (beetleGroup){ beetle.remove(beetleGroup); dispose(beetleGroup); beetleGroup = null; }
    beetleCode = '';
  }
  function setBeetle(spec, gn){
    const code = spec.code + (gn ? JSON.stringify(gn) : '');
    if (beetleCode === code) return;
    releaseBeetle();
    beetleCode = code;
    const req = beetleReq;
    loadModel(spec).then(({ group }) => {
      if (req !== beetleReq){ dispose(group); return; }
      group.rotation.y = 0;
      if (gn) applyGenes(group, gn, null);
      beetleGroup = group; beetle.add(group);
    }).catch(() => {});
  }

  // 狀態
  let st = null, yaw = 0, yawTo = 0, drag = null, raf = 0, last = 0, tagEl = null;
  const tagAt = new THREE.Vector3();
  const pos = { egg:{ x:-0.35, y:0.72 }, grub:{ x:-0.25, y:0.68 }, cham:{ x:0.35, y:0.55 } };
  const OLD_TUNNELS = [{ x:-1.05, y:1.05, rx:0.17, ry:0.09 }, { x:1.05, y:1.1, rx:0.14, ry:0.08 }, { x:-1.0, y:0.3, rx:0.22, ry:0.1 }, { x:-0.5, y:0.2, rx:0.15, ry:0.08 }];

  function update(b, o){
    st = { b, o };
    const sid = b ? STAGES[b.si].id : 'none';
    const food = b ? FOODS[b.food.type] : FOODS.wood;
    const amt = b && o.st.eats ? b.food.amt : 100;
    const col = new THREE.Color(food.color).lerp(new THREE.Color(0x3b2b1c), (1 - amt / 100) * 0.45);
    subMat.color.copy(col).convertSRGBToLinear();
    subMat.map = b && b.food.type === 'fungus' ? texFungus : texPlain; subMat.needsUpdate = true;
    lidMat.color.copy(subMat.color).multiplyScalar(1.12); lidMat.map = subMat.map; lidMat.needsUpdate = true;

    const holes = [], si = b ? b.si : 0;
    OLD_TUNNELS.slice(0, Math.max(0, Math.min(4, si - 1))).forEach(t => holes.push(t));
    const nutr = b && b.n ? b.nutr / b.n : 0.6;
    const larva = { l1:[0.045, 0.1], l2:[0.068, 0.16], l3:[0.095, 0.23] }[sid];
    const chamber = ['pre', 'pupa', 'adult', 'out'].includes(sid);
    let gb = 0, gr = 0;
    if (larva){ const k = sid === 'l3' ? 0.85 + 0.3 * nutr : 1; gb = larva[0] * k; gr = larva[1] * k; holes.push({ x:pos.grub.x, y:pos.grub.y, rx:gr + gb * 1.45, ry:gr + gb * 1.45 }); }
    if (sid === 'egg') holes.push({ x:pos.egg.x, y:pos.egg.y, rx:0.11, ry:0.09 });
    const ch = { x:pos.cham.x, y:pos.cham.y, rx:0.56, ry:0.3 };
    if (chamber) holes.push(ch);
    buildFront(holes);
    while (caves.children.length) caves.remove(caves.children[0]);
    holes.forEach(h => cave(h, h === ch ? 0.32 : Math.max(h.rx, h.ry) * 0.9));

    grub.visible = !!larva || (sid === 'pre' && o.peek);
    if (larva){ grub.position.set(pos.grub.x, pos.grub.y, ZF - gb * 0.9); grub.userData = { base:gb, R:gr, span:4.1, pre:false }; grubMat.color.copy(lin(0xf3ead2)); }
    if (sid === 'pre'){ grub.position.set(ch.x - 0.02, ch.y, ZF - 0.1); grub.userData = { base:0.085, R:0.42, span:1.6, pre:true }; grubMat.color.copy(lin(0xeedb9a)); grub.rotation.z = 0; }
    egg.visible = sid === 'egg';
    egg.position.set(pos.egg.x, pos.egg.y, ZF - 0.03); egg.scale.set(0.062, 0.075, 0.06);

    pupa.visible = sid === 'pupa' && o.peek;
    if (pupa.visible){
      const grp = o.info.group;
      horn.visible = grp === 'rhino'; mand.forEach(m => m.visible = grp === 'stag'); ant.forEach(m => m.visible = grp === 'longhorn');
      pupa.position.set(ch.x + 0.4, ch.y - 0.02, ZF - 0.14); pupa.rotation.set(0.25, 0, Math.PI / 2); pupa.scale.setScalar(0.44);
    }
    const showBeetle = sid === 'out' || (sid === 'adult' && o.peek);
    beetle.visible = showBeetle;
    if (showBeetle){
      setBeetle(o.spec, b && b.gn);
      if (sid === 'out'){
        const s = 0.13 + 0.25 * Math.min(1, b.mm / o.info.max);   // 越大隻，在箱子裡看起來越大
        beetle.scale.setScalar(s); beetle.position.set(0.15, HS + 0.02, 0.1); beetle.rotation.set(0, 0, 0);
      } else {
        beetle.scale.setScalar(0.17); beetle.position.set(ch.x, ch.y - 0.12, ZF - 0.2); beetle.rotation.set(1.0, 0, 0);
      }
    }
    exitHole.visible = sid === 'out';
    exitHole.position.set(ch.x - 0.1, HS + 0.05, ZF - 0.32);

    const sealed = chamber && sid !== 'out' && !o.peek;
    cover.visible = ring.visible = sealed;
    cover.position.set(ch.x, ch.y, ZF + 0.004); cover.scale.set(ch.rx, ch.ry, 1);
    ring.position.set(ch.x, ch.y, ZF + 0.006); ring.scale.set(ch.rx, ch.ry, 1);

    let warm = 0;
    if (b && o.g){ if (b.temp < o.g.temp[0]) warm = -1; else if (b.temp > o.g.temp[1]) warm = 1; }
    caseMat.color.set(warm < 0 ? 0xcfe4ff : warm > 0 ? 0xffd6b8 : 0xffffff);
    caseMat.opacity = warm ? 0.22 : 0.13;
    if (b) drawTag(o.spec.name, o.st.name + '　' + b.temp.toFixed(1) + '°C' + (warm < 0 ? ' 太冷' : warm > 0 ? ' 太熱' : ''), !!warm);
    else drawTag('空的飼育箱', '放一顆卵進來吧', false);
    tagAt.set(ch.x, ch.y, ZF);
  }

  function size(){
    const w = canvas.clientWidth || 300, h = Math.round(w * 0.6);
    canvas.style.height = h + 'px';
    if (canvas.width !== Math.round(w * r4.getPixelRatio())) { r4.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  }
  function frame(now){
    raf = 0;
    if (!canvas.isConnected) return;
    const t = now / 1000, dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!drag) yawTo = reduce ? yawTo : yawTo * 0.995;
    yaw += (yawTo - yaw) * Math.min(1, dt * 6);
    rig.rotation.y = yaw + (reduce || drag ? 0 : Math.sin(t * 0.35) * 0.12);
    const u = grub.userData;
    if (grub.visible && u.base){
      const w = reduce ? 0 : u.pre ? Math.sin(t * 0.8) * 0.05 : Math.sin(t * 2.2) * 0.35;
      poseGrub(u.base, u.R, u.span + w, u.pre);
      if (!u.pre) grub.rotation.z = 0.5 + (reduce ? 0 : Math.sin(t * 0.7) * 0.15);
    }
    if (beetle.visible && st && st.b && STAGES[st.b.si].id === 'out' && !reduce) beetle.rotation.y = t * 0.35;
    if (pupa.visible && !reduce) pupa.rotation.x = 0.25 + Math.sin(t * 3) * 0.06;
    r4.render(sc, cam);
    if (tagEl){
      const p = tagAt.clone(); sub.localToWorld(p); p.project(cam);
      tagEl.style.left = ((p.x + 1) / 2 * 100).toFixed(2) + '%'; tagEl.style.top = ((1 - p.y) / 2 * 100).toFixed(2) + '%';
    }
    raf = requestAnimationFrame(frame);
  }
  canvas.addEventListener('pointerdown', e => { drag = { x:e.clientX, y0:yawTo }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (drag) yawTo = Math.max(-0.95, Math.min(0.95, drag.y0 + (e.clientX - drag.x) * 0.008)); });
  ['pointerup', 'pointercancel'].forEach(k => canvas.addEventListener(k, () => { drag = null; }));

  return {
    mount(host, b, o){
      host.prepend(canvas);
      tagEl = host.querySelector('.bx-tag');
      size(); update(b, o || {});
      if (!raf){ last = performance.now(); raf = requestAnimationFrame(frame); }
    },
    stop(){
      if (raf) cancelAnimationFrame(raf); raf = 0;
      releaseBeetle();                 // 關掉視窗就放掉標本複本
      r4.renderLists.dispose();
    }
  };
};
// 體重成長曲線：每次上磅秤的紀錄
function slimWts(w){
  const n = w.length, pick = n <= 6 ? w : [0, 1, 2, 3, 4, 5].map(k => w[Math.round(k * (n - 1) / 5)]);
  return pick.map(x => ({ w:x.w, s:x.s, si:x.si, p:x.p }));
}
// 一般照顧下，這個種類在某個齡期、某個進度的體重（和飼育室秤出來的算法一樣，只是用平均體型）
function avgGrubWeight(code, si, p){
  const info = breedInfo(specByCode(code)), k = info.group === 'rhino' ? 0.0046 : info.group === 'longhorn' ? 0.002 : 0.0026;
  const st = STAGES[si] && STAGES[si].id;
  const f = st === 'l1' ? 0.03 + 0.07 * p : st === 'l2' ? 0.1 + 0.22 * p : 0.32 + 0.68 * p;
  return Math.max(0.2, k * Math.pow(breedBase(info), 2) * f);
}
// 體重成長曲線：每次上磅秤的紀錄，虛線是一般照顧下的體重
function weightChart(list, code){
  const n = list.length, avg = list.map(x => x.si != null && code ? avgGrubWeight(code, x.si, x.p || 0) : null);
  const W = 300, H = 74, P = 14, max = Math.max(...list.map(x => x.w), ...avg.filter(v => v != null)) * 1.15 || 1;
  const X = k => n === 1 ? W / 2 : P + (W - P * 2) * k / (n - 1), Y = w => H - 8 - (H - 18) * w / max;
  const dot = (k, w, col, sw) => '<line x1="' + X(k).toFixed(1) + '" y1="' + Y(w).toFixed(1) + '" x2="' + X(k).toFixed(1) + '" y2="' + Y(w).toFixed(1) + '" stroke="' + col + '" stroke-width="' + sw + '" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
  const pts = list.map((x, k) => X(k).toFixed(1) + ',' + Y(x.w).toFixed(1)).join(' ');
  const apts = avg.map((v, k) => v == null ? null : X(k).toFixed(1) + ',' + Y(v).toFixed(1)).filter(Boolean);
  const last = list[n - 1], first = list[0], la = avg[n - 1];
  let cmp = '';
  if (la){ const r = Math.round((last.w / la - 1) * 100); cmp = Math.abs(r) < 5 ? '和一般差不多' : r > 0 ? '比一般重 ' + r + '%' : '比一般輕 ' + (-r) + '%'; }
  else if (n > 1) cmp = '比第一次 +' + (last.w - first.w).toFixed(1) + ' g';
  return '<div class="wchart"><div class="wc-head"><b>體重紀錄</b><span>' + last.w.toFixed(1) + ' g' + (cmp ? '<small class="' + (/重/.test(cmp) ? 'up' : /輕/.test(cmp) ? 'down' : '') + '">（' + cmp + '）</small>' : '') + '</span></div>'
    + '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><line x1="' + P + '" y1="' + (H - 8) + '" x2="' + (W - P) + '" y2="' + (H - 8) + '" stroke="rgba(110,74,44,.35)" vector-effect="non-scaling-stroke"/>'
    + (apts.length > 1 ? '<polyline points="' + apts.join(' ') + '" fill="none" stroke="#a08a68" stroke-width="2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>' : '')
    + avg.map((v, k) => v == null ? '' : dot(k, v, '#a08a68', 5)).join('')
    + (n > 1 ? '<polyline points="' + pts + '" fill="none" stroke="#7fa83c" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>' : '')
    + list.map((x, k) => dot(k, x.w, k === n - 1 ? '#3a2814' : '#7fa83c', k === n - 1 ? 10 : 7)).join('')
    // 頭尾都是同一個齡期時（例如都在 3 齡秤的），兩端改寫第幾次，不會出現「3齡 … 3齡」
    + '</svg><div class="wc-foot"><span>' + (n > 1 && first.s === last.s ? '第 1 次' : first.s) + '</span><span class="wc-key">' + (apts.length ? '<i></i>你養的　<i class="a"></i>一般照顧' : n + ' 次紀錄') + '</span><span>' + (n > 1 && first.s === last.s ? '第 ' + n + ' 次 · ' + last.s : last.s) + '</span></div></div>';
}
const roomOn = () => typeof breedRoom !== 'undefined' && breedRoom && breedRoom.on;
// 卵拖到上面的空飼育瓶分頁：直接放進那一瓶（電腦用滑鼠拖；手機照舊點一下）
{ let dragEgg = null;
  document.addEventListener('dragstart', e => { const t = e.target.closest && e.target.closest('#breedBody [data-egg]'); if (!t) return; dragEgg = +t.dataset.egg; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'egg'); } catch (err){}
    document.querySelectorAll('#breedBody [data-box]').forEach(x => { if (!save.breed.boxes[+x.dataset.box]) x.classList.add('drop-ok'); }); });
  document.addEventListener('dragend', () => { dragEgg = null; document.querySelectorAll('#breedBody .drop-ok, #breedBody .drop-on').forEach(x => x.classList.remove('drop-ok', 'drop-on')); });
  document.addEventListener('dragover', e => { const t = e.target.closest && e.target.closest('#breedBody [data-box]'); if (t && dragEgg != null && !save.breed.boxes[+t.dataset.box]){ e.preventDefault(); t.classList.add('drop-on'); } });
  document.addEventListener('dragleave', e => { const t = e.target.closest && e.target.closest('#breedBody [data-box]'); if (t) t.classList.remove('drop-on'); });
  document.addEventListener('drop', e => { const t = e.target.closest && e.target.closest('#breedBody [data-box]'); if (!t || dragEgg == null) return; e.preventDefault();
    const n = +t.dataset.box; if (save.breed.boxes[n]) return;
    breedSel = n; breedView = 'box'; const egg = save.breed.eggs.splice(dragEgg, 1)[0]; dragEgg = null; if (egg) startBox(egg.code, egg.grade, egg.si || 0, egg); }); }
function renderBreed(){
  if (document.body.classList.contains('nest-on')) renderNest();
  const body = $('breedBody'), b = save.breed.boxes[breedSel];
  let html = '<div class="bx-tabs">' + save.breed.boxes.map((x, n) => {
    const nd = boxNeed(x);
    return '<button type="button" data-box="' + n + '" class="' + (breedView === 'box' && n === breedSel ? 'on' : '') + '">' + (innerWidth < 400 ? '瓶 ' : '飼育瓶 ') + (n + 1) + '<small>'
      + (x ? esc(specByCode(x.code) ? (specByCode(x.code).short || specByCode(x.code).name) : '') + ' · ' + STAGES[x.si].short : '空') + '</small>' + (nd && nd !== 'egg' ? '<em></em>' : '') + '</button>';
  }).join('') + '<button type="button" data-view="cards" class="' + (breedView === 'cards' ? 'on' : '') + '">卡冊<small>' + save.breed.raised.length + ' 張</small></button>'
    + '<button type="button" data-view="pair" class="' + (breedView === 'pair' ? 'on' : '') + '">培育室<small>' + (pairsReady() ? pairCount() + ' 組可配' : '累代') + '</small>' + (pairsReady() ? '<em class="ok"></em>' : '') + '</button></div>';
  if (breedView === 'pair'){
    body.innerHTML = html + pairHtml();
    if (breed3d) breed3d.stop();
    return;
  }
  if (breedView === 'cards'){
    body.innerHTML = html + cardsHtml();
    if (breed3d) breed3d.stop();
    return;
  }
  if (!save.breedHinted){
    // 第一次打開：三個照顧重點
    html += '<div class="bx-guide"><b>第一次飼育？記住三件事</b><ol>'
      + '<li><i class="ico" style="--i:url(assets/icons/icon-44.png)"></i><span><em>食材</em>鍬形蟲、兜蟲、天牛愛吃的不一樣。選對又不斷糧，牠會長得更快、更大；快吃完時換一次新的，牠還會馬上多長一點。忘了補也不會變小，只是長得慢。</span></li>'
      + '<li><i class="ico" style="--i:url(assets/icons/icon-36.png)"></i><span><em>溫度</em>箱子會慢慢變熱。溫度在綠色範圍裡長得最快；跑出範圍時用 − ＋ 調回去，牠會馬上多長一點。</span></li>'
      + '<li><i class="ico" style="--i:url(assets/icons/icon-48.png)"></i><span><em>別吵蛹</em>這是唯一的風險：前蛹到羽化躲在蛹室裡，掀開看會打擾牠。打擾 4 次以上會羽化不全。</span></li>'
      + '</ol><button class="btn go" type="button" id="bxGuideOk">知道了</button></div>';
  }
  if (!b){
    if (breed3d && !roomOn()) html += '<div class="bx is3d"><span class="bx-hint">拖曳旋轉</span></div>';
    html += '<div class="m-sub">開箱抽到的卵和幼蟲會放在「我的卵和幼蟲」。選一顆放進這個飼育箱，照顧食材和溫度，最後養出一隻獨一無二的個體收進標本櫃。照顧得越好，牠長得越大。</div>';
    if (save.breed.eggs.length){
      const GR = { x:0, g:1, n:2 }, nm = e => { const s = specByCode(e.code); return s ? s.name : e.code; };
      const order = save.breed.eggs.map((e, n) => ({ e, n })).sort(eggSort === 'kind'
        ? (a, b) => nm(a.e).localeCompare(nm(b.e), 'zh-Hant') || (b.e.si || 0) - (a.e.si || 0) || GR[a.e.grade] - GR[b.e.grade]
        : (a, b) => (b.e.si || 0) - (a.e.si || 0) || GR[a.e.grade] - GR[b.e.grade] || nm(a.e).localeCompare(nm(b.e), 'zh-Hant'));
      const nL = save.breed.eggs.filter(e => e.stage === 'larva').length, left = EGG_MAX - save.breed.eggs.length;
      if (labMode) html += labEgg >= 0 && save.breed.eggs[labEgg] ? labHtml() : '<div class="gene-lab pick">🔬 實驗室模式：點一顆卵來定序、誘變或剪接基因</div>';
      html += '<div class="egg-head"><span class="m-sec">我的卵和幼蟲</span><button type="button" class="btn lab-tg' + (labMode ? ' on' : '') + '" data-labmode="1" aria-pressed="' + labMode + '">🔬 實驗室</button><span class="egg-cap' + (left <= 5 ? ' low' : '') + '">卵 ' + (save.breed.eggs.length - nL) + ' · 幼蟲 ' + nL + ' · 還能放 ' + left + '</span></div>'
        + '<div class="bc-sort-btns egg-sort">' + [['grade', '齡期 / 等級'], ['kind', '種類']].map(([k, t]) => '<button type="button" data-esort="' + k + '" class="' + (eggSort === k ? 'on' : '') + '" aria-pressed="' + (eggSort === k) + '">' + t + '</button>').join('') + '</div>'
        + '<div class="eggs">' + order.map(({ e, n }) => {
        const s = specByCode(e.code), i = specimens.indexOf(s);
        return '<button type="button" draggable="true" data-egg="' + n + '"><span class="egg-dot ' + e.grade + (e.stage === 'larva' ? ' larva' : '') + '"></span>' + esc(s ? s.name : e.code) + (e.gen > 1 ? ' <em class="egg-gen">F' + e.gen + '</em>' : '') + (e.sh != null ? ' <em class="egg-sh">✦</em>' : '') + (e.seq ? ' <em class="egg-dna">DNA</em>' : '') + '<small>' + (e.stage === 'larva' ? (e.si || 1) + ' 齡幼蟲 · ' + EGG_GRADES[e.grade].name.replace('卵', '') : EGG_GRADES[e.grade].name) + eggPar(e) + '</small></button>';
      }).join('') + '</div>';
    }
    else html += '<div class="fact">還沒有卵。開箱大多會抽到卵或幼蟲，也可以在下面用孢子領養收藏過的種類。</div>';
    html += '<div class="m-sec">領養卵</div><div class="m-sub" style="margin-bottom:8px">只能領養收藏過的種類 · ' + (save.breed.free ? '每顆 ' + EGG_COST + ' 孢子' : '第一顆免費') + '</div><div class="adopt">'
      // 可以領養的排前面，接著是收藏了但不能養的，最後才是還沒收藏的
      + specimens.map((s, i) => i).sort((a, c) => (owned(a) ? breedable(specimens[a]) ? 0 : 1 : 2) - (owned(c) ? breedable(specimens[c]) ? 0 : 1 : 2) || a - c).map(i => {
        const s = specimens[i], info = breedInfo(s), has = owned(i);
        const cls = !has ? 'lock' : info.no ? 'no' : '';
        return '<button type="button" class="' + cls + '" data-adopt="' + i + '"><i class="ico" style="--i:url(assets/icons/icon-' + iconOf(s, i) + '.png)"></i>' + esc(has ? s.name : '？？？')
          + '<small>' + (!has ? '尚未收藏' : info.no ? '無法飼育' : BREED_GROUPS[info.group].name) + '</small></button>';
      }).join('') + '</div>';
  } else {
    const spec = specByCode(b.code), i = specimens.indexOf(spec), info = breedInfo(spec), g = BREED_GROUPS[info.group], st = STAGES[b.si];
    const hidden = ['pre', 'pupa', 'adult'].includes(st.id), peek = hidden && performance.now() < breedPeek;
    const food = FOODS[b.food.type], amt = st.eats ? b.food.amt : 100;
    // 剖面圖：飼育箱、食材層、蛹室
    let svg = '<svg viewBox="0 0 320 170" aria-hidden="true">'
      + '<rect x="8" y="6" width="304" height="158" rx="24" fill="#eef1ef"/>'
      + '<rect x="18" y="40" width="284" height="114" rx="16" fill="#8a7a66"/>'
      + '<rect x="18" y="40" width="284" height="114" rx="16" fill="' + food.color + '" opacity="' + (0.25 + 0.75 * amt / 100).toFixed(2) + '"/>';
    for (let k = 0; k < 26; k++){ const x = 30 + (k * 53) % 262, y = 52 + (k * 37) % 92; svg += '<circle cx="' + x + '" cy="' + y + '" r="' + (1.2 + (k % 3)) + '" fill="#fff" opacity=".18"/>'; }
    if (hidden || st.id === 'adult') svg += '<ellipse cx="160" cy="105" rx="46" ry="26" fill="' + (peek ? '#3a2c1f' : '#6d5a45') + '" opacity="' + (peek ? .85 : .55) + '"/>';
    if (st.id === 'egg') svg += '<ellipse cx="160" cy="106" rx="8" ry="6.5" fill="#fff"/><ellipse cx="157" cy="104" rx="2.4" ry="1.6" fill="#fff" opacity=".6"/>';
    if (st.id === 'pupa' && peek) svg += '<g transform="translate(146 82) scale(.18)"><use href="#pupaArt"/></g>';
    svg += '</svg>';
    let creature = '';
    const sizes = { l1:30, l2:46, l3:62, pre:52 };
    if (sizes[st.id] && (!hidden || peek)) creature = '<i class="ico bx-c ' + (st.id === 'pre' ? 'pre' : 'wig') + '" style="--s:' + sizes[st.id] + 'px;--i:url(assets/icons/icon-' + (st.id === 'pre' ? '48' : '44') + '.png)"></i>';
    if (st.id === 'adult' && peek) creature = '<i class="ico bx-c adult" style="--s:46px;--i:url(assets/icons/icon-' + iconOf(spec, i) + '.png)"></i>';
    if (st.id === 'out') creature = '<i class="ico bx-c out" style="--s:58px;--i:url(assets/icons/icon-' + iconOf(spec, i) + '.png)"></i>';
    const tag = hidden && !peek ? '<span class="bx-tag">蛹室</span>' : '';
    html += '<div class="m-sub">' + esc(spec.name) + ' · ' + g.name + ' · ' + EGG_GRADES[b.grade || 'n'].name + '</div>';
    if (b.pest) html += '<div class="fact pest lv' + pestLv(b) + '"><b>' + PEST_TXT[b.pest][pestLv(b) - 1] + '<span class="pest-lv">吃得少 ' + [0, 15, 30, 45][pestLv(b)] + '%</span></b><br>' + (b.pest === 'mite' ? '木屑太濕或有剩下的食物就容易長蟎。牠們不會吃幼蟲，但會跟牠搶食物。' : '通風不夠、太潮濕就會發霉。一點點霉不要緊，但放著會讓木屑變質。') + (pestLv(b) < 3 ? '放著不管會越長越多。' : '已經很嚴重了，快清掉。') + (roomOn() ? '' : '<small>到飼育室裡把牠清乾淨。</small>') + '</div>';
    if (!roomOn()) html += breed3d ? '<div class="bx is3d">' + tag + '<span class="bx-hint">拖曳旋轉</span></div>' : '<div class="bx">' + svg + creature + tag + '</div>';
    else if (b.wts && b.wts.length) html += weightChart(b.wts, b.code);
    else if (b.wt && st.eats) html += '<div class="m-sub">上次秤重 ' + b.wt.toFixed(1) + ' g</div>';
    html += '<div class="stg">' + STAGES.map((s, n) => '<span class="' + (n < b.si ? 'done' : n === b.si ? 'now' : '') + '">' + s.short + '</span>').join('') + '</div>';
    html += logHtml(b);
    if (st.id === 'out'){
      const rg = sexRange(info, b.sex), pct = (b.mm - rg.min) / (rg.max - rg.min);
      html += '<div class="fact">' + st.fact + '<br><b>' + (b.sex === 'f' ? '♀ ' : b.sex === 'm' ? '♂ ' : '') + '體長 ' + b.mm.toFixed(1) + ' mm</b>（這個種類的' + (b.sex === 'f' ? '母蟲' : '公蟲') + '約 ' + rg.min + '～' + rg.max + ' mm）'
        + (b.disturb >= DISTURB_BAD ? '<small>蛹期被打擾太多次，鞘翅沒有完全展開（羽化不全）。</small>' : pct >= 0.9 ? '<small>接近這個種類的最大體型，非常漂亮的大型個體！</small>' : '') + '</div>';
      html += '<div class="bx-acts"><button class="btn go" type="button" id="bxCollect">收進標本櫃</button></div>';
    } else {
      const left = (1 - b.prog) * st.hrs / 0.85;
      html += '<div class="bx-row"><b>階段</b><div class="bar"><i style="width:' + (b.prog * 100).toFixed(1) + '%"></i></div><span>' + st.name + '</span></div>';
      html += '<div class="m-sub" style="margin:-4px 0 8px;text-align:right">' + (left * 60 < 1 ? '馬上就要進入「' : hrsText(left) + '後進入「') + STAGES[b.si + 1].name + '」</div>';
      const tLo = 14, tHi = 32, pos = t => ((Math.min(tHi, Math.max(tLo, t)) - tLo) / (tHi - tLo) * 100).toFixed(1);
      const tWarn = b.temp < g.temp[0] || b.temp > g.temp[1];
      html += '<div class="bx-row"><b>溫度</b><button class="mini-btn" type="button" id="bxCool" aria-label="降溫">−</button><div class="bar"><span class="band" style="left:' + pos(g.temp[0]) + '%;width:' + (pos(g.temp[1]) - pos(g.temp[0])) + '%"></span><span class="pin' + (tWarn ? ' warn' : '') + '" style="left:' + pos(b.temp) + '%"></span></div><button class="mini-btn" type="button" id="bxWarm" aria-label="加溫">+</button><span>' + b.temp.toFixed(1) + '°C</span></div>';
      if (st.eats){
        html += '<div class="bx-row"><b>食材</b><div class="bar' + (b.food.amt < 25 ? ' warn' : '') + '"><i style="width:' + b.food.amt.toFixed(0) + '%"></i></div><span>' + food.name + '</span></div>';
        html += '<div class="foods">' + Object.keys(FOODS).map(k => '<button class="food' + (b.food.type === k ? ' on' : '') + '" type="button" data-food="' + k + '" style="--fc:' + FOODS[k].color + '"><i></i>' + FOODS[k].name
          + '<small>' + FOODS[k].desc + (FOODS[k].cost ? ' · ' + FOODS[k].cost + ' 孢子' : ' · 免費') + '</small></button>').join('') + '</div>';
      } else {
        html += '<div class="bx-row"><b>食材</b><div class="bar"><i style="width:0"></i></div><span>不進食</span></div>';
      }
      html += '<div class="fact">' + st.fact + '<small>適合溫度 ' + g.temp[0] + '～' + g.temp[1] + '°C · 遊戲時間經過壓縮：' + g.real + '。</small></div>';
      if (hidden) html += '<div class="bx-acts"><button class="btn" type="button" id="bxPeek">掀開看看（會打擾牠）</button>' + (b.disturb ? '<span class="m-sub" style="margin:0;align-self:center">已打擾 ' + b.disturb + ' 次</span>' : '') + '</div>';
    }
  }
  html += '<div class="m-sec">飼育室裝備<small style="font-weight:400;color:var(--mute);margin-left:6px">買了會直接擺進房間</small></div><div class="foods tools-buy">' + Object.keys(BREED_TOOLS).map(k => {
    const t = BREED_TOOLS[k], own = hasTool(k);
    return '<button class="food' + (own ? ' on' : '') + '" type="button" data-tool="' + k + '" style="--fc:' + t.color + '"' + (own ? ' aria-disabled="true"' : '') + '><i></i>' + t.name
      + '<small>' + t.desc + '</small><b class="tb-price">' + (own ? '已擁有' : t.cost + ' 孢子') + '</b></button>';
  }).join('') + '</div>';
  html += '<div class="m-sec">牆面顏色<small style="font-weight:400;color:var(--mute);margin-left:6px">買過的可以隨時換</small></div><div class="walls">' + Object.keys(WALL_THEMES).map(k => {
    const t = WALL_THEMES[k], own = wallOwn(k), cur = wallNow() === k;
    return '<button class="wall-sw' + (cur ? ' on' : '') + '" type="button" data-wall="' + k + '" style="--wc:' + t.wall + ';--wd:#' + t.wains.toString(16).padStart(6, '0') + '" aria-pressed="' + cur + '"><i></i>' + t.name + '<small>' + (cur ? '使用中' : own ? '換上' : t.cost + ' 孢子') + '</small></button>';
  }).join('') + '</div>';
  if (save.breed.raised.length){
    html += '<div class="m-sec">飼育紀錄</div><ul class="raised">' + save.breed.raised.slice(0, 8).map(r => {
      const s = specByCode(r.code), best = save.breed.best[r.code] === r.mm;
      return '<li>' + esc(s ? s.name : r.code) + '<small style="color:var(--mute)">' + r.date + (r.bad ? ' · 羽化不全' : '') + '</small><span class="mm' + (best ? ' best' : '') + '">' + (best ? '★ ' : '') + r.mm.toFixed(1) + ' mm</span></li>';
    }).join('') + '</ul>';
  }
  body.innerHTML = html;
  if (roomOn()) breedRoom.renderTools();
  const host = body.querySelector('.bx');
  if (breed3d && host){
    const spec = b && specByCode(b.code), info = spec && breedInfo(spec), st = b && STAGES[b.si];
    const peek = !!b && ['pre', 'pupa', 'adult'].includes(st.id) && performance.now() < breedPeek;
    breed3d.mount(host, b, b ? { spec, info, st, g:BREED_GROUPS[info.group], peek } : {});
  } else if (breed3d) breed3d.stop();
}
// 結果卡上的「放進飼育室」：還有空瓶才出現
function eggGoBtn(){
  return save.breed.boxes.some(b => !b) ? '<button class="rc-egg-go" id="rcEggGo" type="button">放進飼育室 ›</button>' : '<small class="rc-egg-full">（飼育瓶都在用，卵先收著）</small>';
}
// 開箱抽到的品種＝拿到牠的卵；羽化時機越準，卵越優良
function rollEggs(results, j){
  const up = j === 'perfect' ? 0.12 : j === 'good' ? 0.05 : 0;
  results.forEach(r => {
    if (r.stage === 'adult') return;
    const spec = specimens[r.i];
    if (save.breed.eggs.length >= EGG_MAX){ r.egg = 'full'; r.refund = FULL_EGG_SPORES; return; }
    const x = Math.random();
    r.egg = { code:spec.code, grade:x < 0.05 + up ? 'x' : x < 0.3 + up * 2 ? 'g' : 'n' };
    if (r.stage === 'larva'){ r.egg.stage = 'larva'; r.egg.si = Math.random() < 0.6 ? 1 : 2; }
    save.breed.eggs.push(r.egg);
  });
  persist();
  if (typeof renderBreedBadge === 'function') renderBreedBadge();
}
function startBox(code, grade, si, from){
  si = si || 0;
  save.breed.boxes[breedSel] = { log:[{ t:Date.now(), k:'p' }], code, grade, start:Date.now(), si, seen:si, prog:0, last:Date.now(), food:{ type:'wood', amt:100 }, temp:22, nutr:0, n:0, disturb:0, gen:(from && from.gen) || 1, pot:(from && from.pot) || 0, gn:(from && from.gn) || wildGenome(), seq:(from && from.seq) || 0, par:(from && from.par) || null, sh:from && from.sh != null ? from.sh : null };
  persist();
  sfx.up();
  renderBreed(); renderBreedBadge();
  if (roomOn()) breedRoom.focus(breedSel);
}
function openBreed(){
  if (pulling || quiz) return;
  sfx.tap();
  makeBreedScenes();
  if (breedRoom){ breedRoom.open(); return; }
  breedSim(Date.now()); persist();
  const needs = save.breed.boxes.map(boxNeed);
  const pick = ['out', 'pest', 'food', 'temp'].map(k => needs.indexOf(k)).find(n => n >= 0);
  if (pick != null) breedSel = pick;
  else if (save.breed.eggs.length && save.breed.boxes[breedSel]){ const empty = save.breed.boxes.indexOf(null); if (empty >= 0) breedSel = empty; }
  renderBreed();
  document.body.classList.add('modal-open');
  breedModal.classList.add('on');
  breedModal.setAttribute('aria-hidden', 'false');
}
function closeBreed(){ if (breedRoom) breedRoom.close(); if (breed3d) breed3d.stop(); document.body.classList.remove('modal-open'); breedModal.classList.remove('on'); breedModal.setAttribute('aria-hidden', 'true'); renderBreedBadge(); }
/* ── 飼育室：不是彈出來的視窗，而是一個房間。層架上擺著三個飼育瓶、磅秤和幾包木屑；
      點一個瓶子鏡頭推近，可以親手挖掉舊木屑、倒進新的，或把幼蟲拿到磅秤上秤重 ── */
const makeBreedRoom = function(){
  const el = $('broom'), canvas = $('broomCv');
  let r;
  try { r = new THREE.WebGLRenderer({ canvas, antialias:true }); } catch (e){ return null; }
  guardContext(canvas);
  const ROOM_PX = 1.5;   // 飼育室一顆像素 = 1.5 個 CSS 像素；字另外用原生解析度畫，所以不會糊
  const roomRatio = () => Math.min(window.devicePixelRatio || 1, PIXEL.on ? 2 : 1.5);
  r.setPixelRatio(roomRatio());
  r.outputEncoding = THREE.sRGBEncoding;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const draw = pixelPass(r, { px:ROOM_PX, soft:true, crisp:true, outline:true });   // 跟首頁同一套像素處理（色階、明暗線），另外可互動的東西描邊
  const curtain = document.createElement('div'); curtain.className = 'br-curtain'; curtain.setAttribute('aria-hidden', 'true');
  // 進場時的小知識（每次換一則），不要只有一個標誌乾等
  const ROOM_TIPS = ['幼蟲吃的是發酵木屑，吃完要記得換新', '鍬形蟲幼蟲大多喜歡菌絲瓶', '兜蟲幼蟲吃腐植土長得最快', '溫度太高或太低，幼蟲都長不好', '同種的 ♂ 和 ♀ 可以配對產卵', '秤重可以知道幼蟲長得好不好', '有蟎或發霉時要清理飼育瓶', '隱性的紅化、白化要父母都帶因才會出現', '先定序再配對，後代預測會更準', '實驗室可以把基因剪接進卵裡'];
  curtain.innerHTML = '<img src="assets/kv/logo-px.png" alt=""><span>飼育室</span><i class="br-load"><i></i></i><small class="br-tip"></small>'; el.appendChild(curtain);
  const roomTipEl = curtain.querySelector('.br-tip');
  let curtainN = 0;
  let fitKey = '';
  pixelHooks.push(() => { r.setPixelRatio(roomRatio()); fitKey = ''; });
  const sc = new THREE.Scene();
  const envTex = studioEnv(r);
  sc.environment = envTex;
  sc.background = new THREE.Color(0xe4e9d0);   // 跟首頁同一個淡淡的鼠尾草色
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  const L = c => new THREE.Color(c).convertSRGBToLinear();
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color:L(c), roughness:0.9, flatShading:true }, o || {}));

  // ── 燈光：跟著你那邊的真實時間，白天窗外是亮的，晚上只剩一盞小檯燈（甲蟲是夜行性的）
  const hemi = new THREE.HemisphereLight(0xfff6e8, 0x3a2e22, 0.8); sc.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.0); sun.position.set(-4, 5, 4); sc.add(sun);
  const moonL = new THREE.DirectionalLight(0xa8bce8, 0); moonL.position.set(-5, 4, 6); sc.add(moonL);
  const lamp = new THREE.PointLight(0xffc27a, 0, 3, 1.5); lamp.position.set(3.95, 1.75, -0.25); sc.add(lamp);
  const spot = new THREE.SpotLight(0xffc883, 0, 14, 0.72, 0.7, 1); spot.position.set(4.0, 1.85, -0.3); spot.target.position.set(-1.1, 0.4, 0.3); sc.add(spot, spot.target);

  // ── 房間：牆、窗、層架、檯燈
  const wallC = document.createElement('canvas'); wallC.width = wallC.height = 128;
  const wallTex = new THREE.CanvasTexture(wallC); wallTex.encoding = THREE.sRGBEncoding; wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(5, 3);
  function paintWallTex(hex){ const g = wallC.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, 128, 128); const rn = seededW(7); for (let k = 0; k < 60; k++){ g.fillStyle = rn() < 0.5 ? 'rgba(90,100,70,.06)' : 'rgba(255,255,240,.07)'; g.beginPath(); g.arc(rn() * 128, rn() * 128, 6 + rn() * 14, 0, 7); g.fill(); } wallTex.needsUpdate = true; }
  function seededW(s){ return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(22, 12), new THREE.MeshStandardMaterial({ map:wallTex, roughness:1 })); wall.position.set(0, 2.5, -1.1); sc.add(wall);
  const floorM = new THREE.Mesh(new THREE.PlaneGeometry(22, 8), M(0xc9b48c)); floorM.rotation.x = -Math.PI / 2; floorM.position.set(0, -2.6, 2); sc.add(floorM);
  const win = new THREE.Group(); win.position.set(-4.3, 2.4, -1.05); sc.add(win);
  const skyMat = new THREE.MeshBasicMaterial({ color:0xbfe0f0, toneMapped:false });
  win.add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), skyMat));
  const frameM = M(0x8a6a48);
  [[0, 1.33, 2.4, 0.1], [0, -1.33, 2.4, 0.1], [-1.13, 0, 0.1, 2.76], [1.13, 0, 0.1, 2.76], [0, 0, 0.06, 2.6], [0, 0, 2.2, 0.06]].forEach(([x, y, w, h]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), frameM); b.position.set(x, y, 0.04); win.add(b); });
  function glowTex(w, hh, draw){ const c = document.createElement('canvas'); c.width = w; c.height = hh; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
  const beamMat = new THREE.MeshBasicMaterial({ color:0xffe2a8, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending,
    map:glowTex(64, 256, g => { const a = g.createLinearGradient(0, 0, 64, 0); a.addColorStop(0, 'rgba(255,255,255,0)'); a.addColorStop(0.5, '#fff'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 256); const v = g.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.15, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, 64, 256); }) });
  const beams = [[-3.25, 1.2, -0.5, 1.5], [-2.85, 1.25, -0.45, 0.8]].map(([x, y, z, w]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.6), beamMat); m.position.set(x, y, z); m.rotation.set(0, 0.25, 0.72); m.renderOrder = 4; sc.add(m); return m; });
  const patchMat = new THREE.MeshBasicMaterial({ color:0xffd890, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending,
    map:glowTex(128, 64, g => { const a = g.createRadialGradient(64, 32, 4, 64, 32, 60); a.addColorStop(0, '#fff'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.save(); g.scale(1, 0.5); g.fillRect(0, 0, 128, 128); g.restore(); }) });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), patchMat); patch.rotation.x = -Math.PI / 2; patch.position.set(-2.0, 0.006, -0.2); sc.add(patch);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ color:0xfff2c8, toneMapped:false })); moon.position.set(0.5, 0.7, 0.01); win.add(moon);
  // 窗外的樹影和遠山、窗台、兩片窗簾
  const outM = new THREE.MeshBasicMaterial({ color:0x6f9a78, toneMapped:false, transparent:true, opacity:0.55 });
  const hill = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20, 0, Math.PI), outM); hill.scale.set(1, 0.32, 1); hill.position.set(0.3, -1.3, 0.005); win.add(hill);
  [[-0.65, -0.55, 0.42], [-0.25, -0.75, 0.3], [0.75, -0.7, 0.36]].forEach(([x, y, r]) => {
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.6), outM); tr.position.set(x, y - r * 0.6, 0.006); win.add(tr);
    const cr = new THREE.Mesh(new THREE.CircleGeometry(r, 9), outM); cr.position.set(x, y + r * 0.35, 0.007); win.add(cr);
  });
  const sill = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.09, 0.3), M(0x9a7a56)); sill.position.set(0, -1.42, 0.14); win.add(sill);
  const curtM = M(0xd9cfae, { side:THREE.DoubleSide });
  [-1, 1].forEach(sd => {
    const g = new THREE.PlaneGeometry(0.62, 2.95, 10, 1), cp = g.attributes.position;
    for (let k = 0; k < cp.count; k++){ const x = cp.getX(k), y = cp.getY(k); cp.setZ(k, Math.sin(x * 22) * 0.05 * (0.6 + 0.4 * (0.5 - y / 3))); cp.setX(k, x * (0.75 + 0.25 * (y / 2.95 + 0.5))); }
    g.computeVertexNormals();
    const c = new THREE.Mesh(g, curtM); c.position.set(sd * 1.36, 0.02, 0.16); win.add(c);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 5, 12), M(0xa9845a)); tie.position.set(sd * 1.36, -0.45, 0.2); tie.scale.set(1.3, 0.5, 1); win.add(tie);
  });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.3, 8), M(0x5a4430)); rod.rotation.z = Math.PI / 2; rod.position.set(0, 1.5, 0.18); win.add(rod);
  [-1, 1].forEach(sd => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0x5a4430)); f.position.set(sd * 1.67, 1.5, 0.18); win.add(f); });
  const woodM = M(0xc8915a), woodD = M(0x6e4a2c);
  // 層架下方的護牆板和腰線，牆面才不會空一大片
  const wains = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.4), M(0x9fb27c)); wains.position.set(0, -1.45, -1.08); sc.add(wains);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 0.06), M(0xd2b384)); rail.position.set(0, -0.25, -1.05); sc.add(rail);
  const stripM = M(0x95a876);
  for (let x = -10; x <= 10; x += 1.1){ const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.3, 0.02), stripM); s.position.set(x, -1.45, -1.07); sc.add(s); }
  function paintRoom(){ const t = WALL_THEMES[wallNow()]; paintWallTex(t.wall); wains.material.color.copy(L(t.wains)); stripM.color.copy(L(t.strip)); }
  paintRoom();
  const plank = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.16, 1.5), woodM); plank.position.set(-0.8, -0.08, -0.25); sc.add(plank);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.1, 0.06), woodD); lip.position.set(-0.8, -0.12, 0.5); sc.add(lip);
  [-5.6, 3.9].forEach(x => { const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 1.2), woodD); br.position.set(x, -0.76, -0.4); sc.add(br); });
  // 把程式做的家具換成 Tripo AI 模型：量原本的大小和位置，模型載好才把原本的藏起來（感應區、螢幕和標籤這些會用到的留著）
  const swapM = new THREE.Matrix4();
  function aiSwap(g, name, o){
    o = o || {}; g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), box = new THREE.Box3(), mb = new THREE.Box3(), mine = [];
    g.traverse(m => { if (!m.isMesh || (o.keep && o.keep.includes(m)) || (m.layers.mask & 2) || (m.material && m.material.visible === false)) return; mine.push(m);
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); mb.copy(m.geometry.boundingBox).applyMatrix4(swapM.multiplyMatrices(inv, m.matrixWorld)); box.union(mb); });
    if (box.isEmpty()) return Promise.resolve();
    const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    return loadProp(name).then(m => {
      const f = fitProp(m, o.h ? 0 : o.w || Math.max(sz.x, sz.z), box.min.y, o.h ? (o.h === true ? sz.y : o.h) : 0);
      f.position.x = c.x + (o.dx || 0); f.position.z = c.z + (o.dz || 0); f.rotation.y = o.ry || 0;
      if (o.tint) f.traverse(q => { if (q.isMesh){ q.material = q.material.clone(); q.material.color.multiply(new THREE.Color(o.tint)); } });
      mine.forEach(q => q.visible = false); g.add(f); return f;
    }).catch(() => {});
  }
  // 檯燈
  const lampG = new THREE.Group(); lampG.position.set(4.15, 0, -0.6); sc.add(lampG);
  const lampMetal = M(0x3c4a34, { roughness:0.5, metalness:0.3 });
  const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 16), lampMetal); lb.position.y = 0.03; lampG.add(lb);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 8), lampMetal); arm.position.y = 0.98; lampG.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.32, 16, 1, true), M(0x4a6a3a, { side:THREE.DoubleSide })); shade.position.set(-0.12, 1.9, 0.3); shade.rotation.z = 0.5; lampG.add(shade);
  const bulbMat = new THREE.MeshBasicMaterial({ color:0xfff0c8, toneMapped:false });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), bulbMat); bulb.position.set(-0.18, 1.8, 0.33); lampG.add(bulb);
  // 檯燈的關節、開關、電線
  [0.08, 1.92].forEach(y => { const j = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), lampMetal); j.position.y = y; lampG.add(j); });
  const sw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.06), M(0xd8c8a0)); sw.position.set(0.12, 0.08, 0.12); lampG.add(sw);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.18, 0.03, -0.1), new THREE.Vector3(0.5, 0.01, -0.3), new THREE.Vector3(0.7, -0.05, -0.5), new THREE.Vector3(0.75, -0.6, -0.55)]), 16, 0.012, 5), M(0x222018)); lampG.add(cord);
  aiSwap(lampG, 'r_lamp', { h:1.8, keep:[bulb, cord] });
  // 小盆栽，房間比較有生活感
  const pot = new THREE.Group(); pot.position.set(-4.6, -1.44, -0.45); sc.add(pot);
  const potM = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 12), M(0xb8673e)); potM.position.y = 0.18; pot.add(potM);
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 16), M(0xa85d36)); potRim.rotation.x = Math.PI / 2; potRim.position.y = 0.36; pot.add(potRim);
  const potSoil = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), M(0x3a2a1c)); potSoil.rotation.x = -Math.PI / 2; potSoil.position.y = 0.33; pot.add(potSoil);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.04, 14), M(0xa85d36)); saucer.position.y = 0.02; pot.add(saucer);
  const leafG = new THREE.SphereGeometry(1, 6, 4);
  for (let k = 0; k < 7; k++){ const lf = new THREE.Mesh(leafG, M(k % 2 ? 0x5a9a3a : 0x6aaa44)); lf.scale.set(0.07, 0.26, 0.03); lf.position.set(Math.cos(k) * 0.09, 0.55, Math.sin(k) * 0.09); lf.rotation.set(Math.sin(k * 2) * 0.6, k, Math.cos(k) * 0.6); pot.add(lf); }
  aiSwap(pot, 'r_pot', { h:0.72 });

  // ── 木屑的顆粒貼圖（菌絲瓶多一些白色菌絲）
  function grainTex(hex, fungus){
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 900; k++){ g.fillStyle = Math.random() < 0.5 ? 'rgba(40,25,10,.28)' : 'rgba(255,240,210,.18)'; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
    if (fungus){ g.strokeStyle = 'rgba(255,255,250,.75)'; g.lineWidth = 2; for (let k = 0; k < 26; k++){ g.beginPath(); let x = Math.random() * 128, y = Math.random() * 128; g.moveTo(x, y); for (let s = 0; s < 4; s++){ x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
    return t;
  }
  const matMats = {};
  const topMats = {};
  Object.keys(FOODS).forEach(k => { matMats[k] = new THREE.MeshStandardMaterial({ map:grainTex(FOODS[k].color, k === 'fungus'), roughness:1 }); topMats[k] = new THREE.MeshStandardMaterial({ map:matMats[k].map, roughness:1, flatShading:true }); });
  // 木屑表面改用 Tripo AI 做的土（菌絲瓶的白色菌絲、朽木屑的碎片、腐植土的黑色碎屑）：壓成一片薄薄的蓋在最上面
  //（瓶壁看到的剖面還是程式畫的，因為幼蟲挖的通道要即時畫上去）
  const SOIL_AI = { fungus:['soil_fungus', 0], wood:['soil_wood', Math.PI / 2], humus:['soil_humus', 0] };
  let soilW = 0;
  function soilAI(j, food, dirtF){
    if (!soilW){ j.top.geometry.computeBoundingBox(); const bb = j.top.geometry.boundingBox; soilW = Math.min(bb.max.x - bb.min.x, bb.max.y - bb.min.y) * 0.99; }
    if (j.soilKey !== food){
      j.soilKey = food; const want = food;
      loadProp(SOIL_AI[food][0]).then(m => {
        if (j.soilKey !== want) return;
        m.traverse(q => { if (q.isMesh){ q.material = q.material.clone(); q.material.roughness = 0.95; } });
        m.rotation.z = SOIL_AI[want][1]; const a = new THREE.Group(); a.add(m); a.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(a), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        a.position.set(-c.x, -box.max.y, -c.z);
        const g = new THREE.Group(); g.add(a); g.scale.set(soilW / sz.x, 0.07 / sz.y, soilW / sz.z);
        if (j.soil) j.g.remove(j.soil);
        j.soil = g; j.soilMats = []; g.traverse(q => { if (q.isMesh) j.soilMats.push(q.material); }); j.g.add(g);
      }).catch(() => {});
    }
    if (j.soil){
      j.top.visible = false; j.soil.position.y = j.top.position.y + 0.025;
      if (j.soilDirt !== dirtF){ j.soilDirt = dirtF; j.soilMats.forEach(mt => mt.color.setRGB(1, 1, 1).lerp(DIRT, dirtF * 0.75)); }
    }
  }
  // 方形飼育箱：把圓柱的頂點往外推到正方形上（貼圖、深度圖、壁面上的路徑都照用，只是變成方的）
  const SQF = th => 1 / Math.max(Math.abs(Math.sin(th)), Math.abs(Math.cos(th)));
  const faceA = th => Math.round(th / (Math.PI / 2)) * (Math.PI / 2);   // 東西貼在哪一面，就朝那一面
  function squarify(g, flat){
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++){
      const x = p.getX(k), z = flat ? p.getY(k) : p.getZ(k), m = Math.max(Math.abs(x), Math.abs(z));
      if (m < 1e-6) continue;
      const f = Math.hypot(x, z) / m;
      p.setX(k, x * f); if (flat) p.setY(k, z * f); else p.setZ(k, z * f);
    }
    g.computeVertexNormals(); return g;
  }
  function topGeo(){
    const g = squarify(new THREE.RingGeometry(0.001, R - 0.021, 32, 5), true), p = g.attributes.position;
    for (let k = 0; k < p.count; k++){ const rr = Math.hypot(p.getX(k), p.getY(k)); if (rr < R - 0.04) p.setZ(k, Math.random() * 0.035 * (1 - rr / R * 0.6)); }
    g.computeVertexNormals(); return g;
  }
  function jitterGeo(g){ const p = g.attributes.position; for (let k = 0; k < p.count; k++){ const x = p.getX(k), y = p.getY(k), z = p.getZ(k), n = 1 + 0.07 * Math.sin(x * 9 + y * 5) * Math.cos(z * 7); p.setXYZ(k, x * n, y * n, z * n); } g.computeVertexNormals(); return g; }

  // ── 小動物：幼蟲（一節一節的 C 形）、卵、蛹
  // ── 幼蟲的材質：身體是帶一點透光感的乳白（打一點自發光模擬皮膚透光）、表面微微油亮；頭殼硬而亮
  const PM = (c, o) => new THREE.MeshPhysicalMaterial(Object.assign({ color:L(c), roughness:0.42, clearcoat:0.35, clearcoatRoughness:0.45, emissive:L(0x3a2c18), emissiveIntensity:0.2 }, o || {}));
  const grubMat = PM(0xf2e8d0), preMat = PM(0xe4c47c, { roughness:0.6, clearcoat:0.15, emissive:L(0x3a2808) });
  const grubMats = { stag:grubMat, rhino:PM(0xefdfba), longhorn:PM(0xf5eedc), l1:PM(0xe8e2d2, { emissiveIntensity:0.32 }) };
  // 屁股那幾節裝滿吃下去的木屑，隔著皮看起來是灰藍、灰褐色；從尾巴往前慢慢變淡
  const rearMats = [PM(0x6c7079), PM(0x878b92), PM(0xa9aaa8), PM(0xcfcbbf)];
  const rearRhino = [PM(0x56514c), PM(0x6c6660), PM(0x8a847a), PM(0xb4aa98)];
  const HM = (c, r) => new THREE.MeshPhysicalMaterial({ color:L(c), roughness:r || 0.3, clearcoat:0.9, clearcoatRoughness:0.2 });
  const headMat = HM(0xb5651d);
  // 頭殼顏色依類別：鍬形蟲橘褐、兜蟲深褐、天牛淡黃（真的幼蟲大致是這樣，一眼就分得出是哪一類）
  const headMats = { stag:headMat, rhino:HM(0x5e3012, 0.35), longhorn:HM(0xd9a75a, 0.4) };
  const crumbMat = M(0x5a3d22), legMat = HM(0xc98a4a, 0.4), jawMat = HM(0x1e1006, 0.25), dotMat = M(0x8a4a18, { roughness:0.5 });
  const lineMat = new THREE.MeshStandardMaterial({ color:L(0x8a7f6c), roughness:0.6, transparent:true, opacity:0.55, depthWrite:false });
  const hairMat = M(0xc8a060, { roughness:0.6 }), slitMat = M(0x3a2410);
  // 一節身體：中間鼓、兩端收（節與節之間就有一圈凹痕），背上再多一道淺淺的皺摺
  const segGeo = (function(){ const pts = [];
    for (let k = 0; k <= 24; k++){ const y = -0.36 + k * 0.03, q = Math.abs(y) / 0.36; pts.push(new THREE.Vector2((1 - 0.17 * Math.pow(q, 2.2)) * (1 - 0.018 * Math.exp(-Math.pow(y / 0.05, 2))), y)); }
    pts.unshift(new THREE.Vector2(0.001, -0.38)); pts.push(new THREE.Vector2(0.001, 0.38));
    const g = new THREE.LatheGeometry(pts, 20); g.computeVertexNormals(); return g; })();
  const legGeo = new THREE.CylinderGeometry(0.12, 0.09, 1, 6), jawGeo = new THREE.ConeGeometry(0.2, 0.62, 7), dotGeo = new THREE.SphereGeometry(1, 8, 6), hairGeo = new THREE.CylinderGeometry(0.035, 0.012, 1, 3);
  function makeGrub(){
    const g = new THREE.Group(), N = 12, sph = new THREE.SphereGeometry(1, 16, 12), headGeo = new THREE.SphereGeometry(1, 18, 14).scale(1.02, 0.86, 1.08);
    const parts = { legs:[], hairs:[], ant:[], slitV:null, slitH:null, lines:[] };
    for (let k = 0; k < N; k++){
      const t = k / (N - 1), a = -1.25 + t * 2.6, rad = 0.042 * (0.72 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.12)));
      const head = k === N - 1, tail = k === 0;
      const s = new THREE.Mesh(head ? headGeo : tail ? sph : segGeo, head ? headMat : k < 4 ? rearMats[k] : grubMat); s.userData.head = head; s.userData.rear = k < 4; s.userData.k = k;
      s.scale.set(rad, rad, rad * 0.8); s.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0); s.rotation.z = a; s.userData.t = t; s.userData.a = a; s.userData.rad = s.userData.rad0 = rad;
      s.userData.ly = s.userData.ly0 = head || tail ? 1 : Math.max(1, 0.026 / (rad * 0.62)); g.add(s);
      // 子物件用「單位球」座標：+x 背、-x 肚子、+y 往頭的方向、z 身體兩側
      if (k >= N - 4 && k < N - 1){
        // 三對胸足：大腿、小腿、爪，往肚子那邊彎
        [-1, 1].forEach(sd => {
          const leg = new THREE.Group(); leg.position.set(-0.7, 0.05, sd * 0.5); leg.rotation.set(sd * 0.3, 0, Math.PI / 2 + 0.55); s.add(leg);
          const f = new THREE.Mesh(legGeo, legMat); f.scale.set(1, 0.5, 1); f.position.y = 0.25; leg.add(f);
          const tb = new THREE.Group(); tb.position.y = 0.5; tb.rotation.z = -0.9; leg.add(tb);
          const ti = new THREE.Mesh(legGeo, legMat); ti.scale.set(0.8, 0.45, 0.8); ti.position.y = 0.22; tb.add(ti);
          const cl = new THREE.Mesh(jawGeo, jawMat); cl.scale.set(0.35, 0.35, 0.35); cl.position.y = 0.5; tb.add(cl);
          parts.legs.push(leg);
        });
      } else if (head){
        // 大顎：黑色、粗壯、往內彎；上唇和頭頂的 Y 字縫；兩側一對短觸角
        [-1, 1].forEach(sd => {
          const j = new THREE.Mesh(jawGeo, jawMat); j.position.set(-0.35, 0.98, sd * 0.3); j.rotation.set(sd * -0.25, 0, -0.45); s.add(j);
          const ant = new THREE.Group(); ant.position.set(-0.05, 0.8, sd * 0.78); ant.rotation.set(sd * 0.9, 0, -0.4); s.add(ant); parts.ant.push(ant);
          for (let q = 0; q < 3; q++){ const c = new THREE.Mesh(legGeo, legMat); c.scale.set(0.45 - q * 0.08, 0.32, 0.45 - q * 0.08); c.position.y = 0.16 + q * 0.3; ant.add(c); }
        });
        const lip = new THREE.Mesh(dotGeo, HM(0xd89a58, 0.4)); lip.scale.set(0.2, 0.14, 0.42); lip.position.set(-0.5, 0.82, 0); s.add(lip);
        const sut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.6, 0.04), jawMat); sut.position.set(0.95, 0.15, 0); sut.rotation.z = 0.2; s.add(sut);
        [-1, 1].forEach(sd => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.42, 0.035), jawMat); b.position.set(0.82, 0.55, sd * 0.18); b.rotation.set(sd * 0.6, 0, 0.5); s.add(b); });
      }
      // 氣門：身體兩側一排褐色小橢圓（第一對在胸部，比較大）
      if (k >= 2 && k < N - 1 && k !== N - 3 && k !== N - 2) [-1, 1].forEach(sd => { const d = new THREE.Mesh(dotGeo, dotMat); const big = k === N - 4; d.scale.set(big ? 0.16 : 0.12, big ? 0.11 : 0.08, 0.04); d.position.set(0.12, 0, sd * 0.985); s.add(d); });
      // 背上一道隱約的深色線：透過皮膚看到的消化道
      if (k >= 3 && k <= 7){ const l = new THREE.Mesh(dotGeo, lineMat); l.scale.set(0.2, 0.42, 0.16); l.position.set(0.86, 0, 0); s.add(l); parts.lines.push(l); }
      // 稀疏的短毛
      if (!head) for (let q = 0; q < 3; q++){ const h = new THREE.Mesh(hairGeo, hairMat); const an = -0.9 + q * 0.9; h.position.set(Math.cos(an) * 0.97, (q - 1) * 0.12, Math.sin(an) * 0.97); h.scale.set(1, 0.42, 1); h.rotation.set(an * 0.9, 0, -Math.PI / 2 + 0.25); s.add(h); parts.hairs.push(h); }
      // 尾端的肛門：鍬形蟲是直的一條，兜蟲是橫的
      if (tail){ parts.slitV = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), slitMat); parts.slitV.position.set(0, -0.98, 0); s.add(parts.slitV);
        parts.slitH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.55), slitMat); parts.slitH.position.set(-0.1, -0.98, 0); s.add(parts.slitH); }
    }
    for (let q = 0; q < 4; q++){ const c = new THREE.Mesh(dotGeo, crumbMat); c.userData.crumb = true; c.userData.q = q; c.visible = false; g.add(c); }   // 挖下來的土屑
    g.userData.parts = parts; g.userData.look = '';
    return g;
  }
  // 依種類和齡期換外觀：一齡頭大身體細、半透明；三齡最胖；兜蟲肥、尾袋大又深、毛多；天牛細長、前胸寬、幾乎沒有腳；前蛹發黃起皺、腸子清空
  function grubLook(gr, kind, st){
    const key = kind + st; if (gr.userData.look === key) return; gr.userData.look = key;
    const P2 = gr.userData.parts, pre = st === 'pre', l1 = st === 'l1', rh = kind === 'rhino', lh = kind === 'longhorn';
    const body = pre ? preMat : l1 ? grubMats.l1 : grubMats[kind] || grubMat, rears = rh ? rearRhino : rearMats;
    const bodyK = (rh ? 1.16 : lh ? 0.84 : 1) * (l1 ? 0.84 : st === 'l2' ? 0.94 : pre ? 0.92 : 1.04);
    const headK = (l1 ? 1.4 : st === 'l2' ? 1.15 : 1) * (lh ? 0.8 : rh ? 1.05 : 1) / bodyK;
    gr.children.forEach(c => { const u = c.userData; if (u.a == null) return;
      let k = bodyK; if (lh && u.k === 10) k *= 1.35; if (lh && u.k < 4) k *= 0.9; if (rh && u.k < 3) k *= 1.12;
      u.rad = u.rad0 * (u.head ? bodyK * headK : k); u.ly = u.head || u.k === 0 ? 1 : Math.max(1, 0.026 / (u.rad * 0.62));
      c.material = u.head ? headMats[kind] || headMat : pre || lh ? body : u.rear ? rears[u.k] : body; });
    P2.legs.forEach(l => { l.visible = !lh; l.scale.setScalar(pre ? 0.65 : 0.82); });
    P2.ant.forEach(a => { a.visible = !lh; });
    P2.hairs.forEach((h, q) => { h.visible = !pre && (rh || q % (l1 ? 3 : 2) === 0); h.scale.set(0.8, rh ? 0.3 : 0.22, 0.8); });
    P2.lines.forEach(l => { l.visible = !pre && !l1; });
    P2.slitV.visible = !rh; P2.slitH.visible = rh;
    gr.userData.curl0 = lh ? -0.6 : pre ? -0.22 : rh ? 0.08 : 0;
    gr.userData.skinKey = pre ? 'pre' : GRUB_GLB[kind] ? kind : 'rhino';   // 天牛幼蟲幾乎是直的，前蛹也慢慢伸直；兜蟲捲得最緊
  }
  // ── Tripo AI 做的幼蟲模型：先把它拉直（不管原本彎向哪邊），再彎到 12 節的程式骨架上做蒙皮，
  //    所以在通道裡一節一節蠕動、掉頭縮成 C 字、依齡期變胖變長，全都跟著骨架動
  const GRUB_GLB = { stag:'grub_stag', rhino:'grub_rhino2', longhorn:'grub_longhorn', pre:'grub_prepupa' }, GRUB_FLIP = { rhino:1 }, GRUB_SIDE = { rhino:1 }, GRUB_FAT = { rhino:1.3 }, grubSkin = {};
  const GA0 = -1.25, GAS = 2.6, GE = 0.3;   // 骨架節點的角度範圍（和 makeGrub 一樣）；模型頭尾各多伸出一點
  function attrGet(a, i, c){
    let v = c === 0 ? a.getX(i) : c === 1 ? a.getY(i) : a.getZ(i);
    if (a.normalized){ const ar = a.array || (a.data && a.data.array); v = ar instanceof Int16Array ? Math.max(-1, v / 32767) : ar instanceof Uint16Array ? v / 65535 : ar instanceof Int8Array ? Math.max(-1, v / 127) : ar instanceof Uint8Array ? v / 255 : v; }
    return v;
  }
  function bendGrub(root, flip, side, fat){   // flip：脊線方向是尾→頭還是頭→尾；side：模型是側面彎成 C（背腹方向），不是俯視彎
    root.updateMatrixWorld(true);
    let src = null; root.traverse(o => { if (o.isMesh && !src) src = o; });
    const sg = src.geometry, Pa = sg.attributes.position, Na = sg.attributes.normal, Ua = sg.attributes.uv, n = Pa.count, mw = src.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(mw);
    const p = new Float32Array(n * 3), nr = new Float32Array(n * 3), v3 = new THREE.Vector3();
    for (let i = 0; i < n; i++){
      // side：座標輪換 (x,y,z)→(z,x,y)，讓側面那個平面變成下面程式處理的「俯視平面」（輪換不會左右顛倒）
      v3.set(attrGet(Pa, i, 0), attrGet(Pa, i, 1), attrGet(Pa, i, 2)).applyMatrix4(mw); if (side) v3.set(v3.z, v3.x, v3.y); p[i * 3] = v3.x; p[i * 3 + 1] = v3.y; p[i * 3 + 2] = v3.z;
      if (Na){ v3.set(attrGet(Na, i, 0), attrGet(Na, i, 1), attrGet(Na, i, 2)).applyMatrix3(nm).normalize(); if (side) v3.set(v3.z, v3.x, v3.y); nr[i * 3] = v3.x; nr[i * 3 + 1] = v3.y; nr[i * 3 + 2] = v3.z; }
    }
    // 俯視（xz 平面）找脊線：把投影畫成格子、削掉細細的腳，找身體裡最長的一條路，再讓它走在正中間
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++){ x0 = Math.min(x0, p[i * 3]); x1 = Math.max(x1, p[i * 3]); z0 = Math.min(z0, p[i * 3 + 2]); z1 = Math.max(z1, p[i * 3 + 2]); }
    const G = 64, cs = Math.max(x1 - x0, z1 - z0) / (G - 8), gx0 = x0 - cs * 4, gz0 = z0 - cs * 4, occ = new Uint8Array(G * G);
    const cell = (x, z) => Math.min(G - 1, Math.max(0, Math.floor((z - gz0) / cs))) * G + Math.min(G - 1, Math.max(0, Math.floor((x - gx0) / cs)));
    const ix = sg.index;
    if (ix) for (let t = 0; t < ix.count; t += 3){   // 每個三角形的投影都塗上（取幾個內部點）
      const A0 = ix.getX(t), B0 = ix.getX(t + 1), C0 = ix.getX(t + 2);
      for (let q = 0; q < 6; q++){ const w1 = [1, 0, 0, 0.5, 0.5, 0][q], w2 = [0, 1, 0, 0.5, 0, 0.5][q], w3 = 1 - w1 - w2;
        occ[cell(p[A0 * 3] * w1 + p[B0 * 3] * w2 + p[C0 * 3] * w3, p[A0 * 3 + 2] * w1 + p[B0 * 3 + 2] * w2 + p[C0 * 3 + 2] * w3)] = 1; } }
    else for (let i = 0; i < n; i++) occ[cell(p[i * 3], p[i * 3 + 2])] = 1;
    const morph = (src0, grow) => { const o = new Uint8Array(G * G); for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++){ let any = 0, all = 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){ const v = src0[(y + dy) * G + x + dx]; any |= v; all &= v; } o[y * G + x] = grow ? any : all; } return o; };
    let fill = morph(morph(occ, 1), 1); fill = morph(morph(fill, 0), 0);
    const dt = new Float32Array(G * G).fill(1e9), Q = [];   // 到邊界的距離
    for (let c = 0; c < G * G; c++) if (!fill[c]){ dt[c] = 0; Q.push(c); }
    for (let h = 0; h < Q.length; h++){ const c = Q[h], y = (c / G) | 0, x = c % G;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= G || Y >= G) return; const c2 = Y * G + X; if (dt[c2] > dt[c] + 1){ dt[c2] = dt[c] + 1; Q.push(c2); } }); }
    let dmax = 0; for (let c = 0; c < G * G; c++) if (fill[c]) dmax = Math.max(dmax, dt[c]);
    const keep = c => fill[c] && dt[c] >= Math.max(1, dmax * 0.4);
    const NB8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    const dij = (start, wt) => { const D = new Float32Array(G * G).fill(Infinity), prev = new Int32Array(G * G).fill(-1), done = new Uint8Array(G * G); D[start] = 0;
      const open = [start];
      while (open.length){ let bi = 0; for (let q = 1; q < open.length; q++) if (D[open[q]] < D[open[bi]]) bi = q; const c = open[bi]; open[bi] = open[open.length - 1]; open.pop();
        if (done[c]) continue; done[c] = 1; const y = (c / G) | 0, x = c % G;
        NB8.forEach(([dx, dy, l]) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= G || Y >= G) return; const c2 = Y * G + X; if (!keep(c2) || done[c2]) return;
          const nd = D[c] + l * (wt ? Math.pow(dmax / dt[c2], 2) : 1); if (nd < D[c2]){ D[c2] = nd; prev[c2] = c; open.push(c2); } }); }
      return { D, prev }; };
    let seed = -1; for (let c = 0; c < G * G; c++) if (keep(c) && (seed < 0 || dt[c] > dt[seed])) seed = c;
    const far = D => { let b = seed; for (let c = 0; c < G * G; c++) if (isFinite(D[c]) && D[c] > D[b]) b = c; return b; };
    const EA = far(dij(seed).D), EB = far(dij(EA).D), pr = dij(EA, true).prev;
    let path = []; for (let c = EB; c >= 0; c = pr[c]) path.push([gx0 + (c % G + 0.5) * cs, gz0 + (((c / G) | 0) + 0.5) * cs]);
    if (path.length < 3) path = [[x0, (z0 + z1) / 2], [(x0 + x1) / 2, (z0 + z1) / 2], [x1, (z0 + z1) / 2]];
    for (let it = 0; it < 3; it++) path = path.map((q, i) => i === 0 || i === path.length - 1 ? q : [(path[i - 1][0] + q[0] * 2 + path[i + 1][0]) / 4, (path[i - 1][1] + q[1] * 2 + path[i + 1][1]) / 4]);
    const pc = [0]; for (let i = 1; i < path.length; i++) pc.push(pc[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const sr = new Float32Array(n), lt = new Float32Array(n), tx = new Float32Array(n), tz = new Float32Array(n), last = path.length - 2;
    for (let i = 0; i < n; i++){   // 每個點投影到脊線上：沿脊線的距離、偏左右多少；兩端可以往外延伸
      const x = p[i * 3], z = p[i * 3 + 2]; let best = Infinity;
      for (let q = 0; q <= last; q++){ const A1 = path[q], B1 = path[q + 1], ex = B1[0] - A1[0], ez = B1[1] - A1[1], ll = Math.max(1e-9, ex * ex + ez * ez);
        let t = ((x - A1[0]) * ex + (z - A1[1]) * ez) / ll; if (q > 0) t = Math.max(0, t); if (q < last) t = Math.min(1, t);
        const px2 = A1[0] + ex * t, pz2 = A1[1] + ez * t, dd = (x - px2) * (x - px2) + (z - pz2) * (z - pz2);
        if (dd < best){ best = dd; const L1 = Math.sqrt(ll), ux = ex / L1, uz = ez / L1; sr[i] = pc[q] + t * L1; tx[i] = ux; tz[i] = uz; lt[i] = -(x - px2) * uz + (z - pz2) * ux; } }
    }
    // 側面彎的模型：彎的外側是背（C 字的肚子朝內）
    let turn = 0; for (let i = 1; i < path.length - 1; i++){ const a1 = path[i][0] - path[i - 1][0], b1 = path[i][1] - path[i - 1][1], a2 = path[i + 1][0] - path[i][0], b2 = path[i + 1][1] - path[i][1]; turn += a1 * b2 - b1 * a2; }
    const dsign = turn > 0 ? -1 : 1, sig = side ? dsign * (flip ? -1 : 1) : -1;
    const dor = new Float32Array(n), lat = new Float32Array(n);
    for (let i = 0; i < n; i++){ dor[i] = side ? lt[i] * dsign : p[i * 3 + 1]; lat[i] = side ? p[i * 3 + 1] : lt[i]; }
    let s0 = Infinity, s1 = -Infinity; for (let i = 0; i < n; i++){ s0 = Math.min(s0, sr[i]); s1 = Math.max(s1, sr[i]); }
    const Ls = Math.max(1e-6, s1 - s0), sn = i => (sr[i] - s0) / Ls;
    const map = src.material && src.material.map;
    // 每一段的脊線中心（高度、左右）
    const NB = 24, ymn = new Float32Array(NB).fill(Infinity), ymx = new Float32Array(NB).fill(-Infinity), lmn = new Float32Array(NB).fill(Infinity), lmx = new Float32Array(NB).fill(-Infinity);
    const tn = new Float32Array(n);
    for (let i = 0; i < n; i++){ let t = sn(i); if (flip){ t = 1 - t; if (!side) lat[i] = -lat[i]; tx[i] = -tx[i]; tz[i] = -tz[i]; } tn[i] = t;
      const b = Math.min(NB - 1, Math.floor(t * NB)), y = dor[i]; ymn[b] = Math.min(ymn[b], y); ymx[b] = Math.max(ymx[b], y); lmn[b] = Math.min(lmn[b], lat[i]); lmx[b] = Math.max(lmx[b], lat[i]); }
    const yc = [], lc = [];
    for (let b = 0; b < NB; b++){ yc.push(isFinite(ymn[b]) ? (ymn[b] + ymx[b]) / 2 : null); lc.push(isFinite(lmn[b]) ? (lmn[b] + lmx[b]) / 2 : null); }
    [yc, lc].forEach(arr => { for (let b = 0; b < NB; b++) if (arr[b] == null) arr[b] = arr[b - 1] != null ? arr[b - 1] : arr.find(v => v != null) || 0;
      const c = arr.slice(); for (let b = 0; b < NB; b++) arr[b] = (c[Math.max(0, b - 1)] + c[b] * 2 + c[Math.min(NB - 1, b + 1)]) / 4; });
    const at = (arr, t) => { const f = Math.min(NB - 1.001, Math.max(0, t * NB - 0.5)), b = Math.floor(f); return arr[b] + (arr[b + 1] - arr[b]) * (f - b); };
    // 彎到骨架上：沿身體的長度 → 角度，背腹 → 半徑，左右 → z
    const A = GAS + GE * 2, k = A * 0.11 / Ls, kf = k * (fat || 1), NS = 12;
    const out = new Float32Array(n * 3), on = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++){
      const t = tn[i], a = GA0 - GE + t * A, d = (dor[i] - at(yc, t)) * kf, l = (lat[i] - at(lc, t)) * kf, rr = 0.11 + d, ca = Math.cos(a), sa = Math.sin(a);
      out[i * 3] = ca * rr; out[i * 3 + 1] = sa * rr; out[i * 3 + 2] = sig * l;
      // 法線：原本的（沿身體、往上、往左右）三個分量轉到新的位置
      const nx = nr[i * 3], ny = nr[i * 3 + 1], nz = nr[i * 3 + 2], nt = nx * tx[i] + nz * tz[i], np = (-nx * tz[i] + nz * tx[i]) * (flip ? -1 : 1);   // np：平面內垂直方向（用沒翻過的方向）
      const nd = side ? np * dsign : ny, nl = side ? ny : np * (flip ? -1 : 1);
      on[i * 3] = -sa * nt + ca * nd; on[i * 3 + 1] = ca * nt + sa * nd; on[i * 3 + 2] = sig * nl;
      const f = Math.min(NS - 1, Math.max(0, (a - GA0) / GAS * (NS - 1))), i0 = Math.min(NS - 2, Math.floor(f)), w1 = Math.min(1, f - i0);
      si[i * 4] = i0; si[i * 4 + 1] = i0 + 1; sw[i * 4] = 1 - w1; sw[i * 4 + 1] = w1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(out, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(on, 3));
    if (Ua){ const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++){ uv[i * 2] = attrGet(Ua, i, 0); uv[i * 2 + 1] = attrGet(Ua, i, 1); } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (sg.index){ const ix = sg.index, a2 = new Uint32Array(ix.count); for (let i = 0; i < ix.count; i++) a2[i] = ix.getX(i); geo.setIndex(new THREE.BufferAttribute(a2, 1)); }
    const mat = new THREE.MeshStandardMaterial({ map, color:0xffffff, roughness:0.48, metalness:0, skinning:true, emissive:L(0x2a1a08), emissiveIntensity:0.35 });
    if (map) map.anisotropy = 2;
    return { geo, mat, flip, len:Ls };
  }
  function loadGrubSkin(key){
    if (!grubSkin[key]){ const o = grubSkin[key] = { ready:null };
      propsGo.then(() => gltfLoader.load('assets/props/' + GRUB_GLB[key] + '.glb?v=3', g => { try { o.ready = bendGrub(g.scene, !!GRUB_FLIP[key], !!GRUB_SIDE[key], GRUB_FAT[key]); } catch (e){ o.fail = true; } }, undefined, () => { o.fail = true; })); }
    return grubSkin[key].ready;
  }
  // 每隻幼蟲一副骨頭（12 根，對應 12 節），可以同時掛好幾種模型，只顯示目前種類的那個
  function grubBones(gr){
    const u = gr.userData; if (u.bones) return u.bones;
    const segs = gr.children.filter(c => c.userData.a != null), tmp = new THREE.Group();
    u.bones = segs.map(s => { const b = new THREE.Bone(), a = s.userData.a; b.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0); b.rotation.z = a; tmp.add(b); return b; });
    u.rest = segs.map(s => { const r = s.userData.rad0; return new THREE.Vector3(r, r * s.userData.ly0, r * 0.8); });
    tmp.updateMatrixWorld(true); u.skel = new THREE.Skeleton(u.bones); u.segs = segs; u.skins = {};
    return u.bones;
  }
  function skinSync(gr){
    const u = gr.userData, key = u.skinKey; if (!key || window.__noTripoGrub) return;
    const R0 = loadGrubSkin(key);
    if (!R0){ if (u.skinOn){ u.skinOn = false; u.segs.forEach(s => s.visible = true); Object.values(u.skins).forEach(m => m.visible = false); } return; }
    const bones = grubBones(gr);
    if (!u.skins[key]){ const m = new THREE.SkinnedMesh(R0.geo, R0.mat); m.frustumCulled = false; m.bind(u.skel, new THREE.Matrix4()); u.skins[key] = m; gr.add(m); bones.forEach(b => { if (b.parent !== gr) gr.add(b); }); }
    if (!u.skinOn || u.skinShown !== key){ u.skinOn = true; u.skinShown = key; u.segs.forEach(s => s.visible = false); Object.keys(u.skins).forEach(k2 => u.skins[k2].visible = k2 === key); }
    u.segs.forEach((s, k2) => { const b = bones[k2], r = u.rest[k2]; b.position.copy(s.position); b.quaternion.copy(s.quaternion); b.scale.set(s.scale.x / r.x, s.scale.y / r.y, s.scale.z / r.z); });
  }
  // 幼蟲沿著通道鑽：身體順著通道的彎曲排開，頭在最前面挖；偶爾縮成 C 字型掉頭，退回去休息再爬回來
  function digGrub(j, gr, P, n, s, lv, gx, T, dt, poke){
    const W = Math.PI * 2 * R, segs = gr.children.filter(c => c.userData.a != null), N = segs.length;
    const pts = [], cum = [0];
    for (let k = 0; k < n; k++){ pts.push({ x:P[k].u * W, y:P[k].v * lv }); if (k) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y)); }
    const tot = cum[n - 1], L = 0.29 * s, sp = L / (N - 1);
    const at = a => {   // 通道上距離起點 a 的位置（超出兩端就沿著端點方向延伸）
      let i = 0;
      if (a >= tot) i = n - 2; else if (a > 0) while (i < n - 2 && cum[i + 1] < a) i++;
      const p = pts[i], q = pts[i + 1], len = Math.max(1e-6, cum[i + 1] - cum[i]), t = (a - cum[i]) / len;
      return { x:p.x + (q.x - p.x) * t, y:p.y + (q.y - p.y) * t, tx:(q.x - p.x) / len, ty:(q.y - p.y) / len };
    };
    if (!j.dg) j.dg = { mode:'dig', t:rnd(5, 12), hd:tot, dir:1, turn:-1 };
    const g = j.dg, push = Math.pow(Math.max(0, Math.sin(T * 2.4 + j.n)), 2);
    g.hd = Math.min(g.hd, tot);
    const turnTo = (nhd, ndir) => { g.turn = 0; g.flipped = false; g.nhd = nhd; g.ndir = ndir; };
    if (g.turn >= 0){
      g.turn += dt / 1.4;
      if (g.turn >= 0.5 && !g.flipped){ g.flipped = true; g.hd = g.nhd; g.dir = g.ndir; }
      if (g.turn >= 1) g.turn = -1;
    } else if (g.mode === 'dig'){
      g.hd += (tot - g.hd) * Math.min(1, dt * 0.6);   // 通道挖長了，頭跟著往前
      if ((g.t -= dt) <= 0){
        if (tot > L * 1.6){ g.mode = 'back'; g.dest = rnd(L * 0.9, Math.max(L, tot - L)); turnTo(Math.max(0, tot - L), -1); }
        else g.t = rnd(5, 12);
      }
    } else if (g.mode === 'back'){
      g.hd -= push * dt * 0.12 * s;
      if (g.hd <= g.dest){ g.mode = 'rest'; g.t = rnd(2, 5); }
    } else if (g.mode === 'rest'){
      if ((g.t -= dt) <= 0){ g.mode = 'fwd'; turnTo(Math.min(tot, g.hd + L), 1); }
    } else if (g.mode === 'fwd'){
      g.hd += push * dt * 0.12 * s;
      if (g.hd >= tot - 0.003){ g.hd = tot; g.mode = 'dig'; g.t = rnd(8, 16); }
    }
    const digging = g.mode === 'dig' && g.turn < 0, moving = g.mode === 'back' || g.mode === 'fwd';
    const amp = reduce ? 0 : moving ? 0.16 : 0.06;
    const hdE = g.hd + (digging && !reduce ? Math.sin(T * 3 + j.n) * 0.012 * s : 0), H = at(hdE);
    // 一節一節往前推的蠕動波
    const pose = segs.map((c, k) => {
      const d = (N - 1 - k) * sp * (1 + amp * Math.sin(T * 4.5 - k * 0.9)), p = at(hdE - g.dir * d), dx = p.x - H.x, dy = p.y - H.y;
      return { x:dx / s, y:dy / s, z:-(dx * dx) / (2 * R) / (s * 0.7), rz:Math.atan2(p.ty * g.dir, p.tx * g.dir) - Math.PI / 2 };
    });
    // 掉頭、被戳到時縮成 C 字型
    const w = Math.max(g.turn >= 0 ? Math.sin(Math.PI * g.turn) : 0, Math.min(1, poke / 0.22));
    if (w > 0){
      const mx = pose.reduce((a, q) => a + q.x, 0) / N, my = pose.reduce((a, q) => a + q.y, 0) / N;
      pose.forEach((q, k) => {
        const a = segs[k].userData.a * 1.15, cx = mx + Math.cos(a) * 0.11 - 0.11, cy = my + Math.sin(a) * 0.11;
        q.x += (cx - q.x) * w; q.y += (cy - q.y) * w; q.z *= 1 - w;
        q.rz += ((((a - q.rz) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) * w;
      });
    }
    segs.forEach((c, k) => {
      const q = pose[k], u = c.userData;
      c.position.set(q.x, q.y, q.z); c.rotation.z = q.rz + (u.head && digging && !reduce ? Math.sin(T * 5.5 + j.n) * 0.3 : 0);
      c.scale.set(u.rad, u.rad * (u.ly || 1), u.rad * 0.8);
    });
    // 頭在挖的時候，土屑往後掉
    const fx = H.tx * g.dir, fy = H.ty * g.dir;
    gr.children.forEach(c => {
      if (!c.userData.crumb) return;
      c.visible = digging && !reduce && w < 0.05;
      if (!c.visible) return;
      const ph = (T * 0.8 + c.userData.q / 4 + j.n * 0.37) % 1, side = (c.userData.q % 2 ? 1 : -1) * 0.03;
      c.position.set(fx * (0.05 - ph * 0.14) - fy * side, fy * (0.05 - ph * 0.14) + fx * side - ph * ph * 0.1, 0.02);
      c.scale.setScalar(0.014 * (1 - ph * 0.6));
    });
    const th = Math.PI + H.x / W * Math.PI * 2, rr = R - 0.032;
    gr.position.set(Math.sin(th) * rr * SQF(th) + gx, 0.03 + H.y, Math.cos(th) * rr * SQF(th));
    gr.rotation.set(0, faceA(th), 0);
    skinSync(gr);
  }
  function wriggle(gr, T, amp, curlK){
    const curl = 1 + (curlK || 0) + (gr.userData.curl0 || 0) + 0.03 * amp * Math.sin(T * 1.2), nod = Math.sin(T * 1.9) * 0.1 * amp;
    gr.children.forEach(s => {
      const u = s.userData; if (u.crumb) s.visible = false; if (u.a == null) return;
      const a = u.a * curl + (u.head ? nod : 0), rr = curl < 1 ? 0.11 / Math.max(0.35, curl) : 0.11;   // 伸直時半徑跟著變大，身體長度不變
      s.position.set(Math.cos(a) * rr - (rr - 0.11), Math.sin(a) * rr, 0); s.rotation.z = a;
      s.scale.set(u.rad, u.rad * (u.ly || 1), u.rad * 0.8);
    });
    skinSync(gr);
  }
  const pupaGeo = (function(){ const pts = []; for (let k = 0; k <= 12; k++){ const t = k / 12; pts.push(new THREE.Vector2(0.06 * Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 + 0.15 * Math.sin(t * 20)) + 0.001, t * 0.24 - 0.12)); } return new THREE.LatheGeometry(pts, 10); })();
  const pupaMat = M(0xc98a3a, { roughness:0.4 });
  // 立體的蛹：一節一節的腹部、翅芽、折在胸前的腳；兜蟲有角、鍬形蟲有大顎、天牛有捲在身旁的觸角
  const pbMat = new THREE.MeshPhysicalMaterial({ color:L(0xe4b46a), roughness:0.35, clearcoat:0.7, clearcoatRoughness:0.25, emissive:L(0x3a2408), emissiveIntensity:0.55 });
  const ppMat = new THREE.MeshPhysicalMaterial({ color:L(0xc98f45), roughness:0.4, clearcoat:0.6, clearcoatRoughness:0.3, emissive:L(0x2a1804), emissiveIntensity:0.55 });
  const eyeMat = M(0x4a2a10, { roughness:0.4, flatShading:false }), exuMat = M(0x9a7a52, { roughness:0.85 });
  function makePupa(){
    const g = new THREE.Group(), sph = new THREE.SphereGeometry(1, 16, 12);
    const part = (m, sx, sy, sz, x, y, z, parent) => { const o = new THREE.Mesh(sph, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); (parent || g).add(o); return o; };
    const stick = (m, r0, r1, len, x, y, z, rx, rz, parent) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 6), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); (parent || g).add(o); return o; };
    part(pbMat, 0.052, 0.056, 0.045, 0, 0.04, 0);                   // 前胸
    part(pbMat, 0.04, 0.02, 0.036, 0, 0.004, 0.004);                // 中後胸
    const head = part(pbMat, 0.032, 0.03, 0.03, 0, 0.098, 0.012);   // 頭
    [-1, 1].forEach(sd => {
      part(eyeMat, 0.009, 0.012, 0.007, sd * 0.026, 0.1, 0.022);    // 複眼
      stick(ppMat, 0.003, 0.002, 0.05, sd * 0.02, 0.085, 0.034, 0.1, sd * 0.6);   // 摺在頭旁的觸角
    });
    // 腹部 7 節，每節兩側一個氣門
    const abd = new THREE.Group(); abd.position.y = 0.0; g.add(abd);
    for (let k = 0; k < 7; k++){
      const r = 0.047 * (1 - k * 0.11), y = -0.014 - k * 0.02, z = k * k * 0.0013;
      part(pbMat, r, 0.017, r * 0.85, 0, y, z, abd);
      if (k < 6) [-1, 1].forEach(sd => part(eyeMat, 0.0045, 0.0045, 0.003, sd * r * 0.96, y, z + 0.004, abd));
    }
    part(pbMat, 0.012, 0.01, 0.01, 0, -0.158, 0.06, abd);           // 尾端
    // 兩層翅芽（前翅包著後翅），中間有一條縫
    [-1, 1].forEach(sd => {
      const w = part(ppMat, 0.019, 0.055, 0.011, sd * 0.026, -0.004, 0.033); w.rotation.z = sd * 0.12;
      const w2 = part(pbMat, 0.012, 0.05, 0.008, sd * 0.034, -0.012, 0.026); w2.rotation.z = sd * 0.2;
      stick(eyeMat, 0.0012, 0.0012, 0.08, sd * 0.024, -0.004, 0.045, 0, sd * 0.12);
      // 三對腳：大腿＋小腿，折在胸前
      for (let p = 0; p < 3; p++){
        const y0 = 0.058 - p * 0.02, x0 = sd * (0.012 + p * 0.004);
        stick(ppMat, 0.0055, 0.0045, 0.032, x0 + sd * 0.008, y0, 0.042, -0.25, sd * 0.9);    // 大腿往外
        stick(ppMat, 0.0045, 0.003, 0.038, x0, y0 - 0.016, 0.047, -0.15, -sd * 0.12);        // 小腿往下收
        part(ppMat, 0.004, 0.006, 0.004, x0 - sd * 0.002, y0 - 0.036, 0.048);               // 腳尖
      }
    });
    const horn = new THREE.Group(); g.add(horn);   // 兜蟲：彎彎的頭角，尖端分叉；胸角短短一支
    for (let k = 0; k < 5; k++){ const t = k / 4; part(ppMat, 0.013 * (1 - t * 0.55), 0.016, 0.012 * (1 - t * 0.55), 0, 0.125 + k * 0.016, 0.024 + t * t * 0.028, horn); }
    [-1, 1].forEach(sd => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.02, 6), ppMat); f.position.set(sd * 0.006, 0.2, 0.054); f.rotation.set(0.6, 0, -sd * 0.4); horn.add(f); });
    const ph = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.04, 7), ppMat); ph.position.set(0, 0.07, 0.05); ph.rotation.x = 1.2; horn.add(ph);
    const jaws = new THREE.Group(); g.add(jaws);   // 鍬形蟲：彎向內的大顎，內側一顆齒
    [-1, 1].forEach(sd => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.055, 6), ppMat); c.position.set(sd * 0.014, 0.13, 0.02); c.rotation.set(0.25, 0, -sd * 0.32); jaws.add(c);
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.014, 5), ppMat); tooth.position.set(sd * 0.01, 0.128, 0.024); tooth.rotation.z = sd * 1.3; jaws.add(tooth);
    });
    const ant = new THREE.Group(); g.add(ant);     // 天牛：長觸角繞到身體兩側
    [-1, 1].forEach(s => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.0045, 5, 24, Math.PI * 1.15), ppMat); t.position.set(s * 0.028, 0.03, 0.038); t.rotation.set(0, s > 0 ? 0 : Math.PI, Math.PI / 2 + 0.1); ant.add(t); });
    // 尾巴旁邊皺成一團的幼蟲舊皮
    const skin = new THREE.Group(); skin.position.set(0.004, -0.2, 0.01); g.add(skin);
    for (let k = 0; k < 6; k++) part(exuMat, 0.02 - k * 0.0015, 0.012, 0.016, Math.sin(k * 1.9) * 0.008, -k * 0.009, Math.cos(k * 1.3) * 0.004, skin);
    part(headMat, 0.011, 0.009, 0.01, 0.006, 0.01, 0.008, skin);    // 舊皮上的頭殼
    g.userData = { abd, horn, jaws, ant, skin, kind:'' };
    return g;
  }
  // Tripo AI 做的蛹（照網路上真的蛹的樣子下提示：離蛹、腳和觸角折貼在身上、乳白到琥珀色、會發亮；兜蟲的頭角往下折貼在肚子上）
  // [模型, 繞 x 轉, 再繞 y 轉]：轉成「頭朝 +y、肚子朝 +z」，跟上面程式做的蛹同一個方向
  const PUPA_AI = { stag:['pupa_stag4', 0, Math.PI / 2], rhino:['pupa_rhino5', Math.PI / 2, Math.PI], longhorn:['pupa_long', 0, -Math.PI / 2] };
  function pupaAI(p3, kind){
    const u = p3.userData, cfg = PUPA_AI[kind] || PUPA_AI.rhino, want = cfg[0];
    if (u.aiName === want || window.__noTripoGrub) return; u.aiName = want;
    loadProp(want).then(m => {
      if (u.aiName !== want) return;
      m.traverse(q => { if (q.isMesh){ q.material = q.material.clone(); q.material.roughness = 0.42; q.material.emissive = L(0x2a1806); q.material.emissiveIntensity = 0.4; } });
      const a = new THREE.Group(), b = new THREE.Group(); m.rotation.x = cfg[1]; a.add(m); a.rotation.y = cfg[2]; b.add(a); b.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(b), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = 0.36 / Math.max(sz.x, sz.y, sz.z);
      b.scale.setScalar(k); b.position.set(-c.x * k, -c.y * k + 0.01, -c.z * k + 0.02);
      if (u.ai) p3.remove(u.ai);
      u.ai = b; p3.add(b);
      p3.children.forEach(ch => { if (ch !== b && ch !== u.skin) ch.visible = false; });
    }).catch(() => {});
  }
  const tunnelMat = new THREE.MeshBasicMaterial({ color:0x2a1a0e, transparent:true, opacity:0.75, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });

  // ── 瓶壁：每瓶一張自己的木屑貼圖，上面畫出幼蟲一路鑽過的通道（越大鑽得越長越粗），最後是蛹室
  const TW = 1024, TH = 392, TK = TW / 512, grainCv = {};   // 寬高比和瓶身展開後一樣；解析度加倍，顆粒、通道邊緣才看得清楚
  const SR = R0 => seeded(R0);
  // 木屑壁面：一層層壓實的紋理、粗細不一的木纖維和樹皮碎塊、底部比較濕比較深；菌絲瓶是一整片白色菌絲網；腐植土多了黑色碎屑和葉片
  function grainCanvas(k){
    if (grainCv[k]) return grainCv[k];
    const c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const g = c.getContext('2d'), rn = SR(k.length * 977 + 13), base = FOODS[k].color;
    g.fillStyle = base; g.fillRect(0, 0, TW, TH);
    // 一層層的壓實紋（裝瓶時一層一層壓進去）
    for (let y = 0; y < TH;){ const h = (5 + rn() * 16) * TK, dark = rn() < 0.5; g.fillStyle = dark ? 'rgba(40,24,10,' + (0.03 + rn() * 0.07).toFixed(3) + ')' : 'rgba(255,240,215,' + (0.03 + rn() * 0.06).toFixed(3) + ')';
      g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= TW; x += 32) g.lineTo(x, y + Math.sin(x * 0.011 + y) * 2.5 * TK); for (let x = TW; x >= 0; x -= 32) g.lineTo(x, y + h + Math.sin(x * 0.013 + y * 1.3) * 2.5 * TK); g.fill(); y += h; }
    // 上面乾、下面濕：越往下越深
    const vg = g.createLinearGradient(0, 0, 0, TH); vg.addColorStop(0, 'rgba(255,245,225,.10)'); vg.addColorStop(0.55, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(30,16,6,.28)'); g.fillStyle = vg; g.fillRect(0, 0, TW, TH);
    // 細顆粒
    for (let i = 0; i < 14000; i++){ const v = rn(); g.fillStyle = v < 0.45 ? 'rgba(35,20,8,' + (0.18 + rn() * 0.25).toFixed(2) + ')' : v < 0.9 ? 'rgba(255,238,205,' + (0.12 + rn() * 0.2).toFixed(2) + ')' : 'rgba(120,80,40,.5)'; const s = (1 + rn() * 1.6) * TK * 0.75; g.fillRect(rn() * TW, rn() * TH, s, s); }
    // 木纖維：短短的細條，大多橫躺（被壓平）
    g.lineCap = 'round';
    for (let i = 0; i < (k === 'humus' ? 900 : 2200); i++){ const x = rn() * TW, y = rn() * TH, a = (rn() - 0.5) * (rn() < 0.7 ? 0.8 : 3), l = (3 + rn() * 9) * TK;
      g.strokeStyle = rn() < 0.5 ? 'rgba(255,232,190,' + (0.18 + rn() * 0.25).toFixed(2) + ')' : 'rgba(60,36,16,' + (0.2 + rn() * 0.25).toFixed(2) + ')'; g.lineWidth = (0.6 + rn() * 1.1) * TK;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // 樹皮碎塊：不規則的小多邊形，上緣亮、下緣暗
    for (let i = 0; i < (k === 'fungus' ? 70 : 160); i++){ const x = rn() * TW, y = rn() * TH, r0 = (2 + rn() * 4.5) * TK, n = 5 + Math.floor(rn() * 3), pts = [];
      for (let q = 0; q < n; q++){ const a = q / n * 6.283 + rn() * 0.6, rr = r0 * (0.6 + rn() * 0.5); pts.push([x + Math.cos(a) * rr * 1.4, y + Math.sin(a) * rr]); }
      const poly = (dx, dy, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([px, py], q) => q ? g.lineTo(px + dx, py + dy) : g.moveTo(px + dx, py + dy)); g.fill(); };
      poly(0, 1.2 * TK, 'rgba(25,14,5,.45)'); poly(0, -0.8 * TK, 'rgba(255,235,200,.3)'); poly(0, 0, k === 'humus' ? 'rgba(28,18,10,.9)' : rn() < 0.5 ? 'rgba(92,58,30,.85)' : 'rgba(140,96,54,.8)'); }
    if (k === 'humus'){
      for (let i = 0; i < 240; i++){ const x = rn() * TW, y = rn() * TH; g.fillStyle = rn() < 0.6 ? 'rgba(15,9,4,.75)' : 'rgba(150,90,40,.55)'; g.beginPath(); g.ellipse(x, y, (1.5 + rn() * 3) * TK, (1 + rn() * 2) * TK, rn() * 3, 0, 7); g.fill(); }   // 黑色腐植碎屑、半爛的葉片
    }
    if (k === 'fungus'){
      // 菌絲：一大片白色的網，貼著瓶壁長得最密；中間夾著沒被包住的木屑
      for (let i = 0; i < 46; i++){ const x = rn() * TW, y = rn() * TH, rr = (18 + rn() * 46) * TK, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(252,250,242,.82)'); gr.addColorStop(0.6, 'rgba(250,246,234,.42)'); gr.addColorStop(1, 'rgba(250,246,234,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
      g.strokeStyle = 'rgba(255,255,250,.55)';
      for (let i = 0; i < 520; i++){ let x = rn() * TW, y = rn() * TH, a = rn() * 6.28; g.lineWidth = (0.5 + rn() * 0.9) * TK; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 5; s++){ a += (rn() - 0.5) * 1.2; x += Math.cos(a) * 5 * TK; y += Math.sin(a) * 5 * TK; g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 1800; i++){ g.fillStyle = 'rgba(255,255,248,' + (0.3 + rn() * 0.4).toFixed(2) + ')'; g.fillRect(rn() * TW, rn() * TH, TK, TK); }
    }
    // 瓶壁上方的水珠（隔著玻璃看起來像一顆顆小亮點）
    for (let i = 0; i < 70; i++){ const x = rn() * TW, y = rn() * TH * 0.14, r0 = (1 + rn() * 2.4) * TK;
      g.fillStyle = 'rgba(20,12,4,.18)'; g.beginPath(); g.arc(x, y + r0 * 0.3, r0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(x - r0 * 0.3, y - r0 * 0.3, r0 * 0.45, 0, 7); g.fill(); }
    return grainCv[k] = c;
  }
  let dGrain = null;
  function depthGrain(){
    if (dGrain) return dGrain;
    const c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const g = c.getContext('2d'), rn = SR(4242); g.fillStyle = '#fff'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 90; i++){ const x = rn() * TW, y = rn() * TH, rr = (10 + rn() * 26) * TK, v = 205 + Math.floor(rn() * 30), gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',.8)'); gr.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }   // 大一點的高低起伏
    for (let i = 0; i < 3600; i++){ const v = 196 + Math.floor(rn() * 56); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(rn() * TW, rn() * TH, (2 + rn() * 4) * TK * 0.8, (1.5 + rn() * 3) * TK * 0.8); }
    for (let i = 0; i < 70; i++){ const v = 140 + Math.floor(rn() * 50); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.beginPath(); g.arc(rn() * TW, rn() * TH, (2 + rn() * 3) * TK, 0, 7); g.fill(); }   // 小坑洞
    return dGrain = c;
  }
  function seeded(s){ return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // 通道只畫在朝向鏡頭的那一面（u 0.37～0.63）
  function makePath(seed){
    const rn = seeded(seed), pts = [];
    let u = 0.44 + rn() * 0.12, v = 0.3 + rn() * 0.2, a = rn() * 6.28;
    for (let k = 0; k < 46; k++){
      pts.push({ u, v });
      a += (rn() - 0.5) * 0.7;
      u += Math.cos(a) * 0.012; v += Math.sin(a) * 0.031;
      if (u < 0.37 || u > 0.63){ a = Math.PI - a; u = Math.min(0.63, Math.max(0.37, u)); }
      if (v < 0.16 || v > 0.84){ a = -a; v = Math.min(0.84, Math.max(0.16, v)); }
    }
    return pts;
  }
  const fracOf = (b, st) => Math.round((st === 'egg' ? 0 : st === 'l1' ? 0.12 + 0.23 * b.prog : st === 'l2' ? 0.35 + 0.3 * b.prog : st === 'l3' ? 0.65 + 0.35 * b.prog : 1) * 20) / 20;
  const CHAMBER = ['pre', 'pupa', 'adult', 'out'];
  // 貼圖上一個像素等於多少公尺：瓶子是方的（把圓柱推成方形），越靠近側邊，同樣的角度拉得越寬
  const PXW = u => { const th = (u - 0.5) * Math.PI * 2, c = Math.cos(Math.min(0.78, Math.abs(th))); return (TW / (Math.PI * 2)) * c * c / (R - 0.02); };
  const PXH = TH / 1.05;
  // 沿著路徑一顆一顆蓋章（每一點寬度可以不同、邊緣有一點抖動），比一條等寬線條自然
  function stampPath(pts, widthAt, fn){
    for (let k = 0; k < pts.length - 1; k++){
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / (1.6 * TK)));
      for (let q = 0; q < n; q++){ const t = q / n; fn(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, widthAt(k + t), k + t); }
    }
  }
  function drawJar(j, food, b, st, show){
    const fr = show ? fracOf(b, st) : 0, w = show ? 28 * TK * (CHAMBER.includes(st) ? 1 : stageScale(st)) * grubScale(b) : 0;
    const dirt = show && STAGES[b.si].eats ? Math.round((1 - b.food.amt / 100) * 5) / 5 : 0;
    const room = show && CHAMBER.includes(st), ps = show ? 1.3 * Math.min(1.15, Math.max(0.85, grubScale(b))) : 1;
    const key = [food, fr, Math.round(w), room, j.pathKey, dirt, st, ps.toFixed(2)].join('|');
    if (key === j.tex.key) return;
    j.tex.key = key;
    const g = j.tex.c.getContext('2d'), P = j.path, n = Math.round(P.length * fr), xy = p => [p.u * TW, (1 - p.v) * TH], rn = seeded(j.n * 71 + 3);
    g.drawImage(grainCanvas(food), 0, 0);
    const d = j.tex.d.getContext('2d');
    d.drawImage(depthGrain(), 0, 0);
    if (dirt){ g.fillStyle = 'rgba(42,26,12,' + (dirt * 0.45).toFixed(2) + ')'; g.fillRect(0, 0, TW, TH); }
    const blob = (ctx, x, y, rx, ry, stops, oy) => { ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); const gr = ctx.createRadialGradient(0, (oy || 0) * rx, 0, 0, 0, rx); stops.forEach(([o, c]) => gr.addColorStop(o, c)); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 7); ctx.fill(); ctx.restore(); };
    // ── 幼蟲吃出來的通道：前面（最近挖的）是空的、比較深；後面塞滿牠自己排出的糞便，顏色深、表面一粒一粒；剛開始的那段比較細（當時牠還小）
    const tun = (pts, wd, tailFill) => {
      const N = pts.length - 1, jit = pts.map(() => 0.88 + rn() * 0.24);
      const wAt = t => wd * (0.5 + 0.5 * Math.pow(Math.min(1, t / Math.max(1, N)), 0.6)) * (jit[Math.floor(t)] + (jit[Math.min(N, Math.ceil(t))] - jit[Math.floor(t)]) * (t % 1));
      const fresh = t => tailFill === 'open' ? true : tailFill ? t > N - 5 : false;
      // 菌絲瓶：被吃掉的地方菌絲不見了，留下一大片褐色的「食痕」
      if (food === 'fungus') stampPath(pts, wAt, (x, y, r) => blob(g, x, y, r * 1.6, r * 1.45, [[0, 'rgba(130,86,44,.18)'], [1, 'rgba(130,86,44,0)']]));
      stampPath(pts, wAt, (x, y, r) => blob(g, x, y + r * 0.08, r * 0.62, r * 0.6, [[0.72, 'rgba(255,238,205,.22)'], [1, 'rgba(255,238,205,0)']]));   // 被身體壓實、比較亮的邊
      stampPath(pts, wAt, (x, y, r, t) => blob(g, x, y, r * 0.5, r * 0.48, fresh(t) ? [[0, '#7a5230'], [0.55, '#3c2412'], [1, '#170c05']] : [[0, '#5a3a1e'], [0.7, '#3e2814'], [1, '#24150a']], fresh(t) ? 0.38 : 0.1));
      // 塞在後段的糞便：一粒粒橢圓形
      stampPath(pts, wAt, (x, y, r, t) => { if (fresh(t) || rn() < 0.45) return; const a = rn() * 6.28, rr = r * 0.32 * rn(); g.fillStyle = rn() < 0.5 ? 'rgba(20,11,4,.7)' : 'rgba(120,82,46,.55)'; g.beginPath(); g.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 1.6 * TK, 1.1 * TK, rn() * 3, 0, 7); g.fill(); });
      // 深度：空的那段挖得深，塞滿的那段淺淺凹下去
      stampPath(pts, wAt, (x, y, r, t) => blob(d, x, y, r * 0.62, r * 0.6, fresh(t) ? [[0, 'rgba(30,30,30,1)'], [0.6, 'rgba(90,90,90,1)'], [1, 'rgba(255,255,255,0)']] : [[0, 'rgba(165,165,165,1)'], [0.7, 'rgba(200,200,200,1)'], [1, 'rgba(255,255,255,0)']]));
    };
    if (n > 1) tun(P.slice(0, n).map(xy), w, !room);   // 化蛹之後通道全部塞滿，只剩蛹室是空的
    // ── 蛹室：大小跟著蛹（長約 1.4 倍、高約 2 倍），內壁被幼蟲用身體和糞便抹得光滑，顏色比旁邊的木屑深；上方背光、底部受光
    const chamber = (x, y, rx, ry) => {
      blob(g, x, y, rx * 1.28, ry * 1.38, [[0.6, 'rgba(56,34,16,.6)'], [0.82, 'rgba(56,34,16,.35)'], [1, 'rgba(56,34,16,0)']]);   // 抹過的外圈牆
      blob(g, x, y, rx * 1.08, ry * 1.1, [[0.86, 'rgba(255,232,196,.35)'], [1, 'rgba(255,232,196,0)']]);                     // 邊緣受光
      blob(g, x, y, rx, ry, [[0, '#9a7048'], [0.45, '#6e4a28'], [0.8, '#3e2612'], [1, '#1c0f06']], 0.42);                     // 內壁：底部亮、頂部暗
      g.save(); g.translate(x, y); g.scale(1, ry / rx);
      g.strokeStyle = 'rgba(255,236,206,.35)'; g.lineWidth = 2 * TK; g.beginPath(); g.arc(0, 0, rx * 0.9, Math.PI * 0.18, Math.PI * 0.82); g.stroke();   // 光滑內壁的反光
      g.strokeStyle = 'rgba(255,230,190,.10)'; g.lineWidth = TK; for (let q = 1; q < 4; q++){ g.beginPath(); g.arc(0, 0, rx * (0.9 - q * 0.17), Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }   // 抹壁留下的弧紋
      g.restore();
      blob(g, x, y + ry * 0.62, rx * 0.72, ry * 0.2, [[0, 'rgba(20,10,4,.5)'], [1, 'rgba(20,10,4,0)']]);                     // 蛹下面的影子
      blob(d, x, y, rx * 1.06, ry * 1.08, [[0, '#2a2a2a'], [0.5, '#3a3a3a'], [0.8, '#808080'], [0.95, '#d4d4d4'], [1, 'rgba(255,255,255,0)']]);   // 平滑的碗狀凹陷
      blob(d, x, y + ry * 0.7, rx * 0.7, ry * 0.25, [[0, 'rgba(60,60,60,.8)'], [1, 'rgba(60,60,60,0)']]);                    // 底部墊高一點
    };
    if (room){
      const c = P[j.chamI], [x, y] = xy(c), rx = (0.2 * ps + 0.03) * PXW(c.u), ry = (0.085 * ps + 0.03) * PXH;
      if (st === 'out'){ const ex = []; for (let k = 0; k <= 14; k++) ex.push(xy({ u:c.u + Math.sin(k * 0.8) * 0.01, v:c.v + (1.03 - c.v) * k / 14 })); tun(ex, ry * 1.5, 'open'); }   // 成蟲往上挖出去的出口
      chamber(x, y, rx, ry);
    }
    if (show && st === 'egg'){ const [x, y] = xy(P[0]); chamber(x, y, 0.07 * PXW(P[0].u), 0.06 * PXH); }   // 母蟲挖的小卵室
    d.fillStyle = '#fff'; d.fillRect(0, 0, TW, 3 * TK); d.fillRect(0, TH - 3 * TK, TW, 3 * TK);   // 上下邊緣貼齊，土和瓶蓋、瓶底之間不會有縫
    j.tex.dt.needsUpdate = true;
    j.tex.t.needsUpdate = true;
  }

  // ── 三個飼育瓶
  const DIG = 0.12;   // 通道挖進土裡的深度
  const JX = [-2.15, -0.7, 0.75, -3.6, -5.05], R = 0.46, H = 1.3, FULL = 1.05, EMPTY = 0.62, LIDS = ['#6a9a3a', '#c8743a', '#4a7aa8', '#9a6ab0', '#c8a43a'];
  const shineMat = new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0.3, depthWrite:false });
  const glassMat = new THREE.MeshStandardMaterial({ color:0x9fbab2, transparent:true, opacity:0.3, roughness:0.05, metalness:0.1, side:THREE.DoubleSide, depthWrite:false });
  const frassGeo = new THREE.SphereGeometry(0.011, 5, 4), frassMat = M(0x2a1c10);
  function tagTex(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return { c, t, s:'' }; }
  const jars = JX.map((x, n) => {
    const g = new THREE.Group(); g.position.x = x; sc.add(g);
    const glass = new THREE.Mesh(squarify(new THREE.CylinderGeometry(R, R, H, 32, 1, true)), glassMat); glass.position.y = H / 2; glass.renderOrder = 2; g.add(glass);
    [[-0.62, 0.05, 0.92], [-0.42, 0.018, 0.86]].forEach(([a, w, hh]) => {
      const s = new THREE.Mesh(squarify(new THREE.CylinderGeometry(R + 0.004, R + 0.004, H * hh, 4, 1, true, a, w / R)), shineMat);
      s.position.y = H / 2 + 0.02; s.renderOrder = 3; g.add(s);
    });
    const bottom = new THREE.Mesh(squarify(new THREE.CylinderGeometry(R, R, 0.03, 32)), glassMat); bottom.position.y = 0.015; g.add(bottom);
    const rim = new THREE.Mesh(squarify(new THREE.CylinderGeometry(R + 0.015, R + 0.015, 0.05, 32)), M(0xdfe8e2, { roughness:0.2 })); rim.position.y = H; g.add(rim);
    const lid = new THREE.Group(); lid.position.y = H + 0.06; g.add(lid);
    lid.add(new THREE.Mesh(squarify(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.13, 32)), M(LIDS[n], { roughness:0.5 })));
    const filt = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), M(0xf4f0e6)); filt.rotation.x = -Math.PI / 2; filt.position.y = 0.066; lid.add(filt);
    const tex = { c:document.createElement('canvas'), key:'' }; tex.c.width = TW; tex.c.height = TH; tex.t = new THREE.CanvasTexture(tex.c); tex.t.encoding = THREE.sRGBEncoding;
    tex.d = document.createElement('canvas'); tex.d.width = TW; tex.d.height = TH; tex.dt = new THREE.CanvasTexture(tex.d);   // 深度圖：白＝貼著玻璃的土，黑＝挖進去的通道
    // thetaStart = π：貼圖正中央剛好朝向鏡頭
    // 土是立體的：用深度圖把通道和蛹室真的往裡面壓，平面著色讓凹槽有明暗
    const mat = new THREE.Mesh(squarify(new THREE.CylinderGeometry(R - 0.02, R - 0.02, 1, 288, 110, false, Math.PI, Math.PI * 2)), [new THREE.MeshStandardMaterial({ map:tex.t, roughness:1, flatShading:true, displacementMap:tex.dt, displacementScale:DIG, displacementBias:-DIG }), matMats.wood, matMats.wood]); g.add(mat);
    const top = new THREE.Mesh(topGeo(), topMats.wood.clone()); top.rotation.x = -Math.PI / 2; g.add(top);
    const frass = new THREE.InstancedMesh(frassGeo, frassMat, 40), o = new THREE.Object3D();
    for (let k = 0; k < 40; k++){ const a = rnd(-1.1, 1.1); o.position.set(Math.sin(a) * (R - 0.012) * SQF(a), rnd(0.08, FULL - 0.06), Math.cos(a) * (R - 0.012) * SQF(a)); o.updateMatrix(); frass.setMatrixAt(k, o.matrix); }
    frass.count = 0; g.add(frass);
    const tunnel = new THREE.Mesh(new THREE.CircleGeometry(1, 18), tunnelMat); g.add(tunnel);
    const grub = makeGrub(); sc.add(grub);
    // 卵：珍珠白、略透光的橢圓，躺在母蟲挖好的小卵室裡；旁邊黏著幾粒木屑
    const egg = new THREE.Group(); g.add(egg);
    const eggBody = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), new THREE.MeshPhysicalMaterial({ color:L(0xfbf4e2), roughness:0.25, clearcoat:0.6, clearcoatRoughness:0.3, sheen:0, emissive:L(0x3a3020), emissiveIntensity:0.25 }));
    eggBody.scale.set(1, 1.25, 0.95); eggBody.rotation.z = 0.5; egg.add(eggBody);
    const emb = new THREE.Group(); emb.rotation.z = 0.5; egg.add(emb);   // 快孵化時，隔著卵殼看得到裡面小幼蟲的大顎和身體
    [-1, 1].forEach(sd => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 4), M(0x3a1e0a)); d.position.set(sd * 0.008, 0.026, 0.03); emb.add(d); });
    const embB = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.009, 6, 12, Math.PI * 1.3), new THREE.MeshBasicMaterial({ color:0xd8c8a0, transparent:true, opacity:0.45, depthWrite:false })); embB.position.set(0, 0, 0.022); embB.rotation.z = 2.2; emb.add(embB);
    egg.userData = { body:eggBody, emb };
    const eggHi = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0.55 })); eggHi.position.set(-0.012, 0.018, 0.03); egg.add(eggHi);
    for (let q = 0; q < 4; q++){ const c = new THREE.Mesh(frassGeo, frassMat); const a = q * 1.7; c.position.set(Math.cos(a) * 0.045, Math.sin(a) * 0.04, 0.012); c.scale.setScalar(0.7 + q * 0.15); egg.add(c); }
    const pupa = new THREE.Mesh(pupaGeo, pupaMat); g.add(pupa);
    const pupa3 = makePupa(); pupa3.visible = false; g.add(pupa3);
    // 瓶子前面立著一張小名牌
    const tg = tagTex(512, 160);
    const tag = new THREE.Mesh(squarify(new THREE.CylinderGeometry(R + 0.006, R + 0.006, 0.24, 20, 1, true, -0.8, 1.6)), new THREE.MeshStandardMaterial({ map:tg.t, emissiveMap:tg.t, emissive:new THREE.Color(0xffffff), emissiveIntensity:0.35, roughness:0.95 }));
    tag.position.y = 1.165; tag.layers.set(1); g.add(tag);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.15, R + 0.15, H + 0.5, 12), new THREE.MeshBasicMaterial({ visible:false })); hit.position.y = H / 2; hit.userData.n = n; g.add(hit);
    return { n, g, lid, mat, top, tex, path:null, pathKey:'', frass, tunnel, grub, egg, pupa, pupa3, tg, hit, level:FULL, levelGoal:FULL, lidOpen:0, wander:rnd(0, 6), modelCode:'', model:null, matKey:'' };
  });

  // ── 升階時的光暈、蛻下的舊皮、蟎、霉
  const glowMap = (function(){ const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const a = g.createRadialGradient(32, 32, 2, 32, 32, 31); a.addColorStop(0, 'rgba(255,250,210,1)'); a.addColorStop(0.4, 'rgba(255,220,120,.55)'); a.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const skinMat = new THREE.MeshStandardMaterial({ color:L(0xc8a870), transparent:true, opacity:0.55, roughness:0.5, flatShading:true });
  const skinCapMat = new THREE.MeshStandardMaterial({ color:L(0x9a5a22), transparent:true, opacity:0.85, roughness:0.4 });
  const skinWadGeo = new THREE.IcosahedronGeometry(1, 0), skinCapGeo = new THREE.SphereGeometry(1, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const MITES = 60, moldMat = M(0xe8eedc), moldMat2 = M(0xb8d0a0);
  jars.forEach(j => {
    j.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowMap, transparent:true, depthTest:false, depthWrite:false, blending:THREE.AdditiveBlending, opacity:0 }));
    j.glow.visible = false; j.glow.renderOrder = 6; sc.add(j.glow);
    // 蛻下來的舊皮：皺成一小團的半透明皮，旁邊是空掉的頭殼（真實的幼蟲蛻皮就是這個樣子），不要做成另一隻幼蟲
    j.skin = new THREE.Group(); sc.add(j.skin);
    for (let k = 0; k < 6; k++){ const w = new THREE.Mesh(skinWadGeo, skinMat); const a = k * 1.9; w.position.set(Math.cos(a) * 0.018, (k % 3) * 0.012 - 0.01, Math.sin(a) * 0.006); w.scale.set(0.03 + (k % 2) * 0.008, 0.022, 0.012); w.rotation.set(k * 0.7, k * 1.3, k * 0.5); j.skin.add(w); }
    const cap = new THREE.Mesh(skinCapGeo, skinCapMat); cap.position.set(0.045, 0.012, 0); cap.scale.set(0.022, 0.018, 0.014); cap.rotation.z = 0.8; j.skin.add(cap);
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MITES * 3), 3));
    j.mites = new THREE.Points(mg, new THREE.PointsMaterial({ color:0xfffbea, size:0.05 })); j.mites.frustumCulled = false; j.g.add(j.mites);
    j.miteBase = []; for (let k = 0; k < MITES; k++) j.miteBase.push(rnd(-0.85, 0.85), rnd(0.25, 1.2));
    j.mold = new THREE.Group(); j.g.add(j.mold);
    for (let k = 0; k < 16; k++){ const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), k % 3 ? moldMat : moldMat2); const a = rnd(0, 6.28), rr = rnd(0.05, k < 8 ? 0.33 : 0.4); m.position.set(Math.sin(a) * rr, 0.01, Math.cos(a) * rr); m.scale.set(rnd(0.05, 0.09), rnd(0.02, 0.035), rnd(0.05, 0.09)); j.mold.add(m); }
  });
  const GROW = { l1:'孵化了！小小的 1 齡幼蟲鑽出來了', l2:'蛻皮了，升到 2 齡！舊皮還留在通道裡', l3:'又蛻了一次皮，升到 3 齡！接下來是長肉的時候', pre:'牠不吃了，開始用身體壓出蛹室（前蛹）', pupa:'化蛹了！這段時間最怕被打擾', adult:'羽化了！鞘翅還軟軟的，等牠變硬', out:'出土了！牠自己挖開木屑爬上來' };
  function celebrate(j, b){
    const st = STAGES[b.si].id;
    b.seen = b.si; persist();
    j.fx = 1.6; if (st === 'out') j.emerge = 1;
    sfx.up(); tone(1320, 0.16, 0.22, 'sine', 0.04); tone(1760, 0.3, 0.3, 'sine', 0.03);
    buzz([12, 40, 12]);
    tip(GROW[st] || ''); clearTimeout(j.tipT); j.tipT = setTimeout(() => { if (!busy) tip(''); }, 3400);
    renderBreedBadge();
    if (st === 'out'){ renderBreed(); breedModal.classList.add('on'); fitKey = ''; renderTools(); }
  }
  function stepFx(j, dt, b){
    if (!(j.fx > 0)){ j.glow.visible = false; return; }
    j.fx -= dt;
    const k = Math.max(0, j.fx / 1.6), gr = j.grub;
    j.glow.visible = true;
    j.glow.position.copy(gr.visible ? gr.position : tmpJ.set(j.g.position.x, 0.6, R));
    j.glow.scale.setScalar(0.25 + (1 - k) * 0.85); j.glow.material.opacity = Math.sin(k * Math.PI) * 0.5;
  }

  // ── 4. 加溫墊和小風扇：推近一個瓶子時出現在它兩旁，點一下調 1°C
  const at3 = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  const climate = new THREE.Group(); sc.add(climate);
  const heater = new THREE.Group(); heater.position.set(-0.8, 0, 0.12); climate.add(heater);
  heater.add(at3(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.46, 0.09), M(0x3a3a36, { roughness:0.6 })), 0, 0.25, 0));
  const coilMat = new THREE.MeshStandardMaterial({ color:L(0x5a2a1a), emissive:new THREE.Color(0xff5a20), emissiveIntensity:0.25, roughness:0.5 });
  for (let k = 0; k < 4; k++){ const c = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.02), coilMat); c.position.set(0, 0.13 + k * 0.08, 0.05); heater.add(c); }
  const fan = new THREE.Group(); fan.position.set(0.8, 0, 0.12); fan.rotation.y = -0.35; climate.add(fan);
  const fanM = M(0xe8e4da, { roughness:0.5 });
  fan.add(at3(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 14), fanM), 0, 0.025, 0));
  fan.add(at3(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 6), fanM), 0, 0.12, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 6, 24), fanM); ring.position.y = 0.36; fan.add(ring);
  const blades = new THREE.Group(); blades.position.set(0, 0.36, 0.01); fan.add(blades);
  for (let k = 0; k < 3; k++){ const bl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.01), M(0x7fa8c8)); bl.position.y = 0.075; const pv = new THREE.Group(); pv.rotation.z = k * 2.094; pv.add(bl); blades.add(pv); }
  const climHit = [[heater, 1], [fan, -1]].map(([g, d]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.3), new THREE.MeshBasicMaterial({ visible:false })); m.position.y = 0.3; m.userData.d = d; g.add(m); return m; });
  aiSwap(heater, 'r_heater', { h:0.52, ry:-Math.PI / 2 }); aiSwap(fan, 'r_fan', { h:0.55, ry:-Math.PI / 2 });
  let heatT = 0, fanT = 0;
  function nudgeTemp(d){
    const b = save.breed.boxes[idx];
    if (!b || busy) return;
    const g = BREED_GROUPS[breedInfo(specByCode(b.code)).group];
    const off0 = tempOff(b, g);
    b.temp = Math.max(12, Math.min(34, b.temp + d)); bLog(b, 't');
    const sped = off0 > 0 && tempOff(b, g) < off0 && careBoost(b, CARE_BOOST.temp);   // 往適合的方向調才加速，亂按不算
    save.climHinted = 1;
    persist();
    if (d > 0){ heatT = 1.3; tone(330, 0, 0.12, 'sawtooth', 0.015); } else { fanT = 1.3; for (let k = 0; k < 5; k++) tone(180 + k * 25, k * 0.05, 0.08, 'triangle', 0.012); }
    const ok = b.temp >= g.temp[0] && b.temp <= g.temp[1];
    tip((d > 0 ? '加溫墊熱起來了　' : '小風扇吹一吹　') + b.temp.toFixed(1) + '°C' + (ok ? '（剛好在 ' : '（適合 ') + g.temp[0] + '～' + g.temp[1] + '°C）' + (sped ? '　牠長得更快了' : ''));
    if (sped) gainPop('長得更快了', idx);
    clearTimeout(tipTT); tipTT = setTimeout(() => { if (!busy) tip(''); }, 2200);
    if (isOpen()) renderBreed();
    renderBreedBadge();
  }
  let tipTT = 0;
  function stepClimate(dt){
    const b = mode === 'focus' && save.breed.boxes[idx], show = on && !!b && STAGES[b.si].id !== 'out' && (!busy || busy === 'clean');
    climate.visible = show;
    if (!show) return;
    climate.position.x += (JX[idx] - climate.position.x) * Math.min(1, dt * 8);
    heatT = Math.max(0, heatT - dt); fanT = Math.max(0, fanT - dt);
    coilMat.emissiveIntensity = 0.25 + heatT * 1.6 + (heatT > 0 ? Math.sin(T * 20) * 0.15 : 0);
    blades.rotation.z -= dt * (1.5 + fanT * 26);
    if (heatT > 0 && Math.random() < 0.6) spawnGrain(new THREE.Vector3(climate.position.x - 0.8 + rnd(-0.1, 0.1), 0.5, 0.15), new THREE.Vector3(rnd(-0.1, 0.4), rnd(2.2, 3.2), rnd(-0.1, 0.1)), '#ffb060');
    if (fanT > 0 && Math.random() < 0.7) spawnGrain(new THREE.Vector3(climate.position.x + 0.72, 0.36 + rnd(-0.1, 0.1), 0.2), new THREE.Vector3(rnd(-2.4, -1.6), rnd(1.0, 2.0), rnd(-0.2, 0.2)), '#cfe8ff');
  }

  // ── 6b. 清理蟎和霉：在瓶壁上來回擦（或點）四下
  let cleanN = 0, CLEANS = 4;
  function startClean(){
    const b = save.breed.boxes[idx];
    if (!b || !b.pest || busy) return;
    busy = 'clean'; cleanN = 0; CLEANS = 2 + pestLv(b) * 2;
    breedModal.classList.remove('on'); fitKey = '';
    tip((b.pest === 'mite' ? '在瓶壁上來回擦，把蟎擦掉' : '在木屑表面來回刮，把霉挖掉') + '　0 / ' + CLEANS);
    sfx.tap(); renderTools();
  }
  function cleanStep(){
    if (busy !== 'clean') return;
    const b = save.breed.boxes[idx], j = jars[idx];
    cleanN++;
    for (let k = 0; k < 10; k++) spawnChunk(new THREE.Vector3(JX[idx] + rnd(-0.3, 0.3), b.pest === 'mold' ? j.top.position.y + 0.05 : rnd(0.4, 1.1), rnd(0.2, 0.45)), new THREE.Vector3(rnd(-1.4, 1.4), rnd(1.5, 3), rnd(0.4, 1.4)), b.pest === 'mold' ? (k % 2 ? '#e8eedc' : '#b8d0a0') : '#f2ecd8');
    tone(700 + cleanN * 90, 0, 0.07, 'triangle', 0.03);
    buzz(8);
    if (cleanN >= CLEANS){
      const was = b.pest, gain = [0, 8, 12, 16][pestLv(b)] || 8;
      delete b.pest; b.pestT = Date.now(); persist();
      busy = null; sfx.up(); tip('');
      addSpores(gain); gainPop('+' + gain + ' 孢子', idx);
      toast((was === 'mite' ? '蟎都擦乾淨了' : '霉斑挖乾淨了') + '　+' + gain + ' 孢子。' + (was === 'mite' ? '記得木屑別太濕' : '記得讓瓶子通風'), 2400);
      renderTools(); renderBreedBadge();
    } else tip((b.pest === 'mite' ? '在瓶壁上來回擦，把蟎擦掉' : '在木屑表面來回刮，把霉挖掉') + '　' + cleanN + ' / ' + CLEANS);
  }
  // 收進標本櫃前：打開蓋子，把成蟲拿出瓶子
  function liftOut(cb){
    if (busy) return;
    const j = jars[idx];
    busy = 'lift'; breedModal.classList.remove('on'); fitKey = ''; renderTools(); tip('');
    sfx.tap(); j.fx = 1.6;
    const t0 = performance.now();
    const b = save.breed.boxes[idx], s = b && specByCode(b.code);
    let shown = false;
    const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    const step = now => {
      const t = (now - t0) / 1000;
      // 0.3–1.0 秒舉起來，停到 2.4 秒（轉一圈），再往鏡頭飛走
      j.lift = 0.45 * ease((t - 0.3) / 0.7) + 0.55 * ease((t - 2.4) / 0.5);
      j.liftSpin = t < 1.0 ? 1.5 : t < 2.4 ? Math.PI * 2 / 1.4 : 7;
      if (!shown && t > 1.0){ shown = true; sfx.up(); buzz([10, 30, 10]); if (s) tip(s.name + (b.mm ? '　' + b.mm.toFixed(1) + ' mm' : '') + '，收進標本櫃！'); }
      if (t < 2.95 && on) requestAnimationFrame(step); else { busy = null; j.lift = 0; j.liftSpin = 0; tip(''); cb(); }
    };
    requestAnimationFrame(step);
  }

  // ── 磅秤和木屑袋
  const SCX = 1.95, SCZ = -0.05;
  const scaleG = new THREE.Group(); scaleG.position.set(SCX, 0, SCZ); sc.add(scaleG);
  const sb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.78), M(0xe8e4da, { roughness:0.5 })); sb.position.y = 0.09; scaleG.add(sb);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 24), M(0x7d8a86, { roughness:0.3, metalness:0.5 })); plat.position.y = 0.2; scaleG.add(plat);
  const scr = tagTex(192, 64);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.15), new THREE.MeshBasicMaterial({ map:scr.t, toneMapped:false })); screen.position.set(0, 0.095, 0.392); screen.layers.set(1); scaleG.add(screen);
  aiSwap(scaleG, 'r_scale', { w:0.92 });
  const bags = {};
  Object.keys(FOODS).forEach((k, n) => {
    const b = new THREE.Group();
    b.position.set([2.78, 3.22, 3.66][n], 0, [-0.62, -0.74, -0.6][n]); b.rotation.y = [-0.25, 0.08, 0.3][n];
    const paper = M([0xd8bb8a, 0xcfae7c, 0xc4a070][n]);
    const sack = new THREE.Mesh(jitterGeo(new THREE.CylinderGeometry(0.2, 0.235, 0.6, 8, 3)), paper); sack.position.y = 0.3; b.add(sack);
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.16), M([0xb89a6a, 0xae8c5c, 0xa48250][n])); fold.position.set(0, 0.63, 0); fold.rotation.x = 0.18; b.add(fold);
    const lc = document.createElement('canvas'); lc.width = 128; lc.height = 96;
    const lg = lc.getContext('2d'); lg.fillStyle = '#f4ead4'; lg.fillRect(0, 0, 128, 96); lg.fillStyle = FOODS[k].color; lg.fillRect(0, 0, 128, 26);
    lg.strokeStyle = '#6e4a2c'; lg.lineWidth = 3; lg.strokeRect(2, 2, 124, 92);
    lg.fillStyle = '#3a2814'; lg.textAlign = 'center'; lg.font = '700 30px Huninn, "M PLUS Rounded 1c", sans-serif'; lg.fillText(FOODS[k].name, 64, 70);
    const lt = new THREE.CanvasTexture(lc); lt.encoding = THREE.sRGBEncoding;
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.195), new THREE.MeshStandardMaterial({ map:lt, roughness:0.9 })); lab.position.set(0, 0.32, 0.226); lab.rotation.x = -0.05; lab.layers.set(1); b.add(lab);
    sc.add(b); bags[k] = { g:b, home:b.position.clone() };
    aiSwap(b, 'r_bag', { ry:-Math.PI / 2, tint:[0xffffff, 0xf0e4d0, 0xe0ccb0][n] });
  });

  // ── 粒子：挖出來的木屑塊和倒進去的木屑粒
  const chunkGeo = new THREE.IcosahedronGeometry(0.032, 0), chunks = [];
  function spawnChunk(p, v, col){
    let c = chunks.find(c => c.life <= 0);
    if (!c){ if (chunks.length > 90) return; c = { m:new THREE.Mesh(chunkGeo, M(col)), v:new THREE.Vector3(), life:0, spin:new THREE.Vector3() }; sc.add(c.m); chunks.push(c); }
    c.m.material.color.copy(L(col)); c.m.position.copy(p); c.v.copy(v); c.life = rnd(1.0, 1.6); c.m.visible = true; c.m.scale.setScalar(rnd(0.6, 1.4));
    c.spin.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8));
  }
  const GN = 400, gPos = new Float32Array(GN * 3).fill(-99), gVel = new Float32Array(GN * 3), gLife = new Float32Array(GN), gCol = new Float32Array(GN * 3);
  const gGeo = new THREE.BufferGeometry(); gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3)); gGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  const grains = new THREE.Points(gGeo, new THREE.PointsMaterial({ size:0.045, vertexColors:true })); grains.frustumCulled = false; sc.add(grains);
  let gi = 0;
  function spawnGrain(p, v, col){
    const i = gi++ % GN, j = i * 3, c = L(col);
    gPos[j] = p.x; gPos[j + 1] = p.y; gPos[j + 2] = p.z; gVel[j] = v.x; gVel[j + 1] = v.y; gVel[j + 2] = v.z; gLife[i] = 1.6;
    gCol[j] = c.r * rnd(0.8, 1.1); gCol[j + 1] = c.g * rnd(0.8, 1.1); gCol[j + 2] = c.b * rnd(0.8, 1.1);
  }

  // ── 狀態
  let on = false, mode = 'shelf', idx = 0, T = 0, last = 0, busy = null, scoops = 0, pourType = '', pouring = false, weigh = null;
  const camPos = new THREE.Vector3(0.4, 1.6, 7.2), camLook = new THREE.Vector3(0.4, 0.7, 0), goalPos = camPos.clone(), goalLook = camLook.clone();
  const tipEl = $('brTip'), toolsEl = $('brTools');
  // 右邊的分頁：從層架走到成蟲展示缸（固定在畫面邊緣，不會被下面的卡片和提示蓋住）
  const sideTab = document.createElement('button'); sideTab.type = 'button'; sideTab.className = 'br-side'; sideTab.hidden = true;
  sideTab.innerHTML = '<b>成蟲<br>展示缸</b><span aria-hidden="true">›</span><i class="dot"></i>'; sideTab.setAttribute('aria-label', '前往成蟲展示缸');
  el.appendChild(sideTab);
  sideTab.addEventListener('click', () => { sfx.tap(); showMode(); });
  const isOpen = () => breedModal.classList.contains('on');
  const DOOR_P = new THREE.Vector3(-5.4, 2.5, 10.5), DOOR_L = new THREE.Vector3(-3.0, 1.3, 0);
  let leaveUntil = 0, looping = false, shelfX = -0.7;
  // ── 飼育室裝備：用孢子買，買了就直接出現在房間裡；還沒買的位置是一個半透明的影子，掛著價錢牌，點了可以買
  const gearRoot = new THREE.Group(); sc.add(gearRoot);
  // 牆上的小層架、下層的置物板、海報、月曆：讓房間不再空空的（一開始就有）
  const wallShelf = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.1, 0.46), woodM); wallShelf.position.set(-0.15, 2.0, -0.82); gearRoot.add(wallShelf);
  [-2.6, 2.3].forEach(x => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.36), woodD); b.position.set(x, 1.78, -0.88); gearRoot.add(b); });
  const lowShelf = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.12, 1.1), woodM); lowShelf.position.set(-0.85, -1.5, -0.45); gearRoot.add(lowShelf);
  const lowLip = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.08, 0.05), woodD); lowLip.position.set(-0.85, -1.53, 0.1); gearRoot.add(lowLip);
  // 下層置物板上的產卵木和甲蟲果凍（AI 模型）
  [['eggwood', 0, -3.45, -0.55, 0.4, 0.62], ['eggwood', 0, -3.0, -0.4, 1.9, 0.48], ['jelly', 0.32, -0.2, -0.25, 0], ['jelly', 0.32, 0.22, -0.45, 0.6], ['jelly', 0.32, 0.55, -0.2, 1.2]]
    .forEach(([n, w, x, z, ry, h]) => propAt(gearRoot, n, w, x, -1.44, z, ry, h));
  [['potplant', 0, -4.9, -0.5, 0.6, 0.55], ['sack', 0, -2.35, -0.6, 0.3, 0.62]].forEach(([n, w, x, z, ry, h]) => propAt(gearRoot, n, w, x, -1.44, z, ry, h));
  const posterTex = new THREE.TextureLoader().load('assets/kv/beetle-lime-px.png'); posterTex.encoding = THREE.sRGBEncoding; posterTex.magFilter = THREE.NearestFilter;
  const poster = new THREE.Group(); poster.position.set(0.9, 3.05, -1.06); poster.rotation.z = -0.03; gearRoot.add(poster);
  poster.add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.82), M(0xf3ead2)));
  const posterImg = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.6), new THREE.MeshStandardMaterial({ map:posterTex, transparent:true, roughness:1 })); posterImg.position.set(0, 0.04, 0.005); poster.add(posterImg);
  [[-0.44, 0.36], [0.44, 0.36]].forEach(([x, y]) => { const pin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), M(0xc0442a)); pin.position.set(x, y, 0.02); poster.add(pin); });
  const calC = document.createElement('canvas'); calC.width = 96; calC.height = 112;
  (function(){ const g = calC.getContext('2d'), d = new Date(); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 96, 112); g.fillStyle = '#c0442a'; g.fillRect(0, 0, 96, 30);
    g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText((d.getMonth() + 1) + ' 月', 48, 23);
    g.fillStyle = '#3a2808'; g.font = 'bold 54px sans-serif'; g.fillText(String(d.getDate()), 48, 88); })();
  const calTex = new THREE.CanvasTexture(calC); calTex.encoding = THREE.sRGBEncoding;
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.49), new THREE.MeshStandardMaterial({ map:calTex, roughness:1 })); cal.position.set(-2.95, 2.55, -1.06); gearRoot.add(cal);

  const ghostMat = new THREE.MeshBasicMaterial({ color:0xfff6dc, transparent:true, opacity:0.26, depthWrite:false });
  const thermoPads = [];
  const G = {};   // 每一件裝備：group、home 位置、點擊範圍、價錢牌
  function tagSprite(text){
    const c = document.createElement('canvas'); c.width = 192; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#d9b77a'; g.fillRect(8, 6, 176, 52); g.fillStyle = '#f4dfae'; g.fillRect(12, 10, 168, 44);
    g.fillStyle = '#7a5418'; g.fillRect(8, 54, 176, 4);
    g.fillStyle = '#3a2808'; g.font = 'bold 30px ' + (getComputedStyle(document.body).fontFamily || 'sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 96, 33);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:t, depthTest:false, transparent:true })); const k = innerWidth / innerHeight < 0.8 ? 1.55 : 1; s.scale.set(0.56 * k, 0.19 * k, 1); s.renderOrder = 9; return s;   // 手機直式：價格牌放大，才看得清楚
  }
  function addGear(k, g, pos, hit, tagY, look){
    g.position.copy(pos); gearRoot.add(g);
    const hm = new THREE.Mesh(new THREE.BoxGeometry(hit[0], hit[1], hit[2]), new THREE.MeshBasicMaterial()); hm.visible = false; hm.position.set(0, hit[1] / 2, 0); hm.userData.gear = k; g.add(hm);
    const meshes = []; g.traverse(o => { if (o.isMesh && o !== hm){ o.userData.mat = o.material; meshes.push(o); } });
    const tag = tagSprite(BREED_TOOLS[k].cost + ' 孢子'); tag.position.set(pos.x, pos.y + tagY, pos.z + 0.25); gearRoot.add(tag);
    G[k] = { g, hm, meshes, tag, home:pos.clone(), look:look || new THREE.Vector3(pos.x, pos.y + hit[1] / 2, pos.z), pop:1, owned:null };
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const brass = M(0xc9a24a, { roughness:0.35, metalness:0.6, flatShading:false });

  // 書：一排飼育書，點了翻開一頁小知識
  { const g = new THREE.Group(), cols = [0x6a3a2a, 0x2f5a3a, 0xc8a050, 0x3a4a6a, 0x8a2a2a, 0x5a6a3a, 0xd8c8a0];
    let x = -0.42; cols.forEach((c, k) => { const h = 0.34 + ((k * 37) % 5) * 0.035, w = 0.09 + (k % 3) * 0.02; const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), M(c)); b.position.set(x + w / 2, h / 2, 0); if (k === 6){ b.rotation.z = -0.32; b.position.x += 0.06; } g.add(b);
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.004, 0.025, 0.302), M(0xe8d8a8)); band.position.set(x + w / 2, h * 0.78, 0); if (k !== 6) g.add(band); x += w + 0.008; });
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.26), brass); end.position.set(x + 0.18, 0.15, 0); g.add(end);
    addGear('books', g, V(-2.15, 2.05, -0.82), [1.0, 0.5, 0.36], 0.62); }
  // 收音機：點了換台（背景配樂跟著換）
  { const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.38, 0.26), M(0xc8a878, { roughness:0.6 })); body.position.y = 0.19; g.add(body);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.01), M(0x7a5a3a)); face.position.set(0, 0.19, 0.131); g.add(face);
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 20), M(0x3a2a1a)); spk.rotation.x = Math.PI / 2; spk.position.set(-0.15, 0.19, 0.14); g.add(spk);
    for (let k = 1; k <= 3; k++){ const rr = new THREE.Mesh(new THREE.TorusGeometry(k * 0.03, 0.005, 4, 18), M(0xa88a5a)); rr.position.set(-0.15, 0.19, 0.147); g.add(rr); }
    const dialMat = new THREE.MeshStandardMaterial({ color:L(0xffd890), emissive:new THREE.Color(0xffb040), emissiveIntensity:0.6, roughness:0.4 });
    const dial = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.01), dialMat); dial.position.set(0.14, 0.25, 0.14); g.add(dial);
    const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.07, 0.012), M(0xc0442a)); ptr.position.set(0.1, 0.25, 0.146); g.add(ptr);
    [0.08, 0.2].forEach(x => { const kb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), M(0x3a2a1a)); kb.rotation.x = Math.PI / 2; kb.position.set(x, 0.11, 0.15); g.add(kb); });
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.55, 5), brass); ant.position.set(0.22, 0.6, -0.05); ant.rotation.z = -0.45; g.add(ant);
    const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 5, 14, Math.PI), M(0x5a3a22)); hdl.position.set(-0.05, 0.38, 0); g.add(hdl);
    g.userData.ptr = ptr; g.userData.dial = dialMat; g.rotation.y = 0.12;
    addGear('radio', g, V(-1.2, 2.05, -0.8), [0.72, 0.6, 0.32], 0.78); }
  // 放大鏡：推近瓶子後可以「觀察」幼蟲
  { const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.04, 14), M(0x5a3a22)); base.position.y = 0.02; g.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6), brass); post.position.y = 0.16; g.add(post);
    const lens = new THREE.Group(); lens.position.y = 0.42; lens.rotation.x = -0.25; g.add(lens);
    lens.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 24), brass));
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.145, 24), new THREE.MeshStandardMaterial({ color:L(0xdff2ff), transparent:true, opacity:0.35, roughness:0.05, metalness:0.2, side:THREE.DoubleSide })); lens.add(glass);
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.22, 8), M(0x7a4a2a)); hd.position.set(0, -0.26, 0); lens.add(hd);
    g.userData.lens = lens; g.userData.stand = [base, post]; g.userData.glass = glass; g.userData.glassMat = glass.material;
    addGear('lens', g, V(-0.25, 2.05, -0.78), [0.36, 0.62, 0.32], 0.8); }
  // 噴霧瓶：推近瓶子後可以「噴霧」，保濕讓牠長快一點
  { const g = new THREE.Group();
    const bodyM = new THREE.MeshStandardMaterial({ color:L(0x9ccbe8), transparent:true, opacity:0.55, roughness:0.15 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.34, 14), bodyM); body.position.y = 0.17; g.add(body);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.2, 14), new THREE.MeshStandardMaterial({ color:L(0x5aa8d8), transparent:true, opacity:0.55, roughness:0.1 })); water.position.y = 0.11; g.add(water);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.06, 10), M(0xf4f2ea)); neck.position.y = 0.37; g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.17), M(0xf4f2ea, { roughness:0.5 })); head.position.set(0, 0.44, 0.03); g.add(head);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.05, 6), M(0x4a8a3a)); noz.rotation.x = Math.PI / 2; noz.position.set(0, 0.45, 0.13); g.add(noz);
    const trig = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.03), M(0x4a8a3a)); trig.position.set(0, 0.36, 0.09); trig.rotation.x = 0.3; g.add(trig);
    g.userData.trig = trig;
    addGear('mist', g, V(0.45, 2.05, -0.78), [0.3, 0.52, 0.32], 0.7); }
  // 溫度計：掛在牆上，指針跟著三個瓶子的平均溫度
  { const g = new THREE.Group();
    const dc = document.createElement('canvas'); dc.width = dc.height = 128; const d = dc.getContext('2d');
    d.fillStyle = '#fbf6ea'; d.beginPath(); d.arc(64, 64, 62, 0, 7); d.fill();
    for (let t = 10; t <= 35; t++){ const a = Math.PI * (0.75 + 1.5 * (t - 10) / 25), long = t % 5 === 0; d.strokeStyle = t >= 20 && t <= 25 ? '#3f7a16' : '#5a4a30'; d.lineWidth = long ? 3 : 1.5; d.beginPath(); d.moveTo(64 + Math.cos(a) * (long ? 40 : 46), 64 + Math.sin(a) * (long ? 40 : 46)); d.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); d.stroke();
      if (long){ d.fillStyle = '#3a2808'; d.font = 'bold 13px sans-serif'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText(String(t), 64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30); } }
    d.fillStyle = '#7a6030'; d.font = 'bold 12px sans-serif'; d.textAlign = 'center'; d.fillText('°C', 64, 100);
    const tx = new THREE.CanvasTexture(dc); tx.encoding = THREE.sRGBEncoding;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.26, 28), new THREE.MeshStandardMaterial({ map:tx, roughness:0.9 })); face.position.set(0, 0, 0.035); g.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 8, 28), brass); rim.position.z = 0.035; g.add(rim);
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 28), M(0x5a3a22)); back.rotation.x = Math.PI / 2; g.add(back);
    const needle = new THREE.Group(); needle.position.z = 0.045; g.add(needle);
    const nd = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.2, 0.008), M(0xc0442a)); nd.position.y = 0.09; needle.add(nd);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), brass); cap.position.z = 0.05; g.add(cap);
    g.userData.needle = needle;
    const hold = new THREE.Group(); hold.add(g); g.position.y = 0.28;
    addGear('hygro', hold, V(2.0, 2.5, -1.02), [0.6, 0.6, 0.1], 0.72); }
  // 盆栽：下層一排植物，每天澆一次水拿一點孢子
  { const g = new THREE.Group(), leafG = new THREE.SphereGeometry(1, 6, 4);
    const pot = (x, r, h, c) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.75, h, 12), M(c)); p.position.set(x, h / 2, 0); g.add(p); const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 5, 14), M(c)); rim.rotation.x = Math.PI / 2; rim.position.set(x, h, 0); g.add(rim); const soil = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 12), M(0x4a3420)); soil.rotation.x = -Math.PI / 2; soil.position.set(x, h - 0.02, 0); g.add(soil); };
    pot(-0.55, 0.2, 0.3, 0xb8673e); pot(0.05, 0.15, 0.22, 0xe8e0d0); pot(0.55, 0.18, 0.26, 0x6a8aa0);
    const fern = new THREE.Group(); fern.position.set(-0.55, 0.3, 0); g.add(fern);
    for (let k = 0; k < 11; k++){ const lf = new THREE.Mesh(leafG, M(k % 2 ? 0x4a8a32 : 0x5ea03e)); lf.scale.set(0.05, 0.3, 0.02); const a = k / 11 * Math.PI * 2; lf.position.set(Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12); lf.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); fern.add(lf); }
    const cac = new THREE.Group(); cac.position.set(0.05, 0.22, 0); g.add(cac);
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.32, 10), M(0x5a9a5a)); cb.position.y = 0.16; cac.add(cb);
    const ca = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.14, 8), M(0x5a9a5a)); ca.position.set(0.09, 0.2, 0); ca.rotation.z = -0.6; cac.add(ca);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), M(0xf08ab0)); fl.position.y = 0.33; cac.add(fl);
    const suc = new THREE.Group(); suc.position.set(0.55, 0.26, 0); g.add(suc);
    for (let k = 0; k < 10; k++){ const p = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 5), M(k < 5 ? 0x8ab87a : 0x9ac88a)); const a = k * 2.4, rr = k < 5 ? 0.09 : 0.04; p.position.set(Math.cos(a) * rr, 0.05, Math.sin(a) * rr); p.rotation.set(Math.sin(a) * (k < 5 ? 1 : 0.5), 0, -Math.cos(a) * (k < 5 ? 1 : 0.5)); suc.add(p); }
    g.userData.sway = [fern, cac, suc];
    addGear('plants', g, V(-1.6, -1.44, -0.4), [1.5, 0.75, 0.5], 0.95); }
  // 大容量飼料桶：放在下層
  { const g = new THREE.Group();
    const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.29, 0.62, 18), M(0x3a6aa8, { roughness:0.5 })); bk.position.y = 0.31; g.add(bk);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 22), M(0x2a5a98)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.62; g.add(rim);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 18), M(0x2a5a98, { roughness:0.5 })); lid.position.y = 0.66; g.add(lid);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.05), M(0x2a5a98)); knob.position.y = 0.7; g.add(knob);
    const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 4, 18, Math.PI), M(0x9aa0a8, { metalness:0.5, roughness:0.4 })); hdl.position.y = 0.45; hdl.rotation.x = 0.5; g.add(hdl);
    const lc = document.createElement('canvas'); lc.width = 128; lc.height = 64; const lg = lc.getContext('2d'); lg.fillStyle = '#f4ead4'; lg.fillRect(0, 0, 128, 64); lg.fillStyle = '#3a2808'; lg.font = 'bold 30px sans-serif'; lg.textAlign = 'center'; lg.fillText('木屑', 64, 44);
    const lt = new THREE.CanvasTexture(lc); lt.encoding = THREE.sRGBEncoding;
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshStandardMaterial({ map:lt, roughness:1 })); lab.position.set(0, 0.3, 0.325); lab.rotation.x = -0.08; g.add(lab);
    addGear('feed', g, V(1.6, -1.44, -0.35), [0.76, 0.76, 0.76], 0.98); }
  // 恆溫墊：三個瓶子底下各一片，小燈亮著
  { const g = new THREE.Group(), ledM = new THREE.MeshStandardMaterial({ color:L(0x7aff7a), emissive:new THREE.Color(0x3aff3a), emissiveIntensity:0.9 });
    JX.forEach(x => { const pg = new THREE.Group(); pg.position.x = x + 0.7; g.add(pg); thermoPads.push(pg);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.026, 1.0), M(0xe0915a, { roughness:0.7 })); pad.position.set(0, 0.013, 0); pg.add(pad);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), ledM); led.position.set(0.42, 0.035, 0.42); pg.add(led);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5), M(0x2a2a2a)); cord.rotation.x = Math.PI / 2; cord.position.set(-0.4, 0.012, -0.6); pg.add(cord); });
    addGear('thermo', g, V(-0.7, 0, 0.02), [3.9, 0.04, 1.0], -0.05, V(-0.7, 0.4, 0)); G.thermo.tag.position.set(-0.7, -0.2, 0.62); }
  // 生長燈：掛在牆架下面的燈條，打開會有一點粉紫色的光
  { const g = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 0.14), M(0x2a2a2a, { roughness:0.4 })); g.add(bar);
    const ledM = new THREE.MeshStandardMaterial({ color:L(0xffc0e8), emissive:new THREE.Color(0xff6ac8), emissiveIntensity:1.2 });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.012, 0.09), ledM); strip.position.y = -0.035; g.add(strip);
    const glow = new THREE.PointLight(0xff8ad8, 0, 3.5, 1.6); glow.position.set(0, -0.3, 0.4); g.add(glow);
    g.userData.glow = glow;
    const hold = new THREE.Group(); g.position.y = 0.06; hold.add(g);
    addGear('lamp', hold, V(-0.7, 1.88, -0.5), [3.6, 0.14, 0.3], -0.22, V(-0.7, 1.2, 0)); }

  let gearSel = '', radioT = 0;
  const RADIO = [['room', '深夜小調'], ['jazz', '爵士夜晚'], ['rain', '雨夜'], ['forest', '森林夜晚'], ['off', '關掉']];
  const BOOK_FACTS = ['甲蟲是種類最多的動物類群，已經命名的大約有 40 萬種。', '鍬形蟲的大顎是口器的一部分，雄蟲用它打架、搶雌蟲。', '兜蟲的角是外骨骼長出來的，裡面沒有骨頭。', '成蟲的體型在幼蟲期就決定了：羽化之後外骨骼變硬，不會再長大。', '前蛹會用身體壓出一個光滑的蛹室，這時最怕震動。', '很多大型甲蟲成蟲只活幾個月，幼蟲期卻可能長達一到兩年。', '天牛幼蟲住在樹幹裡，靠吃木頭纖維長大。', '幼蟲的身體兩側有一排小孔叫氣門，是用來呼吸的。', '菌絲瓶的菌絲會先把木屑分解，幼蟲吃起來更好消化，常常能養得更大。'];
  function syncGear(){
    Object.keys(G).forEach(k => {
      const it = G[k], own = hasTool(k);
      if (it.owned === own) return;
      it.owned = own;
      it.meshes.forEach(m => { m.material = own ? m.userData.mat : ghostMat; m.layers[own ? 'enable' : 'disable'](2); });   // 還沒買的虛影不描白邊，滑鼠指到才變金色
      it.tag.visible = !own;
      if (k === 'lamp') it.g.children[0].userData.glow.intensity = own ? 0.9 : 0;
    });
  }
  // 裝備換成 AI 模型：載好後把原本的方塊造型藏起來，還沒買的一樣顯示成半透明虛影
  function aiGear(k, name, w, h, dx, dz, ry){
    loadProp(name).then(o => {
      const it = G[k]; if (!it) return;
      const g = fitProp(o, w, 0, h); g.position.x += dx || 0; g.position.z += dz || 0; g.rotation.y = ry || 0;
      it.meshes.forEach(m => { m.visible = false; });
      const ms = []; g.traverse(m => { if (m.isMesh){ m.userData.mat = m.material; ms.push(m); } });
      it.g.add(g); it.meshes = ms; it.owned = null; syncGear(); setHover(hovKey, true);
    }).catch(() => {});
  }
  [['books', 0.95, 0], ['radio', 0.62, 0], ['lens', 0, 0.6], ['mist', 0, 0.5], ['hygro', 0, 0.56, -Math.PI / 2], ['plants', 1.4, 0], ['feed', 0.74, 0]]
    .forEach(([k, w, h, ry]) => aiGear(k, 'g_' + k, w, h, 0, 0, ry));
  // 描邊：飼育瓶（玻璃、蓋子、木屑）和每件裝備都放進圖層 2；滑鼠指著的再加圖層 3 變金色
  jars.forEach(j => { j.outl = []; j.g.traverse(m => { if (m.isMesh && (m.material === glassMat || m.parent === j.lid || m === j.mat)) j.outl.push(m); }); j.outl.forEach(m => m.layers.enable(2)); });
  let hovKey = '';
  const hovMeshes = key => !key ? [] : key[0] === 'j' ? (jars[+key.slice(1)] || {}).outl || [] : (G[key.slice(1)] || {}).meshes || [];
  function setHover(key, force){
    if (key === hovKey && !force) return;
    hovMeshes(hovKey).forEach(m => m.layers.disable(3));
    hovKey = key; hovMeshes(key).forEach(m => m.layers.enable(3));
    canvas.style.cursor = key ? 'pointer' : '';
  }
  function gearHit(e){
    hitJar(e);
    const hs = Object.keys(G).map(k => G[k].hm), h = ray.intersectObjects(hs, false)[0];
    if (h) return h.object.userData.gear;
    // 價錢牌也可以點
    for (const k of Object.keys(G)){ const it = G[k]; if (!it.owned && ray.ray.distanceToPoint(it.tag.position) < 0.2) return k; }
    return '';
  }
  function gearPop(txt, p){
    chipV.copy(p).project(cam);
    const d = document.createElement('span'); d.className = 'br-gain'; d.textContent = txt; d.setAttribute('aria-hidden', 'true');
    d.style.left = ((chipV.x + 1) / 2 * canvas.clientWidth).toFixed(1) + 'px'; d.style.top = ((1 - chipV.y) / 2 * canvas.clientHeight).toFixed(1) + 'px';
    el.appendChild(d); setTimeout(() => d.remove(), 1700);
  }
  function lookGear(k){ if (busy) return; gearSel = k; mode = 'gear'; breedModal.classList.remove('on'); fitKey = ''; setGoal(); $('brBack').hidden = false; renderTools(); }
  function showGear(k){   // 剛買到：鏡頭飛過去，東西從小彈出來，灑一點亮粉
    syncGear(); const it = G[k]; if (!it) return;
    lookGear(k); it.pop = 0;
    for (let n = 0; n < 40; n++) spawnGrain(it.look.clone().add(tmpG.set(rnd(-0.3, 0.3), rnd(0, 0.3), rnd(0, 0.3))), tmpG2.set(rnd(-1, 1), rnd(1, 3), rnd(-0.5, 1)), '#ffd84a');
    tip('新裝備：' + BREED_TOOLS[k].name + '。' + BREED_TOOLS[k].use);
  }
  const tmpG = new THREE.Vector3(), tmpG2 = new THREE.Vector3();
  function useGear(k){
    const it = G[k]; sfx.tap();
    if (!it.owned){ lookGear(k); tip(BREED_TOOLS[k].name + '：' + BREED_TOOLS[k].desc); return; }
    if (k === 'radio'){
      const i = (RADIO.findIndex(r => r[0] === radioSt) + 1) % RADIO.length; radioSt = RADIO[i][0];
      try { localStorage.setItem('skelio.radio', radioSt); } catch (err){}
      radioT = 0.6; tone(900, 0, 0.05, 'square', 0.02); tone(1300, 0.06, 0.05, 'square', 0.02);
      gearPop('📻 ' + RADIO[i][1], it.look.clone().add(tmpG.set(0, 0.45, 0)));
      tip(radioSt === 'off' ? '收音機關掉了，房間安靜下來' : '收音機轉到「' + RADIO[i][1] + '」' + (bgmOff || muted ? '（設定裡的配樂關著，打開才聽得到）' : '，下一段開始換曲子'));
    } else if (k === 'books'){
      const f = BOOK_FACTS[Math.floor(Math.random() * BOOK_FACTS.length)]; it.pop = 0.55; tone(1500, 0, 0.04, 'triangle', 0.02); tone(1100, 0.05, 0.05, 'triangle', 0.02);
      tip('📖 ' + f);
    } else if (k === 'plants'){
      for (let n = 0; n < 30; n++) spawnGrain(tmpG.set(it.home.x + rnd(-0.7, 0.7), it.home.y + 0.9, it.home.z + rnd(-0.1, 0.15)), tmpG2.set(rnd(-0.1, 0.1), rnd(-1.5, -0.6), 0), '#8cc8ee');
      it.pop = 0.7;
      if (save.breed.water !== dayStr(0)){ save.breed.water = dayStr(0); addSpores(5); persist(); gearPop('+5 孢子', it.look.clone().add(tmpG.set(0, 0.6, 0))); tip('澆了水，葉子精神多了。每天澆一次，給你 5 孢子'); }
      else tip('今天已經澆過了，土還濕濕的。明天再來');
    } else if (k === 'hygro'){
      const bs = save.breed.boxes.map((b, n) => b && STAGES[b.si].id !== 'out' ? (n + 1) + ' 號 ' + b.temp.toFixed(1) + '°C' + (tempOff(b, BREED_GROUPS[breedInfo(specByCode(b.code)).group]) > 0 ? '（要調）' : '') : '').filter(Boolean);
      it.pop = 0.8; tip(bs.length ? '溫度計：' + bs.join(' · ') : '溫度計：現在沒有在養的瓶子');
    } else if (k === 'lens') tip('推近一個有幼蟲的瓶子，按「觀察」拿放大鏡看看牠');
    else if (k === 'mist') tip('推近一個瓶子，按「噴霧」幫木屑保濕');
    else { it.pop = 0.8; tip(BREED_TOOLS[k].name + '：' + BREED_TOOLS[k].desc); }
  }
  // 觀察：拖著放大鏡在瓶子前面移動，鏡片裡是真的放大畫面；移到牠身上一下子，就看得出預估體型，每一齡還有機會撿到蛻皮
  let lensT = 0, mistN = 0, lensSeen = 0, lensGot = false;
  const lensGoal = new THREE.Vector3(), lensRT = new THREE.WebGLRenderTarget(256, 256), lensCam = new THREE.PerspectiveCamera(10, 1, 0.1, 60);
  const lensView = new THREE.MeshBasicMaterial({ map:lensRT.texture, toneMapped:false });
  function observe(){
    const b = save.breed.boxes[idx]; if (!b || busy) return;
    busy = 'lens'; lensSeen = 0; lensGot = false; lensGoal.set(JX[idx] + 0.45, 0.05, 0.75); setGoal(); renderTools(); sfx.tap();
    tip('拖著放大鏡（電腦上移動滑鼠就好），移到' + (STAGES[b.si].eats ? '幼蟲' : STAGES[b.si].id === 'egg' ? '卵' : '蛹') + '身上看看');
  }
  function moveLens(e){
    hitJar(e); const o = ray.ray.origin, d = ray.ray.direction; if (Math.abs(d.z) < 1e-4) return;
    const t = (0.75 - o.z) / d.z, x = o.x + d.x * t, y = o.y + d.y * t;
    lensGoal.set(Math.max(JX[idx] - 0.6, Math.min(JX[idx] + 0.6, x)), Math.max(-0.3, Math.min(0.95, y - 0.42)), 0.75);
  }
  function endLens(){ busy = null; setGoal(); renderTools(); tip(''); }
  function lensReveal(){
    const b = save.breed.boxes[idx]; if (!b) return;
    const st = STAGES[b.si];
    let msg = st.eats ? '照這樣養，羽化後大約 ' + predTxt(b) : st.id === 'egg' ? '卵的表面有一點透明了，快孵化了' : (st.id === 'pupa' && b.sex ? (b.sex === 'm' ? '蛹的頭部有大顎的形狀，是公的。' : '蛹的大顎很短，是母的。') : '') + '蛹的顏色' + (b.prog > 0.5 ? '開始變深，快羽化了' : '還很淺，還要一陣子');
    if (st.eats && b.shed !== b.si){
      b.shed = b.si;
      if (Math.random() < 0.5){ addSpores(15); gainPop('+15 孢子', idx); msg += '。還在木屑裡找到一片蛻下來的皮，送去博物館換了 15 孢子'; }
      persist();
    }
    tip('🔍 ' + msg); tone(1320, 0, 0.08, 'sine', 0.04); tone(1760, 0.08, 0.12, 'sine', 0.035);
  }
  // 一鍵全部噴霧：還在長、而且木屑已經乾了的瓶子
  const mistable = () => save.breed.boxes.filter(x => x && STAGES[x.si].id !== 'out' && !(x.mist && x.mist > Date.now()));
  function startMist(){
    const b = save.breed.boxes[idx]; if (!b || busy) return;
    if (b.mist && b.mist > Date.now()){ tip('木屑還濕濕的，過一陣子再噴（還有 ' + Math.ceil((b.mist - Date.now()) / 60000) + ' 分鐘）'); return; }
    busy = 'mist'; mistN = 0; renderTools(); sfx.tap(); tip('點畫面或按「噴一下」，噴三下就好');
  }
  function sprayPuff(){
    if (muted) return;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (err){ return; }
    const n = Math.floor(actx.sampleRate * 0.22), bf = actx.createBuffer(1, n, actx.sampleRate), d = bf.getChannelData(0);
    for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 2);
    const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = bf; f.type = 'highpass'; f.frequency.value = 2500; g.gain.value = 0.08;
    s.connect(f); f.connect(g); g.connect(audioOut()); s.start();
  }
  function sprayStep(){
    if (busy !== 'mist') return;
    const it = G.mist, p = it.g.position;
    sprayPuff(); buzz(5); it.g.userData.trig.rotation.x = 0.8;
    for (let n = 0; n < 26; n++) spawnGrain(tmpG.set(p.x - 0.1, p.y + 0.42, p.z + 0.05), tmpG2.set(rnd(-1.6, -0.7), rnd(-0.3, 0.4), rnd(-0.6, 0.1)), '#d8eeff');
    renderTools();
    if (++mistN >= 3){
      const b = save.breed.boxes[idx];
      if (b){ b.mist = Date.now() + 20 * 60000; persist(); }
      setTimeout(() => { busy = null; renderTools(); tip('噴好了。接下來 20 分鐘，這瓶長得快 15%'); gainPop('保濕 +15%', idx); }, 500);
    }
  }
  function gearTick(dt){
    syncGear();
    Object.keys(G).forEach(k => {
      const it = G[k];
      if (it.pop < 1){ it.pop = Math.min(1, it.pop + dt * 1.6); const e = it.pop, s = e < 0.6 ? e / 0.6 * 1.15 : 1.15 - 0.15 * (e - 0.6) / 0.4; if (k !== 'thermo' && k !== 'lamp') it.g.scale.setScalar(Math.max(0.01, s)); }
      // 價錢牌只掛在「現在買得起」的東西上（選中時一定顯示），架上不會滿滿都是牌子
      it.tag.visible = !it.owned && on && ((mode === 'shelf' && save.spores >= BREED_TOOLS[k].cost) || (mode === 'gear' && gearSel === k)) && !busy;
      if (it.tag.visible) it.tag.position.y += Math.sin(T * 2 + it.home.x) * 0.0006;
    });
    // 收音機：撥盤跟著換台，開著的時候輕輕跟著節拍跳
    const rg = G.radio.g;
    if (G.radio.owned){
      const i = RADIO.findIndex(r => r[0] === radioSt);
      rg.userData.ptr.position.x += ((-0.0 + 0.04 + i * 0.05) - rg.userData.ptr.position.x) * Math.min(1, dt * 6);
      rg.userData.dial.emissiveIntensity = radioSt === 'off' ? 0.05 : 0.6;
      const beat = radioSt === 'off' || bgmOff || muted ? 0 : Math.max(0, Math.sin(T * Math.PI * 2 * 1.2)) * 0.02;
      rg.scale.y = (G.radio.pop < 1 ? rg.scale.x : 1) + beat;
      if (radioT > 0) radioT -= dt;
    }
    // 溫度計指針
    const bs = save.breed.boxes.filter(b => b && STAGES[b.si].id !== 'out'), avg = bs.length ? bs.reduce((a, b) => a + b.temp, 0) / bs.length : ROOM_TEMP;
    const nd = G.hygro.g.children[0].userData.needle, ta = -(Math.PI * (0.75 + 1.5 * (Math.max(10, Math.min(35, avg)) - 10) / 25) + Math.PI / 2);
    nd.rotation.z += (ta - nd.rotation.z) * Math.min(1, dt * 3);
    // 植物輕輕晃
    G.plants.g.userData.sway.forEach((p, k) => { p.rotation.z = Math.sin(T * (0.7 + k * 0.2) + k) * 0.035; });
    // 放大鏡：觀察時飛到瓶子前面
    const lg = G.lens.g, lensOut = busy === 'lens', lu = lg.userData;
    lg.position.lerp(lensOut ? lensGoal : G.lens.home, Math.min(1, dt * (lensOut ? 12 : 5)));
    lu.lens.rotation.x += ((lensOut ? 0 : -0.25) - lu.lens.rotation.x) * Math.min(1, dt * 5);
    lu.stand.forEach(m => { m.visible = !lensOut; });
    if (lensOut && G.lens.owned){
      // 鏡片裡畫一個放大 2.2 倍的畫面
      const gw = lu.glass.getWorldPosition(tmpG), dist = cam.position.distanceTo(gw);
      lensCam.position.copy(cam.position); lensCam.lookAt(gw);
      lensCam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(0.145 / dist)) / 2.2; lensCam.updateProjectionMatrix();
      lg.visible = false; r.setRenderTarget(lensRT); r.render(sc, lensCam); r.setRenderTarget(null); lg.visible = true;
      lu.glass.material = lensView;
      // 鏡片中心對準牠了嗎
      const j = jars[idx], tg = j.grub.visible ? j.grub : j.pupa3.visible ? j.pupa3 : j.egg;
      const a = tmpG.copy(gw).project(cam), bp = tg.getWorldPosition(tmpG2).project(cam);
      if (Math.hypot(a.x - bp.x, (a.y - bp.y) / cam.aspect) < 0.09){ lensSeen += dt; if (lensSeen > 0.5 && !lensGot){ lensGot = true; lensReveal(); } }
    } else if (lu.glass.material !== lu.glassMat && G.lens.owned) lu.glass.material = lu.glassMat;
    // 噴霧瓶：噴的時候飛到瓶子右上方
    const mg = G.mist.g, mOut = busy === 'mist';
    mg.position.lerp(mOut ? tmpG.set(JX[idx] + 0.75, 1.0, 0.3) : G.mist.home, Math.min(1, dt * 5));
    mg.rotation.y += ((mOut ? -1.4 : 0) - mg.rotation.y) * Math.min(1, dt * 6);
    mg.userData.trig.rotation.x += (0.3 - mg.userData.trig.rotation.x) * Math.min(1, dt * 8);
  }
  // ── 擴充飼育瓶：還沒解鎖的瓶子是暗的，前面浮著一個「＋」，點了問要不要買
  const JAR_COST = [0, 0, 0, 400, 800];
  const shadeMat = new THREE.MeshBasicMaterial({ color:0x0c0e0a, transparent:true, opacity:0.68, depthWrite:false });
  const plusTex = (function(){ const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = 'rgba(20,30,10,.35)'; g.beginPath(); g.arc(64, 68, 54, 0, 7); g.fill();
    g.fillStyle = '#fbf3df'; g.beginPath(); g.arc(64, 62, 54, 0, 7); g.fill(); g.strokeStyle = '#8cc63f'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#5a9a1e'; g.fillRect(56, 30, 16, 64); g.fillRect(32, 54, 64, 16);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; })();
  jars.forEach(j => {
    j.shade = new THREE.Mesh(squarify(new THREE.CylinderGeometry(R + 0.015, R + 0.015, H + 0.22, 32)), shadeMat); j.shade.position.y = (H + 0.22) / 2; j.shade.renderOrder = 5; j.g.add(j.shade);
    j.plus = new THREE.Sprite(new THREE.SpriteMaterial({ map:plusTex, depthTest:false, transparent:true })); j.plus.scale.set(0.42, 0.42, 1); j.plus.renderOrder = 10; j.plus.position.set(JX[j.n], 0.72, R + 0.35); sc.add(j.plus);
    j.unlockT = 0;
  });
  const locked = n => n >= save.breed.boxes.length;
  // 後期目標：五個瓶子都解鎖後，每個瓶子可以換「金蓋」（500 孢子），這一瓶長得快 10%，層架上也看得到
  const GOLD_COST = 500, goldMat = M(0xd9b44a, { roughness:0.25, metalness:0.65, emissive:L(0x3a2a00) });
  const isGold = n => !!(save.breed.gold && save.breed.gold[n]);
  const allJars = () => save.breed.boxes.length >= JX.length;
  function paintGold(n){ const m = jars[n].lid.children[0]; if (m) m.material = goldMat; }
  jars.forEach(j => { if (isGold(j.n)) paintGold(j.n); });
  function askGold(n){
    const enough = save.spores >= GOLD_COST;
    ask.innerHTML = '<div class="ba-card" role="dialog" aria-label="換上金蓋"><b>幫第 ' + (n + 1) + ' 瓶換上金蓋？</b><p>金蓋保溫又透氣，這一瓶裡的幼蟲長得快 10%。換了就一直有效。</p>'
      + '<p class="ba-cost">' + GOLD_COST + ' 孢子<small>你現在有 ' + save.spores + '</small></p>'
      + '<div class="ba-btns"><button class="btn go" type="button" data-a="gold"' + (enough ? '' : ' disabled') + '>' + (enough ? '換上' : '還差 ' + (GOLD_COST - save.spores) + ' 孢子') + '</button><button class="btn" type="button" data-a="no">先不要</button></div></div>';
    ask.dataset.n = n; ask.classList.add('on'); sfx.tap();
  }
  const ask = document.createElement('div'); ask.className = 'br-ask'; el.appendChild(ask);
  function askJar(n){
    if (n > save.breed.boxes.length){ sfx.wrong(); tip('先解鎖旁邊那一個飼育瓶'); return; }
    const c = JAR_COST[n] || 800, enough = save.spores >= c;
    ask.innerHTML = '<div class="ba-card" role="dialog" aria-label="多買一個飼育瓶"><b>多買一個飼育瓶？</b><p>第 ' + (n + 1) + ' 個飼育瓶，買了就能同時多養一隻。</p>'
      + '<p class="ba-cost">' + c + ' 孢子<small>你現在有 ' + save.spores + '</small></p>'
      + '<div class="ba-btns"><button class="btn go" type="button" data-a="buy"' + (enough ? '' : ' disabled') + '>' + (enough ? '買下' : '還差 ' + (c - save.spores) + ' 孢子') + '</button><button class="btn" type="button" data-a="no">先不要</button></div></div>';
    ask.dataset.n = n; ask.classList.add('on'); sfx.tap();
  }
  ask.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a && e.target !== ask) return;
    const n = +ask.dataset.n;
    if (a && a.dataset.a === 'gold'){
      if (save.spores < GOLD_COST || isGold(n) || !allJars()) return;
      addSpores(-GOLD_COST); save.breed.gold = save.breed.gold || {}; save.breed.gold[n] = Date.now(); persist(); sfx.up(); sfx.open('SR');
      paintGold(n);
      for (let k = 0; k < 40; k++) spawnGrain(tmpG.set(JX[n] + rnd(-0.35, 0.35), H + rnd(0, 0.4), rnd(-0.2, 0.3)), tmpG2.set(rnd(-1, 1), rnd(1.5, 3), rnd(0, 1)), '#ffd84a');
      gainPop('金蓋！長得快 10%', n);
      const left = JX.filter((x, k) => !isGold(k)).length;
      tip(left ? '換好了。還有 ' + left + ' 瓶可以換金蓋' : '五瓶全是金蓋了！整個飼育室都長得比較快');
      renderTools();
    }
    if (a && a.dataset.a === 'buy'){
      const c = JAR_COST[n] || 800;
      if (save.spores < c || n !== save.breed.boxes.length) return;
      addSpores(-c); save.breed.boxes.push(null); save.breed.slots = save.breed.boxes.length; persist(); sfx.up();
      const j = jars[n]; j.unlockT = 1;
      for (let k = 0; k < 50; k++) spawnGrain(tmpG.set(JX[n] + rnd(-0.4, 0.4), rnd(0.2, 1.4), R + 0.1), tmpG2.set(rnd(-1, 1), rnd(1, 3), rnd(0, 1)), '#ffd84a');
      gainPop('新的飼育瓶！', n);
      tip(allJars() ? '五個飼育瓶全開了！之後點進任何一瓶，都能花 ' + GOLD_COST + ' 孢子換上金蓋，讓牠長得更快' : '第 ' + (n + 1) + ' 個飼育瓶解鎖了。點它放卵，就能多養一隻');
      renderBreed(); renderTools();
    }
    ask.classList.remove('on'); sfx.tap();
  });
  // 收音機開著時，飄出幾個小音符
  const noteTex = (function(){ const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fbf3df'; g.font = 'bold 50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#5a3519'; g.lineWidth = 6; g.strokeText('♪', 32, 34); g.fillText('♪', 32, 34); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; })();
  const notes = [0, 1, 2, 3].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:noteTex, transparent:true, depthWrite:false })); s.scale.set(0.18, 0.18, 1); s.visible = false; s.userData.life = 0; sc.add(s); return s; });
  let noteT = 0;
  function jarTick(dt){
    // 小燈：晚上比較亮，一顆一顆輕輕閃
    const night = 1 - lastDay, bulbs = gearRoot.userData.bulbs || [];
    bulbs.forEach((m, k) => { m.emissiveIntensity = (0.35 + night * 0.9) * (0.75 + 0.25 * Math.sin(T * 1.7 + k * 1.3)); });
    const playing = on && G.radio.owned && radioSt !== 'off' && !bgmOff && !muted && mode === 'shelf';
    if (playing && (noteT -= dt) <= 0){ noteT = 0.9 + Math.random() * 0.6; const s = notes.find(n => n.userData.life <= 0); if (s){ s.userData.life = 1.8; s.userData.dx = rnd(-0.25, 0.25); s.position.set(G.radio.home.x + 0.12, G.radio.home.y + 0.45, G.radio.home.z + 0.2); s.visible = true; } }
    notes.forEach(s => { if (s.userData.life <= 0){ s.visible = false; return; } s.userData.life -= dt; s.position.y += dt * 0.32; s.position.x += s.userData.dx * dt; s.material.opacity = Math.min(1, s.userData.life); s.material.rotation = Math.sin(T * 3 + s.position.x * 9) * 0.3; });
    jars.forEach(j => {
      const lk = locked(j.n);
      if (j.unlockT > 0){ j.unlockT = Math.max(0, j.unlockT - dt * 0.8); shadeMat.opacity = 0.68; }
      j.shade.visible = lk || j.unlockT > 0;
      if (!lk && j.unlockT > 0) j.shade.scale.set(1, Math.max(0.001, j.unlockT), 1), j.shade.position.y = (H + 0.22) * j.unlockT / 2 + (H + 0.22) * (1 - j.unlockT);
      else j.shade.scale.set(1, 1, 1), j.shade.position.y = (H + 0.22) / 2;
      j.plus.visible = lk && on && (mode === 'shelf') && !busy && !ask.classList.contains('on') && j.n === save.breed.boxes.length;
      if (j.plus.visible){ j.plus.position.y = 0.72 + Math.sin(T * 2.4) * 0.05; const s = 0.42 + Math.max(0, Math.sin(T * 4.8)) * 0.03; j.plus.scale.set(s, s, 1); }
    });
    thermoPads.forEach((p, n) => { p.visible = !locked(n); });
  }
  // 依畫面上左右的順序換瓶子
  function stepJar(d){ const L = save.breed.boxes.length, ord = [...Array(L).keys()].sort((a, b) => JX[a] - JX[b]); return ord[(ord.indexOf(idx) + d + L) % L]; }
  // 更多家具：一串暖色小燈、牆上的標本框、下層的木箱
  { const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), M(0x2a2a22)); 
    const pts = []; for (let k = 0; k <= 22; k++){ const x = -5.6 + k * 0.45, y = 3.75 - Math.sin(((k % 5) / 5) * Math.PI) * 0.22; pts.push(V(x, y, -0.95)); }
    for (let k = 0; k < pts.length - 1; k++){ const a = pts[k], b = pts[k + 1], w = wire.clone(); w.position.copy(a).add(b).multiplyScalar(0.5); w.scale.y = a.distanceTo(b); w.lookAt(b); w.rotateX(Math.PI / 2); gearRoot.add(w); }
    const bulbs = [];
    pts.forEach((p, k) => { if (!k) return; const m = new THREE.MeshStandardMaterial({ color:L([0xffe0a0, 0xffc0a0, 0xd8ffb0][k % 3]), emissive:new THREE.Color([0xffb040, 0xff8a50, 0xb0ff60][k % 3]), emissiveIntensity:0.8, roughness:0.3 });
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), m); bl.scale.y = 1.3; bl.position.copy(p).add(V(0, -0.07, 0.02)); gearRoot.add(bl); bulbs.push(m); });
    gearRoot.userData.bulbs = bulbs;
    const frame = new THREE.Group(); frame.position.set(3.35, 2.75, -1.04); gearRoot.add(frame);
    frame.add(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.66, 0.06), woodD));
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), M(0xf3ead2)); bg.position.z = 0.032; frame.add(bg);
    const bug = new THREE.Group(); bug.position.z = 0.04; frame.add(bug);
    const bm = M(0x2a1a10, { roughness:0.4, flatShading:false });
    const bb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bm); bb.scale.set(0.9, 1.4, 0.4); bug.add(bb);
    const bh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bm); bh.scale.set(1.2, 0.8, 0.4); bh.position.y = 0.16; bug.add(bh);
    [-1, 1].forEach(s => { const jw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.14, 5), bm); jw.position.set(s * 0.04, 0.25, 0); jw.rotation.z = -s * 0.35; bug.add(jw);
      for (let k = 0; k < 3; k++){ const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4), bm); lg.position.set(s * 0.12, 0.05 - k * 0.07, 0); lg.rotation.z = s * (1.1 + k * 0.25); bug.add(lg); } });
    const pinT = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 4), M(0xc0c0c0)); pinT.rotation.x = Math.PI / 2; pinT.position.set(0, 0.02, 0.05); frame.add(pinT);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.06), M(0xfbf6ea)); lab.position.set(0.2, -0.2, 0.034); frame.add(lab);
    const crate = new THREE.Group(); crate.position.set(3.05, -1.44, -0.45); crate.rotation.y = -0.2; gearRoot.add(crate);
    for (let k = 0; k < 3; k++){ [-1, 1].forEach(s => { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.13, 0.03), woodM); sl.position.set(0, 0.08 + k * 0.17, s * 0.27); crate.add(sl); const sw = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.54), woodM); sw.position.set(s * 0.385, 0.08 + k * 0.17, 0); crate.add(sw); }); }
    [-1, 1].forEach(s => [-1, 1].forEach(t => { const po = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.05), woodD); po.position.set(s * 0.37, 0.26, t * 0.25); crate.add(po); }));
    for (let k = 0; k < 4; k++){ const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.14, 10), new THREE.MeshStandardMaterial({ color:L(0xe8f0f0), transparent:true, opacity:0.6, roughness:0.2 })); cup.position.set(-0.22 + k * 0.15, 0.5 + (k % 2) * 0.03, 0); crate.add(cup); }
    aiSwap(crate, 'r_crate', { w:0.85, ry:-Math.PI / 2 });
  }
  // ── 展示區：檯燈右邊多一個矮櫃和一座大玻璃缸，飼育室養大的成蟲住在裡面走來走去；每天可以放一次果凍
  const SHX = 7.7, SHB = { x0:6.62, x1:8.78, z0:-0.78, z1:0.12 }, SHY = 0.24;
  const showRoot = new THREE.Group(); sc.add(showRoot);
  {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.6, 1.3), woodM); cab.position.set(SHX, -1.32, -0.4); showRoot.add(cab);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 1.45), woodD); top.position.set(SHX, 0.0, -0.38); showRoot.add(top);
    [-0.88, 0.88].forEach(dx => { const d = new THREE.Mesh(new THREE.BoxGeometry(1.66, 2.2, 0.04), M(0xb98552)); d.position.set(SHX + dx, -1.3, 0.27); showRoot.add(d);
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0x3c2a18)); k.position.set(SHX + dx - Math.sign(dx) * 0.7, -0.9, 0.31); showRoot.add(k); });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.18, 1.06), grainMat()); base.position.set(SHX, 0.14, -0.33); showRoot.add(base);
    const glass = new THREE.MeshStandardMaterial({ color:0xeef6f2, transparent:true, opacity:0.13, roughness:0.05, metalness:0, depthWrite:false, side:THREE.DoubleSide });
    [[0, 0.62, 0.21, 2.4, 1.15, 0], [0, 0.62, -0.87, 2.4, 1.15, 0], [-1.2, 0.62, -0.33, 1.08, 1.15, Math.PI / 2], [1.2, 0.62, -0.33, 1.08, 1.15, Math.PI / 2]]
      .forEach(([x, y, z, w, h, ry]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); p.position.set(SHX + x, y, z); p.rotation.y = ry; p.renderOrder = 3; showRoot.add(p); });
    const fm = M(0x2e2a22, { roughness:0.5, metalness:0.3 });
    [[-1.2, 0.21], [1.2, 0.21], [-1.2, -0.87], [1.2, -0.87]].forEach(([x, z]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.17, 0.04), fm); b.position.set(SHX + x, 0.62, z); showRoot.add(b); });
    [0.05, 1.2].forEach(y => { [0.21, -0.87].forEach(z => { const b = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.04, 0.04), fm); b.position.set(SHX, y, z); showRoot.add(b); });
      [-1.2, 1.2].forEach(x => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.12), fm); b.position.set(SHX + x, y, -0.33); showRoot.add(b); }); });
    const meshC = document.createElement('canvas'); meshC.width = meshC.height = 32; { const g = meshC.getContext('2d'); g.strokeStyle = 'rgba(40,36,30,.55)'; g.lineWidth = 2; for (let k = 0; k <= 32; k += 8){ g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 32); g.moveTo(0, k); g.lineTo(32, k); g.stroke(); } }
    const meshT = new THREE.CanvasTexture(meshC); meshT.wrapS = meshT.wrapT = THREE.RepeatWrapping; meshT.repeat.set(18, 8);
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.08), new THREE.MeshBasicMaterial({ map:meshT, transparent:true, depthWrite:false })); lid.rotation.x = -Math.PI / 2; lid.position.set(SHX, 1.21, -0.33); showRoot.add(lid);
    // 缸裡的佈置：倒木、落葉、苔蘚石頭
    propAt(showRoot, 'arenalog', 1.2, SHX + 0.3, SHY - 0.04, -0.62, 0.12, 0.3);
    propAt(showRoot, 'shrooms', 0.32, SHX - 0.62, SHY - 0.02, -0.08, 0.3);
    propAt(showRoot, 'leaves', 0.9, SHX - 0.6, SHY - 0.03, -0.6, 0.8);
    propAt(showRoot, 'rock1', 0.38, SHX - 0.95, SHY - 0.02, -0.12, 0.4);
    propAt(showRoot, 'fern', 0.55, SHX + 0.98, SHY - 0.02, -0.68, 0);
    // 展示缸的名牌
    const plC = document.createElement('canvas'); plC.width = 256; plC.height = 64;
    const plT = new THREE.CanvasTexture(plC); plT.encoding = THREE.sRGBEncoding;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), new THREE.MeshStandardMaterial({ map:plT, roughness:0.8 })); plate.position.set(SHX, -0.18, 0.31); showRoot.add(plate);
    showRoot.userData.plate = (n) => { const g = plC.getContext('2d'); g.fillStyle = '#e8d8b0'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#6e4a2c'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 58);
      g.fillStyle = '#3a2808'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((LANG_EN ? 'Display tank · ' : '成蟲展示缸 · ') + n + (LANG_EN ? '' : ' 隻'), 128, 33); plT.needsUpdate = true; };
    // 牆上一幅「飼育證書」：養出幾隻、最大的一隻
    const ceC = document.createElement('canvas'); ceC.width = 160; ceC.height = 200;
    const ceT = new THREE.CanvasTexture(ceC); ceT.encoding = THREE.sRGBEncoding;
    const cert = new THREE.Group(); cert.position.set(SHX - 2.25, 1.15, -1.05); showRoot.add(cert);
    cert.add(new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.06, 0.05), woodD));
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.94), new THREE.MeshStandardMaterial({ map:ceT, roughness:1 })); cp.position.z = 0.03; cert.add(cp);
    showRoot.userData.cert = () => { const g = ceC.getContext('2d'), R2 = save.breed.raised, best = R2.reduce((a, r) => (!a || r.mm > a.mm ? r : a), null), s = best && specByCode(best.code);
      g.fillStyle = '#fbf3dc'; g.fillRect(0, 0, 160, 200); g.strokeStyle = '#c9a24a'; g.lineWidth = 5; g.strokeRect(8, 8, 144, 184);
      g.fillStyle = '#6e4a2c'; g.textAlign = 'center'; g.font = 'bold 17px sans-serif'; g.fillText(LANG_EN ? 'BREEDER' : '飼育證書', 80, 40);
      g.font = '13px sans-serif'; g.fillStyle = '#3a2808'; g.fillText((LANG_EN ? 'Raised: ' : '養大 ') + R2.length + (LANG_EN ? '' : ' 隻'), 80, 78);
      g.fillText((LANG_EN ? 'Generations: ' : '最高代數 ') + (R2.reduce((a, r) => Math.max(a, r.gen || 1), 0) || 0), 80, 100);
      if (best){ g.fillText(LANG_EN ? 'Biggest' : '最大的一隻', 80, 128); g.font = 'bold 20px sans-serif'; g.fillStyle = '#b5651d'; g.fillText(best.mm.toFixed(1) + ' mm', 80, 154); g.font = '11px sans-serif'; g.fillStyle = '#6e5a3a'; g.fillText(s ? (LANG_EN ? '' : s.short || s.name) : '', 80, 174); }
      g.fillStyle = '#c0442a'; g.beginPath(); g.arc(130, 170, 12, 0, 7); g.fill(); ceT.needsUpdate = true; };
    // 地上一塊小地毯和一張木凳，櫃子旁邊不會空空的
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), M(0xb8a06a)); rug.rotation.x = -Math.PI / 2; rug.scale.set(1.6, 0.8, 1); rug.position.set(SHX - 0.2, -2.59, 1.6); showRoot.add(rug);
    const stool = new THREE.Group(); stool.position.set(SHX + 2.4, -2.6, 0.6); showRoot.add(stool);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), woodM); seat.position.y = 1.0; stool.add(seat);
    for (let k = 0; k < 3; k++){ const a = k * 2.094, l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.0, 6), woodD); l.position.set(Math.cos(a) * 0.28, 0.5, Math.sin(a) * 0.28); l.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); stool.add(l); }
    aiSwap(stool, 'r_stool', { h:true });
    propAt(stool, 'potplant', 0, 0, 1.05, 0, 0.4, 0.75);
  }
  function grainMat(){ return new THREE.MeshStandardMaterial({ map:grainTex('#5a3d24', false), roughness:1 }); }
  // 果凍杯：放下去之後甲蟲會慢慢走過去吃
  const jellyCup = new THREE.Group(); jellyCup.position.set(SHX - 0.15, SHY, -0.2); jellyCup.visible = false; showRoot.add(jellyCup);
  { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.07, 12), new THREE.MeshStandardMaterial({ color:L(0xf0f0e8), transparent:true, opacity:0.75, roughness:0.2 })); c.position.y = 0.035; jellyCup.add(c);
    const j = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.02, 12), new THREE.MeshStandardMaterial({ color:L(0xe0782a), roughness:0.25, emissive:L(0x401800), emissiveIntensity:0.4 })); j.position.y = 0.074; jellyCup.add(j); jellyCup.userData.top = j; }
  let showBugs = [], showKey = '', jellyT = 0;
  const showPick = () => {   // 最多住 5 隻：先放最大的，同一種不超過 2 隻
    const out = [], cnt = {};
    save.breed.raised.filter(r => !r.bad).sort((a, b) => b.mm - a.mm).forEach(r => { if (out.length < 5 && (cnt[r.code] || 0) < 2){ cnt[r.code] = (cnt[r.code] || 0) + 1; out.push(r); } });
    return out;
  };
  const sRnd = (a, b) => a + Math.random() * (b - a);
  function syncShow(){
    const list = showPick(), key = list.map(r => r.code + r.mm).join('|');
    showRoot.userData.plate(list.length); showRoot.userData.cert();
    if (key === showKey) return;
    showKey = key;
    showBugs.forEach(b => showRoot.remove(b.holder)); showBugs = [];
    list.forEach((r, n) => {
      const spec = specByCode(r.code); if (!spec || !spec.model) return;
      const holder = new THREE.Group(), bug = { r, holder, x:sRnd(SHB.x0 + 0.2, SHB.x1 - 0.2), z:sRnd(SHB.z0 + 0.15, SHB.z1 - 0.1), a:Math.random() * 6.28, tx:0, tz:0, wait:sRnd(0.5, 3), sp:sRnd(0.09, 0.14), half:0.2, model:null };
      bug.tx = bug.x; bug.tz = bug.z;
      holder.position.set(bug.x, SHY, bug.z); showRoot.add(holder); showBugs.push(bug);
      loadLite(spec.model).then(g => {
        if (!showBugs.includes(bug)) return;
        const d = g.userData.dims, alongX = d.x >= d.z, len = alongX ? d.x : d.z;
        g.rotation.y = alongX ? 0 : Math.PI / 2;
        const k = (0.3 + Math.min(1.5, r.mm / 100) * 0.42) / len; g.scale.setScalar(k); bug.half = len * k / 2;
        if (r.sh != null && SHINY_TINTS[r.sh]) g.traverse(o => { if (o.isMesh && o.material && o.material.color){ o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(SHINY_TINTS[r.sh][1]), 0.35); } });
        g.traverse(o => { if (o.isMesh){ o.frustumCulled = true; o.userData.bug = bug; } });
        if (!window.__noRig){ bug.rig = rigBeetle(g);   // 自動加骨架；順便確認頭朝前走（不是倒退走）
          if (bug.rig){ const f = bug.rig.fwd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); if (f.x < 0) g.rotation.y += Math.PI; } }
        applyGenes(g, genome(r), bug.rig);   // 基因：體色、光澤、體寬、大顎長度
        if (r.bad) warpBad(g);
        bug.model = g; holder.add(g);
      }).catch(() => {});
    });
  }
  function tickShow(dt){
    const vis = camLook.x > 3.2 || mode === 'show';
    showRoot.visible = vis;
    if (!vis) return;
    if (jellyT > 0){ jellyT -= dt; jellyCup.userData.top.scale.y = Math.max(0.15, jellyT / 90); if (jellyT <= 0) jellyCup.visible = false; }
    showBugs.forEach((b, n) => {
      if (!b.model) return;
      const jx = jellyCup.position.x, jz = jellyCup.position.z;
      if (jellyT > 0 && !b.fed){ const an = n * 1.3; b.tx = jx + Math.cos(an) * (b.half + 0.08); b.tz = jz + Math.sin(an) * (b.half + 0.08) * 0.7; b.wait = 0; b.goJelly = true; }
      const dx = b.tx - b.x, dz = b.tz - b.z, dist = Math.hypot(dx, dz);
      if (dist > 0.03){
        const want = Math.atan2(-dz, dx); let da = ((want - b.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const turn = Math.max(-dt * 1.6, Math.min(dt * 1.6, da)); b.a += turn;
        if (Math.abs(da) < 0.9){ const s = b.sp * dt * (reduce ? 0.5 : 1); b.x += Math.cos(b.a) * s; b.z -= Math.sin(b.a) * s; }
        if (b.rig){ const fw = Math.abs(da) < 0.9 ? b.sp / Math.max(0.05, b.half * 2) * (reduce ? 0.5 : 1) : 0; b.rig.drive(dt, T, { v:fw * b.rig.bodyLen, w:turn / Math.max(dt, 1e-3) }); b.model.position.y = Math.abs(Math.sin(b.rig.ph * Math.PI * 2)) * 0.002; b.model.rotation.z = b.rig.roll; }
        else { b.model.position.y = Math.abs(Math.sin(T * 9 + n)) * 0.006; b.model.rotation.z = Math.sin(T * 9 + n) * 0.02; }
      } else {
        b.model.position.y = 0; b.model.rotation.z = 0; if (b.rig) b.rig.drive(dt, T, { idle:true, antYaw:0.2 });
        if (b.goJelly && jellyT > 0){ b.fed = true; b.eat = 6; }
        if (b.eat > 0){ b.eat -= dt; b.model.rotation.z = -0.06 - Math.abs(Math.sin(T * 5 + n)) * 0.05; const want = Math.atan2(-(jz - b.z), jx - b.x); b.a += (((want - b.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 3); }
        else if ((b.wait -= dt) <= 0){ b.goJelly = false; b.tx = sRnd(SHB.x0 + b.half, SHB.x1 - b.half); b.tz = sRnd(SHB.z0 + b.half * 0.6, SHB.z1 - b.half * 0.6); b.wait = sRnd(2, 7); }
      }
      // 不要互相穿過去：靠太近就往旁邊推一點
      showBugs.forEach(o => { if (o === b || !o.model) return; const ex = b.x - o.x, ez = b.z - o.z, d2 = Math.hypot(ex, ez), mn = (b.half + o.half) * 0.8; if (d2 > 1e-4 && d2 < mn){ b.x += ex / d2 * (mn - d2) * 0.5; b.z += ez / d2 * (mn - d2) * 0.5; } });
      b.x = Math.max(SHB.x0 + b.half * 0.7, Math.min(SHB.x1 - b.half * 0.7, b.x)); b.z = Math.max(SHB.z0 + b.half * 0.5, Math.min(SHB.z1 - b.half * 0.5, b.z));
      b.holder.position.set(b.x, SHY, b.z); b.holder.rotation.y = b.a;
    });
  }
  function showHit(e){
    hitJar(e);
    const h = ray.intersectObjects(showBugs.filter(b => b.model).map(b => b.model), true)[0];
    return h ? h.object.userData.bug : null;
  }
  function showMode(){
    if (busy) return;
    mode = 'show'; gearSel = ''; setGoal(); syncShow();
    breedModal.classList.remove('on'); breedModal.setAttribute('aria-hidden', 'true'); fitKey = '';
    $('brBack').hidden = false;
    const n = showBugs.length;
    tip(n ? '這 ' + n + ' 隻是你親手養大的。點一隻看牠的紀錄' + (save.showFed !== dayStr(0) ? ' · 今天還沒放果凍' : '') : '養大的成蟲會住進這座展示缸。先在層架上養出第一隻吧');
    renderTools();
  }
  function feedShow(){
    if (!showBugs.length){ sfx.wrong(); tip('缸裡還沒有甲蟲'); return; }
    if (save.showFed === dayStr(0)){ tip('今天已經餵過了，果凍吃不完會發酸。明天再來'); return; }
    save.showFed = dayStr(0); jellyT = 90; jellyCup.visible = true; jellyCup.userData.top.scale.y = 1; showBugs.forEach(b => { b.fed = false; b.eat = 0; });
    addSpores(10 + showBugs.length * 4); persist(); sfx.up(); buzz(10);
    tip('放了一顆果凍，牠們聞到味道慢慢爬過去 · +' + (10 + showBugs.length * 4) + ' 孢子');
    renderTools();
  }
  // ── 小小的生活感：白天窗邊光束裡飄著灰塵，晚上有兩隻小蛾繞著檯燈飛
  const MOTE_N = 26, moteGeo = new THREE.BufferGeometry(), moteP = new Float32Array(MOTE_N * 3);
  for (let k = 0; k < MOTE_N; k++){ moteP[k * 3] = sRnd(-3.9, -2.1); moteP[k * 3 + 1] = sRnd(0.1, 2.8); moteP[k * 3 + 2] = sRnd(-0.7, 0.3); }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(moteP, 3));
  const moteMat = new THREE.PointsMaterial({ color:0xfff4d0, size:0.03, transparent:true, opacity:0, depthWrite:false, toneMapped:false });
  const motes = new THREE.Points(moteGeo, moteMat); motes.renderOrder = 5; sc.add(motes);
  const mothWing = new THREE.MeshStandardMaterial({ color:L(0xd8ccb0), roughness:1, side:THREE.DoubleSide, emissive:L(0x403020), emissiveIntensity:0.5 });
  const moths = [0, 1].map(n => { const g = new THREE.Group(), wg = new THREE.PlaneGeometry(0.1, 0.075); wg.translate(0.05, 0, 0);
    const wl = new THREE.Mesh(wg, mothWing), wr = new THREE.Mesh(wg, mothWing); wr.rotation.y = Math.PI; g.add(wl, wr);
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), M(0x6a5a40)); bd.scale.set(1, 1, 2.4); g.add(bd); g.userData = { wl, wr, ph:n * 3.1 }; sc.add(g); return g; });
  function tickAmb(dt){
    const day = lastDay, mo = !reduce && day > 0.15 && camLook.x < 3;
    motes.visible = mo; moteMat.opacity = 0.75 * day;
    if (mo){ for (let k = 0; k < MOTE_N; k++){ const i = k * 3; moteP[i] += Math.sin(T * 0.3 + k) * dt * 0.04; moteP[i + 1] += dt * (0.02 + (k % 5) * 0.006); if (moteP[i + 1] > 2.9){ moteP[i + 1] = 0.1; moteP[i] = sRnd(-3.9, -2.1); } } moteGeo.attributes.position.needsUpdate = true; }
    moths.forEach(m => { m.visible = day < 0.3 && !reduce; if (!m.visible) return; const u = m.userData, t = T * 1.3 + u.ph;
      m.position.set(3.97 + Math.cos(t) * 0.32 + Math.sin(t * 2.7) * 0.05, 1.82 + Math.sin(t * 1.7) * 0.14, -0.27 + Math.sin(t) * 0.26);
      m.rotation.y = -t; const f = Math.sin(T * 38 + u.ph) * 0.9; u.wl.rotation.y = f; u.wr.rotation.y = Math.PI - f; });
  }
  function setGoal(){
    if (!on){ goalPos.copy(DOOR_P); goalLook.copy(DOOR_L); return; }
    if (mode === 'shelf'){
      if (cam.aspect < 0.8){
        // 三個瓶子（x -2.61 ～ 1.21）左右各留一點邊，全部放進畫面
        const z = Math.max(7.4, 2.2 / (Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect));
        goalPos.set(shelfX, 1.7 + (z - 7.4) * 0.09, z); goalLook.set(shelfX, 0.62, 0);
      } else { goalPos.set(-0.55, 1.75, 7.4); goalLook.set(-0.55, 0.8, 0); }
    }
    else if (mode === 'show'){ goalPos.set(SHX, 1.75, 5.0); goalLook.set(SHX, 0.62, -0.3); }
    else if (busy === 'weigh' && weigh && !weigh.back){ goalPos.set(SCX - 0.2, 1.5, 3.4); goalLook.set(SCX - 0.1, 0.35, 0); }
    else if (mode === 'gear' && G[gearSel]){ const p = G[gearSel].look; goalPos.set(p.x + 0.3, p.y + 0.45, p.z + 3.6); goalLook.copy(p); }
    else if (busy === 'lens'){ const x = JX[idx]; goalPos.set(x + 0.15, 0.7, 2.6); goalLook.set(x, 0.42, 0); }
    else {
      const x = JX[idx]; goalPos.set(x + 0.2, 1.55, 4.3); goalLook.set(x, 0.68, 0);
      // 手機打開筆記時看得到的高度很矮（iPhone SE 不到 200px）：鏡頭往後退，讓瓶子（含蓋子和標籤）不超出可見範圍、上下留一點空
      if (boxVisH > 0){
        const Hh = canvas.clientHeight || 1, need = (H + 0.45) * Hh / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * 0.92 * boxVisH);
        const d = goalPos.distanceTo(goalLook); if (need > d){ goalPos.sub(goalLook).multiplyScalar(need / d).add(goalLook); goalPos.x = x + 0.2; }   // 只往後退，左右不跟著偏
      }
    }
  }
  let boxVisH = 0;   // 手機筆記打開時，瓶子可以用的畫面高度（px）；0 表示不用限制
  function tip(t){ tipEl.textContent = t || ''; tipEl.classList.toggle('on', !!t); }
  function gainPop(txt, n){
    const d = document.createElement('span'); d.className = 'br-gain'; d.textContent = txt; d.setAttribute('aria-hidden', 'true');
    chipV.set(JX[n], H + 0.25, 0).project(cam);
    d.style.left = ((chipV.x + 1) / 2 * canvas.clientWidth).toFixed(1) + 'px'; d.style.top = ((1 - chipV.y) / 2 * canvas.clientHeight).toFixed(1) + 'px';
    el.appendChild(d); setTimeout(() => d.remove(), 1700);
  }
  const stageScale = id => id === 'l1' ? 0.5 : id === 'l2' ? 0.75 : 1;
  // 幼蟲大小：先看是哪一類（兜蟲幼蟲胖、天牛幼蟲細），再看這個種類成蟲能長多大（巨顎叉角、傑森暴龍的幼蟲就比較大隻）
  function grubScale(b){
    const info = breedInfo(specByCode(b.code)), g = info.group;
    const kind = g === 'rhino' ? 1.15 : g === 'longhorn' ? 0.8 : 1;
    const big = info.max ? Math.max(0.86, Math.min(1.22, 1 + (info.max - 100) / 260)) : 1;
    return kind * big;
  }
  // 預估羽化後的體長：和 breedSize 一樣的算法，只是不加隨機
  function predictMm(b){
    const info = breedInfo(specByCode(b.code)), base = breedBase(info);
    const care = Math.max(0, ((b.n ? b.nutr / b.n : 0.5) - 0.3) / 0.7);
    const bonus = Math.max(0, Math.min(1, Math.pow(care, 1.1) + EGG_GRADES[b.grade || 'n'].bonus));
    return Math.min(info.max, base + (info.max - base) * bonus);
  }
  // 預估體長文字：已經知道公母就只說那一邊，不知道就兩個都列
  function predTxt(b){
    const info = breedInfo(specByCode(b.code)), m = predictMm(b), f = toFemMm(info, m);
    return b.sex === 'f' ? '♀ 約 ' + Math.round(f) + ' mm' : b.sex === 'm' ? '♂ 約 ' + Math.round(m) + ' mm' : '♂ 約 ' + Math.round(m) + ' mm／♀ 約 ' + Math.round(f) + ' mm';
  }
  // 幼蟲體重：三齡長得最多，牠將來的體型越大越重（鍬形蟲比較輕、兜蟲最重）
  function grubWeight(b){
    const info = breedInfo(specByCode(b.code)), k = info.group === 'rhino' ? 0.0046 : info.group === 'longhorn' ? 0.002 : 0.0026;
    const full = k * Math.pow(predictMm(b), 2), st = STAGES[b.si].id, p = b.prog;
    const f = st === 'l1' ? 0.03 + 0.07 * p : st === 'l2' ? 0.1 + 0.22 * p : 0.32 + 0.68 * p;
    return Math.max(0.2, full * f);
  }
  const chips = JX.map((x, n) => { const d = document.createElement('button'); d.type = 'button'; d.className = 'br-chip'; d.addEventListener('click', () => { if (busy) return; if (locked(n)){ askJar(n); return; } sfx.tap(); focus(n); }); el.appendChild(d); return d; });
  // 手機直式畫面：層架下面空出來的地方放每一瓶的狀態卡，點一下就推近那一瓶
  const strip = document.createElement('div'); strip.className = 'br-strip'; el.appendChild(strip);
  let stripKey = '';
  function renderStrip(){
    const show = on && mode === 'shelf' && !busy && canvas.clientWidth / canvas.clientHeight < 0.8;
    strip.classList.toggle('on', show);
    if (!show) return;
    const NEED = { out:'出土了！', pest:'有蟎或霉', food:'木屑快吃完', temp:'溫度不對' };
    const cards = save.breed.boxes.map((b, n) => {
      if (!b) return { n, cls:'empty' + (save.breed.eggs.length || freeAdopt() ? ' can' : ''), t:'飼育瓶 ' + (n + 1), s:save.breed.eggs.length || freeAdopt() ? '可以放卵' : '空瓶', p:0, need:'' };
      const st = STAGES[b.si], spec = specByCode(b.code), need = boxNeed(b);
      // 狀態小圖示：溫度、濕度（噴霧）、食物，綠色是剛好、紅色要處理、灰色是普通
      const ic = st.id === 'out' ? '' : '<span class="bs-ic"><i class="' + (need === 'temp' ? 'bad' : 'ok') + '" title="溫度">溫</i><i class="' + (b.mist && b.mist > Date.now() ? 'ok' : '') + '" title="濕度（噴霧後 20 分鐘）">濕</i><i class="' + (need === 'food' ? 'bad' : 'ok') + '" title="木屑">食</i></span>';
      return { n, cls:need ? 'need' : '', t:spec ? (spec.short || spec.name) : '飼育瓶 ' + (n + 1), s:st.short, p:st.id === 'out' ? 1 : Math.min(1, (b.si + (b.prog || 0)) / (STAGES.length - 1)), need:NEED[need] || '', ic };
    });
    const key = JSON.stringify(cards.map(c => [c.cls, c.t, c.s, Math.round(c.p * 40), c.need, c.ic]));
    if (key === stripKey) return;
    stripKey = key;
    strip.innerHTML = cards.map(c => '<button type="button" class="bs-card ' + c.cls + '" data-n="' + c.n + '"><b>' + esc(c.t) + '</b><small>' + esc(c.s) + (c.ic || '') + '</small>'
      + '<i class="bs-bar"><i style="width:' + (c.p * 100).toFixed(0) + '%"></i></i><em>' + esc(c.need || (c.cls.startsWith('empty') ? '點一下開始' : '長得很好')) + '</em></button>').join('');
  }
  strip.addEventListener('click', e => { const c = e.target.closest('.bs-card'); if (!c || busy) return; sfx.tap(); focus(+c.dataset.n); });
  const hints = [['點我加溫', -0.8, 0.56], ['點我降溫', 0.8, 0.6]].map(([t, dx, y]) => { const d = document.createElement('span'); d.className = 'br-hint'; d.textContent = t; d.dataset.dx = dx; d.dataset.y = y; el.appendChild(d); return d; });
  const tutEl = document.createElement('div'); tutEl.className = 'br-tut'; tutEl.innerHTML = '<span></span><button type="button">略過</button>'; el.appendChild(tutEl);
  tutEl.querySelector('button').addEventListener('click', e => { e.stopPropagation(); save.roomTut = 9; persist(); sfx.tap(); });
  const TUT = ['點這個瓶子，鏡頭會推近', '牠吃掉的木屑會塌下去。按「換木屑」補滿', '按「秤體重」，看牠現在多重'];
  let tutTarget = null, tutKey = '';
  function tutSync(){
    const s = save.roomTut || 0, n = save.breed.boxes.findIndex(b => b && STAGES[b.si].eats);
    let tg = null;
    if (on && !busy && s < 3 && n >= 0){
      if (s === 0 && mode === 'shelf') tg = chips[n];
      else if (s === 1 && mode === 'focus' && !isOpen()) tg = toolsEl.querySelector('[data-rt=refill]');
      else if (s === 2 && mode === 'focus' && !isOpen()) tg = toolsEl.querySelector('[data-rt=weigh]');
    }
    if (tg !== tutTarget){ if (tutTarget) tutTarget.classList.remove('tut-ring'); tutTarget = tg; if (tg) tg.classList.add('tut-ring'); }
    tutEl.classList.toggle('on', !!tg);
    if (!tg) return;
    const k = s + '|' + mode;
    if (k !== tutKey){ tutKey = k; tutEl.firstChild.innerHTML = '<small>第一次飼育 ' + (s + 1) + ' / 3</small>' + TUT[s]; }
    const rc = tg.getBoundingClientRect(), hw = Math.min(150, innerWidth * 0.43);
    tutEl.style.left = Math.max(hw + 6, Math.min(innerWidth - hw - 6, rc.left + rc.width / 2)).toFixed(1) + 'px';
    tutEl.style.top = (rc.top - (s === 0 ? 14 : 12)).toFixed(1) + 'px';
  }
  function tutNext(from){
    if ((save.roomTut || 0) !== from) return;
    save.roomTut = from + 1; persist();
    if (save.roomTut === 3) toast('教學完成！更多細節在照顧面板（工具列的筆記本）', 2800);
  }
  const chipV = new THREE.Vector3();
  function placeChips(){
    tutSync();
    // 溫度跑出範圍時才出現對應的那一個（太冷「點我加溫」、太熱「點我降溫」），在範圍內就不打擾
    const hb = save.breed.boxes[idx], hg = hb && BREED_GROUPS[breedInfo(specByCode(hb.code)).group];
    const hdir = hb && STAGES[hb.si].id !== 'out' ? (hb.temp < hg.temp[0] ? -1 : hb.temp > hg.temp[1] ? 1 : 0) : 0;
    const hs0 = on && mode === 'focus' && typeof climate !== 'undefined' && climate.visible && !busy;
    hints.forEach(d => {
      const hs = hs0 && hdir !== 0 && Math.sign(+d.dataset.dx) === hdir;
      d.classList.toggle('on', hs);
      if (!hs) return;
      chipV.set(climate.position.x + +d.dataset.dx, +d.dataset.y, 0.15).project(cam);
      d.style.left = ((chipV.x + 1) / 2 * canvas.clientWidth).toFixed(1) + 'px'; d.style.top = ((1 - chipV.y) / 2 * canvas.clientHeight).toFixed(1) + 'px';
    });
    const W = canvas.clientWidth, Hh = canvas.clientHeight, placed = [];
    // 名牌不能壓到上方按鈕列、提示條、右邊的展示缸分頁：重疊就先藏起來
    const cvR = canvas.getBoundingClientRect(), blocks = [];
    const addB = e => { if (e && !e.hidden && e.offsetParent !== null){ const r = e.getBoundingClientRect(); if (r.width && r.height) blocks.push(r); } };
    [...el.querySelectorAll('.br-top > *')].forEach(addB); if (tipEl.textContent.trim() && getComputedStyle(tipEl).opacity > 0.05) addB(tipEl); addB(sideTab);
    const hitsBlock = (c, x, y, big) => { const w = c.offsetWidth, h = c.offsetHeight, L = cvR.left + x - w / 2, T = cvR.top + (big ? y : y - h); return blocks.some(r => L < r.right && L + w > r.left && T < r.bottom && T + h > r.top); };
    // 先決定每個名牌最後要不要顯示，最後才一次設定 class：
    // 以前是先加 on 再拿掉，量尺寸時會強制重算樣式，淡出動畫每幀重來，結果被判定該藏的名牌一直藏不起來
    const want = chips.map(() => false);
    // 側邊面板打開時（寬螢幕），面板蓋住的那一段不放名牌
    const visR = isOpen() && W > 820 ? W - 420 : W;
    chips.forEach((c, n) => {
      const big = on && mode === 'focus' && n === idx && !busy && !isOpen(), show = on && !busy && !locked(n) && (mode === 'shelf' || big);
      c.classList.toggle('big', big);
      if (!show) return;
      if (big) chipV.set(JX[n], 0.02, R + 0.42).project(cam);
      else chipV.set(JX[n], H + 0.32, 0).project(cam);
      const hw = c.offsetWidth / 2 + 6, raw = (chipV.x + 1) / 2 * W, x = Math.max(hw, Math.min(visR - hw, raw));
      if (!big && (raw < 0 || raw > visR)) return;   // 瓶子已經在畫面外：名牌不要硬擠進來壓到別人
      const y = (1 - chipV.y) / 2 * Hh;
      if (hitsBlock(c, x, y, big)) return;
      c.style.left = x.toFixed(1) + 'px'; c.style.top = y.toFixed(1) + 'px';
      want[n] = true;
      if (!big) placed.push({ n, x, hw, off:Math.abs(raw - x) });
    });
    // 瓶子在畫面邊緣時名牌會被推進來，或鏡頭拉遠時瓶子靠很近，可能壓到隔壁的名牌：重疊時藏起比較出畫面的那一個
    placed.sort((a, b) => a.x - b.x);
    for (let k = 1; k < placed.length; k++){
      const a = placed[k - 1], b = placed[k];
      if (b.x - a.x < a.hw + b.hw - 10){ const lose = b.off >= a.off ? b : a; want[lose.n] = false; if (lose === a) placed[k - 1] = b; placed.splice(k, 1); k--; }
    }
    chips.forEach((c, n) => { if (c.classList.contains('on') !== want[n]) c.classList.toggle('on', want[n]); });
  }
  function drawTag(j, b){
    let l1, l2, warn = false;
    if (!b){ l1 = '飼育瓶 ' + (j.n + 1); l2 = locked(j.n) ? '未解鎖' : save.breed.eggs.length ? '可以放卵' : '等卵中'; }
    let fresh = false;
    if (b){ const s = specByCode(b.code), nd = boxNeed(b); l1 = s ? (s.short || s.name) : b.code; l2 = (b.gen > 1 ? 'F' + b.gen + ' · ' : '') + STAGES[b.si].short + (b.sex && b.si >= 5 ? (b.sex === 'f' ? '♀' : '♂') : '') + ' · ' + b.temp.toFixed(1) + '°C'; warn = !!nd && nd !== 'egg'; fresh = b.seen != null && b.si > b.seen; }
    // 8. 剛化蛹：提醒玩家這段時間別去翻動
    if (b && b.pw){ b.pw = 0; persist(); toast('🐛 ' + l1 + ' 化蛹了（' + (b.sex === 'f' ? '♀' : '♂') + '）！蛹期最怕被打擾，這段時間盡量別翻動飼育瓶', 4200); }
    const key = [l1, l2, warn, fresh].join('|');
    if (key === j.tg.s) return;
    j.tg.s = key;
    chips[j.n].innerHTML = '<b>' + esc(l2) + '</b>' + (warn ? '<em>!</em>' : '') + (fresh ? '<i>新變化</i>' : '');
    chips[j.n].setAttribute('aria-label', l1 + '，' + l2);
    chips[j.n].style.setProperty('--lc', LIDS[j.n]);
    const g = j.tg.c.getContext('2d'), W = 512, Hh = 160;
    g.fillStyle = '#f1e2c2'; g.fillRect(0, 0, W, Hh);
    g.fillStyle = LIDS[j.n]; g.fillRect(0, 0, W, 14); g.fillRect(0, Hh - 14, W, 14);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#24140a';
    const nm = l1.length > 6 ? l1.slice(0, 6) + '…' : l1;
    g.font = '900 ' + (nm.length > 4 ? 66 : 78) + 'px Huninn, "M PLUS Rounded 1c", sans-serif'; g.fillText(nm, W / 2, 66);
    g.font = '700 36px Huninn, "M PLUS Rounded 1c", sans-serif'; g.fillStyle = '#5a3818'; g.fillText(l2, W / 2, 124);
    if (warn){ g.fillStyle = '#c0442a'; g.beginPath(); g.arc(W - 40, 44, 22, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '900 32px sans-serif'; g.fillText('!', W - 40, 46); }
    g.textBaseline = 'alphabetic';
    j.tg.t.needsUpdate = true;
  }
  function drawScale(w){
    const key = w == null ? '--' : w.toFixed(1);
    if (key === scr.s) return;
    scr.s = key;
    const g = scr.c.getContext('2d');
    g.fillStyle = '#1e2a1c'; g.fillRect(0, 0, 192, 64);
    g.fillStyle = '#9be15d'; g.font = '700 40px monospace'; g.textAlign = 'right'; g.fillText(key, 150, 46);
    g.font = '24px monospace'; g.fillText('g', 182, 46);
    scr.t.needsUpdate = true;
  }
  drawScale(null);

  // ── 每個瓶子依照存檔裡的狀態更新：木屑種類、髒的程度、幼蟲在哪、蛹室
  const tmpL = new THREE.Vector3(), tmpJ = new THREE.Vector3(), DIRT = new THREE.Color(0x4a3a2a);
  function syncJar(j, dt){
    const b = save.breed.boxes[j.n], st = b ? STAGES[b.si].id : '', amt = b ? (STAGES[b.si].eats ? b.food.amt : 100) : 100;
    const here = j.n === idx && !!busy, mine = here && (busy === 'scoop' || busy === 'pour'), food = mine && busy === 'pour' ? pourType : b ? b.food.type : 'wood';
    const dirtF = b && !mine && STAGES[b.si].eats ? 1 - b.food.amt / 100 : 0;
    if (!mine) j.levelGoal = b ? FULL - dirtF * 0.14 : EMPTY;   // 沒養東西的瓶子只鋪一層薄墊材；吃掉的部分會塌下去
    j.level += (j.levelGoal - j.level) * Math.min(1, dt * 6);
    j.mat.scale.y = Math.max(0.02, j.level); j.mat.position.y = j.mat.scale.y / 2 + 0.03;
    j.mat.material[1] = j.mat.material[2] = matMats[food];
    j.top.material.map = topMats[food].map; j.top.material.color.setRGB(1, 1, 1).lerp(DIRT, dirtF * 0.75); j.top.position.y = 0.03 + j.mat.scale.y + 0.001;
    soilAI(j, food, dirtF);
    const pk = j.n + ':' + (b ? b.code : '');
    if (j.pathKey !== pk){ let s = j.n * 131 + 7; for (const ch of (b ? b.code : '')) s = s * 31 + ch.charCodeAt(0); j.pathKey = pk; j.path = makePath(s); j.chamI = j.path.reduce((m, p, k, a) => p.v < a[m].v ? k : m, Math.floor(j.path.length * 0.4));
      // 蛹室要整個放得進瓶子：把蛹室那一點和旁邊幾點往上抬，通道平順地接過去
      for (let k = Math.max(0, j.chamI - 4); k <= Math.min(j.path.length - 1, j.chamI + 4); k++) { j.path[k].v = Math.max(j.path[k].v, 0.38 - Math.abs(k - j.chamI) * 0.035); j.path[k].u = 0.5 + (j.path[k].u - 0.5) * Math.min(1, 0.3 + Math.abs(k - j.chamI) * 0.17); }   // 蛹室拉到正面中間，不會卡在瓶子轉角
    }
    drawJar(j, food, b, st, !!b && !mine);
    j.frass.count = b && STAGES[b.si].eats && !mine ? Math.round((1 - amt / 100) * 40) : 0;
    // 蓋子往後掀起來靠著牆，不會擋到隔壁瓶
    const away = (here && busy === 'lift') || j.emerge > 0.25, lk = Math.min(1, dt * 6);
    if (away) tmpL.set(0, 0.075, -0.72); else if (here) tmpL.set(0, H + 0.48, -0.5); else tmpL.set(0, H + 0.06, 0);
    j.lid.position.lerp(tmpL, lk); j.lid.rotation.x += ((here && !away ? -1.15 : 0) - j.lid.rotation.x) * lk;
    drawTag(j, b);
    // ── 3. 長大的瞬間：看著這瓶時剛好升階，就播動畫；不在場的話名牌會標「新變化」
    if (b && b.seen == null) b.seen = b.si;
    if (b && b.si > b.seen && on && mode === 'focus' && j.n === idx && !busy) celebrate(j, b);
    stepFx(j, dt, b);
    const peek = performance.now() < breedPeek, P = j.path, end = P[j.chamI], lv = j.level, gx = j.g.position.x;
    const onWall = (p, r) => { const th = Math.PI + p.u * Math.PI * 2, f = SQF(th); return new THREE.Vector3(Math.sin(th) * r * f, 0.03 + p.v * lv, Math.cos(th) * r * f); };
    j.wander += dt * 0.1;
    j.tunnel.visible = false;
    j.skin.visible = !!b && !mine && ['l2', 'l3', 'pre'].includes(st) && lv > 0.5;   // 蛻下來的舊皮留在通道裡
    if (j.skin.visible){ const q = P[5]; j.skin.position.copy(onWall(q, R - 0.034)).add(tmpJ.set(gx, 0, 0)); j.skin.rotation.set(0, faceA(Math.PI + q.u * Math.PI * 2), 0.9); }
    // 蟎：瓶壁上爬來爬去的小白點；霉：木屑表面一塊塊白綠色的絨毛
    const pa = b && b.pest ? [0, 0.45, 0.72, 1][pestLv(b)] * (busy === 'clean' && j.n === idx ? 1 - cleanN / CLEANS : 1) : 0;
    j.mites.visible = !!b && b.pest === 'mite' && pa > 0;
    if (j.mites.visible){
      const n = Math.round(MITES * pa), p = j.mites.geometry.attributes.position, bp = j.miteBase;
      for (let k = 0; k < n; k++){ const a = bp[k * 2] + Math.sin(T * 0.7 + k) * 0.05, y = bp[k * 2 + 1] + Math.cos(T * 0.9 + k * 1.7) * 0.03; p.setXYZ(k, Math.sin(a) * (R - 0.008) * SQF(a), y, Math.cos(a) * (R - 0.008) * SQF(a)); }
      p.needsUpdate = true; j.mites.geometry.setDrawRange(0, n);
    }
    j.mold.visible = !!b && b.pest === 'mold' && pa > 0;
    if (j.mold.visible){ j.mold.position.y = j.top.position.y; j.mold.children.forEach((m, k) => m.visible = k < Math.ceil(j.mold.children.length * pa)); }
    j.egg.visible = st === 'egg' && !mine;
    j.egg.position.copy(onWall(P[0], R - 0.06));
    j.egg.rotation.y = faceA(Math.PI + P[0].u * Math.PI * 2);
    if (j.egg.visible){ const pr = Math.min(1, Math.max(0, b.prog || 0)), eu = j.egg.userData; eu.body.scale.set(1 + pr * 0.22, 1.25 - pr * 0.1, 0.95 + pr * 0.18); eu.emb.visible = pr > 0.6; eu.body.material.color.copy(L(pr > 0.6 ? 0xf2e8cc : 0xfbf4e2)); }   // 卵吸水慢慢變圓、變大
    if (j.egg.visible && j.poke > 0){ j.poke -= dt; j.egg.rotation.z = Math.sin(T * 24) * 0.35 * Math.min(1, j.poke); } else j.egg.rotation.z = 0;
    j.pupa.visible = st === 'adult' && peek && j.n === idx;
    // 蛹期：隔著瓶壁看得到蛹室裡的蛹，偶爾扭一下腹部（點瓶子時扭得更用力，真的蛹被碰到就會這樣）
    const p3 = j.pupa3;
    p3.visible = st === 'pupa' && !mine && lv > 0.4;
    if (p3.visible){
      const kind = breedInfo(specByCode(b.code)).group, u = p3.userData;
      if (u.kind !== kind){ u.kind = kind; u.horn.visible = kind === 'rhino'; u.jaws.visible = kind === 'stag'; u.ant.visible = kind === 'longhorn'; pupaAI(p3, kind); }
      const s = 1.3 * Math.min(1.15, Math.max(0.85, grubScale(b)));
      p3.scale.set(s, s, s * 0.8);
      p3.position.copy(onWall({ u:end.u, v:end.v - 0.06 / lv }, R - 0.08)); p3.rotation.set(0, faceA(Math.PI + end.u * Math.PI * 2), Math.PI / 2);
      const poke = j.poke > 0 ? Math.min(1, j.poke) : 0;
      if (poke) j.poke -= dt;
      const burst = reduce ? 0 : Math.pow(Math.max(0, Math.sin(T * 0.8 + j.n * 2.1)), 12);
      u.abd.rotation.x = (burst * 0.18 + poke * 0.35) * Math.sin(T * 13);
      if (u.ai){ u.ai.rotation.x = (burst * 0.06 + poke * 0.12) * Math.sin(T * 13); u.ai.rotation.z = poke * 0.08 * Math.sin(T * 9); }
      u.abd.rotation.z = poke * 0.12 * Math.sin(T * 9);
    }
    j.pupa.material = frassMat;
    j.pupa.position.copy(onWall(end, R - 0.065)); j.pupa.rotation.set(0, faceA(Math.PI + end.u * Math.PI * 2), Math.PI / 2);
    const gr = j.grub;
    if (weigh && weigh.j === j) return;   // 秤重的時候由 tickWeigh 控制
    if (!(['l1', 'l2', 'l3'].includes(st) || (st === 'pre' && peek))){ gr.visible = false; }
    else if (!mine){
      gr.visible = busy !== 'lift' || j.n !== idx;
      const s = stageScale(st) * grubScale(b);
      gr.scale.set(s, s, s * 0.7);
      let curlK = 0;
      if (j.poke > 0){ j.poke -= dt; const q = Math.min(1, j.poke); curlK = 0.22 * q; j.gw = Math.max(j.gw || 0, 0.8); }
      if (st === 'pre'){
        const p0 = end, p1 = end, p2 = P[Math.max(0, j.chamI - 1)];
        gr.position.copy(onWall(p0, R - 0.032)).add(tmpJ.set(gx, 0, 0));
        const headA = Math.atan2((p1.v - p2.v) * lv, (p1.u - p2.u) * Math.PI * 2 * R);
        gr.rotation.set(0, faceA(Math.PI + p0.u * Math.PI * 2), headA + 1.57);
        wriggle(gr, T + j.n * 1.7, 0.2, curlK);
      } else digGrub(j, gr, P, Math.max(2, Math.round(P.length * fracOf(b, st))), s, lv, gx, T, dt, curlK);
      grubLook(gr, breedInfo(specByCode(b.code)).group, st);
    } else {
      // 換木屑時先把幼蟲放在瓶子旁邊
      gr.visible = true;
      gr.position.set(j.g.position.x + 0.72, 0.06, 0.3); gr.rotation.set(-1.4, 0, Math.sin(T * 1.5) * 0.06); wriggle(gr, T, 1, 0.08 * Math.sin(T * 1.1));
    }
    // 出土的成蟲：把真的標本模型放在木屑上
    if (st === 'out'){
      if (j.modelCode !== b.code){
        j.modelCode = b.code;
        if (j.model){ j.g.remove(j.model); j.model = null; }
        const i = specimens.findIndex(s => s.code === b.code), want = b.code;
        (i >= 0 && specimens[i].model ? loadLite(specimens[i].model) : Promise.reject()).then(m0 => ({ group:m0 })).then(entry => {   // 另外載一份輕量版（首頁那份加了骨架，不能直接複製）
          if (j.modelCode !== want || !entry || !entry.group) return;
          const m = entry.group, size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
          m.position.set(0, 0, 0); m.rotation.set(0, 0, 0);
          m.scale.multiplyScalar(0.7 / Math.max(size.x, size.z, 0.001));
          const box2 = new THREE.Box3().setFromObject(m); m.position.y = H + 0.13 - box2.min.y;
          j.modelY = m.position.y; j.modelS = m.scale.x;
          j.model = m; j.g.add(m); j.rig = window.__noRig ? null : rigBeetle(m); if (b.gn) applyGenes(m, b.gn, j.rig); if (b.disturb >= DISTURB_BAD) warpBad(m);
        }).catch(() => {});
      }
      if (j.model){
        j.emerge = Math.max(0, (j.emerge || 0) - dt * 0.4);
        const e = j.emerge, lift = j.lift || 0;
        j.model.position.y = j.modelY - (j.modelY - FULL + 0.2) * e * e + lift * 1.1;
        j.model.position.z = lift * 1.1;
        j.model.rotation.z = e > 0 ? Math.sin(T * 16) * 0.1 * e : 0;
        j.model.rotation.y += dt * (lift > 0 ? (j.liftSpin || 0) : 0.4);
        j.model.scale.setScalar(j.modelS * (1 + lift * 0.35));
        if (j.rig) j.rig.tick(dt, e > 0.02, T, 0.8, { idle:true });   // 爬出木屑時腳在扒，出來後待命
        if (e > 0.15 && Math.random() < 0.35) spawnChunk(new THREE.Vector3(gx + rnd(-0.2, 0.2), j.top.position.y + 0.05, rnd(-0.15, 0.2)), new THREE.Vector3(rnd(-0.9, 0.9), rnd(1.2, 2.4), rnd(-0.2, 0.8)), FOODS[food].color);
      }
    } else if (j.model){ j.g.remove(j.model); j.model = null; j.rig = null; j.modelCode = ''; }
  }

  // ── 換木屑：①打開蓋子、幼蟲先移到旁邊 ②往上撥，把舊木屑挖出來 ③按住，倒入新的 ④幼蟲放回去、蓋上蓋子
  const SCOOPS = 5;
  function refill(k){
    const b = save.breed.boxes[idx];
    if (!b || busy || !STAGES[b.si].eats) return;
    const fd = FOODS[k];
    if (save.spores < fd.cost){ sfx.wrong(); toast('菌絲瓶需要 ' + fd.cost + ' 孢子', 2400); return; }
    if (mode !== 'focus') focus(idx);
    busy = 'scoop'; scoops = 0; pourType = k;
    breedModal.classList.remove('on'); fitKey = '';
    tip('往上撥（或點一下瓶子）把舊木屑挖出來　0 / ' + SCOOPS);
    sfx.tap(); renderTools();
  }
  function scoop(){
    if (busy !== 'scoop') return;
    const j = jars[idx], b = save.breed.boxes[idx];
    scoops++;
    j.levelGoal = FULL - scoops * (FULL - 0.12) / SCOOPS;
    const dirty = '#' + new THREE.Color(FOODS[b.food.type].color).lerp(new THREE.Color('#2a1c10'), 0.5).getHexString();
    for (let k = 0; k < 20; k++) spawnChunk(new THREE.Vector3(JX[idx] + rnd(-0.25, 0.25), j.level + 0.05, rnd(-0.2, 0.2)), new THREE.Vector3(rnd(-1.6, 1.6), rnd(3.0, 4.4), rnd(0.3, 1.4)), k % 3 ? dirty : '#2a1c10');
    sfx.dig ? sfx.dig() : sfx.tap();
    buzz(10);
    if (scoops >= SCOOPS){
      busy = 'pour';

      tip('按住瓶子（或按鈕），倒入新的' + FOODS[pourType].name);
    } else tip('往上撥（或點一下瓶子）把舊木屑挖出來　' + scoops + ' / ' + SCOOPS);
    renderTools();
  }
  function finishRefill(){
    const b = save.breed.boxes[idx], fd = FOODS[pourType];
    if (fd.cost) addSpores(-fd.cost);
    const sped = b.food.amt < 70 && careBoost(b, CARE_BOOST.refill);   // 快吃完才換才算，剛換過再換不加速
    b.food = { type:pourType, amt:100 }; bLog(b, 'f' + pourType);
    if (sped) gainPop('長得更快了', idx);
    persist();
    busy = null; pouring = false; tip('');
    sfx.up(); buzz([10, 30, 10]);
    toast('換上新的' + fd.name + '，幼蟲放回去了' + (sped ? '，牠長得更快了' : ''), 2200);
    tutNext(1);
    renderTools(); renderBreedBadge();
  }
  // ── 秤體重：幼蟲從瓶子裡拿出來，放上磅秤，數字跳到牠現在的重量
  function weighIt(){
    const b = save.breed.boxes[idx];
    if (!b || busy || !['l1', 'l2', 'l3'].includes(STAGES[b.si].id)) return;
    if (mode !== 'focus') focus(idx);
    busy = 'weigh';
    const j = jars[idx];
    weigh = { j, b, w:grubWeight(b), t:0, from:j.grub.position.clone(), back:false, done:false, tick:0 };
    setGoal();
    breedModal.classList.remove('on'); fitKey = '';
    tip('把幼蟲拿出來放到磅秤上…');
    sfx.tap(); renderTools();
  }
  function weighBack(){ if (weigh && weigh.done && !weigh.back){ weigh.back = true; weigh.t = 0; setGoal(); sfx.tap(); tip(''); renderTools(); } }
  const bez = (a, b, c, t) => a.clone().multiplyScalar((1 - t) * (1 - t)).add(b.clone().multiplyScalar(2 * t * (1 - t))).add(c.clone().multiplyScalar(t * t));
  function tickWeigh(dt){
    if (!weigh) return;
    const wg = weigh, gr = wg.j.grub, top = new THREE.Vector3((JX[idx] + SCX) / 2, H + 0.7, 0.2), pan = new THREE.Vector3(SCX, 0.27, SCZ);
    wg.t += dt;
    gr.visible = true;
    const s = stageScale(STAGES[wg.b.si].id) * grubScale(wg.b) * 1.5;
    gr.scale.set(s, s, s * 0.8);
    if (!wg.back){
      const u = Math.min(1, wg.t / 1.0), e = u * u * (3 - 2 * u);
      if (wg.t < 1.0) wg.done = false;
      gr.position.copy(bez(wg.from, top, pan, e));
      gr.rotation.set(-1.4 * e, 0, Math.sin(T * 1.6) * 0.06); wriggle(gr, T, 1, -0.28 + 0.08 * Math.sin(T * 1.3));
      if (u >= 1){
        // 數字一路往上跳，最後停在體重
        const k = Math.min(1, (wg.t - 1.0) / 0.9);
        drawScale(k < 1 ? wg.w * (1 - Math.pow(1 - k, 3)) + Math.random() * 0.4 : wg.w);
        if (k < 1 && (wg.tick += dt) > 0.07){ wg.tick = 0; sfx.tap(); }
        if (k >= 1 && !wg.done){
          wg.done = true;
          const prev = wg.b.wt || 0;
          wg.b.wt = Math.round(wg.w * 10) / 10;
          wg.b.wts = (wg.b.wts || []).concat([{ w:wg.b.wt, s:STAGES[wg.b.si].short, si:wg.b.si, p:Math.round(wg.b.prog * 100) / 100 }]).slice(-24);
          persist();
          tutNext(2);
          sfx.up();
          tip(wg.w.toFixed(1) + ' g · 照這樣養下去，羽化後' + predTxt(wg.b) + (prev && wg.w > prev + 0.05 ? '（比上次重 ' + (wg.w - prev).toFixed(1) + ' g）' : ''));
          renderTools();
        }
      }
    } else {
      const u = Math.min(1, wg.t / 0.9), e = u * u * (3 - 2 * u);
      gr.position.copy(bez(pan, top, wg.from, e));
      gr.rotation.set(-1.4 * (1 - e), 0, 0); wriggle(gr, T, 0.8);
      if (u >= 1){ weigh = null; busy = null; drawScale(null); renderTools(); }
    }
  }

  // ── 鏡頭：層架全景 ↔ 推近一個瓶子
  function focus(n){
    idx = n; mode = 'focus'; breedSel = n; breedView = 'box'; breedPeek = 0;
    setGoal(); fitKey = '';
    $('brBack').hidden = false; tip('');
    const b = save.breed.boxes[n];
    if (b && STAGES[b.si].eats) tutNext(0);
    // 空瓶或需要決定的事（出土、蛹期）直接打開照顧面板；平常只看瓶子
    if (b && STAGES[b.si].id === 'out'){ renderBreed(); breedModal.classList.add('on'); breedModal.setAttribute('aria-hidden', 'false'); }
    else breedModal.classList.remove('on');
    renderTools();
    if (b && b.pest) tip(PEST_TXT[b.pest][pestLv(b) - 1] + '，按「' + (b.pest === 'mite' ? '擦掉蟎' : '挖掉霉') + '」清理');
    else if (b && STAGES[b.si].id !== 'out' && tempOff(b, BREED_GROUPS[breedInfo(specByCode(b.code)).group]) > 0) { const tg = BREED_GROUPS[breedInfo(specByCode(b.code)).group]; tip(b.temp > tg.temp[1] ? '太熱了（' + b.temp.toFixed(1) + '°C）：點右邊的小風扇降溫，適合 ' + tg.temp[0] + '～' + tg.temp[1] + '°C' : '太冷了（' + b.temp.toFixed(1) + '°C）：點左邊的加溫墊升溫，適合 ' + tg.temp[0] + '～' + tg.temp[1] + '°C'); }
    else if (!b && !save.breed.eggs.length) tip(freeAdopt() ? '這瓶木屑鋪好了。按「免費領養」挑一種你收藏過的甲蟲' : '這瓶木屑鋪好了，還沒有卵。開箱有機會抽到卵');
    else if (!b) tip('卵盒裡有 ' + save.breed.eggs.length + ' 個卵和幼蟲。按「放卵」挑一個放進來');
  }
  function shelf(){
    if (busy) return;
    mode = 'shelf'; gearSel = ''; setGoal();
    breedModal.classList.remove('on'); breedModal.setAttribute('aria-hidden', 'true'); fitKey = '';
    $('brBack').hidden = true;
    const ghosts = Object.keys(BREED_TOOLS).filter(k => !hasTool(k)).length;
    tip(save.breed.boxes.some(Boolean) ? (innerWidth / innerHeight < 0.8 ? '點瓶子推近 · 左右滑看秤和飼料' : '點一個飼育瓶，鏡頭會推近' + (ghosts ? ' · 半透明的影子是還沒買的裝備，點了可以買' : ''))
      : save.breed.eggs.length ? '點一個鋪好木屑的瓶子，放進你的第一顆卵'
      // 還沒領養過、也已經收藏了至少一種：告訴他第一顆卵免費，不用等抽到卵
      : freeAdopt() ? '點一個瓶子，領養你收藏過的種類：第一顆卵免費'
      : '木屑都鋪好了。去開箱抽到「卵」，就能拿回來養');
    renderTools();
  }
  function renderTools(){
    const b = mode === 'focus' && save.breed.boxes[idx];
    let h = '';
    if (busy === 'weigh'){ if (weigh && weigh.done && !weigh.back) h = '<button class="btn go" type="button" data-rt="back">放回去</button>'; }
    else if (busy === 'scoop') h = '<button class="btn go" type="button" data-rt="scoop">挖一匙</button>';
    else if (busy === 'pour') h = '<button class="btn go" type="button" data-rt="pour">按住倒入</button>';
    else if (busy === 'clean') h = '<button class="btn go" type="button" data-rt="cleanstep">擦一下</button>';
    else if (busy === 'lens') h = '<button class="btn go" type="button" data-rt="lensback">放回去</button>';
    else if (busy === 'mist') h = mistN < 3 ? '<button class="btn go" type="button" data-rt="spray">噴一下（還有 ' + (3 - mistN) + ' 下）</button>' : '';
    else if (busy) h = '';
    else if (mode === 'show') h = (showBugs.length ? '<button class="btn' + (save.showFed !== dayStr(0) ? ' go' : '') + '" type="button" data-rt="jelly">' + (save.showFed !== dayStr(0) ? '放果凍' : '今天餵過了') + '</button>' : '') + '<button class="btn" type="button" data-rt="gearback">‹ 回層架</button>';
    else if (mode === 'gear' && G[gearSel]){
      const own = hasTool(gearSel), act = { radio:'換台', books:'翻一頁', plants:'澆水', hygro:'看溫度' }[gearSel];
      if (!own) h = '<button class="btn go" type="button" data-rt="gearbuy">買下 · ' + BREED_TOOLS[gearSel].cost + ' 孢子</button><button class="btn" type="button" data-rt="gearback">算了</button>';
      else h = (act ? '<button class="btn go" type="button" data-rt="gearuse">' + act + '</button>' : '') + '<button class="btn" type="button" data-rt="gearback">回層架</button>';
    }
    else if (mode === 'focus'){
      if (b && b.pest) h += '<button class="btn go" type="button" data-rt="clean">' + (b.pest === 'mite' ? '擦掉蟎' : '挖掉霉') + '</button>';
      if (b && STAGES[b.si].eats) h += '<button class="btn' + (b.pest ? '' : ' go') + '" type="button" data-rt="refill">換木屑</button><button class="btn" type="button" data-rt="weigh">秤體重</button>';
      if (b && STAGES[b.si].id !== 'out' && hasTool('lens')) h += '<button class="btn" type="button" data-rt="observe">觀察</button>';
      if (b && STAGES[b.si].id !== 'out' && hasTool('mist')) h += '<button class="btn" type="button" data-rt="mistgo">噴霧</button>';
      if (b && hasTool('mist') && mistable().length >= 2) h += '<button class="btn" type="button" data-rt="mistall" title="每個還乾的瓶子都噴一次">全部噴（' + mistable().length + '）</button>';
      if (b) h += '<button class="mini-btn nb' + (isOpen() ? ' on' : '') + '" type="button" data-rt="panel" aria-label="' + (isOpen() ? '收起照顧面板' : '打開照顧面板') + '" title="照顧面板"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="2.5" width="12.5" height="15" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7.5 2.5v15M10 7h4M10 10h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><span>' + (isOpen() ? '收起' : '照顧') + '</span></button>';
      else {
        // 第一顆免費時，主按鈕是「免費領養」（最快開始養），開箱放旁邊
        const fa = !save.breed.eggs.length && freeAdopt();
        if (!save.breed.eggs.length) h += '<button class="btn' + (fa ? '' : ' go') + '" type="button" data-rt="gacha">去開箱拿卵</button>';
        h += '<button class="btn' + ((save.breed.eggs.length || fa) && !isOpen() ? ' go' : '') + '" type="button" data-rt="panel">' + (isOpen() ? '收起面板' : save.breed.eggs.length ? '放卵（' + save.breed.eggs.length + '）' : fa ? '免費領養' : '放卵 / 領養') + '</button>';
      }
      if (allJars() && !isGold(idx)) h += '<button class="btn" type="button" data-rt="gold">金蓋 · ' + GOLD_COST + '</button>';
      h = '<button class="mini-btn" type="button" data-rt="prev" aria-label="上一個瓶子">‹</button>' + h + '<button class="mini-btn" type="button" data-rt="next" aria-label="下一個瓶子">›</button>';
    }
    toolsEl.innerHTML = h;
    sideTab.hidden = !(on && mode === 'shelf' && !busy);
    sideTab.classList.toggle('ping', !!save.breed.raised.length && save.showFed !== dayStr(0));
  }
  toolsEl.addEventListener('pointerdown', e => {
    const t = e.target.closest('[data-rt]');
    if (t && t.dataset.rt === 'pour'){ pouring = true; e.preventDefault(); }
  });
  window.addEventListener('pointerup', () => { pouring = false; });
  window.addEventListener('pointercancel', () => { pouring = false; });
  toolsEl.addEventListener('click', e => {
    const t = e.target.closest('[data-rt]'); if (!t) return;
    const k = t.dataset.rt, b = save.breed.boxes[idx];
    if (k === 'refill' && b){ renderBreed(); breedModal.classList.add('on'); fitKey = ''; sfx.tap(); renderTools(); tip('選一種要換上的食材'); }
    else if (k === 'weigh') weighIt();
    else if (k === 'scoop') scoop();
    else if (k === 'clean') startClean();
    else if (k === 'cleanstep') cleanStep();
    else if (k === 'spray') sprayStep();
    else if (k === 'observe') observe();
    else if (k === 'lensback'){ sfx.tap(); endLens(); }
    else if (k === 'mistgo') startMist();
    else if (k === 'mistall'){ const L = mistable(); if (!L.length || busy) return; L.forEach(x => { x.mist = Date.now() + 20 * 60000; }); persist(); sprayPuff(); buzz([5, 40, 5, 40, 5]); sfx.up(); tip('每個瓶子都噴好了（' + L.length + ' 瓶）。接下來 20 分鐘長得快 15%'); renderTools(); }
    else if (k === 'gold') askGold(idx);
    else if (k === 'gearuse') useGear(gearSel);
    else if (k === 'show'){ sfx.tap(); showMode(); }
    else if (k === 'jelly') feedShow();
    else if (k === 'gearback'){ sfx.tap(); shelf(); }
    else if (k === 'gearbuy'){ const g = gearSel; if (buyTool(g)){ renderBreed(); showGear(g); } }
    else if (k === 'back') weighBack();
    else if (k === 'panel'){ if (isOpen()) breedModal.classList.remove('on'); else { renderBreed(); breedModal.classList.add('on'); } fitKey = ''; sfx.tap(); tip(''); renderTools(); }
    else if (k === 'prev' || k === 'next'){ sfx.tap(); focus(stepJar(k === 'next' ? 1 : -1)); }
    else if (k === 'gacha'){
      closeBreed();
      const p = $('pull'); if (p){ p.classList.remove('nudge'); void p.offsetWidth; p.classList.add('nudge'); setTimeout(() => p.classList.remove('nudge'), 3200); }
      toast('開箱有機會抽到「卵」，抽到就能拿回飼育室養', 2600);
    }
  });

  // ── 指標：點瓶子推近；挖土時往上撥；倒木屑時按住；推近時左右滑換瓶子
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); ray.layers.enableAll();   // 瓶子、裝備在圖層 0（描邊時另外加 2、3），字在圖層 1：全部都要打得到
  let down = null;
  function hitJar(e){
    const rc = canvas.getBoundingClientRect();
    ndc.set((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects(jars.map(j => j.hit), false)[0];
    return h ? h.object.userData.n : -1;
  }
  const tmpPoke = new THREE.Vector3();
  const POKE = ['被你嚇到，縮成一團往通道裡退', '扭了扭身體，大顎咬了咬旁邊的木屑', '感覺到震動，停下來一動也不動', '翻了個身，又繼續往前鑽'];
  function pokeGrub(e){
    const j = jars[idx], gr = j.grub, b = save.breed.boxes[idx];
    if (!b) return false;
    const sid = STAGES[b.si].id;
    if ((sid === 'pupa' && j.pupa3.visible) || (sid === 'egg' && j.egg.visible)){
      const tgt = sid === 'pupa' ? j.pupa3 : j.egg;
      hitJar(e);
      if (ray.ray.distanceToPoint(tgt.getWorldPosition(tmpPoke)) > (sid === 'pupa' ? 0.28 : 0.15)) return false;
      j.poke = 1.3;
      tone(sid === 'pupa' ? 300 : 640, 0, 0.06, 'triangle', 0.03);
      buzz(6);
      tip(sid === 'pupa' ? '蛹扭了扭腹部。蛹最怕被打擾，常常戳牠可能會羽化不全' : '卵輕輕晃了一下。裡面的小幼蟲正在長大');
      clearTimeout(j.tipT); j.tipT = setTimeout(() => { if (!busy) tip(''); }, 2600);
      return true;
    }
    if (!gr.visible) return false;
    hitJar(e);
    if (ray.ray.distanceToPoint(gr.getWorldPosition(tmpPoke)) > 0.14 + 0.32 * gr.scale.x) return false;   // 判定點在頭；身體往後延伸，範圍放寬
    j.poke = 1.3;
    tone(520, 0, 0.06, 'triangle', 0.03); tone(380, 0.07, 0.08, 'triangle', 0.025);
    buzz(8);
    tip(STAGES[b.si].id === 'pre' ? '前蛹幾乎不能動，只輕輕扭了一下。讓牠安靜變蛹吧' : POKE[Math.floor(Math.random() * POKE.length)]);
    clearTimeout(j.tipT); j.tipT = setTimeout(() => { if (!busy) tip(''); }, 2400);
    return true;
  }
  canvas.addEventListener('pointerdown', e => {
    down = { x:e.clientX, y:e.clientY, sy:e.clientY, px:e.clientX, acc:0 };
    if (busy === 'pour') pouring = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err){}
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !down) setHover(on && !busy && !isOpen() ? (n => n >= 0 && mode !== 'focus' ? 'j' + n : (mode !== 'focus' && gearHit(e) ? 'g' + gearHit(e) : ''))(hitJar(e)) : '');
    if (busy === 'lens' && on){ if (down || e.pointerType === 'mouse') moveLens(e); return; }
    if (down && mode === 'shelf' && cam.aspect < 0.8 && !busy){
      shelfX = Math.max(-5.0, Math.min(2.6, shelfX - (e.clientX - down.px) * 3.5 / canvas.clientWidth)); down.px = e.clientX; setGoal();
      return;
    }
    if (down && busy === 'clean'){
      down.acc += Math.abs(e.clientX - down.px) + Math.abs(e.clientY - down.sy); down.px = e.clientX; down.sy = e.clientY;
      if (down.acc > 90){ down.acc = 0; down.dug = true; cleanStep(); }
      return;
    }
    if (!down || busy !== 'scoop') return;
    down.acc += down.sy - e.clientY; down.sy = e.clientY;
    if (down.acc > 45){ down.acc = 0; down.dug = true; scoop(); }
    if (down.acc < -45) down.acc = 0;
  });
  canvas.addEventListener('pointerup', e => {
    const d = down; down = null; pouring = false;
    if (!d) return;
    const dx = e.clientX - d.x, moved = Math.hypot(dx, e.clientY - d.y);
    if (busy === 'scoop'){ if (moved < 10 && !d.dug) scoop(); return; }
    if (busy === 'clean'){ if (moved < 10 && !d.dug) cleanStep(); return; }
    if (busy === 'weigh'){ weighBack(); return; }
    if (busy === 'mist'){ if (moved < 10) sprayStep(); return; }
    if (busy === 'lens'){ moveLens(e); return; }
    if (busy) return;
    if (mode === 'focus' && Math.abs(dx) > 60){ sfx.tap(); focus(stepJar(dx < 0 ? 1 : -1)); return; }
    if (moved > 10) return;
    if (mode === 'show'){ const bg = showHit(e); if (bg){ const s = specByCode(bg.r.code); tone(560, 0, 0.05, 'triangle', 0.03); buzz(6);
      tip((s ? s.name : bg.r.code) + ' ' + (sexOf(bg.r) === 'm' ? '♂' : '♀') + ' · ' + bg.r.mm.toFixed(1) + ' mm · 第 ' + (bg.r.gen || 1) + ' 代' + (phenoOf(genome(bg.r)).tags.length ? ' · ' + phenoOf(genome(bg.r)).tags.join('、') : '') + (bg.r.days ? ' · 養了 ' + bg.r.days + ' 天' : '') + (save.breed.best[bg.r.code] === bg.r.mm ? ' · ★ 最大紀錄' : '')); bg.wait = 2.5; bg.tx = bg.x; bg.tz = bg.z; } return; }
    if (mode === 'focus' && climate.visible){ hitJar(e); const ch = ray.intersectObjects(climHit, false)[0]; if (ch){ nudgeTemp(ch.object.userData.d); return; } }
    if (mode === 'focus' && pokeGrub(e)) return;
    const n = hitJar(e);
    if (n >= 0 && locked(n)){ askJar(n); return; }
    if (n >= 0 && !(mode === 'focus' && n === idx)){ sfx.tap(); focus(n); }
    else if (n < 0){ const gk = mode !== 'focus' && gearHit(e); if (gk) useGear(gk); else if (mode === 'focus' || mode === 'gear') shelf(); }
  });

  // ── 時間與光線
  let ambT = 2, lastDay = 1;
  const AMB_VOL = [0, 0.45, 1, 1.9], AMB_NAME = ['關', '小', '中', '大'];
  const ambLv = () => save.roomAmb == null ? 2 : save.roomAmb, toneRaw = tone;
  function ambient(){
    const tone = (f, a, d, ty, v) => toneRaw(f, a, d, ty, v * AMB_VOL[ambLv()]);
    if (lastDay > 0.5){
      const base = rnd(2300, 3300), n = 2 + Math.floor(Math.random() * 4), up = Math.random() < 0.5;
      for (let k = 0; k < n; k++) tone(base + (up ? k : n - k) * rnd(120, 380), k * rnd(0.07, 0.11), 0.06, 'sine', 0.011);
    } else if (lastDay < 0.3){
      const rows = 2 + Math.floor(Math.random() * 3);
      for (let r = 0; r < rows; r++) for (let k = 0; k < 4; k++) tone(4400, r * 0.3 + k * 0.034, 0.022, 'sine', 0.006);
      tone(118, 0, 2.2, 'sine', 0.005); tone(236, 0, 2.2, 'sine', 0.0025);
    }
  }
  function daylight(){
    const d = new Date(), fh = new URLSearchParams(location.search).get('hour'), h = fh != null ? +fh : d.getHours() + d.getMinutes() / 60;
    const day = h >= 7 && h < 17.5 ? 1 : h >= 5.5 && h < 7 ? (h - 5.5) / 1.5 : h >= 17.5 && h < 19 ? 1 - (h - 17.5) / 1.5 : 0;
    hemi.intensity = 0.52 + 0.14 * day; sun.intensity = 1.15 * day; moonL.intensity = 0.7 * (1 - day);   // 晚上也保持跟首頁一樣明亮柔和，只是偏冷一點   // 晚上也留一點環境光，架上的東西看得清楚
    spot.intensity = 0.5 + 2.4 * (1 - day); lamp.intensity = 0.8 * (1 - day);
    lastDay = day;
    sc.environment = envTex;
    sc.background.set(day > 0.3 ? 0xe4e9d0 : 0xb8c0b4); bulbMat.color.set(day > 0.5 ? 0xd8d0b8 : 0xfff0c8);
    skyMat.color.copy(new THREE.Color(0x1c2a48).lerp(new THREE.Color(h >= 16 && h < 19 ? 0xf0c890 : 0xbfe0f0), day));
    moon.visible = day < 0.3;
    beamMat.opacity = 0.24 * day; patchMat.opacity = 0.5 * day; beams.forEach(m => m.visible = day > 0.05); patch.visible = day > 0.05;
    shineMat.opacity = 0.3 + 0.2 * day;
    wall.material.color.copy(new THREE.Color(0xb4bccc).lerp(new THREE.Color(0xffffff), day));   // 夜裡牆面帶一點藍灰，但不會變暗
    const hh = Math.floor(h) % 24, mm = Math.floor((h - Math.floor(h)) * 60);
    $('brClock').textContent = (day > 0.5 ? '白天' : day > 0 ? '黃昏' : '夜晚') + ' ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }
  function fit(){
    const W = canvas.clientWidth, Hh = canvas.clientHeight, sheet = isOpen(), wide = W > 820;
    // 手機打開面板時，看得到的範圍＝上方標題列底下 到 工具列上面（工具列固定在面板上方 42vh+22px，見 CSS）。瓶子放在這段的正中間
    const topBar = document.querySelector('.br-top'), tools = $('brTools');
    const visTop = topBar ? topBar.offsetHeight : 56, visBot = Hh - (Hh * 0.42 + 22) - ((tools && tools.offsetHeight) || 44);
    const key = [W, Hh, sheet, mode, visTop, visBot | 0].join(',');
    if (key === fitKey || !W) return;
    fitKey = key;
    r.setSize(W, Hh, false);
    cam.aspect = W / Hh;
    // 面板打開時把畫面往旁邊（桌機）或往上（手機）讓位
    if (sheet && wide) cam.setViewOffset(W, Hh, 210, 0, W, Hh);
    else if (sheet) cam.setViewOffset(W, Hh, 0, Math.max(0, Hh / 2 - (visTop + Math.max(visTop + 80, visBot)) / 2), W, Hh);
    else cam.clearViewOffset();
    boxVisH = sheet && !wide ? Math.max(80, visBot - visTop) : 0;
    cam.fov = cam.aspect < 0.8 ? 50 : 36;
    cam.updateProjectionMatrix();
    setGoal();
  }
  const tmpV = new THREE.Vector3();
  function loop(now){
    if (!on && now > leaveUntil){ looping = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    fit();
    placeChips();
    // ── 5. 環境音：白天偶爾有鳥叫，晚上是蟋蟀和檯燈的嗡聲
    if (on && (ambT -= dt) <= 0){ ambT = rnd(3.5, 8); if (!document.hidden && ambLv() > 0) ambient(); }
    if (Math.floor(T / 2) !== Math.floor((T - dt) / 2)){ breedSim(Date.now()); daylight(); }
    if (Math.floor(T * 2) !== Math.floor((T - dt) * 2)) renderStrip();
    // 直式畫面鏡頭要退遠一點
    // 依畫面寬度退後，讓整排層架（或瓶子加磅秤）剛好放得下
    const baseD = goalPos.distanceTo(goalLook), halfW = mode === 'shelf' ? (cam.aspect < 0.8 ? 1.75 : 5.25) : mode === 'show' ? 1.45 : mode === 'gear' ? (gearSel === 'thermo' || gearSel === 'lamp' ? 2.2 : gearSel === 'plants' ? 1.3 : 1.05) : busy === 'weigh' ? 1.0 : busy === 'lens' ? 0.7 : cam.aspect < 0.8 ? 1.04 : 1.25;
    const cw = canvas.clientWidth, side = isOpen() && cw > 820, effA = side ? cam.aspect * (cw - 420) / cw : cam.aspect, tf = Math.tan(cam.fov * Math.PI / 360);
    const halfH = mode === 'focus' && busy !== 'weigh' && busy !== 'lens' ? (isOpen() && cw <= 820 ? 2.7 : 1.1) : 0;
    const far = Math.max(1, halfW / (tf * effA) / baseD, halfH / tf / baseD);
    tmpV.copy(goalPos).sub(goalLook).multiplyScalar(far).add(goalLook);
    camPos.lerp(tmpV, Math.min(1, dt * 3.5)); camLook.lerp(goalLook, Math.min(1, dt * 3.5));
    cam.position.copy(camPos); cam.lookAt(camLook);
    jars.forEach(j => syncJar(j, dt));
    // 倒木屑：袋子飛到瓶口上方傾斜，按住就一直倒
    Object.keys(bags).forEach(k => {
      const bg = bags[k], active = busy === 'pour' && k === pourType;
      bg.g.position.lerp(active ? tmpV.set(JX[idx] + 0.6, H + 0.7, -0.35) : bg.home, Math.min(1, dt * 5));
      bg.g.rotation.z += ((active ? (pouring ? 2.1 : 1.3) : 0) - bg.g.rotation.z) * Math.min(1, dt * 6);
      bg.g.scale.setScalar(bg.g.scale.x + ((active ? 0.62 : 1) - bg.g.scale.x) * Math.min(1, dt * 6));
    });
    if (busy === 'pour' && pouring){
      const j = jars[idx];
      j.levelGoal = Math.min(FULL, j.levelGoal + dt * 0.45);
      for (let k = 0; k < 6; k++) spawnGrain(new THREE.Vector3(JX[idx] + 0.15 + rnd(-0.05, 0.05), H + 0.55, -0.15 + rnd(-0.05, 0.05)), new THREE.Vector3(rnd(-0.35, 0), rnd(-1.5, -0.5), rnd(0, 0.25)), FOODS[pourType].color);
      if (j.levelGoal >= FULL && j.level > FULL - 0.02) finishRefill();
    }
    tickWeigh(dt);
    stepClimate(dt);
    gearTick(dt);
    jarTick(dt);
    tickShow(dt);
    tickAmb(dt);
    chunks.forEach(c => {
      if (c.life <= 0) return;
      c.life -= dt; c.v.y -= 9.8 * dt; c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.spin.x * dt; c.m.rotation.y += c.spin.y * dt;
      if (c.m.position.y < 0.04 && c.m.position.z < 0.5){ c.m.position.y = 0.04; c.v.multiplyScalar(0.3); c.v.y = Math.abs(c.v.y) * 0.3; }
      if (c.life <= 0) c.m.visible = false;
    });
    for (let i = 0; i < GN; i++){
      if (gLife[i] <= 0) continue;
      const j = i * 3; gLife[i] -= dt;
      gVel[j + 1] -= 9.8 * dt; gPos[j] += gVel[j] * dt; gPos[j + 1] += gVel[j + 1] * dt; gPos[j + 2] += gVel[j + 2] * dt;
      const inside = Math.abs(gPos[j] - JX[idx]) < R && Math.abs(gPos[j + 2]) < R;
      if (gPos[j + 1] < (inside ? jars[idx].level + 0.03 : 0.01) || gLife[i] <= 0){ gLife[i] = 0; gPos[j + 1] = -99; }
    }
    gGeo.attributes.position.needsUpdate = true; gGeo.attributes.color.needsUpdate = true;
    draw(sc, cam);
    if (curtainN && !--curtainN) setTimeout(() => curtain.classList.remove('show'), 180);
    requestAnimationFrame(loop);
  }
  const headB = breedModal.querySelector('.m-head b'), headTxt = headB && headB.lastChild, closeBtn = $('breedClose');
  function open(){
    if (headTxt) headTxt.textContent = '飼育筆記';
    closeBtn.textContent = '收起';
    curtain.classList.add('show'); curtainN = 3; roomTipEl.textContent = '小知識：' + ROOM_TIPS[Math.floor(Math.random() * ROOM_TIPS.length)];
    on = true; el.classList.add('on'); el.setAttribute('aria-hidden', 'false'); document.body.classList.add('room-on', 'modal-open');
    breedSim(Date.now());
    if (save.roomTut == null && (save.breed.raised.length || save.breed.boxes.some(b => b && b.wts))) save.roomTut = 3;
    save.breed.raised.forEach(r => { if (r.wts && r.wts.length > 6) r.wts = slimWts(r.wts); });
    rollPests(); persist(); daylight(); syncShow();
    const needs = save.breed.boxes.map(boxNeed), pick = ['out', 'pest', 'food', 'temp'].map(k => needs.indexOf(k)).find(n => n >= 0);
    camPos.copy(DOOR_P); camLook.copy(DOOR_L); fitKey = ''; ambT = 1.5;
    if (pick != null) focus(pick); else shelf();
    if (!looping){ looping = true; last = performance.now(); requestAnimationFrame(loop); }
  }
  function close(){
    if (!on) return;
    on = false; busy = null; weigh = null; pouring = false; tip(''); drawScale(null);
    leaveUntil = performance.now() + 450; setGoal(); placeChips();
    jars.forEach(j => { j.levelGoal = j.level = save.breed.boxes[j.n] ? FULL : EMPTY; });
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); document.body.classList.remove('room-on'); sideTab.hidden = true;
    if (headTxt) headTxt.textContent = '飼育箱';
    closeBtn.textContent = '關閉';
  }
  $('brBack').addEventListener('click', () => { sfx.tap(); shelf(); });
  const ambBtn = $('brAmb');
  const syncAmb = () => { const lv = ambLv(); ambBtn.setAttribute('aria-pressed', lv > 0); ambBtn.className = 'mini-btn br-amb lv' + lv + (lv ? '' : ' off'); ambBtn.title = '環境音：' + AMB_NAME[lv]; ambBtn.setAttribute('aria-label', '環境音：' + AMB_NAME[lv] + '（點一下切換）'); };
  ambBtn.addEventListener('click', () => {
    save.roomAmb = (ambLv() + 1) % 4; persist(); syncAmb(); sfx.tap();
    toast(save.roomAmb ? '環境音：' + AMB_NAME[save.roomAmb] + (save.roomAmb === 1 ? '（白天鳥叫、晚上蟋蟀）' : '') : '環境音關了（其他音效照常）', 1600);
    if (save.roomAmb){ ambT = 0.2; }
  });
  syncAmb();
  $('brCards').addEventListener('click', () => { if (busy) return; sfx.tap(); breedView = 'cards'; renderBreed(); breedModal.classList.add('on'); fitKey = ''; renderTools(); });
  $('brPair').addEventListener('click', () => { if (busy) return; openNest('room', 'pair'); });
  $('brClose').addEventListener('click', () => { if (busy) return; closeBreed(); });
  function placeEgg(n){
    focus(n); renderBreed(); breedModal.classList.add('on'); breedModal.setAttribute('aria-hidden', 'false'); fitKey = ''; renderTools();
    tip('挑一顆卵或一隻幼蟲放進這個瓶子');
  }
  return { paintRoom, open, close, refill, focus, shelf, renderTools, liftOut, placeEgg, showGear, get on(){ return on; }, get busy(){ return busy; } };
};

$('breedBtn').addEventListener('click', openBreed);
// 在飼育室裡，面板的「關閉」只是收起面板，回到瓶子前面
$('breedClose').addEventListener('click', () => { if (roomOn()){ if (breedRoom.busy) return; breedModal.classList.remove('on'); breedRoom.renderTools(); return; } closeBreed(); });
breedModal.addEventListener('click', e => {
  if (e.target === breedModal){ if (!roomOn()) closeBreed(); return; }
  const t = e.target.closest('button');
  if (!t) return;
  const b = save.breed.boxes[breedSel];
  if (t.dataset.view === 'cards'){
    breedView = 'cards'; breedPeek = 0; sfx.tap(); renderBreed();
  } else if (t.dataset.view === 'pair'){
    if (breedView === 'pair') breedView = 'cards';
    openNest('room', 'pair');
  } else if (t.dataset.gopair != null){
    const r = save.breed.raised[+t.dataset.gopair]; if (!r) return;
    pairCode = r.code; if (sexOf(r) === 'm') pairM = +t.dataset.gopair; else pairF = +t.dataset.gopair;
    openNest('room', 'pair');
  } else if (t.dataset.pkind){
    if (pairCode !== t.dataset.pkind){ pairCode = t.dataset.pkind; pairM = pairF = -1; } sfx.tap(); renderBreed();
  } else if (t.dataset.pmate != null){
    const n = +t.dataset.pmate, r = save.breed.raised[n]; if (!r) return;
    if (sexOf(r) === 'm') pairM = n; else pairF = n; sfx.tap(); renderBreed();
  } else if (t.dataset.dopair){
    const m = save.breed.raised[pairM], f = save.breed.raised[pairF];
    if (m && f) pairBreed(m, f);
  } else if (t.dataset.esort){
    eggSort = t.dataset.esort; sfx.tap(); renderBreed();
  } else if (t.dataset.stack){
    breedStack = breedStack === t.dataset.stack ? '' : t.dataset.stack; sfx.tap(); renderBreed();
  } else if (t.dataset.csort){
    breedSort = t.dataset.csort; sfx.tap(); renderBreed();
  } else if (t.dataset.csex != null){
    breedSex = t.dataset.csex; breedCard = -1; sfx.tap(); renderBreed();
  } else if (t.dataset.cmp != null){
    const n = +t.dataset.cmp, k = breedCmp.indexOf(n);
    if (k >= 0) breedCmp.splice(k, 1); else { breedCmp.push(n); if (breedCmp.length > 3) breedCmp.shift(); }
    sfx.tap(); renderBreed();
  } else if (t.dataset.cmpclr){
    breedCmp = []; sfx.tap(); renderBreed();
  } else if (t.dataset.card != null){
    if (t.classList.contains('bc-big')){ const r = save.breed.raised[+t.dataset.card]; if (r && save.breed.raised.filter(x => x.code === r.code).length > 1) breedStack = r.code; breedCard = -1; }
    breedCard = breedCard === +t.dataset.card ? -1 : +t.dataset.card; sfx.tap(); renderBreed();
    const d = breedModal.querySelector('.bc-detail'); if (d) d.scrollIntoView({ block:'nearest', behavior:'smooth' });
  } else if (t.id === 'bxGuideOk'){
    save.breedHinted = 1; persist(); sfx.tap(); renderBreed();
  } else if (t.dataset.box != null){
    breedSel = +t.dataset.box; breedView = 'box'; breedPeek = 0; sfx.tap(); renderBreed();
  } else if (t.dataset.pair != null){
    const r = save.breed.raised[+t.dataset.pair];
    if (r) pairBreed(r);
  } else if (t.dataset.seq != null){
    const r = save.breed.raised[+t.dataset.seq];
    if (!r || r.seq) return;
    if (save.spores < SEQ_COST){ sfx.wrong(); toast('定序需要 ' + SEQ_COST + ' 孢子，還差 ' + (SEQ_COST - save.spores), 2400); return; }
    addSpores(-SEQ_COST); r.seq = 1; bankAlleles(genome(r)); persist(); sfx.up(); toast('定序完成：' + LOCI.map(L => L.name + ' ' + r.gn[L.k]).join('　'), 3200); renderBreed();
  } else if (t.dataset.labmode){
    labMode = !labMode; labEgg = -1; sfx.tap(); renderBreed();
  } else if (t.dataset.labx){
    labEgg = -1; sfx.tap(); renderBreed();
  } else if (t.dataset.lab){
    labAct(t.dataset.lab);
  } else if (t.dataset.spl){
    labAct('spl', t.dataset.spl);
  } else if (t.dataset.egg != null && labMode){
    labEgg = +t.dataset.egg; sfx.tap(); renderBreed();
    const lb = breedModal.querySelector('.gene-lab'); if (lb) lb.scrollIntoView({ block:'nearest', behavior:'smooth' });
  } else if (t.dataset.egg != null){
    const egg = save.breed.eggs.splice(+t.dataset.egg, 1)[0];
    if (egg) startBox(egg.code, egg.grade, egg.si || 0, egg);
  } else if (t.dataset.adopt != null){
    const i = +t.dataset.adopt, s = specimens[i], info = breedInfo(s);
    if (!owned(i)){ sfx.wrong(); toast('先從開箱收藏這個種類，才能領養牠的卵', 2600); return; }
    if (info.no){ sfx.wrong(); toast(info.no, 5200); return; }
    const cost = save.breed.free ? EGG_COST : 0;
    if (save.spores < cost){ sfx.wrong(); toast('領養一顆卵需要 ' + cost + ' 孢子', 2600); return; }
    save.breed.free = 1;
    if (cost) addSpores(-cost);
    startBox(s.code, 'n');
  } else if (t.dataset.wall){
    const k = t.dataset.wall, w = WALL_THEMES[k];
    if (wallNow() === k) return;
    if (!wallOwn(k)){
      if (save.spores < w.cost){ sfx.wrong(); toast(w.name + '需要 ' + w.cost + ' 孢子，還差 ' + (w.cost - save.spores), 2400); return; }
      addSpores(-w.cost); save.walls = Object.assign({}, save.walls, { [k]:1 });
    }
    save.roomWall = k; persist(); sfx.up();
    if (breedRoom) breedRoom.paintRoom();
    toast('牆面換成「' + w.name + '」', 1600); renderBreed();
  } else if (t.dataset.tool){
    const k = t.dataset.tool, tl = BREED_TOOLS[k];
    if (!buyTool(k)) return;
    renderBreed();
    if (roomOn()) breedRoom.showGear(k); else toast('買了' + tl.name + '：' + tl.desc, 2600);
  } else if (t.dataset.food && b && roomOn()){
    breedRoom.refill(t.dataset.food);
  } else if (t.dataset.food && b){
    const k = t.dataset.food, fd = FOODS[k];
    if (save.spores < fd.cost){ sfx.wrong(); toast('菌絲瓶需要 ' + fd.cost + ' 孢子', 2400); return; }
    if (fd.cost) addSpores(-fd.cost);
    const sped = b.food.amt < 70 && careBoost(b, CARE_BOOST.refill);
    b.food = { type:k, amt:100 }; bLog(b, 'f' + k);
    persist(); sfx.tap();
    toast('換上新的' + fd.name + (sped ? '，牠長得更快了' : ''), 1800);
    renderBreed(); renderBreedBadge();
  } else if ((t.id === 'bxCool' || t.id === 'bxWarm') && b){
    const g = BREED_GROUPS[breedInfo(specByCode(b.code)).group], off0 = tempOff(b, g);
    b.temp += t.id === 'bxCool' ? -1 : 1;
    b.temp = Math.max(12, Math.min(34, b.temp)); bLog(b, 't');
    if (off0 > 0 && tempOff(b, g) < off0 && careBoost(b, CARE_BOOST.temp)) toast('溫度調回來了，牠長得更快了', 1600);
    persist(); sfx.tap();
    renderBreed(); renderBreedBadge();
  } else if (t.id === 'bxPeek' && b){
    b.disturb++; bLog(b, 'd');
    persist(); sfx.rattle();
    breedPeek = performance.now() + 3000;
    toast(b.disturb >= DISTURB_BAD ? '打擾太多次了，牠可能會羽化不全…' : '輕輕掀開看了一眼（打擾 ' + b.disturb + ' 次，第 ' + DISTURB_BAD + ' 次會有危險）', 2600);
    renderBreed();
    setTimeout(() => { if (breedModal.classList.contains('on')) renderBreed(); }, 3100);
  } else if (t.id === 'bxCollect' && b && roomOn() && !t.dataset.lifted){
    if (breedRoom.busy) return;
    t.dataset.lifted = 1; breedRoom.liftOut(() => t.click());
  } else if (t.id === 'bxCollect' && b){
    const i = specimens.findIndex(s => s.code === b.code), spec = specimens[i], k = keyOf(spec), info = breedInfo(spec);
    const before = save.owned[k] || 0;
    save.owned[k] = before + 1;
    const refund = before >= MAX_LV ? DUP_SPORES[rarityOf(spec)] : 0;
    if (!b.sex) b.sex = Math.random() < 0.5 ? 'm' : 'f';
    if (b.sex === 'f' && !b.fx){ b.mm = toFemMm(info, b.mm); b.fx = 1; }
    const rg = sexRange(info, b.sex), pct = (b.mm - rg.min) / (rg.max - rg.min);
    const prevBest = bestMm(spec), rec = prevBest > 0 && b.mm > prevBest, recSp = rec ? (RECORD_SPORES[rarityOf(spec)] || 20) * 2 : 0;
    addXp(20 + 10 * Math.min(6, (b.gen || 1) - 1) + (rec ? 15 : 0));
    save.breed.raised.unshift({ code:b.code, mm:b.mm, pct, date:dayStr(0), sex:b.sex, gen:b.gen || 1, par:b.par || null, bad:b.disturb >= DISTURB_BAD, grade:b.grade || 'n', days:b.start ? Math.max(1, Math.round((Date.now() - b.start) / 864e5)) : null, wts:b.wts ? slimWts(b.wts) : null, disturb:b.disturb || 0, sh:b.sh != null ? b.sh : undefined, gn:b.gn || wildGenome(), seq:b.seq || 0 });
    noteGeneDex(save.breed.raised[0].gn);
    // 帶著異色血統的個體羽化成異色：顏色算進圖鑑；夜裡羽化的有機會變成月光
    let shTxt = '';
    if (b.sh != null){ const t = timeBuff().night && Math.random() < 0.25 ? MOON_TINT : b.sh; save.breed.raised[0].sh = t; save.shinyT[k] = shinyMask(i) | (1 << t); save.shinyPick[k] = t; save.shiny[k] = (save.shiny[k] || 0) + 1; delete save.shinyOff[k]; shTxt = '✦ ' + SHINY_TINTS[t][0] + '異色！'; }
    breedCard = -1;
    // 卡冊最多留 120 張；超過時先丟掉已經配對過、又不是這一種最大的卡
    while (save.breed.raised.length > 120){
      const best = {}; save.breed.raised.forEach(r => { if (!best[r.code] || r.mm > best[r.code].mm) best[r.code] = r; });
      let n = -1; for (let q = save.breed.raised.length - 1; q >= 0; q--){ const r = save.breed.raised[q]; if ((r.used || r.bad) && best[r.code] !== r){ n = q; break; } }
      save.breed.raised.splice(n >= 0 ? n : save.breed.raised.length - 1, 1);
    }
    save.breed.best[k] = Math.max(save.breed.best[k] || 0, b.mm);
    save.breed.count++;
    save.breed.boxes[breedSel] = null;
    persist();
    sfx.open(pct >= 0.9 ? 'SSR' : 'SR');
    closeBreed();
    show(i, { force:true, reveal:true });
    fx.burst = 1;
    toast(shTxt + (rec ? '新紀錄！「' + spec.name + '」' + b.mm.toFixed(1) + ' mm，比之前最大的多 ' + (b.mm - prevBest).toFixed(1) + ' mm · +' + recSp + ' 孢子'
      : '「' + spec.name + '」' + b.mm.toFixed(1) + ' mm 收進標本櫃' + (before ? '（Lv.' + Math.min(before + 1, MAX_LV) + '）' : '（新標本！）')), rec || shTxt ? 4200 : 3200);
    if (refund || recSp) setTimeout(() => addSpores(refund + recSp), 900);
    setTimeout(() => { checkAch(); checkComplete(); }, 1200);
  }
});
/* 「你不在的時候」：開網頁時比對離開前後的飼育箱，有變化就給一張小報告卡 */
const awayReport = (function(){
  const now = Date.now(), last = save.lastSeen || 0, items = [];
  const before = save.breed.boxes.map(b => b ? { si:b.si, food:b.food.amt } : null);
  breedSim(now);
  if (last && now - last > 10 * 60000){
    save.breed.boxes.forEach((b, n) => {
      const was = before[n];
      if (!b || !was) return;
      const spec = specByCode(b.code), name = spec ? spec.name : b.code, st = STAGES[b.si];
      if (st.id === 'out' && STAGES[was.si].id !== 'out') items.push({ icon:'54', text:'飼育瓶 ' + (n + 1) + ' 的' + name + '出土了！體長 ' + b.mm.toFixed(1) + ' mm', hot:true });
      else if (b.si > was.si) items.push({ icon:b.si >= 4 ? '48' : '44', text:'飼育瓶 ' + (n + 1) + ' 的' + name + (STAGES[was.si].id === 'egg' && b.si === 1 ? '孵化成 1 齡幼蟲' : '長成「' + st.name + '」') + '了' });
      if (STAGES[b.si].eats && b.food.amt <= 0 && was.food > 0) items.push({ icon:'44', text:'飼育瓶 ' + (n + 1) + ' 的食材吃完了，補一點牠會長得快些' });
    });
    exState().trips.slice(0, exSlots()).forEach(t => { if (exDone(t) && t.end > last){ const st = EX_SITES.find(x => x.id === t.site) || EX_SITES[0]; items.push({ icon:'25', text:'遠征隊從' + st.name + '回來了，帶著收穫等你', hot:true, ex:1 }); } });
    const vp = visPending(); if (vp >= 20) items.push({ icon:'39', text:'標本館的參觀者留下 ' + vp + ' 孢子門票', ex:1 });
  }
  save.lastSeen = now;
  return items.length ? { hours:(now - last) / 3600000, items } : null;
})();
// 開箱或進其他畫面時，「你不在的時候」卡片自己收起來，不要疊在上面
function dismissAway(){ document.querySelectorAll('.away').forEach(el => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }); }
/* 備份提醒：玩了一陣子（開箱 15 次以上）、兩週沒匯出備份碼，就在上方出現一條可以點的提醒；按 ✕ 一週內不再提 */
const BK_EVERY = 14 * 864e5, BK_SNOOZE = 7 * 864e5;
let bkNagEl = null, bkNagTry = 0;
function hideBkNag(){ if (bkNagEl){ bkNagEl.classList.remove('on'); const el = bkNagEl; bkNagEl = null; setTimeout(() => el.remove(), 400); } }
/* 更新內容：老玩家打開時說一次這次多了什麼（新玩家不用看，直接記成看過） */
const NEWS_VER = '20261216a';
const NEWS = ['新系列<b>台灣特有種</b>：台灣長臂金龜、台灣深山鍬形蟲，開箱就有機會抽到', '圖鑑等級 3 以上可以看<b>公母怎麼分、實際大小、分布地圖</b>', '飼育卡可以<b>依性別篩選</b>，最多 3 張<b>並排比較</b>', '設定裡新增<b>深色模式</b>；「存檔備份」可以<b>下載備份檔</b>，每天也會自動留一份'];
let newsTry = 0;
function maybeNews(){
  if (save.newsSeen === NEWS_VER) return;
  if (!save.pulls){ save.newsSeen = NEWS_VER; persist(); return; }
  if (document.body.classList.contains('modal-open') || quiz || pulling || coachOn || cabOpen || !sumoEl.hidden || !pinEl.hidden || document.querySelector('.sure-modal') || document.visibilityState !== 'visible'){ if (++newsTry <= 8) setTimeout(maybeNews, 8000); return; }
  save.newsSeen = NEWS_VER; persist();
  const m = document.createElement('div'), prev = document.activeElement;
  m.className = 'modal sure-modal news-modal on';
  // 每一則後面接「去看看」，直接帶到那個功能；標題下標更新日期
  const GO = [['cab', '打開櫃子'], null, ['breed', '去飼育'], ['set', '打開設定']];
  const dt = NEWS_VER.slice(0, 4) + '.' + NEWS_VER.slice(4, 6) + '.' + NEWS_VER.slice(6, 8);
  m.innerHTML = '<div class="sheet sure-card news-card" role="dialog" aria-modal="true" aria-labelledby="newsT"><b id="newsT">標本室更新了</b><small class="news-date">' + dt + ' 更新</small><ul>' + NEWS.map((t, n) => '<li>' + t + (GO[n] ? ' <button type="button" class="news-go" data-go="' + GO[n][0] + '">' + GO[n][1] + ' ›</button>' : '') + '</li>').join('') + '</ul><div class="sure-btns"><button class="btn go" type="button" data-s="1">知道了</button></div></div>';
  document.body.appendChild(m); document.body.classList.add('modal-open'); sfx.up();
  const end = () => { m.remove(); document.body.classList.remove('modal-open'); document.removeEventListener('keydown', key, true); if (prev && prev.focus) prev.focus({ preventScroll:true }); };
  const key = e => { if (e.key === 'Escape'){ e.stopPropagation(); end(); } };
  document.addEventListener('keydown', key, true);
  m.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g){ sfx.tap(); end(); const id = { sumo:'sumoBtn', ach:'achBtn', cab:'cabBtn', breed:'breedBtn', set:'setBtn' }[g.dataset.go]; setTimeout(() => { const b = $(id); if (b) b.click(); }, 250); return; }
    if (e.target === m || e.target.closest('[data-s]')){ sfx.tap(); end(); }
  });
  m.querySelector('[data-s]').focus({ preventScroll:true });
}
function maybeBkNag(){
  const now = Date.now();
  if ((save.pulls || 0) < 15 || now - (save.bkAt || 0) < BK_EVERY || now - (save.bkNag || 0) < BK_SNOOZE) return;
  // 正在開箱、猜剪影或開著視窗：等一下再試（最多試 6 次）
  if (document.body.classList.contains('modal-open') || quiz || pulling || coachOn){ if (++bkNagTry <= 6) setTimeout(maybeBkNag, 15000); return; }
  // 網頁在背景（切到別的分頁或 App）時先不出，等回來看得到再出，免得沒看到就被算成提醒過
  if (document.visibilityState !== 'visible'){
    const back = () => { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', back); setTimeout(maybeBkNag, 1200); };
    document.addEventListener('visibilitychange', back); return;
  }
  save.bkNag = now; persist();
  const d = document.createElement('div'); d.className = 'bk-nag';
  d.innerHTML = '<button class="bn-go" type="button"><i class="ico" style="--i:url(assets/icons/icon-19.png)"></i><span><b>進度只存在這個瀏覽器裡</b><small>點這裡匯出備份碼，換手機也能接著玩</small></span></button><button class="bn-x" type="button" aria-label="關閉提醒（一週內不再提醒）">✕</button>';
  d.querySelector('.bn-go').addEventListener('click', () => { hideBkNag(); openBk(); });
  d.querySelector('.bn-x').addEventListener('click', () => { sfx.tap(); hideBkNag(); });
  document.body.appendChild(d); bkNagEl = d;
  requestAnimationFrame(() => d.classList.add('on'));
  setTimeout(() => { if (bkNagEl === d) hideBkNag(); }, 14000);
}
function showAwayReport(){
  if (!awayReport) return;
  const h = awayReport.hours, el = document.createElement('div');
  el.className = 'away'; el.setAttribute('role', 'status');
  el.innerHTML = '<b>你不在的時候</b><small>離開了 ' + (h < 1 ? Math.round(h * 60) + ' 分鐘' : h < 48 ? Math.round(h) + ' 小時' : Math.round(h / 24) + ' 天') + '</small><ul>'
    + awayReport.items.slice(0, 5).map(it => '<li' + (it.hot ? ' class="hot"' : '') + '><i class="ico" style="--i:url(assets/icons/icon-' + it.icon + '.png)"></i>' + esc(it.text) + '</li>').join('')
    + '</ul><div class="away-btns">' + (awayReport.items.some(it => it.ex) ? '<button class="btn go" type="button" data-a="ex">去探險</button>' : '') + (awayReport.items.some(it => !it.ex) ? '<button class="btn' + (awayReport.items.some(it => it.ex) ? '' : ' go') + '" type="button" data-a="breed">去飼育室</button>' : '') + '<button class="btn" type="button" data-a="close">知道了</button></div>';
  document.body.appendChild(el);
  const topBar = document.querySelector('.top');
  if (topBar) el.style.top = Math.round(topBar.getBoundingClientRect().bottom + 10) + 'px';
  requestAnimationFrame(() => el.classList.add('on'));
  const close = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); };
  el.addEventListener('click', e => {
    const a = e.target.closest('button'); if (!a) return;
    sfx.tap(); close();
    if (a.dataset.a === 'breed') openBreed();
    if (a.dataset.a === 'ex') openEx('trip');
  });
}
persist(); renderBreedBadge(); renderExBtn();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden'){ save.lastSeen = Date.now(); persist(); } });
setInterval(() => {
  save.lastSeen = Date.now();
  breedSim(Date.now()); persist(); renderBreedBadge();
  if (breedModal.classList.contains('on')) renderBreed();
}, 30000);

/* ── 標本部位標註：等級越高解鎖越多部位，點了鏡頭會轉過去 ── */
const PART_LV = { head:1, leg:1, jaw:2, elytra:3, pronotum:4 };
const PART_TEXT = {
  stag: {
    jaw:['大顎', '雄蟲的大顎是打架用的，夾住對手再甩出去。內齒長在哪、有幾根，是分辨種類的重要線索。'],
    head:['頭', '觸角在中間折一下（膝狀），末端像梳子一樣張開，用來聞樹液和雌蟲的氣味。'],
    pronotum:['前胸背板', '頭後面那塊硬殼。同一種的雄蟲，體型越大，大顎和頭的比例就越誇張，這叫「異速生長」。'],
    elytra:['鞘翅', '最外面那對硬翅其實是保護殼，真正拿來飛的薄膜後翅摺在底下。'],
    leg:['腳', '六隻腳都長在胸部。前腳外側有鋸齒，挖土、抓樹皮都靠它。'],
    diff:'雌雄差很多：雌蟲的大顎短小，體型也小一大截。'
  },
  rhino: {
    jaw:['角', '角是頭部外骨骼長出來的，用來把對手撬起來翻倒。雌蟲大多沒有角。'],
    head:['頭', '口器像一把小刷子，用來舔樹液和熟透的水果，咬不動硬東西。'],
    pronotum:['前胸背板', '很多大型兜蟲的胸部也長角，和頭角合成一把鉗子。幼蟲期吃得越好，角就越長。'],
    elytra:['鞘翅', '硬殼底下摺著薄薄的後翅。有些兜蟲的鞘翅會隨濕度變色。'],
    leg:['腳', '腳尖的爪又粗又彎，抓住樹幹時硬拉都拉不下來。'],
    diff:'雌蟲沒有角，鞘翅摸起來常常比較粗糙。'
  },
  longhorn: {
    jaw:['觸角', '名字就是從這對長觸角來的。觸角一節一節的，可以靈活轉動去探路和找氣味。'],
    head:['頭', '大顎很有力，成蟲會啃樹皮和嫩枝；幼蟲則在木頭裡鑽出隧道。'],
    pronotum:['前胸背板', '胸部兩側常有尖刺。不少天牛會摩擦胸部發出「吱吱」聲嚇敵人。'],
    elytra:['鞘翅', '鞘翅上的花紋、斑點和凹凸是辨認種類的關鍵。'],
    leg:['腳', '腳底有一層毛墊，在光滑的樹枝上也爬得很穩。'],
    diff:'雄蟲的觸角通常比雌蟲長得多，有的長到身體的兩倍。'
  }
};
// 位置用模型的外框推算（u：沿身體長軸，往頭的方向為正；y：佔高度的比例；s：往側邊）
const PART_POS = { jaw:{ u:0.44, y:0.3, s:0 }, head:{ u:0.3, y:0.55, s:0 }, pronotum:{ u:0.14, y:0.8, s:0 }, elytra:{ u:-0.2, y:0.85, s:0 }, leg:{ u:0.05, y:0.15, s:0.45 } };
const PART_KEYS = ['jaw', 'head', 'pronotum', 'elytra', 'leg'];
const partsEl = $('parts'), ptipEl = $('partTip');
let shroomShy = 1;
let partFocus = null, partOpen = '', partsFor = -1;
function partInfo(spec){
  if (!spec || spec.parts === false) return null;
  const o = spec.parts || {}, group = (breedInfo(spec).group) || 'rhino';
  return { front:o.front || 1, text:PART_TEXT[group] || PART_TEXT.rhino, over:o.text || {}, pos:o.pos || {} };
}
function partLocal(key, info, dims){
  const p = Object.assign({}, PART_POS[key], info.pos[key] || {});
  const alongZ = dims.z > dims.x, L = alongZ ? dims.z : dims.x, W = alongZ ? dims.x : dims.z;
  const a = info.front * p.u * L, b = p.s * W;
  return alongZ ? new THREE.Vector3(b, p.y * dims.y, a) : new THREE.Vector3(a, p.y * dims.y, b);
}
function buildParts(){
  partsFor = active; partsEl.innerHTML = ''; closePart(true);
  const spec = specimens[active], info = partInfo(spec);
  if (!info) return;
  const lv = level(active);
  PART_KEYS.forEach(k => {
    const t = info.over[k] || info.text[k], need = PART_LV[k], b = document.createElement('button');
    b.type = 'button'; b.className = 'pt' + (lv < need ? ' lock' : ''); b.dataset.k = k;
    b.innerHTML = '<i></i><span>' + (lv < need ? 'Lv.' + need + ' 解鎖' : t[0]) + '</span>';
    b.setAttribute('aria-label', lv < need ? t[0] + '（Lv.' + need + ' 解鎖）' : t[0]);
    partsEl.appendChild(b);
  });
}
const _pv = new THREE.Vector3(), _pc = new THREE.Vector3();
function partWorld(key){
  const spin = current.userData.spin, info = partInfo(specimens[active]);
  return spin.localToWorld(partLocal(key, info, current.userData.dims));
}
function openPart(key){
  const spec = specimens[active], info = partInfo(spec), lv = level(active), need = PART_LV[key];
  const t = info.over[key] || info.text[key];
  partsEl.querySelectorAll('.pt').forEach(b => b.classList.toggle('on', b.dataset.k === key));
  partOpen = key;
  $('ptTitle').textContent = t[0];
  if (lv < need){
    $('ptText').textContent = '標本升到 Lv.' + need + ' 就能看這個部位的介紹。再抽到同一隻就會升級。';
    sfx.tap();
  } else {
    $('ptText').textContent = t[1] + (key === 'pronotum' ? ' ' + (info.over.diff || spec.diff || info.text.diff) : '');
    sfx.tap();
    // 鏡頭轉到看得到那個部位的方向
    const p = partWorld(key), c = current.position;
    let dx = p.x - c.x, dz = p.z - c.z;
    if (key === 'elytra'){ const s = partWorld('leg'); dx = s.x - c.x; dz = s.z - c.z; }
    partFocus = { theta:Math.atan2(dx, dz), phi:key === 'elytra' ? 0.55 : key === 'leg' ? 1.3 : 1.0, zoom:0.66 };
  }
  ptipEl.hidden = false;
}
function closePart(quiet){
  partOpen = '';
  ptipEl.hidden = true;
  partsEl.querySelectorAll('.pt.on').forEach(b => b.classList.remove('on'));
  if (!quiet && partFocus) partFocus = { theta:view.theta, phi:1.12, zoom:1, back:true };
}
partsEl.addEventListener('click', e => { const b = e.target.closest('.pt'); if (b) openPart(b.dataset.k); });
$('ptClose').addEventListener('click', () => { sfx.tap(); closePart(); });
// Esc、或在展台空白處點一下（不是拖曳），也能關掉部位說明
document.addEventListener('keydown', e => { if (e.key === 'Escape' && partOpen && !document.body.classList.contains('modal-open')) closePart(); });
{ let d0 = null;
  stage.addEventListener('pointerdown', e => { d0 = [e.clientX, e.clientY]; });
  stage.addEventListener('pointerup', e => { if (partOpen && d0 && Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) < 6) closePart(); d0 = null; }); }
function tickParts(now, dt){
  if (partFocus && !dragging){
    const k = 1 - Math.exp(-dt * 4);
    let d = partFocus.theta - view.theta; d = Math.atan2(Math.sin(d), Math.cos(d));
    view.theta += d * k; view.phi += (partFocus.phi - view.phi) * k; view.zoom += (partFocus.zoom - view.zoom) * k;
    view.vTheta = view.vPhi = 0;
    lastInput = now;
    if (partFocus.back && Math.abs(view.zoom - 1) < 0.01) partFocus = null;
    else if (partFocus.dz && Math.abs(view.zoom - partFocus.zoom) < 0.01) partFocus = null;
  }
  if (partOpen) lastInput = now;
  const show = !!current && current.userData.dims && owned(active) && !quiz && !pulling && appear >= 1 && !revealSpin && partInfo(specimens[active]) && !document.body.matches('.modal-open, .cab-on, .room-on, .sumo-on');
  partsEl.classList.toggle('off', !show);
  if (!show){ if (partOpen) closePart(true); return; }
  if (partsFor !== active || partsEl.dataset.lv !== String(level(active))){ buildParts(); partsEl.dataset.lv = level(active); }
  const W = vpW, H = vpH, mid = _pc.set(current.position.x, current.position.y + current.userData.height / 2, current.position.z);
  // 先算每個點的螢幕位置；太靠近的（例如頭很短的種類，大顎和頭疊在一起）互相推開，兩個都點得到
  const ptBtns = [...partsEl.querySelectorAll('.pt')], ptXY = ptBtns.map(b => { _pv.copy(partWorld(b.dataset.k)).project(camera); return [(_pv.x + 1) / 2 * W, (1 - _pv.y) / 2 * H]; });
  const PT_GAP = 38;
  for (let it = 0; it < 3; it++) for (let i = 0; i < ptXY.length; i++) for (let j = i + 1; j < ptXY.length; j++){
    const A = ptXY[i], B = ptXY[j]; let dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy);
    if (d >= PT_GAP) continue;
    if (d < 0.01){ dx = 1; dy = 0; d = 1; }
    const push = (PT_GAP - d) / 2; dx /= d; dy /= d;
    A[0] -= dx * push; A[1] -= dy * push; B[0] += dx * push; B[1] += dy * push;
  }
  ptBtns.forEach((b, bi) => {
    const p = partWorld(b.dataset.k), out = p.clone().sub(mid), toCam = camera.position.clone().sub(p);
    const x = ptXY[bi][0], y = ptXY[bi][1];
    b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    b.classList.toggle('back', out.dot(toCam) < 0);
    if (b.dataset.k === partOpen){
      // 說明框放在標本外側：點在標本右半邊就往右放、左半邊就往左放，不要蓋住正在講的部位
      const tw = ptipEl.offsetWidth, th = ptipEl.offsetHeight;
      _pv.copy(mid).project(camera); const cx = (_pv.x + 1) / 2 * W;
      let tx, ty;
      if (W < 600){ tx = (W - tw) / 2; const tb = document.querySelector('.ui .top'); ty = (tb ? tb.getBoundingClientRect().bottom : 70) + 8; }
      else { tx = x >= cx ? Math.max(x + 40, cx + W * 0.12) : Math.min(x - tw - 40, cx - W * 0.12 - tw); ty = y - th / 2; }
      tx = Math.min(W - tw - 10, Math.max(10, tx)); ty = Math.min(H - th - 10, Math.max(70, ty));
      ptipEl.style.transform = 'translate(' + tx.toFixed(0) + 'px,' + ty.toFixed(0) + 'px)';
    }
  });
  // 打光慢慢亮起來
  const want = save.lamp ? 0.85 : 0;
  headLight.intensity += (want - headLight.intensity) * Math.min(1, dt * 6);
  // 打光時光源在鏡頭旁慢慢繞小圈，殼上的反光會跟著移動，比較像拿著燈在看標本
  // 打光方向：1 正面（慢慢晃）、2 左側、3 右側、4 頂光
  if (save.lamp === 2) headLight.position.lerp(_lampP.set(-1.4, 0.35, 0.1), 0.08);
  else if (save.lamp === 3) headLight.position.lerp(_lampP.set(1.4, 0.35, 0.1), 0.08);
  else if (save.lamp === 4) headLight.position.lerp(_lampP.set(0, 1.6, -0.4), 0.08);
  else if (save.lamp && !reduce){ const t = now / 1000 * 0.5; headLight.position.set(0.6 + Math.sin(t) * 0.35, 0.8 + Math.cos(t * 0.7) * 0.2, Math.cos(t) * 0.3); }
  renderer.toneMappingExposure = 1.05 + headLight.intensity * 0.12;
}
// 鏡頭被放大、或轉到很高很低的角度時，右邊出現「回到原本視角」的小按鈕；展台上點兩下也可以
const viewResetBtn = document.createElement('button');
viewResetBtn.type = 'button'; viewResetBtn.className = 'view-reset'; viewResetBtn.hidden = true;
viewResetBtn.setAttribute('aria-label', '回到原本視角'); viewResetBtn.title = '回到原本視角（點兩下展台也可以）';
viewResetBtn.innerHTML = '<i aria-hidden="true">⟲</i><span>原本視角</span>';
document.body.appendChild(viewResetBtn);
function resetView(){ if (partOpen) closePart(true); partFocus = { theta:view.theta, phi:1.12, zoom:1, back:true }; sfx.tap(); }
viewResetBtn.addEventListener('click', resetView);
// 點兩下展台：還沒放大就推近看細節，已經放大就回到原本視角（觸控螢幕自己判斷點兩下）
function dblView(){
  if (quiz || pulling || document.body.matches('.modal-open, .cab-on, .room-on, .sumo-on, .quizzing')) return;
  if (view.zoom > 0.8 && !partOpen){ partFocus = { theta:view.theta, phi:Math.min(view.phi, 1.0), zoom:0.58, back:false, dz:true }; sfx.tap(); }
  else resetView();
}
stage.addEventListener('dblclick', e => { if (e.pointerType !== 'touch') dblView(); });
let tap1 = 0, tapX = 0, tapY = 0, tapD = null;
stage.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') tapD = [e.clientX, e.clientY, performance.now()]; });
stage.addEventListener('pointerup', e => {
  if (e.pointerType !== 'touch' || !tapD) return;
  const t = performance.now(), still = Math.hypot(e.clientX - tapD[0], e.clientY - tapD[1]) < 10 && t - tapD[2] < 300;
  tapD = null; if (!still){ tap1 = 0; return; }
  if (t - tap1 < 320 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 40){ tap1 = 0; dblView(); }
  else { tap1 = t; tapX = e.clientX; tapY = e.clientY; }
});
setInterval(() => {
  const off = (Math.abs(view.zoom - 1) > 0.06 || Math.abs(view.phi - 1.12) > 0.3) && !partOpen && !quiz && !pulling && !document.body.matches('.modal-open, .cab-on, .room-on, .sumo-on, .quizzing');
  if (viewResetBtn.hidden === off) viewResetBtn.hidden = !off;
  document.body.classList.toggle('zoomed', view.zoom < 0.85);   // 推近時，本週主題和便利貼淡一點，不要壓到標本
}, 300);
function syncLamp(){ $('lamp').setAttribute('aria-pressed', save.lamp ? 'true' : 'false'); const l = $('lamp').querySelector('span'); if (l) l.textContent = ['打光', '正面光', '左側光', '右側光', '頂光'][save.lamp || 0]; }
const _lampP = new THREE.Vector3(), LAMP_NAME = ['打光關閉', '打光：正面（深色標本的細節更清楚）', '打光：左側（看出表面的凹凸）', '打光：右側', '打光：頂光（像在標本燈下）'];
$('lamp').addEventListener('click', () => { save.lamp = ((save.lamp || 0) + 1) % 5; syncLamp(); sfx.tap();
  if (!save.lightHint){ save.lightHint = 1; toast('打光：每按一次換一個方向的燈，用來看清楚標本的光澤和凹凸，按到「關閉」就回到原本的光', 3600); }
  toast(LAMP_NAME[save.lamp], 1600); persist(); });
syncLamp();

/* ── 動畫迴圈 ── */
guardContext(renderer.domElement);
function guardContext(cv){
  cv.addEventListener('webglcontextlost', ctxLost);
  cv.addEventListener('webglcontextrestored', () => { persist(); location.reload(); });
}
function ctxLost(e){
  e.preventDefault();
  persist();
  if (document.getElementById('ctxNote')) return;
  const n = document.createElement('div'); n.id = 'ctxNote'; n.className = 'away on'; n.setAttribute('role', 'alert');
  n.innerHTML = '<b>畫面暫停了</b><small>進度已經存好</small><ul><li>手機切到別的 App 時，系統有時會收回 3D 畫面。</li></ul><div class="away-btns"><button class="btn go" type="button">重新載入</button></div>';
  n.querySelector('button').addEventListener('click', () => location.reload());
  document.body.appendChild(n);
  const topBar = document.querySelector('.top');
  if (topBar) n.style.top = Math.round(topBar.getBoundingClientRect().bottom + 10) + 'px';
}
let last = performance.now(), fxLevel = 0.4, fxHex = 0;
let gachaSince = 0;
function tick(now){
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!sumoEl.hidden){ sumoFrame(now, dt); requestAnimationFrame(tick); return; }
  if (!pinEl.hidden){ pinFrame(now, dt); requestAnimationFrame(tick); return; }
  if (!ltEl.hidden){ ltFrame(now, dt); requestAnimationFrame(tick); return; }
  if (!nestEl.hidden){ nestFrame(now, dt); requestAnimationFrame(tick); return; }
  if (!dragging){
    view.theta += view.vTheta;
    view.phi = clampPhi(view.phi + view.vPhi);
    view.vTheta *= 0.92;
    view.vPhi *= 0.92;
    // 閒置 3 秒後緩慢自轉
    if (!reduce && now - lastInput > 3000 && !shroomOn) view.theta += dt * 0.18;   // 有孢子菇時停下來，方便點
  }
  if (current){
    if (appear < 1) appear = Math.min(1, appear + dt * (revealSpin ? 1.4 : 2.2));
    const e = 1 - Math.pow(1 - appear, 3);
    current.scale.setScalar(revealSpin ? 0.2 + 0.8 * e : 0.9 + 0.1 * e);
    const sp = current.userData.spin;
    let pose = null;
    if (wakeOk && !dragging){
      pose = wakePose((now - wakeAt) / 1000);
      if (now - wakeAt > WAKE_MS){ wakeAt = now + 9000 + Math.random() * 8000; wakeAmp = 0.55; }   // 之後偶爾再動一下
    }
    const a = pose ? wakeAmp : 0;
    const ud0 = current.userData, rg = ud0.rig && !reduce ? ud0.rig : null;
    if (sp && rg){
      if (!dragging){ const c = homeActStep(dt, now / 1000, rg); rg.drive(dt, now / 1000, c); }
      homeActPose(sp, rg, e, revealSpin);
    } else if (sp){
      sp.rotation.y = (revealSpin ? (1 - e) * Math.PI * 4 : 0) + (pose ? pose.turn * a : 0);
      sp.rotation.z = pose ? pose.shiver * a : 0;
      sp.position.y = (revealSpin ? -0.5 * (1 - e) : 0) + (pose ? pose.hop * a : 0);
      const br = pose ? pose.breathe * a : 0;
      sp.scale.set(1 - br * 0.4, 1 + br, 1 - br * 0.4);
    }
    if (revealSpin && appear >= 1) revealSpin = 0;
    // 待命動作：標本出現後才自動加骨架（大模型要零點幾秒，不擋住出場動畫）；之後腳偶爾挪一下、觸角晃、大顎開合
    const ud = current.userData;
    if (ud.rig === undefined && appear >= 1 && !revealSpin && !window.__noRig){
      ud.rig = null; const g0 = current;
      setTimeout(() => { if (current !== g0){ delete g0.userData.rig; return; } g0.userData.rig = rigBeetle(g0) || false; actLog('rig'); if (g0.userData.rig){ homeActReset(); if (g0.userData.spin) g0.userData.spin.rotation.set(0, 0, 0); } }, 30);   // 出場動畫一結束就加骨架（以前等 0.6 秒）
    }
    if (revealGlow > 0){
      revealGlow = Math.max(0, revealGlow - dt * 0.75);
      setRevealGlow(current, Math.pow(revealGlow, 1.5) * 0.9);
    }
  }
  // 羽化光柱
  beam.visible = revealGlow > 0.01;
  if (beam.visible){
    beam.material.color.copy(fx.color);
    beam.material.opacity = Math.min(1, revealGlow * 1.3) * 0.55;
    beam.scale.set(0.6 + 0.4 * revealGlow, 1, 0.6 + 0.4 * revealGlow);
    beam.rotation.y += dt * 0.6;
  }
  // 展台光效
  fx.burst = Math.max(0, fx.burst - dt * 0.6);
  fxLevel += (fx.level - fxLevel) * Math.min(1, dt * 4);
  const pulse = 0.85 + 0.15 * Math.sin(now / 500);
  ringMat.color.copy(fx.color); glowMat.color.copy(fx.color); pMat.color.copy(fx.color);
  ringMat.opacity = Math.min(1, (0.2 + 0.45 * fxLevel) * pulse + fx.burst);
  // 像素模式：細細的半透明光圈會被打成一點一點、還會描上黑邊，看起來像灰塵，所以只留地面的光暈
  ring.visible = ring2.visible = !PIXEL.on;
  fxHex += (fx.hex - fxHex) * Math.min(1, dt * 3);
  ring2Mat.color.copy(fx.color);
  ring2Mat.opacity = Math.min(1, fxHex * 0.65 * pulse + fx.burst * 0.6);
  glowMat.opacity = Math.min(0.9, 0.1 + 0.35 * fxLevel + fx.burst * 0.5);
  pMat.opacity = Math.min(1, 0.06 + 0.3 * fxLevel + fx.burst * 0.6);
  if (!reduce){ ring.rotation.z += dt * 0.25; ring2.rotation.z -= dt * (0.15 + fx.burst * 3); }
  if (!reduce){
    const speedUp = 1 + fx.burst * 6;
    for (let k = 0; k < P; k++){
      pPos[k * 3 + 1] += pSpeed[k] * dt * speedUp * (0.5 + fxLevel);
      if (pPos[k * 3 + 1] > 3.4) seedParticle(k, false);
    }
    pGeo.attributes.position.needsUpdate = true;
  }
  // 孢子菇：長出來、輕輕搖、時間到就縮回去；猜剪影和開箱時不出現
  if (!shroomOn && now > shroomNext && !quiz && !pulling && !coachOn && booted && document.visibilityState === 'visible') spawnShroom(now);
  if (shroomOn){
    if (quiz || pulling){ despawnShroom(now); }
    else {
      const age = (now - shroomBorn) / 1000, g = Math.min(1, age / 0.6);
      const grow = reduce ? 1 : 1 + 2.70158 * Math.pow(g - 1, 3) + 1.70158 * Math.pow(g - 1, 2);
      const fade = age > SHROOM_LIFE ? Math.max(0, 1 - (age - SHROOM_LIFE) / 1.5) : 1;
      // 看部位特寫、或鏡頭推很近時，孢子菇縮小讓開，不要擋住標本
      shroomShy += ((partOpen || view.zoom < 0.8 ? 0 : 1) - shroomShy) * Math.min(1, 0.016 * 8);
      shroom.scale.setScalar(Math.max(0.001, 2.1 * grow * fade * shroomShy));
      tickShroom(now);
      shroomHalo.material.opacity = 0.3 + 0.2 * Math.sin(now / 300);
      if (fade <= 0) despawnShroom(now);
    }
  }
  // 開箱畫面或飼育室整個蓋住主畫面時（打開 0.9 秒後），主畫面不用再畫，省一半的效能
  if (gachaEl.classList.contains('on') || document.body.classList.contains('room-on')){ if (!gachaSince) gachaSince = now; if (now - gachaSince > 900){ requestAnimationFrame(tick); return; } }
  else gachaSince = 0;
  tickParts(now, dt);
  diorama.tick(now);
  updateCamera(); placeEmblem();
  renderMain(scene, camera);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

/* ── 圖鑑完成：結局畫面、稱號、金色蛹 ── */
const doneModal = $('doneModal');
function checkComplete(){
  if (save.complete || ownedCount() < N) return;
  save.complete = Date.now();
  persist();
  renderDex();
  const ring = $('doneRing');
  ring.querySelectorAll('.ico').forEach(e => e.remove());
  specimens.forEach((s, n) => {
    const a = n / N * Math.PI * 2 - Math.PI / 2, ic = document.createElement('i');
    ic.className = 'ico';
    ic.style.cssText = '--i:url(assets/icons/icon-' + iconOf(s, n) + '.png);left:' + (50 + 42 * Math.cos(a)) + '%;top:' + (50 + 42 * Math.sin(a)) + '%;animation-delay:' + (n * 90) + 'ms';
    ring.appendChild(ic);
  });
  pupaSkin('GOLD');
  // 金色蛹用跟加載畫面同一套像素畫法，換成金色的色階
  if (window.SKELIO_PUPA){ window.SKELIO_PUPA($('donePupa'), ['#fff9dc', '#ffe68e', '#f3c24c', '#d89b22', '#aa6f12', '#7a4b0a', '#4f2f05'], 0.45); ring.classList.add('px'); }
  $('doneText').textContent = '你收集了全部 ' + N + ' 種標本！獲得稱號「素樞標本師」，並解鎖隱藏的金色蛹：之後每次開箱，都會從金色的蛹開始羽化。';
  sfx.open('SSR');
  doneModal.classList.add('on');
  doneModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}
function closeDone(){ doneModal.classList.remove('on'); doneModal.setAttribute('aria-hidden', 'true'); document.body.classList.remove('modal-open'); }
$('doneClose').addEventListener('click', () => { sfx.tap(); closeDone(); });

/* ── 新手引導（第一次來才出現） ── */
const COACH = [
  { el:'wallet', text:'這是你的<b>孢子錢包</b>。開箱要花孢子，每天簽到、做任務、玩猜剪影都能拿到。' },
  { el:'pull',   text:'點「開箱」撥開泥土，會挖出<b>成蟲、幼蟲或卵</b>。<b>第一抽保證是 SR 以上的成蟲！</b>存夠孢子還能十連抽。' },
  { el:'breedBtn', text:'挖到的卵和幼蟲會放進卵盒，到<b>飼育室</b>把牠養到出土，就會收進圖鑑。' },
  { el:'cabBtn', text:'收集到的標本會放進<b>標本櫃</b>。點這個小木櫃打開，點卡片就能查看；重複抽到會升級、解鎖更多資料。' }
];
let coachOn = false;
function runCoach(done){
  coachOn = true;
  let step = 0;
  const spot = $('coachSpot'), bub = $('coachBubble'), block = $('coachBlock');
  [spot, bub, block].forEach(e => { e.hidden = false; });
  // 介面剛出現時還在滑進來，位置會變：引導開著的期間每 0.25 秒重新對準一次
  let lastKey = '';
  function pos(){
    const r = $(COACH[step].el).getBoundingClientRect(), pad = 8;
    const key = [step, r.left, r.top, r.width, r.height, innerWidth, innerHeight].map(Math.round).join();
    if (key === lastKey) return; lastKey = key;
    spot.style.left = (r.left - pad) + 'px'; spot.style.top = (r.top - pad) + 'px';
    spot.style.width = (r.width + pad * 2) + 'px'; spot.style.height = (r.height + pad * 2) + 'px';
    const bw = bub.offsetWidth, bh = bub.offsetHeight;
    let top = r.bottom + 18;
    if (top + bh > innerHeight - 10) top = r.top - bh - 18;
    bub.style.left = Math.min(Math.max(10, r.left + r.width / 2 - bw / 2), innerWidth - bw - 10) + 'px';
    bub.style.top = Math.max(10, top) + 'px';
  }
  function place(){
    $('cbText').innerHTML = COACH[step].text;
    $('cbStep').textContent = (step + 1) + ' / ' + COACH.length;
    $('cbNext').textContent = step === COACH.length - 1 ? '開始收集！' : '下一步';
    $('cbBack').hidden = step === 0;
    $('cbDots').innerHTML = COACH.map((c, n) => '<i' + (n === step ? ' class="on"' : n < step ? ' class="done"' : '') + '></i>').join('');
    lastKey = ''; pos();
  }
  const follow = setInterval(pos, 250);
  function finish(){
    coachOn = false; clearInterval(follow);
    [spot, bub, block].forEach(e => { e.hidden = true; });
    window.removeEventListener('resize', place);
    save.tutorial = 1;
    persist();
    if (done) done();
  }
  $('cbNext').onclick = () => { sfx.tap(); step++; if (step >= COACH.length) finish(); else place(); };
  $('cbSkip').onclick = () => { sfx.tap(); finish(); };
  $('cbBack').onclick = () => { if (step > 0){ sfx.tap(); step--; place(); } };
  window.addEventListener('resize', place);
  place();
}

/* ── 開場：介面準備好就收起（不等模型）；模型還在下載時，畫面中間顯示「整理標本中… %」 ── */
let booted = false, bootModel = false, bootShown = 0;
const bootT0 = performance.now();
// 進度條：第一隻標本佔 35%，造景模型佔 65%；數字慢慢追上真正的進度，不會一下跳滿
// 用時間算（不是每一幀）：手機在載入時掉幀，進度條也不會因此拖慢開場
let bootLast = performance.now();
(function bootTick(){
  if (booted) return;
  const now = performance.now(), dt = Math.min(0.25, (now - bootLast) / 1000); bootLast = now;
  const real = (bootModel ? 0.35 : 0.3 * bootDLFrac) + 0.65 * (propLoad.done / propLoad.total);
  const k = real >= 0.999 ? 9 : 3;   // 全部載完就快速收尾（約 0.4 秒）
  bootShown += Math.max(0.03 * dt, (real - bootShown) * (1 - Math.exp(-k * dt)));
  bootShown = Math.min(bootShown, real >= 0.999 ? 1 : real + 0.02);
  const f = $('bootFill'); if (f) f.style.width = (bootShown * 100).toFixed(1) + '%';
  const m = $('bootMsg'); if (m && bootShown > 0.01) m.textContent = '標本甦醒中… ' + Math.floor(bootShown * 100) + '%';
  if ((bootModel && propLoad.ready && bootShown >= 0.99) || performance.now() - bootT0 > 25000) bootFinish();
  else requestAnimationFrame(bootTick);
})();
// 原本的 bootDone：第一隻標本好了（或介面好了）就呼叫；現在只記下來，等造景也載完才真的收起
function bootDone(){ bootModel = bootModel || !!current || booted; }
function bootFinish(){
  if (booted) return;
  booted = true; propsHomeOpen();
  const f = $('bootFill'); if (f) f.style.width = '100%';
  // 開場後先把「第一次才會用到」的著色器編好：開箱畫面、還沒收集的剪影材質（不然第一次開箱、第一次滑到沒收集的會卡一下）
  setTimeout(() => (window.requestIdleCallback || (f => f()))(() => {
    pupa3d.warm();
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), shadowMat); m.layers.mask = 0xffff; scene.add(m);
    try { renderer.compile(scene, camera); } catch (e){}
    scene.remove(m); m.geometry.dispose();
  }, { timeout:4000 }), 3500);
  setTimeout(() => whenCalm(makeExArt), 6000);   // 探險畫面的小插圖等閒下來再拍好（會另開一個 3D 畫面，開場時做會卡）
  $('boot').classList.add('off'); actLog('bootoff'); homeT4 = Math.max(homeT4, performance.now() + HOME_FIRST_MS);
  setTimeout(() => {
    if (!save.tutorial && !save.pulls){ save.newsSeen = NEWS_VER; runCoach(dailyCheckIn); }
    else { dailyCheckIn(); setTimeout(showAwayReport, 900); setTimeout(maybeNews, 2600); setTimeout(maybeBkNag, 6000); }
    setTimeout(() => { checkAch(); checkTasks(); }, 1500);
  }, 750);   // 加載畫面淡出要 0.6 秒，等它完全消失再開始新手引導
}

$('pull10Cost').textContent = (PULL_COST * MULTI).toLocaleString('en-US');
renderDex();
renderQuizBtn();
renderAchCount();
// 朋友分享的連結指到一隻還沒收集的甲蟲：開場後說明一下，不然只看到「？？？」會不知道為什麼
const sharedIdx = (location.hash.length > 1 || /[?&](id|code)=/.test(location.search)) ? indexFromHash() : -1;
let sharedKey = ''; try { sharedKey = decodeURIComponent(location.hash.slice(1)); } catch (e){}
sharedKey = sharedKey || new URLSearchParams(location.search).get('id') || new URLSearchParams(location.search).get('code') || '';
// 重新整理、或是從站內跳過來的不算（遊戲自己會在網址加上 #編號）
const navType = (performance.getEntriesByType && (performance.getEntriesByType('navigation')[0] || {}).type) || '';
const fromOutside = navType !== 'reload' && navType !== 'back_forward' && !(document.referrer && document.referrer.indexOf(location.origin) === 0);
const sharedLocked = fromOutside && sharedIdx >= 0 && !owned(sharedIdx) && (specimens[sharedIdx].code === sharedKey || specimens[sharedIdx].name === sharedKey);
show(indexFromHash());
setTimeout(bootDone, 700);
if (sharedLocked){
  const k = 'skelio.shared.' + specimens[sharedIdx].code; let seen = false;
  try { seen = !!localStorage.getItem(k); localStorage.setItem(k, '1'); } catch (e){}
  if (!seen) setTimeout(() => toast('有人分享了這隻甲蟲給你！開箱就有機會挖到牠', 4200), save.tutorial || save.pulls ? 1800 : 600);
}
// 離線快取（sw.js）：看過的模型和圖片存在裝置裡，下次打開不用重新下載。只有 https 或本機網址能用
if ('serviceWorker' in navigator && window.isSecureContext){
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}   // 快取裡已有模型時會更早收起（模型載好就收）
})();
