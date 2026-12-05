#!/usr/bin/env python3
"""v6 廚房模擬（逐秒）：一個「一般玩家」一次只能做一個動作（拖食材、翻鍋、裝盤、送菜、收桌…），
設備（炒鍋/炸鍋/蒸籠/燉鍋）同時可以煮。客人照 data.js 的曲線進場、照菜單平均亂點、會等不及離開。
用來回答：同樣的設備，學會越多菜，收入為什麼會變少？以及 v6 調整後還會不會這樣。
用法：python3 tools/kitchen_sim.py            # 印出比較表
      import kitchen_sim; kitchen_sim.run_day(...)
"""
import json, os, random, subprocess, statistics as stats
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def load(ref=None):
    """ref=None 讀目前的 data.js；ref='abc123' 讀 git 某版的 data.js（比較前後）"""
    path = f'{ROOT}/www/js/data.js'
    if ref:
        src = subprocess.check_output(['git', '-C', ROOT, 'show', f'{ref}:www/js/data.js']).decode()
        path = '/tmp/_data_ref.js'; open(path, 'w').write(src)
    js = """global.window = {}; require('%s'); const N = window.NM;
    const steps = (d) => (N.dishSteps ? N.dishSteps(d) : null);
    console.log(JSON.stringify({ing: N.ING, dishes: N.DISHES.map(d => Object.assign({}, d, {steps: steps(d), p: N.basePrice ? N.basePrice(d) : d.price})),
      locs: N.LOCS, tables: N.TABLES, mast: N.MASTERY || null,
      curve: [...Array(60).keys()].map(i => { const d = i + 1; return {parties: N.curve.parties(d), itemsMax: N.curve.itemsMax(d), multi: N.curve.multiChance(d), beer: N.curve.beerChance(d)}; }),
      pat: [1,2,3,4,5].map(n => [...Array(60).keys()].map(i => N.curve.patience(i + 1, n)))}));""" % path
    return json.loads(subprocess.check_output(['node', '-e', js]))

# 一般玩家的手速（秒）
ACT = 1.0        # 一次拖曳／點擊
SWITCH = 0.7     # 換分頁（炒鍋 ↔ 炸物 ↔ 蒸籠…）
SEARCH = 0.05    # 料理台上每多一種食材（超過 4 種），找食材多花的時間（每個動作）
PAGE = 0.6       # 一欄放不下要翻頁的機率 × 時間

def recipe(d, I):
    """回傳 (玩家動作數, 設備佔用秒數, 是否要中途照顧)"""
    st = d.get('station') or 'wok'
    ing = I.get(d.get('ing') or 'veg', {'t': 3.6, 'wp': 5})
    extra = len(d.get('adds') or ([d['add']] if d.get('add') else [])) + len(d.get('seasons') or ([d['season']] if d.get('season') else []))
    if d.get('add') is True: extra = len(d.get('seasons') or ([d['season']] if d.get('season') else [])) + 1
    if st == 'wok':
        toss = ing.get('toss', 2)
        acts = 1 + extra + toss + 1          # 下料、加料/調味、翻鍋、起鍋
        cook = ing['t'] * 1.7 + 1.2 * extra + 0.6 * toss
    elif st == 'fryer':
        acts = 1 + 1 + 2 + extra + 1         # 油、下籃、起鍋+甩油、調味、起鍋
        cook = 11 + ing['t']
    elif st == 'steamer':
        acts = 1 + extra + 1 + 1             # 放料、調味、蓋蓋、開蓋裝盤
        cook = 14 + ing['t']
    else:
        acts = 1 + extra + 1
        cook = 22 + ing['t']
    return acts, cook

def run_day(D, menu, day=8, loc=0, woks=2, st=None, table_cap=2, tables=3, seed=0, perfect=0.62, price_of=None, helper=0, weights=None):
    st = st or {}
    rnd = random.Random(seed); I = D['ing']; DI = {d['id']: d for d in D['dishes']}
    C = D['curve'][day - 1]; L = D['locs'][loc]
    foods = [k for k in menu if not DI[k].get('beer')]
    n_ing = len({DI[k].get('ing') for k in foods})
    stations = {'wok': woks, 'fryer': st.get('fryer', 0), 'steamer': st.get('steamer', 0), 'stew': st.get('stew', 0)}
    free_at = {k: [0.0] * v for k, v in stations.items()}
    LEN = 180; n = max(3, round(C['parties'] * L['rate']))
    arr = sorted([0.4] + [(i / n) * (LEN - 45) * rnd.uniform(0.85, 1.12) + 2 for i in range(1, n)])
    gap = max(6, 15 - day)
    for i in range(1, len(arr)): arr[i] = max(arr[i], arr[i - 1] + gap)
    parties = []
    for t in arr:
        size = 1 if table_cap == 1 else min(table_cap, 1 + int((rnd.random() ** 0.8) * table_cap))
        items = 1
        if rnd.random() < C['multi']: items = 1 + -(-int(rnd.random() * (C['itemsMax'] - 1) * 1000) // 1000)
        items = min(5, max(1, items) + (size - 1) // 2)
        order = []
        for _ in range(items):
            if 'beer' in menu and order.count('beer') < (size + 1) // 2 and rnd.random() < C['beer']: order.append('beer')
            else: order.append(rnd.choices(foods, weights=[weights.get(k, 1) for k in foods])[0] if weights else rnd.choice(foods))
        pat = D['pat'][min(5, len(order)) - 1][day - 1] * rnd.uniform(0.94, 1.06)
        parties.append(dict(arr=t, order=order, pat=pat, seat=None, done=0, left=False, served=[], bill=0))
    # 玩家：依序處理「最早入座的那桌」還沒做的菜；設備忙就先送已煮好的、收桌
    t = 0.0; hands = 0.0; rev = 0; served = 0; lost = 0; last_view = 'wok'; perf_n = 0; combo = 0; last_serve = -99
    seated = []; queue = []; ready = []   # ready: (party, key, ready_time)
    cooking = []                          # (end_time, party, key, station, idx)
    tbl_free = [0.0] * tables
    search = SEARCH * max(0, n_ing - 4) + (PAGE * 0.3 if n_ing > 6 else 0)
    todo = []                             # (party, key)
    pi = 0; waste = [0]
    while t < LEN + 60:
        # 到店、入座
        while pi < len(parties) and parties[pi]['arr'] <= t:
            queue.append(parties[pi]); pi += 1
        for p in list(queue):
            fi = next((i for i, ft in enumerate(tbl_free) if ft <= t), None)
            if fi is None: break
            p['seat'] = t; p['tbl'] = fi; tbl_free[fi] = 1e9; queue.remove(p); seated.append(p)
            for k in p['order']: todo.append((p, k))
        for p in list(queue):
            if t - p['arr'] > 60: p['left'] = True; queue.remove(p); lost += 1
        for p in list(seated):
            if t - p['seat'] - p.get('patbonus', 0) > p['pat'] and not p['left']:
                p['left'] = True; seated.remove(p); lost += 1; tbl_free[p['tbl']] = t + (0 if helper else 2.5)
                todo = [x for x in todo if x[0] is not p]; ready[:] = [x for x in ready if x[0] is not p]
        # 煮好的
        for c in list(cooking):
            if c[0] <= t: cooking.remove(c); ready.append((c[1], c[2], t))
        if hands <= t:
            act = None
            # 1) 先送煮好的（等太久會過熟：完美率下降）
            if ready:
                p, k, rt = ready.pop(0)
                late = t - rt
                q = perfect - min(0.4, late * 0.06)
                hands = t + 2 * ACT + search
                if not p['left']:
                    ok = rnd.random() < q; perf_n += ok
                    combo = combo + 1 if t - last_serve < 8 else 1; last_serve = t
                    price = (price_of(k) if price_of else DI[k]['price']) * L['price']
                    m = (1.0 if ok else 0.75) * (1 + 0.08 * min(10, combo - 1)) * 1.1
                    p['bill'] += price * m; p['served'].append(k); served += 1
                    p['patbonus'] = p.get('patbonus', 0) + p['pat'] * 0.35
                    if len(p['served']) == len(p['order']):
                        rev += p['bill']; seated.remove(p); tbl_free[p['tbl']] = t + 8 + (0 if helper else 2 * ACT)
                        hands += 0 if helper else 2 * ACT    # 收錢＋收桌
                act = 'serve'
            # 2) 開始做下一道（照入座順序），設備有空才行
            if not act and todo:
                for j, (p, k) in enumerate(todo):
                    d = DI[k]
                    if d.get('beer'):
                        todo.pop(j); hands = t + 2 * ACT + (SWITCH if last_view != 'drinks' else 0); last_view = 'drinks'
                        if not p['left']:
                            p['bill'] += d['price'] * L['price']; p['served'].append(k); served += 1
                            p['patbonus'] = p.get('patbonus', 0) + p['pat'] * 0.35
                            if len(p['served']) == len(p['order']): rev += p['bill']; seated.remove(p); tbl_free[p['tbl']] = t + 8
                        act = 'beer'; break
                    s = d.get('station') or 'wok'
                    slots = free_at.get(s) or []
                    si = next((i for i, ft in enumerate(slots) if ft <= t), None)
                    if si is None: continue
                    acts, cook = recipe(d, I)
                    # 認錯菜/調味放錯：同一種主食材的變化越多、食材越雜越容易弄錯 → 重做一次（多花時間＋損耗）
                    sib = sum(1 for x in foods if DI[x].get('ing') == d.get('ing') and (DI[x].get('station') or 'wok') == s)
                    err = 0.02 + 0.035 * (sib - 1) + 0.012 * max(0, n_ing - 5) + 0.02 * (acts - 4 if acts > 4 else 0)
                    if rnd.random() < err: cook += cook * 0.9; acts += acts; waste[0] += 1
                    sw = SWITCH if last_view != s else 0; last_view = s
                    busy = acts * (ACT + search) + sw
                    # 炒鍋要一直顧（翻鍋）：玩家被佔住一部分時間；炸/蒸/燉放著就好
                    hold = cook * (0.45 if s == 'wok' else 0.05)
                    end = t + busy + cook
                    slots[si] = end + 1.0
                    cooking.append((end, p, k, s, si)); todo.pop(j)
                    hands = t + busy + hold; act = 'cook'; break
        t += 0.1
    food_served = served
    return dict(waste=waste[0], rev=round(rev), served=served, ordered=sum(len(p['order']) for p in parties), lost=lost, parties=len(parties), perfect=perf_n, n_ing=n_ing)

def avg_day(D, menu, reps=40, **kw):
    rs = [run_day(D, menu, seed=s, **kw) for s in range(reps)]
    return {k: round(stats.mean(r[k] for r in rs), 1) for k in rs[0]}

BASE = ['veg', 'clam', 'beer']
GROW = ['cabbage', 'shrimp', 'rice_garlic', 'veg_garlic', 'cabbage_garlic', 'veg_sacha', 'clam_basil', 'hardclam_basil', 'squid', 'rice_cabbage', 'chive_chili',
        'rice_shrimp', 'loofah_sesame', 'shrimp_garlic', 'hardclam_chili', 'squid_sacha', 'oyster', 'lamb_sacha', 'rice_squid_basil', 'hakka', 'squid_basil']

def menu_curve(D, sizes=(3, 6, 9, 12, 16, 20, 24), price_of=None, **kw):  # noqa
    out = []
    for n in sizes:
        menu = (BASE + GROW)[:n]
        out.append((n, avg_day(D, menu, price_of=price_of, **kw)))
    return out

def v6_kw(D, menu, wfun=None):
    """v6：越早學的菜熟練度越高（最舊的 5 星、最新的 0 星）；售價＝步驟計價 ×（1＋6%×星），客人照熟練度加權點菜"""
    DI = {d['id']: d for d in D['dishes']}; M = D['mast'] or {'priceStep': 0.06, 'orderW': 0.3}
    foods = [k for k in menu if not DI[k].get('beer')]; n = len(foods)
    lv = {k: round(5 * (1 - i / max(1, n))) for i, k in enumerate(foods)}
    w = wfun or (lambda l, d: (1 + M['orderW'] * l) * (0.7 if d.get('kungfu') else 1))
    return dict(price_of=lambda k: DI[k]['price'] * (1 + M['priceStep'] * lv.get(k, 0)), weights={k: w(lv[k], DI[k]) for k in foods})

def curve_v6(D, sizes=(3, 6, 9, 12, 16, 20, 24), **kw):
    out = []
    for n in sizes:
        menu = (BASE + GROW)[:n]
        out.append((n, avg_day(D, menu, **v6_kw(D, menu), **kw)))
    return out

def table(rows):
    print('| 菜單道數 | 食材種類 | 客組 | 點了 | 出餐 | 弄錯重做 | 氣走 | 營業額 |'); print('|---|---|---|---|---|---|---|---|')
    for n, r in rows: print(f"| {n} | {r['n_ing']} | {r['parties']} | {r['ordered']} | {r['served']} | {r['waste']} | {r['lost']} | ${r['rev']:,.0f} |")

if __name__ == '__main__':
    import sys
    before = sys.argv[1] if len(sys.argv) > 1 else None
    for day, woks, cap in ((8, 2, 2), (20, 3, 4)):
        print(f"\n#### 第 {day} 天、{woks} 口炒鍋、{cap} 人桌×3")
        if before:
            print(f"\n改版前（git {before}）：平均亂點、固定售價\n"); table(menu_curve(load(before), day=day, woks=woks, table_cap=cap))
        D = load()
        print("\nv6：步驟計價＋熟練度加價＋客人偏好拿手菜\n"); table(curve_v6(D, day=day, woks=woks, table_cap=cap))
