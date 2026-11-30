"""Tạo biểu tượng app (Windows, Android, web) bằng Pillow.

Chạy: python scripts/make_icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RED = (179, 38, 30, 255)
CREAM = (252, 247, 238, 255)
GOLD = (214, 150, 20, 255)
DARK_RED = (120, 22, 16, 255)


def draw_icon(size: int, pad_ratio: float = 0.06, background: bool = True) -> Image.Image:
    s = 1024
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    p = int(s * pad_ratio)
    box = (p, p + 40, s - p, s - p)
    r = int(s * 0.16)
    if background:
        d.rounded_rectangle(box, r, fill=CREAM, outline=DARK_RED, width=18)
    # Dải đỏ phía trên (tờ lịch)
    top = box[1]
    header_h = int((box[3] - box[1]) * 0.30)
    d.rounded_rectangle((box[0], top, box[2], top + header_h + r), r, fill=RED)
    d.rectangle((box[0] + 9, top + header_h, box[2] - 9, top + header_h + r), fill=CREAM)
    # Hai khoen lịch
    for cx in (s * 0.33, s * 0.67):
        d.rounded_rectangle((cx - 34, top - 70, cx + 34, top + 90), 34, fill=DARK_RED)
        d.ellipse((cx - 22, top - 58, cx + 22, top - 14), fill=CREAM)
    # Trăng khuyết vàng
    cy = top + header_h + (box[3] - top - header_h) * 0.52
    R = (box[3] - top - header_h) * 0.33
    cx = s * 0.5
    moon = Image.new('L', (s, s), 0)
    md = ImageDraw.Draw(moon)
    md.ellipse((cx - R, cy - R, cx + R, cy + R), fill=255)
    off = R * 0.48
    md.ellipse((cx - R + off, cy - R - off * 0.35, cx + R + off, cy + R - off * 0.35), fill=0)
    img.paste(Image.new('RGBA', (s, s), GOLD), (0, 0), moon)
    # Ngôi sao nhỏ
    sx, sy, sr = cx + R * 0.55, cy - R * 0.25, R * 0.16
    d.ellipse((sx - sr, sy - sr, sx + sr, sy + sr), fill=RED)
    return img.resize((size, size), Image.LANCZOS)


def white_silhouette(size: int) -> Image.Image:
    """Icon nhỏ trên thanh thông báo Android: chỉ dùng kênh alpha, màu trắng."""
    src = draw_icon(1024, background=False)
    alpha = src.getchannel('A')
    out = Image.new('RGBA', src.size, (255, 255, 255, 0))
    out.putalpha(alpha)
    return out.resize((size, size), Image.LANCZOS)


def make_splash(size: tuple[int, int]) -> Image.Image:
    w, hgt = size
    out = Image.new('RGB', (w, hgt), CREAM[:3])
    ic = draw_icon(max(16, int(min(w, hgt) * 0.28)))
    out.paste(ic, ((w - ic.width) // 2, (hgt - ic.height) // 2), ic)
    return out


def main():
    build = ROOT / 'build'
    build.mkdir(exist_ok=True)
    big = draw_icon(1024)
    big.resize((512, 512), Image.LANCZOS).save(build / 'icon.png')
    big.save(build / 'icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    draw_icon(32, pad_ratio=0.02).save(build / 'tray.png')
    draw_icon(64, pad_ratio=0.02).save(build / 'tray@2x.png')
    public = ROOT / 'public'
    public.mkdir(exist_ok=True)
    big.resize((192, 192), Image.LANCZOS).save(public / 'icon.png')

    res = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'
    if res.exists():
        dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
        for name, k in dens.items():
            folder = res / f'mipmap-{name}'
            folder.mkdir(exist_ok=True)
            legacy = draw_icon(int(48 * k), pad_ratio=0.04)
            legacy.save(folder / 'ic_launcher.png')
            legacy.save(folder / 'ic_launcher_round.png')
            # Adaptive icon: nền kem (màu trong values) + tiền cảnh nằm trong vùng an toàn 66%.
            fg_size = int(108 * k)
            fg = Image.new('RGBA', (fg_size, fg_size), (0, 0, 0, 0))
            inner = draw_icon(int(fg_size * 0.62), pad_ratio=0.0, background=False)
            o = (fg_size - inner.width) // 2
            fg.paste(inner, (o, o), inner)
            fg.save(folder / 'ic_launcher_foreground.png')
            dr = res / f'drawable-{name}'
            dr.mkdir(exist_ok=True)
            white_silhouette(int(24 * k)).save(dr / 'ic_stat_lich.png')
        for f in res.glob('drawable*/splash.png'):
            make_splash(Image.open(f).size).save(f)
        bg = res / 'values' / 'ic_launcher_background.xml'
        if bg.exists():
            bg.write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
                          '    <color name="ic_launcher_background">#FCF7EE</color>\n</resources>\n', encoding='utf-8')
        print('Đã tạo icon Android')

    ios = ROOT / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'AppIcon.appiconset'
    if ios.exists():
        flat = Image.new('RGB', (1024, 1024), CREAM[:3])
        ic = draw_icon(1024, pad_ratio=0.0, background=False)
        flat.paste(ic, (0, 0), ic)
        for f in ios.glob('*.png'):
            flat.resize(Image.open(f).size, Image.LANCZOS).save(f)
        for f in (ROOT / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'Splash.imageset').glob('*.png'):
            make_splash(Image.open(f).size).save(f)
        print('Đã tạo icon iOS')
    print('Xong')


if __name__ == '__main__':
    main()
