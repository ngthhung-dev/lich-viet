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


def save_ico(year: int, path: Path) -> None:
    imgs = {s: icon(year, s) for s in ICO_SIZES}
    imgs[256].save(path, sizes=[(s, s) for s in ICO_SIZES], append_images=[imgs[s] for s in ICO_SIZES if s != 256])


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
        icon(y, 256).save(years / f'icon-{y}.png')
        icon(y, 32).save(years / f'tray-{y}.png')
        icon(y, 64).save(years / f'tray-{y}@2x.png')
        icon(y, 192).save(web / f'icon-{y}.png')
        if res.exists():
            # Một cỡ xxxhdpi là đủ: Android tự thu nhỏ cho màn hình mật độ thấp hơn.
            folder = res / 'mipmap-xxxhdpi'
            icon(y, 192).save(folder / f'ic_launcher_y{y}.png')
            adaptive_fg(y, 432).save(folder / f'ic_launcher_y{y}_fg.png')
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
    icon(YEAR, 512).save(build / 'icon.png')
    icon(YEAR, 32).save(build / 'tray.png')
    icon(YEAR, 64).save(build / 'tray@2x.png')
    (ROOT / 'public').mkdir(exist_ok=True)
    icon(YEAR, 192).save(ROOT / 'public' / 'icon.png')

    res = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'
    if res.exists():
        dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
        for name, k in dens.items():
            folder = res / f'mipmap-{name}'
            folder.mkdir(exist_ok=True)
            legacy = icon(YEAR, int(48 * k))
            legacy.save(folder / 'ic_launcher.png')
            legacy.save(folder / 'ic_launcher_round.png')
            adaptive_fg(YEAR, int(108 * k)).save(folder / 'ic_launcher_foreground.png')
        for f in res.glob('drawable*/splash.png'):
            make_splash(Image.open(f).size).save(f)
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
            flat.resize(Image.open(f).size, Image.LANCZOS).save(f)
        for f in (ROOT / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'Splash.imageset').glob('*.png'):
            make_splash(Image.open(f).size).save(f)
        print('Đã tạo icon iOS')
    print('Xong')


if __name__ == '__main__':
    main()
