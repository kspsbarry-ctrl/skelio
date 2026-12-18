/* 素樞 SKELIO 英文介面（從 game.js 拆出來：只有切到 English 的人才會下載）。改了之後跑 bash build.sh */
(function(){
const LANG_EN = true;
(function i18n(){
  if (!LANG_EN) return;
  document.documentElement.classList.add('en'); document.documentElement.lang = 'en';
  document.documentElement.lang = 'en';
  const NAMES = { '1000':'Giraffe Stag Beetle', '1601':'Palawan Giant Stag', 'HXM':'Hexarthrius Stag Beetle', 'JBF':'Giant Stag Beetle', 'BNY':'Moellenkamp\'s Atlas Beetle', 'LLC':'Tithoes Longhorn', '0800':'Mars Rhino Beetle', '1500':'Eupatorus Rhino Beetle', '1200':'Titan Beetle', '1100':'Rainbow Stag Beetle', 'RBB':'Rainbow Stag (Blue)', 'RGR':'Rainbow Stag (Red-Green)', 'JWL':'Bicolored Jewel Beetle', 'GRB':'Red-skirted Ground Beetle', 'REX':'Jason\'s Rhino Beetle', 'SAG':'Giant Oryctes Beetle', 'SCP':'Emperor Scorpion' };
  const D = {
    '實體昆蟲標本 · 3D 圖鑑':'Real insect specimens · 3D field guide', '標本甦醒中…':'Waking specimens…', '網路好像比較慢，還在下載中…':'Slow network, still downloading…', '重新整理':'Reload',
    '素樞':'SKELIO', '甲蟲標本室':'Beetle Specimen Room', '圖鑑':'Dex', '素樞標本師':'SKELIO Curator', '任務':'Tasks', '飼育':'Breed', '設定':'Settings',
    '甲蟲像素 開':'Pixel beetles: on', '甲蟲像素 關':'Pixel beetles: off', '音效 開':'Sound: on', '音效 關':'Sound: off', '配樂 開':'Music: on', '配樂 關':'Music: off',
    '大字 開':'Large text: on', '大字 關':'Large text: off', '出土提醒 開':'Emergence alerts: on', '出土提醒 關':'Emergence alerts: off', '音量':'Volume',
    '存檔備份':'Backup', '加到主畫面':'Add to home screen', '重看教學':'Replay tutorial', '素樞 IG':'SKELIO Instagram', '重置圖鑑':'Reset dex', '✦ 異色':'✦ Shiny',
    '介紹':'About', '購買':'Buy', '實體標本':' specimen', '分享圖卡':'Share card', '分享':'Share', '打光':'Light', '正面光':'Front light', '左側光':'Left light', '右側光':'Right light', '頂光':'Top light',
    '十連':'×10', '開 箱':'Open', '猜剪影':'Silhouette', '相撲':'Sumo', '探險':'Explore', '標本櫃':'Cabinet', '編號':'No.', '稀有度':'Rarity', '系列':'Series', '已收集':'Owned', '搜尋名稱':'Search names',
    '這是哪一隻？':'Which one is this?', '離開':'Leave', '甲蟲相撲':'Beetle Sumo', '道場':'Dojo', '甲蟲上場中…':'Beetles entering…', '選一隻甲蟲上場':'Pick a beetle', '開戰':'Fight',
    '下挑戰書':'Challenge', '傳給朋友':'Send to a friend', '挑':'Lift', '夾':'Pinch', '推':'Push', '剋':'beats',
    '看對手的架勢出招，抓準時機發力，把牠推下木頭！':'Read your rival\'s stance, time your strike, push it off the log!',
    '指針到中間時點畫面任何地方（或按空白鍵）發力！':'Tap anywhere (or Space) when the needle hits the middle!',
    '再來一場':'Rematch', '分享戰績':'Share result', '回道場':'Back to dojo', '機率說明':'Drop rates', '關閉':'Close', '收起':'Close', '收起 ▾':'Hide ▾', '展開 ▴':'Show ▴',
    '每一抽都是獨立計算的。以下是目前的實際設定。':'Every pull is independent. These are the actual current rates.',
    '匯出備份碼':'Export backup code', '匯入備份碼':'Import backup code', '產生轉移連結':'Create transfer link', '用這個備份碼還原':'Restore from this code',
    '遠征':'Expedition', '聯賽':'League', '標本館':'Museum', '限定':'Limited', '任務與成就':'Tasks & Achievements', '今日任務':'Today\'s tasks', '委託':'Requests', '系列收集':'Series', '成就':'Achievements',
    '‹ 層架':'‹ Shelf', '飼育室':'Breeding Room', '卡冊':'Card album', '飼育箱':'Breeding box', '飼育筆記':'Breeding notes', '開箱中…':'Opening…', '略過':'Skip', '上一步':'Back', '下一步':'Next', '圖鑑完成！':'Dex complete!', '太棒了':'Awesome',
    '再抽一次':'Pull again', '再十連':'Pull ×10 again', '收進圖鑑':'Add to dex', '全部挖開':'Dig all', '十連抽結果':'×10 results', '全部挖開了':'All dug up',
    '成蟲':'Adult', '幼蟲':'Larva', '卵':'Egg', '派出遠征隊':'Send out', '待命中':'Standing by', '收門票':'Collect tickets', '去相撲':'Go to sumo', '交付':'Deliver', '已領取':'Claimed',
    '原本視角':'Reset view', '跳過 ›':'Skip ›', '點一下收下':'Tap to collect', '還沒有備份過':'No backup yet', '可以放卵':'Ready for an egg', '空瓶':'Empty', '點一下開始':'Tap to start', '長得很好':'Doing well',
    '出土了！':'Emerged!', '有蟎或霉':'Mites or mold', '木屑快吃完':'Running out of substrate', '溫度不對':'Wrong temperature', '噴霧':'Mist', '全部噴':'Mist all', '等卵中':'Waiting for egg',
    '本週主題':'This week', '機率提高':'boosted', '開箱紀錄':'Pull history', '抽到什麼':'What you get', '稀有度與保底':'Rarity & pity', '異色與卵':'Shinies & eggs', '長期目標':'Long-term',
    '未收集':'Not owned', '尚未發現':'Not found yet', '？？？':'???', '今天的勝場獎勵拿完了':'No more win rewards today', '平手':'Draw', '判定勝！':'Win on points!', '推下去了！':'Pushed off!', '被推下去了…':'Pushed off…', '判定輸了':'Lost on points',
    '繼續撥開泥土':'Keep brushing the soil', '看到蛹室了':'Pupal chamber in sight', '快挖開了！':'Almost there!', '標本埋在土裡':'The specimen is buried',
    '成蟲展示缸 ›':'Display tank ›', '展示缸':'tank', '前往成蟲展示缸':'Go to display tank', '放果凍':'Add jelly', '今天餵過了':'Fed today', '‹ 回層架':'‹ Shelf', '牆面顏色':'Wall colour', '買過的可以隨時換':'switch any time once bought', '使用中':'In use', '換上':'Use', '鼠尾草綠':'Sage', '奶茶米':'Latte', '霧藍':'Mist blue', '乾燥玫瑰':'Dusty rose', '深林':'Forest', '產地':'Origin', '持有':'Owned', '等級':'Rarity', '收藏':'Level', '學名':'Latin', '已滿級':'Max level', '體長與產地':'size & origin', '標本介紹':'specimen notes', '金框圖鑑卡':'gold card', '滿級光效':'max-level glow',
    '再抽到會換成孢子':'duplicates turn into spores', '拖曳移位':'drag to move', '貼兩下歸位':'double-tap to reset', '點兩下歸位':'double-tap to reset',
    '印尼':'Indonesia', '弗洛勒斯島':'Flores', '蘇門答臘':'Sumatra', '婆羅洲':'Borneo', '東南亞':'SE Asia', '印度至菲律賓':'India to the Philippines', '南美洲':'South America', '北部':'north',
    '法屬圭亞那':'French Guiana', '雨林':'rainforest', '熱帶雨林':'rainforest', '澳洲':'Australia', '昆士蘭':'Queensland', '紅綠血統':'red-green line', '藍紫血統':'blue-violet line',
    '熱帶森林地表':'tropical forest floor', '秘魯':'Peru', '亞馬遜流域':'Amazon basin', '緬甸':'Myanmar', '欽邦高地':'Chin Hills', '菲律賓':'Philippines', '巴拉望島':'Palawan',
    '燈誘採集':'Light trapping', '配對':'Pair', '去培育室配對 ›':'Pair in the nursery ›', '培育室':'Nursery', '交配箱':'Mating case', '培養皿':'Petri dish', '基因圖鑑':'Gene dex', '基因實驗室':'Gene lab', '💞 配對':'💞 Pair', '🔬 實驗室':'🔬 Lab', '🧬 圖鑑':'🧬 Dex', '布置培育室中…':'Setting up the nursery…', '累代配對':'Breeding pairs', '夜間燈誘採集':'Night light trapping', '夜晚的森林':'Night forest', '架設燈具中…':'Setting up the lamp…', '點燈開始':'Light up', '再來一次':'Again', '收工':'Pack up', '採集中':'Collecting', '今晚的收穫':'Tonight\'s haul', '出發':'Go', '整姿':'Pinning', '標本製作':'Specimen pinning', '整姿台':'Pinning board', '俯視':'Top view', '標本':'Specimen', '標本台':'Pinning board', '開始製作':'Start pinning', '製作中':'Pinning', '斜看':'Angled', '拖曳空白的地方可以轉動視角，從各個角度看甲蟲。':'Drag an empty spot to turn the view and see the beetle from every side.', '開始整姿':'Start pinning', '全部拔起':'Pull all pins', '再做一次':'Again', '換一隻':'Pick another', '選一隻做成標本':'Pick a beetle to mount', '未製作':'Not mounted', '整姿中':'Pinning', '從軟化箱取出中…':'Taking it out of the relaxing box…',
    '🔬 基因實驗室':'🔬 Gene lab', '基因培養':'Genetics', '後代預測':'Offspring forecast', '黑化':'Melanic', '紅化':'Rufous', '白化':'Leucistic', '光澤':'Gloss', '強光澤':'High gloss', '暗紅':'Wine red', '珍珠':'Pearl', '巨顎':'Giant jaws', '寬體':'Broad body', '怪力':'Mighty', '野生型':'Wild type', '體型潛力':'Size potential', '大顎／角':'Jaws / horn', '體寬':'Body width', '耐力':'Stamina', '定序後才知道':'Sequence to reveal', '還沒養出來':'Not bred yet', '誘變照射（80 孢子）':'Mutagen (80 spores)', '定序（40 孢子）':'Sequence (40 spores)', '定序基因（40 孢子）':'Sequence genes (40 spores)',
    '西非':'West Africa', '非洲及阿拉伯半島':'Africa & Arabia', '非洲':'Africa', '熱帶地區':'tropics'
  };
  const RX = [
    [/(\d[\d,]*) 孢子/g, '$1 spores'], [/孢子/g, 'spores'], [/再 (\d+) 抽保底/g, 'pity in $1'], [/下一抽保底 SR/g, 'next pull: SR guaranteed'], [/連續第 (\d+) 天/g, 'day $1 streak'],
    [/每日簽到/g, 'Daily check-in'], [/還有 (\d+) 天/g, '$1 days left'], [/持有 ×(\d+)/g, 'owned ×$1'], [/館長 Lv\.(\d+)/g, 'Curator Lv.$1'], [/力 (\d+)/g, 'Power $1'], [/擅長/g, 'Good at '],
    [/飼育瓶 (\d+)/g, 'Jar $1'], [/^瓶 (\d+)$/g, 'Jar $1'], [/遠征隊 (\d+)/g, 'Team $1'], [/(\d+)齡/g, 'L$1'], [/體長/g, 'Length'], [/成就解鎖/g, 'Achievement'], [/明天再來/g, 'Come back tomorrow'], [/今天再贏 (\d+) 場有獎勵/g, '$1 more rewarded wins today'],
    [/再 (\d+) 隻滿級/g, '$1 more to max'], [/（再抽到 (\d+) 次）/g, ' (pull $1 more)'], [/ 解鎖/g, ' unlocks '], [/約 (\d+) 多 mm/g, '~$1+ mm'], [/鍬形蟲系列/g, 'Stag series'], [/兜蟲系列/g, 'Rhino series'], [/奇珍異蟲/g, 'Oddities'], [/鍬形蟲/g, 'Stag'], [/兜蟲/g, 'Rhino']
  ];
  const sp = (window.SKELIO && window.SKELIO.specimens) || [];
  sp.forEach(s => { const en = NAMES[s.code]; if (!en) return; if (s.name) D[s.name] = en; if (s.short && !D[s.short]) D[s.short] = en; });
  const keys = Object.keys(D).filter(k => k.length > 1).sort((a, b) => b.length - a.length);
  const HAN = /[一-鿿]/;
  const tr = t => {
    if (!HAN.test(t)) return t;
    const k = t.trim(); if (D[k]) return t.replace(k, D[k]);
    let o = t; for (const k2 of keys) if (o.includes(k2)) o = o.split(k2).join(D[k2]);
    RX.forEach(([a, b]) => { o = o.replace(a, b); });
    return o;
  };
  const doNode = n => {
    if (n.nodeType === 3){ const v = n.nodeValue, o = tr(v); if (o !== v) n.nodeValue = o; return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.tagName === 'TEXTAREA') return;
    ['title', 'aria-label', 'placeholder'].forEach(a => { const v = n.getAttribute(a); if (v && HAN.test(v)){ const o = tr(v); if (o !== v) n.setAttribute(a, o); } });
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let c;
    while ((c = w.nextNode())){ if (c.nodeType === 3){ const v = c.nodeValue, o = tr(v); if (o !== v) c.nodeValue = o; } else if (c.tagName !== 'TEXTAREA') ['title', 'aria-label', 'placeholder'].forEach(a => { const v = c.getAttribute(a); if (v && HAN.test(v)){ const o = tr(v); if (o !== v) c.setAttribute(a, o); } }); }
  };
  const run = () => { doNode(document.body); new MutationObserver(ms => ms.forEach(m => { if (m.type === 'characterData') doNode(m.target); else m.addedNodes.forEach(doNode); if (m.type === 'attributes') doNode(m.target); }))
    .observe(document.body, { subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['title', 'aria-label', 'placeholder'] }); };
  if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
  const t0 = document.title; document.title = tr(t0);
})();
})();
