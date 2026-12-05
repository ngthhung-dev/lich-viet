"""Icon Lịch Việt theo năm, dựng từ hình gốc của người dùng (assets/icon/lich_viet_icon_base.png, có chữ 2026).

Xoá số năm trên hình gốc (tô lại nền chuyển màu của tờ lịch theo từng hàng) rồi viết số năm cần thiết
bằng Montserrat Bold, cùng cỡ và vị trí với số gốc.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / 'assets' / 'icon' / 'lich_viet_icon_base.png'
FONT = 'C:/Windows/Fonts/Montserrat[wght].ttf'   # giấy phép SIL OFL
# Vùng số "2026" trên hình gốc 1024x1024 (đo từ điểm ảnh trắng của chữ).
YEAR_BOX = (310, 489, 713, 607)
ERASE = (304, 480, 721, 616)   # vùng xoá, rộng hơn chữ vài điểm ảnh để hết viền mờ

_cache: dict = {}


def _blank() -> Image.Image:
    """Hình gốc đã xoá số năm."""
    if 'blank' in _cache:
        return _cache['blank']
    im = Image.open(BASE).convert('RGBA')
    px = im.load()
    x0, y0, x1, y1 = ERASE
    for y in range(y0, y1 + 1):
        a = px[x0 - 1, y]
        b = px[x1 + 1, y]
        for x in range(x0, x1 + 1):
            t = (x - (x0 - 1)) / ((x1 + 1) - (x0 - 1))
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(4))
    # Làm mịn nhẹ vùng vừa tô để không lộ vệt theo hàng.
    patch = im.crop(ERASE).filter(ImageFilter.GaussianBlur(1.2))
    im.paste(patch, ERASE[:2])
    _cache['blank'] = im
    return im


def _font(size: int) -> ImageFont.FreeTypeFont:
    f = ImageFont.truetype(FONT, size)
    try:
        f.set_variation_by_name('Bold')
    except Exception:
        pass
    return f


def _year_font() -> ImageFont.FreeTypeFont:
    """Cỡ chữ để chiều cao số bằng số gốc."""
    if 'font' in _cache:
        return _cache['font']
    target_h = YEAR_BOX[3] - YEAR_BOX[1]
    size = target_h
    while True:
        f = _font(size)
        bb = f.getbbox('2026')
        if bb[3] - bb[1] >= target_h:
            break
        size += 1
    _cache['font'] = f
    return f


def draw_art(year: int) -> Image.Image:
    """Icon 1024x1024 nền trong suốt, ghi số năm `year`."""
    im = _blank().copy()
    f = _year_font()
    t = str(year)
    bb = f.getbbox(t)
    cx = (YEAR_BOX[0] + YEAR_BOX[2]) / 2
    cy = (YEAR_BOX[1] + YEAR_BOX[3]) / 2
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    pos = (cx - w / 2 - bb[0], cy - h / 2 - bb[1])
    # Bóng mờ nhẹ dưới số như hình gốc.
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((pos[0], pos[1] + 3), t, font=f, fill=(120, 20, 0, 70))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(3)))
    ImageDraw.Draw(im).text(pos, t, font=f, fill=(255, 255, 255, 255))
    return im


if __name__ == '__main__':
    import sys
    out = sys.argv[1] if len(sys.argv) > 1 else 'icon_preview.png'
    orig = Image.open(BASE).convert('RGBA')
    sheet = Image.new('RGBA', (1560, 520), (60, 60, 70, 255))
    sheet.alpha_composite(orig.resize((512, 512), Image.LANCZOS), (0, 4))
    sheet.alpha_composite(draw_art(2026).resize((512, 512), Image.LANCZOS), (520, 4))
    sheet.alpha_composite(draw_art(2031).resize((512, 512), Image.LANCZOS), (1040, 4))
    sheet.save(out)
