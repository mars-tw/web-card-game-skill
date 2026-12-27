# 裂潮卡牌｜漲潮進攻，退潮守住

六格潮能存滿了。趁現在出手，還是替全隊套上聖盾，再撐一回合？

<img src="docs/cover.png" alt="裂潮卡牌" width="520">

## 下載

[App Store](https://apps.apple.com/tw/app/id6819988115)　[Android 安裝檔（APK）](https://github.com/mars-tw/web-card-game-skill/releases/download/v1.3.0/web-card-game-skill-1.3.0.apk)

這一版重畫了 18 張卡，也替六位對手換上會隨戰況改變的表情。配樂和音效可以分開調整音量。

Android 安裝檔使用測試簽章。更新前請先匯出存檔。如果裝置提示簽章不同，請保留原本的 App，以免進度遺失。

## 遊戲畫面

<a href="docs/1.png"><img src="docs/1.png" width="345" alt="選好四張核心卡"></a>
<a href="docs/2.png"><img src="docs/2.png" width="345" alt="存滿六格潮能"></a>
<a href="docs/3.png"><img src="docs/3.png" width="345" alt="戰後換牌，調整牌組"></a>
<a href="docs/4.png"><img src="docs/4.png" width="345" alt="查看傳說卡的能力"></a>

## 怎麼玩

- 從收藏挑出四張核心卡，配上十六張基礎卡出航。
- 每趟打五場。戰後遇到新卡，可以換掉一張舊牌，也可以直接跳過。
- 選一件神器，強化最常打出的那張牌。就算輸給首領，前面幾場賺到的金幣也帶得回港。

## 自己編譯

安裝 Node.js 22 以上版本。在專案根目錄執行 `npm ci`，接著執行 `node prepare.mjs`。修改 `web/` 的遊戲內容後，再跑一次後者，將檔案複製到兩個平台。

- iPhone 需要 macOS 與 Xcode 26。打開 `ios/App/App.xcodeproj`，等 Swift 套件載入後，選 App 目標，在 Signing & Capabilities 選自己的 Team，填入可用的 Bundle Identifier，選裝置後按 Run。
- Android 需要 JDK 21、Android SDK 36 與 Android Studio。在 `android` 目錄執行 `./gradlew assembleDebug`（Windows 用 `gradlew.bat assembleDebug`）。安裝檔在 `app/build/outputs/apk/debug/app-debug.apk`。

兩個平台都使用 Google 測試廣告。專案未附發行用簽章。

## 授權與支援

[授權條款](LICENSE) · [素材與第三方程式](CREDITS.md) · [更新紀錄](CHANGELOG.md) · [隱私政策](https://mars-tw.github.io/web-card-game-skill/privacy.html) · [遊戲支援](https://mars-tw.github.io/web-card-game-skill/support.html)
