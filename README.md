# 裂潮卡牌｜漲潮進攻，退潮守住

六格潮能存滿了。趁現在出手，還是替場上所有友方隨從套上聖盾，再撐一回合？

<img src="docs/cover.png" alt="裂潮卡牌" width="520">

## 下載

[App Store](https://apps.apple.com/app/id6819988115)　[Android 安裝檔（APK）](https://github.com/mars-tw/web-card-game-skill/releases/download/v1.4.1/web-card-game-skill-1.4.1.apk)

Android 安裝檔使用測試簽章。更新前請先匯出存檔。如果裝置提示簽章不同，請保留原本的 App，以免進度遺失。

## 打完第一場，換牌前先看法力差

一張卡貴兩點法力，下一回合還出得了招嗎？現在可以先比較，再照建議換牌、自己挑，或直接帶原牌組出航。

回港後再按「開始冒險」，就能接著用上次的流派和核心卡。

第一次開啟會跟著手機語言顯示。到港口右上角的設定，可以切換繁體中文、英文、日文、韓文或簡體中文。

以上是 Android 開源版 1.4.1 的更新。iPhone 請以 App Store 頁面顯示的版本為準。

## 遊戲畫面

<a href="docs/1.png"><img src="docs/1.png" width="345" alt="看準對手的聖盾，選牌反擊"></a>
<a href="docs/2.png"><img src="docs/2.png" width="345" alt="接人上船，還是挑戰菁英？"></a>
<a href="docs/3.png"><img src="docs/3.png" width="345" alt="選快攻流派，組好 20 張牌"></a>
<a href="docs/4.png"><img src="docs/4.png" width="345" alt="借一副牌挑戰哈爾登"></a>

## 怎麼玩

- 第一次出航，先打一場再學換牌。到「收藏」打開「編輯牌組」，選快攻、法術、防守、亡語或控制，就能組出一副 20 張的牌。
- 每趟打五場。戰後遇到新卡，可以換掉一張舊牌，也可以直接跳過。
- 想換個打法，就到每日挑戰借一副牌打首領。當天第一次獲勝能拿 35 金幣，午夜換題。

## 自己編譯

安裝 Node.js 22 以上版本。在專案根目錄執行 `npm ci`，接著執行 `node prepare.mjs`。修改 `web/` 的遊戲內容後，再跑一次後者，將檔案複製到兩個平台。

- iPhone 需要 macOS 與 Xcode 26。打開 `ios/App/App.xcodeproj`，等 Swift 套件載入後，選 App 目標，在 Signing & Capabilities 選自己的 Team，填入可用的 Bundle Identifier，選裝置後按 Run。
- Android 需要 JDK 21、Android SDK 36 與 Android Studio。在 `android` 目錄執行 `./gradlew assembleDebug`（Windows 用 `gradlew.bat assembleDebug`）。安裝檔在 `app/build/outputs/apk/debug/app-debug.apk`。

兩個平台都使用 Google 測試廣告。專案未附發行用簽章。

## 授權與支援

[授權條款](LICENSE) · [素材與第三方程式](CREDITS.md) · [更新紀錄](CHANGELOG.md) · [隱私政策](https://mars-tw.github.io/web-card-game-skill/privacy.html) · [遊戲支援](https://mars-tw.github.io/web-card-game-skill/support.html)

## Android Play Games

[Android 隱私權政策](https://mars-tw.github.io/web-card-game-skill/android-privacy.html)

預設建置不會啟動 Play Games。若要測試登入、成就、排行榜與手動備份，請使用自己的遊戲專案和測試帳號。

1. 在 Play Console 建立自己的遊戲服務，用 Android 應用程式識別碼及測試簽章設定 OAuth。啟用 Saved Games，建立一個分數越高越好的排行榜與三項成就。
2. 在 `android/app/src/main/res/values/mars_games.xml` 填入遊戲服務專案編號。在 `android/app/src/main/java/tw/mars/pgs/GameConfig.java` 填入實際的 `PACKAGE`、`BOARD` 與三個 `AWARDS`，確認設定後將 `LIVE` 改為 `true`。請勿提交金鑰或簽章。
3. 執行 `node prepare.mjs --play-games`，再建置 Android。每次更新遊戲內容後都要重新執行這道指令。分數取自勝場數，三項成就的門檻依序為 1、10、50。
4. 在遊戲設定開啟 Google Play Games。確認備份後才會上傳進度。還原會取代本機進度，請先留一份備份。發布前請用自己的帳號核對權限、資料安全、隱私權政策及適用的目標年齡規範。
