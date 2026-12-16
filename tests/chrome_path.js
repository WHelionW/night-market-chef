// 測試用的 Chrome 路徑：環境變數 CHROME 優先；沒設就找常見位置，最後退回 /usr/bin/google-chrome（原本的寫法）
const fs = require('fs');
const CANDIDATES = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'];
module.exports = process.env.CHROME || CANDIDATES.find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } }) || '/usr/bin/google-chrome';
