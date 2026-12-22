// 可公開的原生設定。使用商店沙盒及測試廣告前，先看 NATIVE.md。
// 不得在這裡放私鑰、服務帳戶、RevenueCat secret 或伺服器憑證。
window.NMStoreConfig ??= {
  android: {publicKey:'', enableAds:false, rewardedId:''},
  ios: {publicKey:'', enableAds:false, rewardedId:''}
};
// 發行環境（P0，擁有者 2026-12-17 決定）：
//   'production'＝正式版（預設）：網頁不提供模擬購買，也不讀模擬收據；原生 App 只認商店。
//   'test'      ＝試玩／測試版：網頁保留模擬購買，畫面標示「測試用途，非正式交易」。
// 只能由建置腳本改寫這一行（tools/build-test-web.sh）。網址參數、存檔、匯入文字都不能切換。
Object.defineProperty(window, 'NM_CHANNEL', { value: 'production', writable: false, configurable: false, enumerable: true });
