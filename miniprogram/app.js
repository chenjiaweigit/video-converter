// app.js - 微信小程序入口
App({
  globalData: {
    userInfo: null
  },
  onLaunch() {
    console.log('[App] 小程序启动');
  },
  onError(err) {
    console.error('[App Error]', err);
  }
});