#!/usr/bin/env python3
"""台式熱炒王 v6 經濟模擬：讀 www/js/data.js 的同一套公式。

對照現行 v6（熟練度售價、食譜免費解鎖、每日簽到、打烊紅包、特殊日、
店面評論家門檻、搬家禮／客流緩升）估算第 1–40（或 120）天的收入與買點。

用法：
  python3 tools/economy_sim.py                 # 改版後、寫 markdown 到 stdout
  python3 tools/economy_sim.py --before        # 改版前：舊店面價＋設備先買
  python3 tools/economy_sim.py --compare       # 改版前後里程碑表
  python3 tools/economy_sim.py --days 120

玩家檔：
  weak     手生 F2P（完美低、不出紅包）
  typical  一般 F2P（每天拆 1 次紅包）
  strong   高手 F2P（完美高、紅包看到上限）
"""
import json, math, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 改版前（v6.0.x main）店面價＝ LOCS 底價 ×1.4 再進位到千
OLD_LOC_COSTS = [0, 21000, 63000, 140000, 308000, 630000]
# 改版前購買順序：20 項設備（約 $117k）壓在第一間店前面
EQUIP_FIRST = [
    'rag', 'stability', 'fan', 'woks', 'chairs', 'stability', 'plates', 'tables',
    'fridge', 'stove', 'stability', 'fan', 'sign', 'tables', 'fryer', 'woks',
    'chairs', 'stove', 'plates', 'fryTemp', 'LOC',
    'tea', 'sign', 'steamer', 'stability', 'woks', 'fan', 'tv', 'helper', 'tableN',
    'fryer', 'stove', 'fryTemp', 'sign', 'tea', 'tables', 'LOC',
    'helper', 'stew', 'stability', 'stove', 'sign', 'fridge', 'luckycat', 'rice',
    'menuboard', 'porcelain', 'fridge', 'cardpay', 'waiter', 'dishwasher', 'lantern',
    'fan2', 'chairs', 'steamer', 'tableN', 'LOC',
    'takeout', 'porcelain', 'luckycat', 'fridge', 'cardpay', 'dishwasher', 'helper',
    'fryer', 'stew', 'waiter', 'LOC', 'cook2', 'lantern', 'fan2', 'luckycat',
    'automachine', 'waiter', 'steamer', 'stew', 'fryer', 'cook2', 'LOC',
    'automachine', 'cook2',
]

js = r"""
global.window = {}; require('%s/www/js/data.js'); const N = window.NM;
const up = {};
for (const [k,u] of Object.entries(N.UPGRADES)) {
  up[k] = {cat:u.cat,name:u.name,max:u.max,hidden:!!u.hidden,needs:u.needs||null,
           adPct:u.adPct||0, cost:[...Array(u.max).keys()].map(u.cost),
           rank:[...Array(u.max).keys()].map(u.rank)};
}
const dishes = N.DISHES.map(d => ({
  id:d.id, name:d.name, station:d.station||'wok', price:d.price, rank:d.rank||0,
  beer:!!d.beer, drink:!!d.drink, kungfu:!!d.kungfu, premium:!!d.premium,
  unlock:d.unlock||{rank:d.rank||0}, loc: (N.DISH_LOC&&N.DISH_LOC[d.id])||0,
  steps: N.dishSteps ? N.dishSteps(d) : 4
}));
console.log(JSON.stringify({
  ranks:N.RANKS, dishes, locs:N.LOCS, tables:N.TABLES, up, login:N.LOGIN_REWARDS,
  ads:N.ADS, fridge:N.FRIDGE, waste:N.WASTE, htip:N.HELPER_TIP, chairfx:N.CHAIR_FX,
  tcap:N.TABLE_N_CAP, critic:N.CRITIC_GATE, wrong:N.WRONG, mast:N.MASTERY,
  srule:N.S_RULE, events:N.EVENTS, regulars:N.REGULARS.map(g=>({id:g.id,from:g.from,critic:!!g.critic})),
  moveGift:N.MOVE_GIFT||[0,0,0,0,0,0], moveRamp:N.MOVE_RAMP_DAYS||0, movePat:N.MOVE_PAT||0,
  rating:N.RATING, envelopeCap:(N.ADS.envelope||{}).cap||6000,
  curve:[...Array(160).keys()].map(i=>{const d=i+1;return {
    d, parties:N.curve.parties(d), itemsMax:N.curve.itemsMax(d),
    multi:N.curve.multiChance(d), beer:N.curve.beerChance(d)
  };})
}));
""" % ROOT
D = json.loads(subprocess.check_output(['node', '-e', js]))
DI = {d['id']: d for d in D['dishes']}

PROFILES = {
    'weak':    dict(label='手生 F2P',  perfect=0.40, wokhei=0.18, eff=0.68, envelope=0, deluxe=False, waste_n=(0, 2, 3), wrong=True),
    'typical': dict(label='一般 F2P',  perfect=0.60, wokhei=0.35, eff=0.85, envelope=1, deluxe=False, waste_n=(0, 1, 2), wrong=True),
    'strong':  dict(label='高手 F2P',  perfect=0.80, wokhei=0.52, eff=0.94, envelope=2, deluxe=False, waste_n=(0, 0, 1), wrong=False),
}

# 變現區隔（技能都用「一般」）：不看廣告／有看廣告／輕課／尊榮
SEGMENTS = [
    ('f2p_noads', '不課金不看廣告', dict(envelope=0, gap=False, recover=False, starter=False, deluxe=False)),
    ('f2p_ads',   '不課金有看廣告', dict(envelope=2, gap=True,  recover=True,  starter=False, deluxe=False)),
    ('light',     '輕課新手禮包',   dict(envelope=1, gap=True,  recover=True,  starter=True,  deluxe=False)),
    ('premium',   '尊榮版',         dict(envelope=2, gap=True,  recover=True,  starter=False, deluxe=True)),
]
OLD_ENV = dict(min=0.2, max=0.5, decay=0.8, moneyViews=3, cap=6000)


def rank_of(xp):
    return max(i for i, r in enumerate(D['ranks']) if xp >= r['xp'])


def mastery_lv(o):
    if not o:
        return 0
    p = (o.get('n') or 0) + (o.get('perfect') or 0)
    lv = 0
    for i, t in enumerate(D['mast']['at']):
        if p >= t:
            lv = i
    return lv


def price_of(key, mast):
    d = DI[key]
    lv = mast.get(key, 0) if isinstance(mast, dict) else 0
    if isinstance(mast, dict) and key in mast and isinstance(mast[key], dict):
        lv = mastery_lv(mast[key])
    return int(round((d['price'] * (1 + D['mast']['priceStep'] * lv)) / 5.0) * 5)


def unlock_met(d, S):
    u = d.get('unlock') or {'rank': d.get('rank') or 0}
    r = rank_of(S['xp'])
    if d.get('premium') and S.get('pack_harbor'):
        return True
    if u.get('reg'):
        aff = (S['regulars'].get(u['reg']) or {}).get('aff', 0)
        return aff >= u.get('aff', 99) or r >= min(5, (d.get('rank') or 0) + 2)
    if u.get('mast'):
        ok = all(mastery_lv(S['dishStats'].get(k)) >= n for k, n in u['mast'].items())
        return ok and r >= (d.get('rank') or 0)
    return r >= (u.get('rank') or 0) and S['day'] >= (u.get('day') or 0)


def owned_menu(S):
    out = []
    for d in D['dishes']:
        if d.get('beer') or d.get('drink'):
            continue
        if not (S['owned'].get(d['id']) or unlock_met(d, S)):
            continue
        if d['loc'] and S['loc'] < d['loc']:
            continue
        st = d.get('station') or 'wok'
        if st != 'wok' and not S['up'].get(st, 0):
            continue
        out.append(d['id'])
    return out


def event_for(day):
    if day < 6 or (day % 4) != 2:
        return None
    i = abs(int(math.sin(day * 12.9898) * 43758.5453)) % len(D['events'])
    return D['events'][i]


def loc_rate(S, day, locs):
    L = locs[S['loc']]
    mi = S.get('moveIn')
    ramp = D.get('moveRamp') or 0
    if not mi or mi.get('loc') != S['loc'] or S['loc'] < 1 or not ramp:
        return L['rate']
    elapsed = day - mi.get('day', day)
    if elapsed >= ramp:
        return L['rate']
    frm = mi.get('from', S['loc'] - 1)
    old = locs[max(0, frm)]['rate']
    t = max(0.0, min(1.0, (elapsed + 1) / ramp))
    return old + (L['rate'] - old) * t


def envelope_amt(earned, views, rng_u=0.55, env=None):
    E = env or D['ads']['envelope']
    if views >= E.get('moneyViews', 2) or earned <= 0:
        return 0
    pct = (E['min'] + (E['max'] - E['min']) * rng_u) * (E['decay'] ** views)
    return max(10, min(E.get('cap', 6000), int(round(earned * pct / 10.0) * 10)))


def simulate(days=40, profile='typical', policy='store_early', loc_costs=None, move_gift=True, deluxe=False, extras=None):
    P = dict(PROFILES[profile])
    if extras:
        P.update(extras)
    if deluxe:
        P['deluxe'] = True
        P['envelope'] = max(P.get('envelope') or 0, 2)
    locs = [dict(l) for l in D['locs']]
    if loc_costs is not None:
        for i, c in enumerate(loc_costs):
            if i < len(locs):
                locs[i]['cost'] = c
    gifts = D['moveGift'] if move_gift else [0] * len(locs)
    S = dict(
        coins=0, xp=0, day=1, loc=0,
        up={k: 0 for k in D['up']},
        owned={'veg': 1, 'clam': 1, 'beer': 1},
        dishStats={}, regulars={}, crit=0, moveIn=None,
        pack_harbor=False,
    )
    if P.get('starter'):
        S['coins'] += 3000
        S['up']['rag'] = 1
    deluxe_on = bool(P.get('deluxe'))
    env_tbl = OLD_ENV if loc_costs is not None else D['ads']['envelope']
    daily_cap = 99 if deluxe_on else (D['ads'].get('dailyCap') or 5)
    rows, firsts = [], {}
    PERFECT, WOKHEI, EFF = P['perfect'], P['wokhei'], P['eff']

    def mark(tag, day, extra=''):
        if tag not in firsts:
            firsts[tag] = day if not extra else f'{day}{extra}'

    for d in range(1, days + 1):
        S['day'] = d
        c = D['curve'][d - 1]
        loc = locs[S['loc']]
        cap = D['tables'][S['up']['tables']]['cap']
        woks = min(4, 1 + S['up']['woks'] + (1 if deluxe_on else 0) + (1 if P.get('starter') else 0))
        U = S['up']
        menu_ids = owned_menu(S)
        if 'beer' not in menu_ids:
            menu_ids = menu_ids + ['beer']
        foods = [k for k in menu_ids if not DI[k].get('beer')]
        if not foods:
            foods = ['veg', 'clam']
        hots = [k for k in foods if DI[k].get('station') != 'cold'] or ['veg', 'clam']
        colds = [k for k in foods if DI[k].get('station') == 'cold']
        ev = event_for(d)
        rate = loc_rate(S, d, locs)
        if ev and ev.get('rateMul'):
            rate *= ev['rateMul']
        parties = max(3, round(c['parties'] * rate))
        avg_size = (cap + 1) / 2 if cap > 1 else 1
        extra = c['multi'] * (c['itemsMax'] - 1) / 2 * 2 if c['itemsMax'] > 1 else 0
        items = min(5, 1 + extra + math.floor((avg_size - 1) / 2))
        if ev and ev.get('itemsAdd'):
            items = min(5, items + ev['itemsAdd'])
        demand = parties * items
        beers = demand * c['beer']
        dishes_n = demand - beers
        per = 11 / (1 + 0.08 * U['stove'])
        st_l = lambda n, a, b: (a + b * (n - 1)) if n else 0
        lanes = (1 + 0.65 * (woks - 1) + st_l(U['fryer'], 0.6, 0.3)
                 + st_l(U.get('steamer', 0), 0.45, 0.22) + st_l(U.get('stew', 0), 0.35, 0.18)
                 + st_l(U.get('cold', 0), 0.55, 0) + 0.35 * U['cook2'] + 0.3 * U['automachine'])
        capacity = 150 / per * lanes
        pat_boost = 1 + (D['movePat'] if (move_gift and S.get('moveIn') and d - S['moveIn']['day'] < (D['moveRamp'] or 0)) else 0)
        lost_frac = max(0, 1 - capacity / max(1, dishes_n)) * (1 - 0.06 * U.get('chairs', 0)) * (1 / pat_boost)
        eff = min(0.97, EFF + 0.04 * U['waiter'] + 0.01 * max(0, U['helper'] - 1) + 0.015 * U['dishwasher'] + 0.02 * U.get('tableN', 0) - 0.08 * lost_frac)
        served_food = min(dishes_n, capacity) * eff
        F = D['fridge'][min(len(D['fridge']) - 1, U.get('fridge', 0))]
        chilled = U.get('fridge', 0) >= 1
        served_beer = beers * (0.78 + 0.04 * F['slots']) * (1.06 if F['autoOpen'] else 1) * (1.04 if F['autoServe'] else 1)
        served_extra = demand * 0.05 * (F['drinks'] if chilled else 1)
        mast_map = {k: mastery_lv(S['dishStats'].get(k)) for k in hots}
        avg_price = sum(price_of(k, mast_map) for k in hots) / len(hots)
        cold_avg = (sum(price_of(k, {k: mastery_lv(S['dishStats'].get(k))}) for k in colds) / len(colds)) if colds else 0
        served_sides = served_food * 0.42 if colds else 0  # play.js：有主菜時約四成再點一道涼拌
        helper_share = (0.35 * U['cook2'] + 0.3 * U['automachine']) / max(0.01, lanes)
        q = (PERFECT * 1.0 + (1 - PERFECT) * 0.75) * (1 - helper_share) + 0.78 * helper_share
        pm = loc['price'] * (1 + 0.05 * U['sign']) * (1.1 if deluxe_on else 1)
        stab = 1 + 0.03 * U['stability']
        beer_price = DI['beer']['price']
        if not chilled:
            beer_price = int(round(beer_price * 0.8 / 5.0) * 5)
        extra_price = beer_price if chilled else 30
        draft_share = 0.45 if d >= 4 else 0.0
        draft_price = DI['d_draft']['price'] if 'd_draft' in DI else 70
        served_draft = served_beer * draft_share
        served_bottle = served_beer * (1.0 - draft_share)
        q_cold = PERFECT * 1.0 + (1 - PERFECT) * 0.9  # 涼拌沒火候，過熟少
        rev = (served_food * avg_price * pm * q * stab * (1 + 0.25 * WOKHEI) * 1.08
               + served_sides * cold_avg * pm * q_cold
               + (served_bottle * beer_price + served_extra * extra_price) * pm * (1 + F['cold'])
               + served_draft * draft_price * 1.04 * pm)
        waste_n = 0 if d < 4 else (P['waste_n'][1] if d < 10 else P['waste_n'][2])
        waste_score = waste_n * (3 if d < 20 else 4)
        waste_money = waste_n * (12 if d < 15 else 18)
        wrong_n = 1 if (P['wrong'] and d >= 6) else 0
        rev = max(0, rev - waste_money) * (1 - 0.01 * wrong_n)
        served_frac = (min(dishes_n, capacity) * EFF + served_beer + served_extra) / max(1, demand)
        lost_parties = parties * lost_frac * 0.5
        part = dict(service=served_frac, wait=max(0, 0.75 - lost_frac),
                    calm=max(0, 1 - 0.25 * lost_parties), clean=0.8 + 0.04 * U['rag'],
                    wokhei=min(1, WOKHEI / 0.3), noburn=0.8 + 0.04 * U['stability'])
        score = round(sum(part[k] * w for k, w in D['rating']['weights'].items()))
        score = max(0, score - waste_score - wrong_n * D['wrong']['score'])
        G = next(g for g in D['rating']['grades'] if score >= g['min'])
        if waste_n and G['g'] == 'S':
            G = next(g for g in D['rating']['grades'] if g['g'] == 'A')
        SR = D['srule'][min(len(D['srule']) - 1, S['loc'])] if D.get('srule') else None
        if G['g'] == 'S' and SR and (score < SR['min'] or lost_frac > 0.15):
            G = next(g for g in D['rating']['grades'] if g['g'] == 'A')
        H = D['htip']
        htip = min(H['cap'], H['helper'][U['helper']] + H['waiter'][U['waiter']])
        reg = min(0.04, 0.0015 * max(0, d - 4))
        tipx = 0.03 * U['porcelain'] + 0.03 * U['cardpay'] + 0.02 * U['luckycat'] + 0.02 * U['lantern'] + htip + D['chairfx']['tip'] * U.get('chairs', 0) + reg
        if ev and ev.get('tipAdd'):
            tipx += ev['tipAdd']
        bonus = round(rev * (G['tip'] + tipx) / 10) * 10 + (round(rev * 0.08) if U['takeout'] else 0)
        login = D['login'][(d - 1) % 7] * (2 if deluxe_on else 1)
        missions = 2 * (90 if rank_of(S['xp']) < 2 else 180 if rank_of(S['xp']) < 4 else 300)
        env = 0
        views = 0
        ad_views = 0
        env_n = min(P.get('envelope') or 0, env_tbl.get('moneyViews', 2), daily_cap)
        rng_u = 1.0 if deluxe_on else 0.55
        for _ in range(env_n):
            env += envelope_amt(rev, views, rng_u=rng_u, env=env_tbl)
            views += 1
            ad_views += 1
        rec = D['ads'].get('recover') or {}
        if P.get('recover') and rec.get('grades') and G['g'] in rec['grades'] and ad_views < daily_cap:
            rec_amt = min(rec.get('cap', 1400), max(10, int(round(rev * rec.get('pct', 0.18) / 10.0) * 10)))
            env += rec_amt
            ad_views += 1
        income = rev + bonus + login + missions + env
        S['coins'] += income
        S['xp'] += (served_food + served_sides + served_beer) * (3 + PERFECT) + G['xp']
        rnk = rank_of(S['xp'])
        mark(f'階級{D["ranks"][rnk]["name"]}', d)

        # 熟練度：出餐均分到菜單（拿手菜權重較高）
        def add_mast(keys, n_served):
            if not keys or n_served <= 0:
                return
            wts = [1 + D['mast']['orderW'] * mastery_lv(S['dishStats'].get(k)) for k in keys]
            tw = sum(wts)
            for k, w in zip(keys, wts):
                n = n_served * (w / tw)
                o = S['dishStats'].setdefault(k, {'n': 0, 'perfect': 0})
                o['n'] += n
                o['perfect'] += n * PERFECT
                lv = mastery_lv(o)
                if lv >= 1:
                    mark('熟練度1★', d)
                if lv >= 3:
                    mark('熟練度3★', d)
                if lv >= 5:
                    mark('熟練度5★', d)
        add_mast(hots, served_food)
        add_mast(colds, served_sides)

        # 常客好感＋評論家（階級 2 後約每 5 天一次好評）
        for g in D['regulars']:
            if d < g['from']:
                continue
            o = S['regulars'].setdefault(g['id'], {'aff': 0, 'visits': 0})
            if (d - g['from']) % 3 == 0:
                o['visits'] += 1
                if G['g'] in 'SAB':
                    o['aff'] = min(10, o['aff'] + 1)
            if g.get('critic') and rnk >= 2 and d >= g['from'] and (d - g['from']) % 5 == 0 and G['g'] in 'SA':
                S['crit'] += 1

        # 花錢
        bought = []
        FIRST_DISH = {'fryer': 'f_shrimp_pepsalt', 'steamer': 's_clam', 'stew': 'st_clam_garlic',
                      'cold': 'c_cucumber_sesame'}

        def can_up(k, lv):
            u = D['up'][k]
            if u.get('hidden') or lv >= u['max']:
                return False
            if u['rank'][lv] > rnk:
                return False
            if k == 'woks' and 1 + lv + (1 if deluxe_on else 0) + (1 if P.get('starter') else 0) >= 4:
                return False
            if k == 'tableN' and 3 + lv >= D['tcap'][S['loc']]:
                return False
            if (k == 'fryTemp' or k == 'autoPlate') and not U['fryer']:
                return False
            if k == 'fan2' and not U['fan']:
                return False
            if k == 'cook2' and woks < 2:
                return False
            return True

        def buy_up(k):
            u = D['up'][k]
            lv = S['up'][k]
            cost = u['cost'][lv]
            if S['coins'] < cost:
                return False
            S['coins'] -= cost
            S['up'][k] += 1
            bought.append(f"{u['name']}Lv{lv+1} ${cost:,}")
            mark(u['name'], d)
            if k in FIRST_DISH:
                S['owned'][FIRST_DISH[k]] = 1
            return True

        def buy_loc(li):
            L = locs[li]
            if S['loc'] >= li or rnk < L['rank'] or S['crit'] < (D['critic'][li] or 0):
                return False
            if S['coins'] < L['cost']:
                return False
            S['coins'] -= L['cost']
            gift = gifts[li] if li < len(gifts) else 0
            S['coins'] += gift
            prev = S['loc']
            S['loc'] = li
            S['moveIn'] = {'loc': li, 'day': d, 'from': prev}
            tag = L['name'] + (f'（搬家禮 ${gift:,}）' if gift else '')
            bought.append(L['name'] + f" ${L['cost']:,}" + (f' 搬家禮+${gift:,}' if gift else ''))
            mark(L['name'], d)
            return True

        def loc_ready(li):
            if li >= len(locs) or S['loc'] >= li:
                return False
            L = locs[li]
            return rnk >= L['rank'] and S['crit'] >= (D['critic'][li] or 0)

        next_i = S['loc'] + 1
        Ggap = D['ads'].get('gap') or {}
        if P.get('gap') and loc_ready(next_i) and ad_views < daily_cap:
            remain = locs[next_i]['cost'] - S['coins']
            if 0 < remain <= locs[next_i]['cost'] * Ggap.get('remainFrac', 0.45):
                gap_amt = max(Ggap.get('min', 350), min(Ggap.get('cap', 1800), remain,
                              int(round(remain * Ggap.get('pctOfRemain', 0.35) / 10.0) * 10)))
                if gap_amt >= 50:
                    S['coins'] += gap_amt
                    ad_views += 1
                    bought.append(f'湊店廣告+${gap_amt:,}')
        if policy == 'equipment_first':
            seen = {}
            for it in EQUIP_FIRST:
                if len(bought) >= 3:
                    break
                if it == 'LOC':
                    if loc_ready(next_i):
                        if S['coins'] < locs[next_i]['cost']:
                            break
                        buy_loc(next_i)
                        next_i = S['loc'] + 1
                    continue
                seen[it] = seen.get(it, 0) + 1
                if it not in D['up']:
                    continue
                lv = S['up'][it]
                if lv >= seen[it] or not can_up(it, lv):
                    continue
                cost = D['up'][it]['cost'][lv]
                if S['coins'] < cost:
                    break
                buy_up(it)
        else:
            # 店面提前浮上：不要像舊版把 20 項設備全買完才搬，但第一口加開炒鍋仍先買（廚房跟得上）
            # 之後邊存下一間店、邊買「小於店面價六成」的產能升級（第二口鍋、炸鍋…）
            for k in ('rag', 'stability', 'fan', 'plates', 'woks'):
                if len(bought) >= 3:
                    break
                lv = S['up'][k]
                if not can_up(k, lv):
                    continue
                cost = D['up'][k]['cost'][lv]
                if k == 'woks' and lv == 0:
                    if S['coins'] >= cost:
                        buy_up(k)
                    continue
                if cost <= 2500 and S['coins'] >= cost:
                    buy_up(k)
            kitchen_ok = {
                1: True,                                      # 夜市：有一口加開鍋或沒錢再等也行
                2: S['up']['woks'] >= 1,                      # 熱炒：至少 2 口鍋
                3: S['up']['woks'] >= 1 and S['up']['fryer'] >= 1,
                4: S['up']['woks'] >= 2,
                5: S['up']['woks'] >= 2,
            }
            if loc_ready(next_i) and S['coins'] >= locs[next_i]['cost'] and kitchen_ok.get(next_i, True):
                buy_loc(next_i)
                next_i = S['loc'] + 1
            saving = loc_ready(next_i)
            loc_cost = locs[next_i]['cost'] if saving and next_i < len(locs) else 0
            cap_keys = ['woks', 'stove', 'fryer', 'cold', 'tables', 'chairs', 'fridge', 'sign', 'stability',
                        'steamer', 'helper', 'tableN', 'tea', 'dishwasher', 'autoPlate', 'porcelain',
                        'cardpay', 'stew', 'waiter', 'tv', 'fan2', 'luckycat', 'lantern', 'rice',
                        'menuboard', 'takeout', 'fryTemp', 'cook2', 'automachine']
            for k in cap_keys:
                if len(bought) >= 3:
                    break
                lv = S['up'][k]
                if not can_up(k, lv):
                    continue
                cost = D['up'][k]['cost'][lv]
                if S['coins'] < cost:
                    continue
                if saving and loc_cost and cost > max(2500, 0.62 * loc_cost):
                    continue
                if saving and loc_cost and S['coins'] - cost < 0.18 * loc_cost and cost > 2500:
                    continue
                buy_up(k)
            if loc_ready(next_i) and S['coins'] >= locs[next_i]['cost'] and kitchen_ok.get(next_i, True) and len(bought) < 3:
                buy_loc(next_i)

        # 功夫菜解鎖
        for kd in (x for x in D['dishes'] if x.get('kungfu')):
            if unlock_met(kd, S):
                mark(f"功夫菜{kd['name']}", d)

        rows.append(dict(
            d=d, parties=parties, items=round(items, 2),
            served=round(served_food + served_beer, 1), rev=round(rev),
            score=score, stars=G['g'],
            daily=round(login + missions + bonus + env),
            income=round(income), coins=round(S['coins']),
            rank=D['ranks'][rnk]['name'], woks=woks, cap=cap,
            menu=len(foods), loc=loc['name'], bought='、'.join(bought),
            env=round(env), ads=ad_views,
        ))
    return rows, S, firsts


def table(rows, n=40):
    out = ['| 天 | 客組 | 出餐 | 營業額 | 等級 | 當天總收入 | 存款 | 店面 | 階級 | 鍋 | 這天買了 |',
           '|' + '---|' * 11]
    for r in rows[:n]:
        out.append(
            f"| {r['d']} | {r['parties']} | {r['served']} | ${r['rev']:,} | {r['stars']} | "
            f"${r['income']:,} | ${r['coins']:,} | {r['loc']} | {r['rank']} | {r['woks']} | {r['bought'] or '—'} |"
        )
    return '\n'.join(out)


def firsts_line(firsts, keys):
    bits = []
    for k in keys:
        v = firsts.get(k)
        bits.append(f"{k} 第 {v} 天" if v else f"{k} —")
    return '、'.join(bits)


STORE_KEYS = ['夜市攤位', '熱炒店', '海產餐廳', '連鎖分店', '飯店中餐廳']
UP_KEYS = ['加開炒鍋', '炸鍋', '涼拌台', '蒸籠', '燉鍋', '清潔阿姨', '外場幫手', '自動裝盤']
MAST_KEYS = ['熟練度1★', '熟練度3★', '熟練度5★', '功夫菜塔香三鮮']


def run_pack(days, policy, loc_costs, move_gift):
    out = {}
    for name in ('weak', 'typical', 'strong'):
        rows, S, firsts = simulate(days=days, profile=name, policy=policy,
                                   loc_costs=loc_costs, move_gift=move_gift)
        out[name] = dict(rows=rows, S=S, firsts=firsts)
    return out


def compare_md(days=120):
    before = run_pack(days, 'equipment_first', OLD_LOC_COSTS, False)
    after = run_pack(days, 'store_early', None, True)
    lines = ['## 改版前 vs 改版後（店面／熟練度里程碑）\n',
             '改版前：店面 $21k / $63k / $140k / $308k / $630k，購買順序把約 20 項設備（~$117k）放在夜市攞位前面。',
             '改版後：店面 $6k / $22k / $60k / $160k / $360k，首頁「下一間店」進度卡＋搬家禮／客流緩升，模擬改成店面優先（仍穿插便宜的廚房升級）。\n',
             '| 里程碑 | 手生 前 | 手生 後 | 一般 前 | 一般 後 | 高手 前 | 高手 後 |',
             '|---|---:|---:|---:|---:|---:|---:|']
    keys = STORE_KEYS + UP_KEYS + MAST_KEYS
    for k in keys:
        def v(pack, p):
            x = pack[p]['firsts'].get(k)
            return str(x) if x else '—'
        lines.append(
            f"| {k} | {v(before,'weak')} | {v(after,'weak')} | {v(before,'typical')} | {v(after,'typical')} | {v(before,'strong')} | {v(after,'strong')} |"
        )
    lines.append('')
    lines.append('| 玩家 | 前 1–7 天收入 | 後 1–7 天 | 前 8–30 天 | 後 8–30 天 | 前 40 天合計 | 後 40 天合計 | 前 120 天存款 | 後 120 天存款 |')
    lines.append('|---|---:|---:|---:|---:|---:|---:|---:|---:|')
    inc = lambda rows, a, b: sum(r['income'] for r in rows[a - 1:b])
    for p, lab in (('weak', '手生 F2P'), ('typical', '一般 F2P'), ('strong', '高手 F2P')):
        b, a = before[p]['rows'], after[p]['rows']
        lines.append(
            f"| {lab} | ${inc(b,1,7):,} | ${inc(a,1,7):,} | ${inc(b,8,30):,} | ${inc(a,8,30):,} | "
            f"${inc(b,1,40):,} | ${inc(a,1,40):,} | ${b[-1]['coins']:,} | ${a[-1]['coins']:,} |"
        )
    lines.append('')
    lines.append('### 一般 F2P 每日評分（前 40 天，看搬店後會不會崩成 B/C）\n')
    lines.append('| 天 | 前 等級 | 前 店面 | 後 等級 | 後 店面 |')
    lines.append('|---|:---:|---|:---:|---|')
    for i in range(40):
        br, ar = before['typical']['rows'][i], after['typical']['rows'][i]
        if br['stars'] != ar['stars'] or br['loc'] != ar['loc'] or i + 1 in (1, 12, 15, 31, 40) or '攤' in ar['bought'] or '店' in ar['bought'] or '廳' in ar['bought']:
            lines.append(f"| {i+1} | {br['stars']} | {br['loc']} | {ar['stars']} | {ar['loc']} |")
    return '\n'.join(lines), before, after


def segments_md(days=120):
    packs = {}
    for key, lab, extra in SEGMENTS:
        rows, S, firsts = simulate(days=days, profile='typical', policy='store_early',
                                   loc_costs=None, move_gift=True, extras=extra)
        packs[key] = dict(lab=lab, rows=rows, firsts=firsts, extra=extra)
    no, ads = packs['f2p_noads'], packs['f2p_ads']
    def day(p, k):
        x = p['firsts'].get(k)
        return str(x) if x else '—'
    def speedup(k):
        a, b = ads['firsts'].get(k), no['firsts'].get(k)
        if not a or not b:
            return '—'
        return f'{round((1 - a / b) * 100)}%'
    lines = ['## 變現區隔（改版後店面價，技能＝一般 F2P）\n',
             '不看廣告也能搬完；看廣告目標快約 20–35%。尊榮／新手禮包是省時間，不是牆。\n',
             '| 里程碑 | 不課金不看廣告 | 不課金有看廣告 | 輕課新手禮包 | 尊榮版 | 看廣告加快 |',
             '|---|---:|---:|---:|---:|---:|']
    for k in STORE_KEYS:
        lines.append(
            f"| {k} | {day(no,k)} | {day(ads,k)} | {day(packs['light'],k)} | {day(packs['premium'],k)} | {speedup(k)} |"
        )
    lines.append('')
    lines.append('| 區隔 | 1–7 天收入 | 8–30 天 | 40 天合計 | 120 天存款 | 日均廣告支數（40 天） |')
    lines.append('|---|---:|---:|---:|---:|---:|')
    inc = lambda rows, a, b: sum(r['income'] for r in rows[a - 1:b])
    for key, lab, _ in SEGMENTS:
        rows = packs[key]['rows']
        ads40 = sum(r.get('ads') or 0 for r in rows[:40]) / 40.0
        lines.append(
            f"| {lab} | ${inc(rows,1,7):,} | ${inc(rows,8,30):,} | ${inc(rows,1,40):,} | "
            f"${rows[-1]['coins']:,} | {ads40:.1f} |"
        )
    return '\n'.join(lines)


def main():
    args = sys.argv[1:]
    days = 120
    if '--days' in args:
        i = args.index('--days')
        days = int(args[i + 1])
    before_mode = '--before' in args
    compare = '--compare' in args or not before_mode
    if '--after' in args:
        compare = False
        before_mode = False

    if '--compare' in args:
        md, before, after = compare_md(days=days)
        print(md)
        print('\n## 改版後：一般 F2P 第 1–40 天\n')
        print(table(after['typical']['rows'], 40))
        print('\n## 改版後：手生 F2P 第 1–40 天\n')
        print(table(after['weak']['rows'], 40))
        print('\n## 改版後：高手 F2P 第 1–40 天\n')
        print(table(after['strong']['rows'], 40))
        print('\n### 改版後第一次買到（一般 F2P）')
        print('- ' + firsts_line(after['typical']['firsts'], STORE_KEYS + UP_KEYS + MAST_KEYS))
        sink = sum(sum(u['cost']) for u in D['up'].values() if not u.get('hidden')) + sum(l['cost'] for l in D['locs'])
        print(f'\n**升級＋店面金幣出口總和**：${sink:,}（v6 食譜免費）')
        print(f"- 一般 F2P 第 120 天存款 ${after['typical']['rows'][-1]['coins']:,}；手生 ${after['weak']['rows'][-1]['coins']:,}；高手 ${after['strong']['rows'][-1]['coins']:,}")
        print('\n後期錢坑建議：第 120 天一般玩家手上還有數百萬，可考慮裝修／翻新、季節活動、幫手再升級、限定外觀或辦桌模式，把金幣出口接到店面之後。')
        print('\n' + segments_md(days=days))
        return

    policy = 'equipment_first' if before_mode else 'store_early'
    loc_costs = OLD_LOC_COSTS if before_mode else None
    gift = not before_mode
    title = '改版前（舊店面價＋設備先買）' if before_mode else '改版後（新店面價＋店面優先＋搬家禮）'
    print(f'## {title}\n')
    for name in ('typical', 'weak', 'strong'):
        rows, S, firsts = simulate(days=days, profile=name, policy=policy, loc_costs=loc_costs, move_gift=gift)
        print(f'### {PROFILES[name]["label"]}\n')
        print(table(rows, 40))
        print('\n第一次買到：' + firsts_line(firsts, STORE_KEYS + UP_KEYS + MAST_KEYS))
        inc = lambda a, b: sum(r['income'] for r in rows[a - 1:b])
        print(f"第 1–7 天收入 ${inc(1,7):,}；第 8–30 天 ${inc(8,30):,}；40 天合計 ${inc(1,min(40,days)):,}；"
              f"{days} 天合計 ${inc(1,days):,}；第 {days} 天存款 ${rows[-1]['coins']:,}、階級 {rows[-1]['rank']}、店面 {rows[-1]['loc']}\n")


if __name__ == '__main__':
    main()
