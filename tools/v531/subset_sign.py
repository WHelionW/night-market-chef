# v5.3.1 招牌字子集：首頁/選單/資料裡用到的所有中文字 + 招牌用語 + 英數
import glob
from fontTools.ttLib import TTFont
from fontTools import subset
R = '/workspace/night-market-chef/'
src = ''.join(open(R + p, encoding='utf8').read() for p in ['www/js/meta.js', 'www/index.html', 'www/js/data.js', 'tools/play-src/p1.js', 'tools/play-src/p2.js', 'tools/play-src/p5.js', 'tools/play-src/p6.js', 'www/js/play.js'])
extra = '台式熱炒王歡迎光臨銘謝惠顧本店招牌大吉生意興隆現炒啤酒冰的一盤百元海鮮快炒'
old = set('　・一了人今任休值停備冰功加務升呼商啤喜單囉地場外夜天學完定客就市店廚恭息成房打招撈擇教新日暫會業標每氣沒法海清潔炒烊熱營王玩現理盤目第算級結練習菜設譜道達選都酒鑊開面食鮮！？')  # v5.3 舊書法字子集
chars = set(c for c in src + extra if ord(c) > 0x2e80) | old | set('0123456789$+-×x%.,:/!?ABCDS ')
f = TTFont('ReggaeOne-NM.ttf'); cmap = f.getBestCmap()
miss = sorted(c for c in chars if ord(c) not in cmap); print('missing', ''.join(miss))
opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['palt', 'kern', 'vert', 'locl']; opts.name_IDs = ['*']; opts.notdef_outline = True; opts.hinting = False
s = subset.Subsetter(opts); s.populate(text=''.join(chars)); s.subset(f)
f.flavor = 'woff2'; f.save(R + 'www/assets/fonts/nmsign.woff2'); print(len(chars), 'chars')
