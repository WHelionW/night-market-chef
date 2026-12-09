#!/usr/bin/env python3
"""Build serving-vessel sprites and cut baked-in vessels out of dish art.

菜圖改成只有食物（透明底）；器皿由遊戲另外畫。
"""
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np
import shutil

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'www' / 'assets'
ART = Path('/opt/cursor/artifacts/assets')
OUT_SHEET = Path('/tmp/dish_food_only.png')

# 圖檔 → 圖裡的器皿（盤點表）。none＝已經是食物，只做去背／置中。
BAKED = {
    'dish_clam.webp': 'plate',
    'dish_cabbage_garlic.webp': 'plate',
    'dish_veg_sacha.webp': 'plate',
    'dish_clam_basil.webp': 'plate',
    'dish_hardclam_chili.webp': 'plate',
    'dish_squid_sacha.webp': 'plate',
    'dish_lamb_basil.webp': 'plate',
    'dish_cuttle_basil.webp': 'plate',
    'dish_kf_sanxian.webp': 'plate',
    'dish_kf_sanbei.webp': 'plate',
    'dish_kf_shacha.webp': 'plate',
    'dish_kf_hakka.webp': 'plate',
    'dish_rice_garlic.webp': 'plate',
    'dish_rice_cabbage.webp': 'plate',
    'dish_rice_shrimp.webp': 'plate',
    'dish_rice_squid_basil.webp': 'plate',
    'dish_rice_lamb_sacha.webp': 'plate',
    'dish_rice_crab.webp': 'plate',
    'dish_s_clam.webp': 'plate',
    'dish_s_shrimp_garlic.webp': 'plate',
    'dish_s_squid_wuwei.webp': 'plate',
    'dish_s_crab.webp': 'plate',
    'dish_s_lobster_garlic.webp': 'plate',
    'dish_c_cucumber_sesame.webp': 'greek',
    'dish_c_tofu_soy.webp': 'greek',
    'dish_c_kelp_chili.webp': 'greek',
    'dish_c_dougan.webp': 'greek',
    'dish_c_bamboo_garlic.webp': 'greek',
    'dish_c_kouji_chili.webp': 'greek',
    'dish_st_clam_garlic.webp': 'bowl',
    'dish_st_oyster.webp': 'bowl',
    'dish_st_lamb.webp': 'claypot',
    'dish_st_lamb_sesame.webp': 'claypot',
    'dish_f_squid_pepsalt.webp': 'basket',
}

def save_webp(im, path, q=90):
    im.save(path, 'WEBP', quality=q, method=6)


def chroma_magenta(im, t=48):
    a = np.array(im.convert('RGBA'))
    rgb = a[:, :, :3].astype(np.int16)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    mag = (r > 160) & (b > 90) & (g < 80) & (r - g > 80)
    # also near-white studio bg
    white = (r > 245) & (g > 245) & (b > 245)
    a[:, :, 3] = np.where(mag | white, 0, a[:, :, 3])
    return Image.fromarray(a)


def crop_alpha(im, pad=8):
    a = np.array(im)
    ys, xs = np.where(a[:, :, 3] > 12)
    if len(xs) == 0:
        return im
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    y0, x0 = max(0, y0 - pad), max(0, x0 - pad)
    y1, x1 = min(a.shape[0] - 1, y1 + pad), min(a.shape[1] - 1, x1 + pad)
    return im.crop((x0, y0, x1 + 1, y1 + 1))


def center_on(im, w, h):
    canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    im = im.copy()
    im.thumbnail((w - 8, h - 8), Image.LANCZOS)
    canvas.paste(im, ((w - im.width) // 2, (h - im.height) // 2), im)
    return canvas


def ellipse_nr(h, w, y0, y1, x0, x1):
    cy, cx = (y0 + y1) / 2, (x0 + x1) / 2
    ry, rx = max(1, (y1 - y0) / 2), max(1, (x1 - x0) / 2)
    yy, xx = np.ogrid[:h, :w]
    return ((yy - cy) / ry) ** 2 + ((xx - cx) / rx) ** 2


def extract_food(im, kind):
    a = np.array(im.convert('RGBA'))
    rgb = a[:, :, :3].astype(np.float32)
    h, w = a.shape[:2]
    mag = (rgb[:, :, 0] > 200) & (rgb[:, :, 2] > 160) & (rgb[:, :, 1] < 90)
    opaque = (a[:, :, 3] > 20) & ~mag
    a[:, :, 3] = np.where(mag, 0, a[:, :, 3])
    if opaque.sum() < 80:
        return Image.fromarray(a)
    ys, xs = np.where(opaque)
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    nr = ellipse_nr(h, w, y0, y1, x0, x1)
    mx = rgb.max(2)
    mn = rgb.min(2)
    lum = 0.3 * rgb[:, :, 0] + 0.59 * rgb[:, :, 1] + 0.11 * rgb[:, :, 2]
    sat = mx - mn
    red = (rgb[:, :, 0] > 140) & (rgb[:, :, 1] < 110) & ((rgb[:, :, 0] - rgb[:, :, 1]) > 35) & opaque
    ceramic = (lum > 165) & (sat < 55) & opaque
    # 外圈一律拿掉（盤緣／碗壁／鍋邊／竹籃），內圈一律留食物。
    # nr 是橢圓半徑平方：0.56 ≈ 0.75r，0.42 ≈ 0.65r。
    if kind == 'greek':
        rim, core = 0.50, 0.36
    elif kind == 'plate':
        rim, core = 0.62, 0.42
    elif kind == 'bowl':
        rim, core = 0.52, 0.36
    elif kind == 'claypot':
        rim, core = 0.58, 0.40
    else:  # basket
        rim, core = 0.48, 0.30
    punch = opaque & (nr > rim)
    punch |= red & (nr > core * 0.8)
    punch |= ceramic & (nr > core)
    if kind == 'basket':
        bamboo = (rgb[:, :, 0] > 120) & (rgb[:, :, 1] > 85) & (rgb[:, :, 2] < 110) & ((rgb[:, :, 0] - rgb[:, :, 2]) > 40) & opaque
        paper = (lum > 200) & (sat < 40) & opaque
        punch |= (bamboo | paper) & (nr > core)
    if kind == 'claypot':
        wood = (rgb[:, :, 0] > 100) & (rgb[:, :, 1] > 65) & (rgb[:, :, 2] < 85) & (sat > 20) & opaque
        yy = np.arange(h)[:, None]
        cy = (y0 + y1) / 2.0
        punch |= wood & (yy > cy)
        punch |= (lum < 100) & (nr > core) & opaque
    keep = opaque & (nr < core)
    punch &= ~keep
    feather = 0.10
    gate = np.clip((rim + feather - nr) / feather, 0, 1)
    new_a = a[:, :, 3].astype(np.float32) * gate
    new_a[punch] = 0
    a[:, :, 3] = np.clip(new_a, 0, 255).astype(np.uint8)
    # 邊緣再柔一次，避免鋸齒橢圓
    sm = Image.fromarray(a[:, :, 3]).filter(ImageFilter.GaussianBlur(0.8))
    a[:, :, 3] = np.array(sm)
    return crop_alpha(Image.fromarray(a), pad=8)


def make_vessels():
    # 碗：生成圖去背（遊戲裡沒有空碗素材）
    src = ART / 'vessel_bowl.jpg'
    bowl = chroma_magenta(Image.open(src))
    bowl = crop_alpha(bowl, pad=4)
    a = np.array(bowl)
    rgb, al = a[:, :, :3].astype(np.int16), a[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    # 洋紅底、淡粉投影、純黑都拿掉
    mag = (r > 120) & (b > 60) & (g < 100) & ((r - g) > 40)
    a[:, :, 3] = np.where(mag | ((al > 0) & (al < 40)), 0, al)
    bowl = crop_alpha(Image.fromarray(a), pad=2)
    # 對齊盤子畫布比例
    bowl = center_on(bowl, 360, 260)
    save_webp(bowl, ASSETS / 'vessel_bowl.webp')
    print('vessel_bowl', (ASSETS / 'vessel_bowl.webp').stat().st_size)

    # 蒸籠／砂鍋：沿用現有畫風素材
    shutil.copyfile(ASSETS / 'steamer.webp', ASSETS / 'vessel_steamer.webp')
    shutil.copyfile(ASSETS / 'stewpot.webp', ASSETS / 'vessel_claypot.webp')
    print('copied steamer + stewpot')


def process_dishes():
    sheets = []
    for name, kind in sorted(BAKED.items()):
        p = ASSETS / name
        im = Image.open(p).convert('RGBA')
        food = extract_food(im, kind)
        save_webp(food, p)
        sheets.append((name, food))
        print(f'cut {name:32} {kind:8} {im.size} -> {food.size}')
    # contact
    th = 150
    cols = 8
    n = len(sheets)
    rows = (n + cols - 1) // cols
    sheet = Image.new('RGBA', (cols * th, rows * th), (30, 16, 16, 255))
    for i, (name, food) in enumerate(sheets):
        t = food.copy()
        t.thumbnail((th - 6, th - 6), Image.LANCZOS)
        x = (i % cols) * th + (th - t.width) // 2
        y = (i // cols) * th + (th - t.height) // 2
        sheet.paste(t, (x, y), t)
    sheet.save(OUT_SHEET)
    print('sheet', OUT_SHEET)


if __name__ == '__main__':
    make_vessels()
    process_dishes()
