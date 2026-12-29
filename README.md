# 嘉義活水貴格會場地借用系統

這是一個為教會設計的場地借用與聚會時段管理系統，提供即時同步的月曆檢視、每日場地狀態、衝突檢查，以及「全教會聚會時段」管理。

## 功能特色

- 即時同步：使用 Firebase Firestore，同步所有借用與異動。
- 月曆檢視：可依場地篩選，快速查看每日預約分布。
- 今日狀態面板：集中顯示各場地目前使用中與下一筆預約，下一筆預約日期會附星期。
- 一般借用管理：支援新增、編輯、刪除、複製與貼上預約。
- 重複預約：支援每天、每週、每兩週、單數週、雙數週的重複建立。
- 衝突檢查：自動檢查同場地時段重疊，避免重複借用，並在表單中直接顯示衝突的借用人、場地與時段。
- 全教會聚會時段：可建立「全教會聚會時段」，自訂日期與時間，全館於該時段不可借用，並在月曆與狀態面板中明顯標示。
- 鍵盤操作：月曆支援方向鍵移動日期，按 Enter 可直接對選中日期新增預約。
- 響應式介面：可在手機、平板與桌面瀏覽器上使用，手機也會以雙欄顯示更多場地資訊。

## 技術棧

- 前端：React 19 + TypeScript
- 樣式：Tailwind CSS 4
- 動畫：Motion
- 圖示：Lucide React
- 建構工具：Vite
- 資料庫與驗證：Firebase Firestore / Firebase Auth

## 專案結構

```text
.
├── src/
│   ├── App.tsx
│   ├── firebase.ts
│   ├── index.css
│   └── main.tsx
├── public/
│   ├── favicon.svg
│   └── logo.svg
├── firebase-applet-config.json
├── index.html
└── package.json
```

## 開發指令

正式部署使用 Node.js 24。本機用相同版本，依鎖定檔安裝套件。

```bash
npm ci
```

啟動開發伺服器：

```bash
npm run dev
```

預設開啟位址：

```text
http://localhost:3000
```

建置正式版本：

```bash
npm run build
```

本機預覽正式版：

```bash
npm run preview
```

執行型別檢查與預約規則、逾時寫入及離線快取的回歸測試。

```bash
npm run lint
npm test
```

## Firebase 設定

本專案會直接讀取根目錄的 `firebase-applet-config.json`。

請在 Firebase Console 建立專案後，填入對應設定，例如：

```json
{
  "apiKey": "YOUR_API_KEY",
  "authDomain": "YOUR_PROJECT.firebaseapp.com",
  "projectId": "YOUR_PROJECT_ID",
  "storageBucket": "YOUR_PROJECT.firebasestorage.app",
  "messagingSenderId": "YOUR_MESSAGING_SENDER_ID",
  "appId": "YOUR_APP_ID",
  "firestoreDatabaseId": "YOUR_DATABASE_ID"
}
```

## 使用說明

### 一般場地借用

1. 點「新增預約」，或從月曆選擇要借用的日期。
2. 選擇日期、時間、場地、借用人與用途。
3. 選定開始時間後，結束時間會自動帶入後 1 小時，仍可手動修改。
4. 如有需要，可設定重複規則。
5. 若已有預約，表單會列出衝突時段。當天同一場地還有足夠長的空檔時，可以直接套用建議時間。送出時，系統會向雲端再次核對。
6. 借用馬可餐廳成功後會顯示「使用後整理檢查表」及兩張現場照片。使用完畢時，從月曆打開該筆預約即可再看。

### 誰能修改或刪除

會友可以直接填表。首次送出時，網站會在瀏覽器建立並保存匿名借用身分。同一瀏覽器可以修改或刪除以該身分建立的預約。換裝置、清除網站資料或離開無痕模式後，如需取消原預約，可請全職同工代刪。共用同一個瀏覽器設定檔的人也會共用借用身分。

舊版預約保留在月曆上，照常占用原時段。由於原系統只記錄共用訪客身分，這些預約供查看與同工單筆代刪。

同工從預約詳情點「全職同工代刪」，填入自己的姓名並確認。依教會採用的姓名誠信制，系統核對五位全職同工的姓名名單，並將代刪時填寫的姓名記錄在後端。這個流程無法辨識填寫者是否為同名本人。

### 重複規則

- 每天重複
- 每週重複
- 每兩週重複
- 單數週重複：當月第 1、3、5 週
- 雙數週重複：當月第 2、4 週

說明：

- 這裡的單數週 / 雙數週是依照「當月第幾週」判斷，不是 ISO 週次。
- 系統將每月 1-7 日視為第 1 週、8-14 日視為第 2 週、15-21 日視為第 3 週、22-28 日視為第 4 週、29-31 日視為第 5 週。

### 全教會聚會時段

表單中的事件類型可選擇：

- 一般場地借用
- 全教會聚會時段

當建立全教會聚會時段時：

- 可自訂日期與時間，全館於該時段不可借用。
- 這個時段外，其他場地可正常借用。
- 月曆中會固定顯示這些時段。
- 今日狀態與日期詳情會額外提示，方便同工與會友辨識。
- 週二的「愛家禱告會」會顯示在月曆與今日狀態，該時段其他場地仍可借用。

### 月曆操作

- 可用滑動切換月份。
- 在桌面鍵盤上可使用方向鍵移動選中日期。
- 在桌面月曆聚焦可借日期後按 Enter，即可新增該日預約。手機點日期可查看當日明細。
- 在預約卡片點「複製」後可貼到另一個日期。每次貼上只建立一筆，即使原預約屬於系列。

### 離線查看

裝置完成首次載入與同步後，可離線重開月曆、查看已快取的預約與餐廳照片。本機快取保留最近 60 天及之後的預約。若借用表單暫時無法核對時段，保持表單開啟，連線恢復後即可再送出。

## 部署與維護

LINE 群組使用 [Cloudflare Pages 預約網站](https://chiayi-livingwater-booking.pages.dev/)，另有 [GitHub Pages 預約網站](https://living-water-church-chiayi.github.io/chiayi-livingwater-booking/)。兩站共用 Firebase，從 `main` 分別部署。發佈後請確認同一筆提交的 Cloudflare Pages 和 GitHub Pages 檢查都成功，並核對兩站的 `version.json` 和首頁載入的程式檔。

Firebase 函式放在 `firebase-functions/`。請保留專案根目錄的 `functions/` 路徑給 Cloudflare Pages，以免它把 Firebase 後端當成 Pages Functions 建置。

- 推送到 `main` 後，GitHub Actions 會執行 `npm ci`、型別檢查、測試和建置，全部通過才會更新 GitHub Pages。可在儲存庫 Actions 頁的「Deploy to GitHub Pages」查看結果。
- 預約由 Firebase callable `mutateBookings` 寫入。它在同一筆 Firestore 交易中核對身分、鎖定受影響的日期、檢查場地時段並寫入結果。相同請求重送會使用原交易結果。前端仍能公開讀取月曆。
- 部署後端需使用具備此 Firebase 專案部署權限的帳號。啟用 Firebase Authentication 的匿名登入，保留長期使用的匿名帳號，再部署函式及 `firebase.json` 指定的具名資料庫規則。正式前端應在後端與規則就緒後才發佈。
- 同工名單在 `firebase-functions/staff-names.json`，前後端共用。修改名單需同時發佈函式及網站。還原網站時應選用支援目前後端協定的版本。
- 更新 Firebase 時可檢查 Firestore 的 Node.js 相依套件 `@grpc/grpc-js`。目前透過 `package.json` 的 `overrides` 指定修補版本，升級後可用 `npm audit` 驗證。

本機可在 Node.js 22 以上、Java 21 以上執行完整的 Firebase 測試，資料只寫到本機模擬器。

```bash
npm ci
npm ci --prefix firebase-functions
npx --yes firebase-tools@15.37.0 emulators:exec --only auth,firestore,functions --project demo-booking-functions 'npm --prefix firebase-functions test && node --test tests/firebase-boundary.integration.mjs'
```

若要操作本機介面，可將 `emulators:exec` 改用 `emulators:start`，並在另一個終端機執行 `VITE_BOOKING_EMULATORS=true npm run dev`。

## 授權

MIT License
