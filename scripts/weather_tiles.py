"""Ô hạt mưa / tuyết lặp lại (theo chiều dọc) cho hiệu ứng rơi trên widget Android.

Chạy: python scripts/weather_tiles.py -> android/app/src/main/res/drawable-nodpi/wx_tile_*.webp
Ô cao TILE điểm ảnh; LichWidget trượt lớp hạt đúng TILE điểm ảnh mỗi vòng nên không bị giật khi lặp.
"""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

TILE = 240
OUT = Path(__file__).resolve().parent.parent / 'android' / 'app' / 'src' / 'main' / 'res' / 'drawable-nodpi'


def streaks(n, length, width, seed, alpha=(90, 220)):
    rnd = random.Random(seed)
    big = Image.new('RGBA', (TILE * 2, TILE * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    for _ in range(n):
        x, y = rnd.uniform(0, TILE), rnd.uniform(0, TILE)
        a = rnd.randint(*alpha)
        for oy in (-TILE, 0, TILE):  # vẽ lặp để ô liền mạch theo chiều dọc
            for ox in (-TILE, 0, TILE):
                x0, y0 = (x + ox) * 2, (y + oy) * 2
                # Vệt mưa: nhạt ở đầu, đậm ở đuôi.
                steps = 8
                for i in range(steps):
                    t0, t1 = i / steps, (i + 1) / steps
                    d.line([(x0 - 6 * t0, y0 + length * 2 * t0), (x0 - 6 * t1, y0 + length * 2 * t1)],
                           fill=(255, 255, 255, int(a * (0.15 + 0.85 * t1))), width=width * 2)
    return big.resize((TILE, TILE), Image.LANCZOS)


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
    streaks(34, 18, 2, 1).save(OUT / 'wx_tile_rain.webp', 'WEBP', lossless=True)
    streaks(16, 10, 1, 2, alpha=(80, 170)).save(OUT / 'wx_tile_drizzle.webp', 'WEBP', lossless=True)
    flakes(22, 3).save(OUT / 'wx_tile_snow.webp', 'WEBP', lossless=True)
    print('Xong')
