// 可公開的原生設定。使用商店沙盒及測試廣告前，先看 NATIVE.md。
// 不得在這裡放私鑰、服務帳戶、RevenueCat secret 或伺服器憑證。
window.NMStoreConfig ??= {
  android: {publicKey:'', enableAds:false, rewardedId:''},
  ios: {publicKey:'', enableAds:false, rewardedId:''}
};
