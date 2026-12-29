# 白堊之花：騎士團的煉金委託

AI 課程期末實作｜2D 像素探索 RPG × Random Forest 分類｜繁體中文

一個單場景、約 3–8 分鐘的遊戲。西風騎士團委託阿貝多製作支援騎士訓練與作戰的虛構煉金藥劑。玩家作為實驗助手，找出可莉的密碼、讀取研究數據、分析參數，透過已訓練的 AI 模型完成實驗。

## Portfolio｜技術摘要

- **Full-stack AI application:** HTML/CSS/JavaScript frontend with a Python FastAPI backend, same-origin API integration and Render deployment configuration.
- **ML pipeline:** 3,000 synthetic educational samples, stratified train/test split (2,250/750), scikit-learn RandomForestClassifier, serialized model artifact and inference probabilities.
- **Evaluation:** recorded test accuracy 92.4% and Macro-F1 0.921 on the synthetic held-out dataset; not evidence of real-world chemical effectiveness.
- **API:** `GET /health`, `GET /api/metrics`, `POST /api/predict`; Pydantic validates input types and ranges.
- **Testing:** API tests, JavaScript game-logic tests and browser integration tests; see [測試報告](docs/測試報告.md) for the recorded results.
- **UX/data:** responsive layout, sprite animation, localStorage persistence and CSV export.

本作可作為 AI 應用整合、模型訓練與部署、API 設計及軟體驗證的課程作品。現有原始碼 repository 為私人；公開展示前仍需確認素材使用權限。

## 先玩起來（Windows、macOS 或 Linux）

先解壓縮完整資料夾，請用 Python 3.12。不要直接雙擊 index.html，因為遊戲需要 Python 後端。

Windows PowerShell：

    py -3.12 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe train.py
    .\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000

Linux / macOS：

    python3.12 -m venv .venv
    .venv/bin/python -m pip install -r requirements.txt
    .venv/bin/python train.py
    .venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port 8000

再打開 http://127.0.0.1:8000。已有相符依賴與附帶 model/forest.joblib 時可直接啟動；重新執行 train.py 可重現訓練。無需任何付費 API 或金鑰。

## 怎麼玩（v2）

首次進入先輸入助手暱稱，閱讀四幕序章。可以跳到操作說明；已玩過的玩家可以繼續本機存檔或重看故事。進入實驗室後，新手導航會依進度高亮下一個物件，提示操作。此為本機暱稱登記，不是真實帳號驗證。

1. 登入、看完故事並進入實驗室，探索星圖、藥瓶架、研究桌，數量會記在手帳。
2. 按可莉的便條順序輸入三位數密碼，解鎖舊研究數據。
3. 解讀穩定區間與樣本平均值，決定溫度、元素力濃度、攪拌次數。
4. 開始實驗。後端提供三種品質的分類結果與模型機率。
5. 可以重做不同的實驗、查看紀錄、匯出 CSV。提交最近一次結果觸發三種結局之一。
6. 點「AI 模型報告」查看實際訓練與測試數量、準確率、Macro-F1、混淆矩陣。

進度只存在當前瀏覽器的 localStorage，無需登入或資料庫。重新開始會清除本輪進度。左鍵點物件時 NPC 會移動、停下、思考；旁邊移動游標可以看到原本的視線方向。

## 從 v1 更新

若原本已經啟動成功，只需把 v2 更新包中的 static 資料夾合併進原專案，覆蓋 index.html、style.css、game.js 三個檔案。重新整理網頁（Ctrl + F5）。不用再次安裝套件、不用重新訓練模型，且保留原本同網域的遊戲存檔。

## 專案結構

- static/albedo.png — 12/20 原版 PNG，不重新生成（8 欄 × 11 列，每格 192 × 208）。
- static/animations.json — 從原始 GIF 取回的九組幀時序及視線配置。
- static/lab.svg — 新繪製的像素煉金室；沒有替換角色。
- static/index.html、style.css、game.js — 響應式介面與探索、互動、動畫、好感度、結局。
- train.py — 產生教育用合成資料、分層切分訓練/測試、訓練並儲存 RandomForestClassifier。
- model/dataset.csv — 3,000 筆資料，含 train/test 標記。
- model/forest.joblib、metrics.json — 實際模型、評估報告。
- app.py — FastAPI，同網域的網頁與 POST /api/predict；讀真實模型並呼叫 predict / predict_proba。
- tests/ — 後端、JS 流程及完整瀏覽器測試腳本。
- docs/ — 課堂解說與原始動畫紀錄。
- render.yaml、.python-version、requirements.txt — Render Web Service 設定。

## 部署到 Render（免費 Web Service）

1. 建立**私人 GitHub repository**，把解壓縮後的專案檔案上傳到 repo 根目錄（不包含 .venv）。保留 .python-version 和 render.yaml。
2. 登入 Render，New → Web Service → 選擇自己的 GitHub repo。
3. 選 Python 3、Free 方案，Root Directory 留空。
4. Build Command: `pip install -r requirements.txt && python train.py`
5. Start Command: `uvicorn app:app --host 0.0.0.0 --port $PORT`
6. Health Check Path: `/health`。也可選 Render Blueprint 讀取 render.yaml。
7. 部署完成後，開啟 Render 提供的網址。第一次冷啟動可能需要等待。不要選 Static Site，因為模型必須真正於 Python 後端推論。

官方部署說明：https://render.com/docs/deploy-fastapi
免費方案限制：https://render.com/docs/free

請先確認公開展示權限：本作是非官方同人課程實作，原神角色與世界觀屬於原權利人。原圖與生成像素寵物出自使用者的 12/20 私人製作紀錄。私人 GitHub repo 不代表 Render 網站本身一定是私人的；若要公開上線，請先確認使用範圍。上述為原始交付的部署說明；目前 GitHub repository 已建立，外部網站的即時可用性與公開展示權限未於本次文件整理中驗證。

## 教學資料聲明

這裡沒有現實煉金藥劑。所有參數、標籤與數據都是虛構的，僅用來示範監督式學習。train.py 使用非線性模擬規則產生標籤；app.py 不執行這些規則，實際使用已學會規律的模型進行推論。測試分數不代表現實藥品有效性，也不能推廣到真實化學問題。
