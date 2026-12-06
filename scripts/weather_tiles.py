"""Ô hạt mưa / tuyết lặp lại (theo chiều dọc) cho hiệu ứng rơi trên widget Android.

Chạy: python scripts/weather_tiles.py -> android/app/src/main/res/drawable-nodpi/wx_tile_*.webp
Mưa: ô RAIN_W x RAIN_H điểm ảnh, cỡ xấp xỉ phần đầu widget trên điện thoại (~3x), số vệt mỗi ô bằng số hạt
của widget Windows (14 / 20 / 26) và quãng rơi mỗi lượt (RAIN_H) ~190dp như Windows rơi 190px.
Tuyết: ô TILE x TILE. Lớp hạt trượt đúng chiều cao ô mỗi vòng nên không bị giật khi lặp.
"""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

TILE = 240
RAIN_W, RAIN_H = 960, 520
OUT = Path(__file__).resolve().parent.parent / 'android' / 'app' / 'src' / 'main' / 'res' / 'drawable-nodpi'


def streaks(n, length, width, seed, alpha=(90, 220)):
    """n vệt rải đều (lưới có lệch ngẫu nhiên) trên ô RAIN_W x RAIN_H, liền mạch khi lặp."""
    W, H = RAIN_W, RAIN_H
    rnd = random.Random(seed)
    big = Image.new('RGBA', (W * 2, H * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    for i in range(n):
        # Rải đều theo chiều ngang (mỗi vệt một khoảng), chiều dọc theo dãy tỉ lệ vàng.
        x = (i + rnd.uniform(0.15, 0.85)) / n * W
        y = ((i * 0.6180339 + rnd.uniform(0, 0.25)) % 1) * H
        a = rnd.randint(*alpha)
        for oy in (-H, 0, H):  # vẽ lặp để ô liền mạch
            for ox in (-W, 0, W):
                x0, y0 = (x + ox) * 2, (y + oy) * 2
                # Vệt mưa nghiêng như bản Windows: nhạt ở đầu, đậm ở đuôi.
                steps = 10
                for k in range(steps):
                    t0, t1 = k / steps, (k + 1) / steps
                    d.line([(x0 - length * 0.4 * t0, y0 + length * 2 * t0), (x0 - length * 0.4 * t1, y0 + length * 2 * t1)],
                           fill=(255, 255, 255, int(a * (0.15 + 0.85 * t1))), width=width * 2)
    return big.resize((W, H), Image.LANCZOS)


def flakes(n, seed):
    rnd = random.Random(seed)
    big = Image.new('RGBA', (TILE * 2, TILE * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    for _ in range(n):
        x, y, r = rnd.uniform(0, TILE), rnd.uniform(0, TILE), rnd.uniform(2, 3.6)
        a = rnd.randint(150, 240)
        for oy in (-TILE, 0, TILE):
            for ox in (-TILE, 0, TILE):
                cx, cy = (x + ox) * 2, (y + oy) * 2
                d.ellipse((cx - r * 2, cy - r * 2, cx + r * 2, cy + r * 2), fill=(255, 255, 255, a))
    return big.resize((TILE, TILE), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.4))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    # Số vệt = số hạt widget Windows theo cấp mưa: nhẹ 14, vừa 20, to / dông 26.
    streaks(26, 44, 3, 1).save(OUT / 'wx_tile_rain.webp', 'WEBP', lossless=True)
    streaks(20, 44, 3, 4).save(OUT / 'wx_tile_rain_mid.webp', 'WEBP', lossless=True)
    streaks(14, 25, 2, 2, alpha=(80, 170)).save(OUT / 'wx_tile_drizzle.webp', 'WEBP', lossless=True)
    flakes(22, 3).save(OUT / 'wx_tile_snow.webp', 'WEBP', lossless=True)
    print('Xong')
