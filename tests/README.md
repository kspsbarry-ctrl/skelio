# 自動測試

每支腳本打開本機的遊戲（http://localhost:8123），用預先寫好的存檔操作一輪，最後印出頁面上的 JavaScript 錯誤（`[]` 表示沒有錯誤）。截圖存在 `tests/out/`。

```
bash build.sh          # 先產生 .min 檔
bash tests/run.sh      # 全部
bash tests/run.sh smoke breed
```

| 腳本 | 測什麼 |
|---|---|
| smoke | 首頁開起來、沒有錯誤 |
| room | 開箱、飼育室、相撲畫面 |
| uxaudit | 各畫面按鈕有沒有超出畫面（`node uxaudit.js sizes 0`） |
| breed | 飼育室筆記、羽化不全、培育室配對、實驗室、基因圖鑑 |
| lighttrap | 夜間燈誘：選燈、暫停、結算 |
| quiz-sumo | 猜剪影、相撲一場 |
| pin-guide | 標本製作的新手引導圈 |
| explore | 探險各分頁 |
| cabinet-cards | 標本櫃系列分隔、飼育卡篩選與比較、收齊獎勵牆 |
| dex-content | 圖鑑的公母差異、實際大小、分布地圖 |
| backup | 存檔備份：下載備份檔、自動備份、錯誤紀錄 |
| taiwan | 台灣特有種三隻在首頁載得出來 |
| english | 英文介面 |
| memory | 進出飼育室四次，記憶體不會一直漲 |

需要 node 和 playwright（`npm i -D playwright`）。在雲端環境裡已經裝好了 Chromium。
