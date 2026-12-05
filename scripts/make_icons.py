"""Tạo biểu tượng app (Windows, Android, iOS, web) bằng Pillow.

Icon: hình gốc của người dùng (assets/icon/lich_viet_icon_base.png), số năm viết lại theo từng năm (scripts/icon_art.py).
App tự đổi sang icon của năm hiện tại (Windows, Android, web), nên script vẽ sẵn các năm FIRST_YEAR..LAST_YEAR.

Chạy: PYTHONIOENCODING=utf-8 python scripts/make_icons.py
"""
import datetime
from pathlib import Path
from PIL import Image

from icon_art import draw_art

ROOT = Path(__file__).resolve().parent.parent
FIRST_YEAR, LAST_YEAR = 2026, 2045
YEAR = max(FIRST_YEAR, min(LAST_YEAR, datetime.date.today().year))
# Nền adaptive icon Android = màu kem của ô icon.
ADAPTIVE_BG = '#FAF3EB'
ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]


_art: dict[int, Image.Image] = {}


def icon(year: int, size: int) -> Image.Image:
    """Icon nền trong suốt cỡ size."""
    if year not in _art:
        _art[year] = draw_art(year)
    return _art[year].resize((size, size), Image.LANCZOS)


def png8(img: Image.Image) -> Image.Image:
    """Giảm còn 256 màu (giữ độ trong suốt) để file PNG nhỏ hơn nhiều, mắt gần như không thấy khác."""
    return img.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)


def save_png(img: Image.Image, path: Path) -> None:
    png8(img).save(path, optimize=True)


def save_webp(img: Image.Image, path: Path, quality: int = 88) -> None:
    """Ảnh Android / web: WebP nén mất mát nhẹ (có kênh trong suốt). Xoá bản .png cùng tên nếu còn."""
    img.save(path.with_suffix('.webp'), 'WEBP', quality=quality, method=6)
    png = path.with_suffix('.png')
    if png.exists():
        png.unlink()


def save_ico(year: int, path: Path) -> None:
    """File .ico tự ghép: mỗi cỡ là một ảnh PNG (Windows Vista trở lên đọc được)."""
    import io
    import struct
    blobs = []
    for s in ICO_SIZES:
        b = io.BytesIO()
        # Windows chỉ chắc chắn đọc đúng PNG 32-bit trong .ico: giảm màu rồi đổi lại RGBA.
        png8(icon(year, s)).convert('RGBA').save(b, 'PNG', optimize=True)
        blobs.append((s, b.getvalue()))
    out = struct.pack('<HHH', 0, 1, len(blobs))
    off = 6 + 16 * len(blobs)
    for s, data in blobs:
        out += struct.pack('<BBBBHHII', s % 256, s % 256, 0, 0, 1, 32, len(data), off)
        off += len(data)
    path.write_bytes(out + b''.join(d for _, d in blobs))


def adaptive_fg(year: int, px: int) -> Image.Image:
    """Tiền cảnh adaptive icon: hình nằm trong vùng an toàn (~66% giữa)."""
    fg = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    inner = icon(year, int(px * 0.80))
    o = (px - inner.width) // 2
    fg.paste(inner, (o, o), inner)
    return fg


def make_splash(size: tuple[int, int]) -> Image.Image:
    w, hgt = size
    out = Image.new('RGB', (w, hgt), (255, 255, 255))
    ic = icon(YEAR, max(16, int(min(w, hgt) * 0.30)))
    out.paste(ic, ((w - ic.width) // 2, (hgt - ic.height) // 2), ic)
    return out


def year_icons() -> None:
    """Icon từng năm: Windows (build/years), web (public/icons), Android (mipmap ic_launcher_yNNNN)."""
    years = ROOT / 'build' / 'years'
    years.mkdir(exist_ok=True)
    web = ROOT / 'public' / 'icons'
    web.mkdir(exist_ok=True)
    res = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'
    for y in range(FIRST_YEAR, LAST_YEAR + 1):
        save_ico(y, years / f'icon-{y}.ico')
        save_png(icon(y, 256), years / f'icon-{y}.png')
        save_png(icon(y, 32), years / f'tray-{y}.png')
        save_png(icon(y, 64), years / f'tray-{y}@2x.png')
        save_webp(icon(y, 192), web / f'icon-{y}.png')
        if res.exists():
            # Một cỡ xxxhdpi là đủ: Android tự thu nhỏ cho màn hình mật độ thấp hơn.
            folder = res / 'mipmap-xxxhdpi'
            save_webp(icon(y, 192), folder / f'ic_launcher_y{y}.png')
            save_webp(adaptive_fg(y, 432), folder / f'ic_launcher_y{y}_fg.png')
            (res / 'mipmap-anydpi-v26' / f'ic_launcher_y{y}.xml').write_text(
                '<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                '    <background android:drawable="@color/ic_launcher_background"/>\n'
                f'    <foreground android:drawable="@mipmap/ic_launcher_y{y}_fg"/>\n'
                '</adaptive-icon>\n', encoding='utf-8')


def main():
    build = ROOT / 'build'
    build.mkdir(exist_ok=True)
    year_icons()
    # Icon mặc định (năm lúc build): file exe, bộ cài, favicon dự phòng.
    save_ico(YEAR, build / 'icon.ico')
    save_png(icon(YEAR, 512), build / 'icon.png')
    save_png(icon(YEAR, 32), build / 'tray.png')
    save_png(icon(YEAR, 64), build / 'tray@2x.png')
    (ROOT / 'public').mkdir(exist_ok=True)
    save_png(icon(YEAR, 192), ROOT / 'public' / 'icon.png')

    res = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'
    if res.exists():
        dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
        for name, k in dens.items():
            folder = res / f'mipmap-{name}'
            folder.mkdir(exist_ok=True)
            legacy = icon(YEAR, int(48 * k))
            save_webp(legacy, folder / 'ic_launcher.png')
            save_webp(legacy, folder / 'ic_launcher_round.png')
            save_webp(adaptive_fg(YEAR, int(108 * k)), folder / 'ic_launcher_foreground.png')
        for f in [*res.glob('drawable*/splash.png'), *res.glob('drawable*/splash.webp')]:
            save_webp(make_splash(Image.open(f).size), f, quality=85)
        bg = res / 'values' / 'ic_launcher_background.xml'
        if bg.exists():
            bg.write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
                          f'    <color name="ic_launcher_background">{ADAPTIVE_BG}</color>\n</resources>\n', encoding='utf-8')
        print('Đã tạo icon Android')

    ios = ROOT / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'AppIcon.appiconset'
    if ios.exists():
        # iOS: không trong suốt, ô vuông kín (hệ thống tự bo góc).
        flat = Image.new('RGBA', (1024, 1024), (250, 243, 235, 255))
        flat.alpha_composite(icon(YEAR, 1024))
        flat = flat.convert('RGB')
        for f in ios.glob('*.png'):
            flat.resize(Image.open(f).size, Image.LANCZOS).save(f, optimize=True)
        for f in (ROOT / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'Splash.imageset').glob('*.png'):
            save_png(make_splash(Image.open(f).size), f)
        print('Đã tạo icon iOS')
    print('Xong')


if __name__ == '__main__':
    main()
