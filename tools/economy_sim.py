#!/usr/bin/env python3
"""夜市熱炒王 v4 經濟模擬：用 www/js/data.js 的同一套公式，估算 30 天的收入 vs 升級花費。
執行：python3 tools/economy_sim.py > ECONOMY_table.md
假設「一般玩家」：完美率 60%、鑊氣率 35%、出餐效率 85%；每次登入玩 3 個營業日（約 10 分鐘），
登入獎勵、每日任務（領 2/3 個）、每日廣告上限都是「每天」算，所以 30 個營業日 ≈ 10 天的真實時間。
"""
import json, math, re, subprocess, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 直接用 node 讀 data.js，避免兩份數值不同步
js = """
global.window = {}; require('%s/www/js/data.js'); const N = window.NM;
const up = {}; for (const [k,u] of Object.entries(N.UPGRADES)) { up[k] = {cat:u.cat,name:u.name,max:u.max,hidden:!!u.hidden,cost:[...Array(u.max).keys()].map(u.cost),rank:[...Array(u.max).keys()].map(u.rank)}; }
console.log(JSON.stringify({dishloc:N.DISH_LOC,ranks:N.RANKS,dishes:N.DISHES,locs:N.LOCS,tables:N.TABLES,up,login:N.LOGIN_REWARDS,ads:N.ADS,products:N.PRODUCTS,
  fridge:N.FRIDGE, waste:N.WASTE,
  curve:[...Array(150).keys()].map(i=>{const d=i+1;return {d,parties:N.curve.parties(d),itemsMax:N.curve.itemsMax(d),multi:N.curve.multiChance(d),beer:N.curve.beerChance(d),pat:N.curve.patience(1,d)}}), rating:N.RATING}));
""" % ROOT
D = json.loads(subprocess.check_output(['node', '-e', js]))
PERFECT, WOKHEI, EFF = 0.60, 0.35, 0.85
def rank_of(xp): return max(i for i, r in enumerate(D['ranks']) if xp >= r['xp'])

def simulate(days=120, ads=False, deluxe=False, starter=False, verbose=True, per_session=3):
    S = dict(coins=0, xp=0, up={k: 0 for k in D['up']}, owned={'veg', 'clam', 'beer'}, loc=0)
    rows, buys_all = [], []
    streak = 0
    for d in range(1, days + 1):
        c = D['curve'][d - 1]; loc = D['locs'][S['loc']]
        cap = D['tables'][S['up']['tables']]['cap']
        woks = min(4, 1 + S['up']['woks'] + starter + deluxe)
        fryer = S['up']['fryer'] > 0
        menu = [x for x in D['dishes'] if x['id'] in S['owned'] and (x['station'] != 'fryer' or fryer)]
        foods = [x for x in menu if not x.get('beer')]
        parties = round(c['parties'] * loc['rate'])
        avg_size = (cap + 1) / 2 if cap > 1 else 1
        extra = c['multi'] * (c['itemsMax'] - 1) / 2 * 2 if c['itemsMax'] > 1 else 0
        items = min(5, 1 + extra + math.floor((avg_size - 1) / 2))
        demand = parties * items
        beers = demand * c['beer']; dishes = demand - beers
        # 出餐能力：一口鍋約 11 秒一道（快速爐 -8%/級），多鍋邊際遞減；炸鍋 +0.6 口
        per = 11 / (1 + 0.08 * S['up']['stove'])
        U = S['up']
        lanes = 1 + 0.65 * (woks - 1) + (0.6 if fryer else 0) + 0.35 * U['cook2'] + 0.3 * U['automachine']   # 幫手：二廚／料理機品質較差（見下方 q）
        capacity = 150 / per * lanes
        eff = min(0.97, EFF + 0.04 * U['waiter'] + 0.02 * U['cashier'] + 0.015 * U['dishwasher'])
        served_food = min(dishes, capacity) * eff
        F = D['fridge'][min(len(D['fridge']) - 1, S['up'].get('fridge', 0))]
        served_beer = beers * (0.78 + 0.04 * F['slots']) * (1.06 if F['autoOpen'] else 1) * (1.04 if F['autoServe'] else 1) + demand * 0.05 * F['drinks']
        avg_price = sum(x['price'] for x in foods) / len(foods)
        helper_share = (0.35 * U['cook2'] + 0.3 * U['automachine']) / lanes
        q = (PERFECT * 1.0 + (1 - PERFECT) * 0.75) * (1 - helper_share) + 0.78 * helper_share
        pm = loc['price'] * (1 + 0.05 * S['up']['sign']) * (1.1 if deluxe else 1)
        stab = 1 + 0.03 * S['up']['stability']   # 穩定火候 → 完美率提高的等效
        beer_price = next(x['price'] for x in D['dishes'] if x.get('id') == 'beer')
        rev = served_food * avg_price * pm * q * stab * (1 + 0.25 * WOKHEI) * 1.08 + served_beer * beer_price * pm * (1 + F['cold'])
        lost_frac = max(0, 1 - capacity / max(1, dishes))
        # 沒有過關門檻：用評價（服務、等待、心情、整潔、鑊氣、火候）決定小費。
        # 一般玩家：出不完的菜＝服務分與等待分下降；整潔 0.8、火候 0.8、鑊氣率 35%（≥30% 就滿分）
        served_frac = (min(dishes, capacity) * EFF + served_beer) / max(1, demand)
        lost_parties = parties * lost_frac * 0.5
        part = dict(service=served_frac, wait=max(0, 0.75 - lost_frac), calm=max(0, 1 - 0.25 * lost_parties), clean=0.8 + 0.04 * S['up']['rag'],
                    wokhei=min(1, WOKHEI / 0.3), noburn=0.8)
        score = round(sum(part[k] * w for k, w in D['rating']['weights'].items()))
        # 輕微損耗假設：前幾天教學期 0；之後偶爾丟錯菜／食材，扣分且不能拿 S
        waste_n = 0 if d < 4 else (1 if d < 10 else 2)
        waste_score = waste_n * (3 if d < 20 else 4)
        waste_money = waste_n * (12 if d < 15 else 18)
        rev = max(0, rev - waste_money)
        score = max(0, score - waste_score)
        G = next(g for g in D['rating']['grades'] if score >= g['min'])
        if waste_n and G['g'] == 'S':
            G = next(g for g in D['rating']['grades'] if g['g'] == 'A')
        stars = G['g']
        tipx = 0.03 * U['porcelain'] + 0.03 * U['cardpay'] + 0.02 * U['luckycat'] + 0.02 * U['lantern']
        bonus = round(rev * (G['tip'] + tipx) / 10) * 10 + (round(rev * 0.08) if U['takeout'] else 0)
        first = (d - 1) % per_session == 0          # 一次登入玩 per_session 個營業日
        if first: streak += 1
        login = D['login'][(streak - 1) % 7] * (2 if deluxe else 1) if first else 0
        missions = 2 * (90 if rank_of(S['xp']) < 2 else 180 if rank_of(S['xp']) < 4 else 300) if first else 0
        daily_extra = login + missions
        adv = 0
        if ads and first: adv = rev * D['ads']['double'] + D['ads']['coins'] * D['ads']['coinsAmt']  # 每天：營業額 +50% 1 次 + 免費金幣 3 次
        income = rev + bonus + daily_extra + adv
        S['coins'] += income
        S['xp'] += (served_food + served_beer) * (3 + PERFECT) + G['xp']
        r = rank_of(S['xp'])
        # 花錢：照優先順序買得起就買（每天最多買 3 樣，保留 15% 零用）
        # 一般玩家的購買順序（同一個 id 出現第 N 次＝買到第 N 級）；買不起就存錢，階級不夠就先跳過
        prio = ['rag', 'stability', 'cabbage', 'fan', 'woks', 'stability', 'shrimp', 'plates', 'tables', 'fridge', 'stove', 'veg_garlic',
                'stability', 'fan', 'sign', 'tables', 'hardclam_basil', 'fryer', 'woks', 'squid', 'chive_chili', 'stove', 'plates', 'fryTemp', 'loc1',
                'tea', 'sign', 'oyster', 'loofah_sesame', 'f_oyster_pepsalt', 'stability', 'woks', 'shrimp_garlic', 'fan', 'lamb_sacha', 'tv', 'helper',
                'stove', 'fryTemp', 'sign', 'tea', 'hakka', 'squid_basil', 'tables', 'cuttle_wuwei', 'f_cuttle_pepsalt', 'loc2', 'stability', 'stove', 'sign',
                'fridge', 'luckycat', 'rice', 'menuboard', 'porcelain', 'fridge', 'cardpay', 'dishwasher', 'lantern', 'fan2',
                'loc3', 'crab', 'crab_chili', 'takeout', 'cashier', 'porcelain', 'luckycat', 'fridge', 'cardpay', 'dishwasher', 'lobster', 'lobster_garlic',
                'waiter', 'cashier', 'loc4', 'cook2', 'lantern', 'fan2', 'luckycat', 'automachine', 'cook2', 'loc5', 'automachine', 'cook2']
        bought = []; seen = {}
        for it in prio:
            if len(bought) >= 3: break
            seen[it] = seen.get(it, 0) + 1
            if it.startswith('loc'):
                li = int(it[3:]); L = D['locs'][li]
                if S['loc'] >= li or r < L['rank']: continue
                if S['coins'] < L['cost']: break
                S['coins'] -= L['cost']; S['loc'] = li; bought.append(L['name'] + f" ${L['cost']:,}"); continue
            if it in D['up']:
                u = D['up'][it]; lv = S['up'][it]
                if u.get('hidden'): continue
                if lv >= seen[it] or lv >= u['max']: continue            # 這一級已經買過
                if it == 'woks' and 1 + lv + starter + deluxe >= 4: continue
                if u['rank'][lv] > r or (it == 'fryTemp' and not S['up']['fryer']) or (it == 'fan2' and not S['up']['fan']) or (it == 'cook2' and woks < 2): continue
                cost = u['cost'][lv]
                if S['coins'] < cost: break
                S['coins'] -= cost; S['up'][it] += 1; bought.append(f"{u['name']}Lv{lv+1} ${cost:,}")
                if it == 'fryer': S['owned'].add('f_shrimp_pepsalt')
                continue
            dd = next(x for x in D['dishes'] if x['id'] == it)
            if it in S['owned'] or dd['rank'] > r or (dd['station'] == 'fryer' and not S['up']['fryer']) or S['loc'] < D['dishloc'].get(it, 0): continue
            if S['coins'] < dd['cost']: break
            S['coins'] -= dd['cost']; S['owned'].add(it); bought.append(f"食譜{dd['name']} ${dd['cost']:,}")
        rows.append(dict(d=d, parties=parties, items=round(items, 2), served=round(served_food + served_beer, 1), rev=round(rev), score=score, stars=stars,
                         daily=round(daily_extra + bonus + adv), income=round(income), coins=round(S['coins']), rank=D['ranks'][r]['name'], woks=woks, cap=cap,
                         menu=len(menu), lost=round(lost_frac * 100), bought='、'.join(bought)))
    spent_total = sum(1 for _ in [])
    return rows, S

def table(rows):
    out = ['| 天 | 客組 | 每組菜數 | 出餐 | 營業額 | 評價分 | 等級 | 登入+任務+小費 | 當天總收入 | 存款(買完) | 階級 | 鍋 | 桌 | 菜單 | 這天買了 |', '|' + '---|' * 15]
    for r in rows:
        out.append(f"| {r['d']} | {r['parties']} | {r['items']} | {r['served']} | ${r['rev']:,} | {r['score']} | {r['stars']} | ${r['daily']:,} | ${r['income']:,} | ${r['coins']:,} | {r['rank']} | {r['woks']} | {r['cap']}人 | {r['menu']} | {r['bought'] or '—'} |")
    return '\n'.join(out)

if __name__ == '__main__':
    f2p, S1 = simulate()
    ad, S2 = simulate(ads=True)
    dx, S3 = simulate(deluxe=True, starter=True, ads=True)   # 尊榮版：獎勵免看廣告 → 等同每天都領廣告獎勵
    total_sink = sum(sum(u['cost']) for u in D['up'].values() if not u.get('hidden')) + sum(x['cost'] for x in D['dishes']) + sum(l['cost'] for l in D['locs'])
    print('## F2P（不看廣告、不課金）\n'); print(table(f2p))
    print('\n## 每天看 4 支獎勵廣告（收入加倍 1 次 + 免費金幣 3 次）\n'); print(table(ad))
    print('\n## 新手禮包 + 尊榮版（NT$330，獎勵免看廣告）\n'); print(table(dx))
    inc = lambda rows, a, b: sum(r['income'] for r in rows[a - 1:b])
    print(f"\n**全部金幣出口總和**：${total_sink:,}（升級 + 食譜 + 店面）")
    for name, rows in [('F2P', f2p), ('看廣告', ad), ('尊榮', dx)]:
        firsts = {}
        for r in rows:
            for b in (r['bought'] or '').split('、'):
                for key in ['二廚', '自動料理機', '外場工讀生', '收銀員', '連鎖分店', '飯店中餐廳', '海產餐廳']:
                    if b.startswith(key) and key not in firsts: firsts[key] = r['d']
        print(f"- {name} 第一次買到：" + '、'.join(f"{k} 第 {v} 天" for k, v in firsts.items()))
    for name, rows in [('F2P', f2p), ('看廣告', ad), ('尊榮', dx)]:
        print(f"- {name}：第 1–7 天收入 ${inc(rows,1,7):,}；第 8–30 天 ${inc(rows,8,30):,}；120 天合計 ${inc(rows,1,120):,}；第 120 天階級 {rows[-1]['rank']}")
