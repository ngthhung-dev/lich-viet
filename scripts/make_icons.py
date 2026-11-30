"""Tạo biểu tượng app (Windows, Android, web) bằng Pillow.

Chạy: python scripts/make_icons.py
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
WHITE = (255, 255, 255, 255)
CREAM = WHITE  # nền splash / trang lịch
BG_A = (37, 99, 235, 255)     # xanh dương
BG_B = (124, 58, 237, 255)    # tím
HEADER = (59, 130, 246, 255)
RING = (30, 41, 99, 255)
SUN = (249, 115, 22, 255)     # cam
BG_LIGHT = (244, 247, 252, 255)

def draw_sun(d: ImageDraw.ImageDraw, cx: float, cy: float, R: float, color, hole) -> None:
    """Mặt trời kiểu mặt trống đồng: vòng ngoài, 14 tia nhọn, đĩa giữa có trăng khuyết (âm dương)."""
    w = R * 0.075
    d.ellipse((cx - R, cy - R, cx + R, cy + R), outline=color, width=int(w))
    r_in, r_out, n = R * 0.40, R * 0.84, 14
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2
        da = math.pi / n * 0.62
        pts = [
            (cx + r_out * math.cos(a), cy + r_out * math.sin(a)),
            (cx + r_in * math.cos(a - da), cy + r_in * math.sin(a - da)),
            (cx + r_in * math.cos(a + da), cy + r_in * math.sin(a + da)),
        ]
        d.polygon(pts, fill=color)
    rc = R * 0.44
    d.ellipse((cx - rc, cy - rc, cx + rc, cy + rc), fill=color)
    # Trăng khuyết khoét trong đĩa mặt trời
    rm = rc * 0.62
    mx, my = cx - rc * 0.08, cy + rc * 0.02
    d.ellipse((mx - rm, my - rm, mx + rm, my + rm), fill=hole)
    off = rm * 0.55
    d.ellipse((mx - rm + off, my - rm - off * 0.25, mx + rm + off, my + rm - off * 0.25), fill=color)


def draw_page(img: Image.Image, box, shadow: bool = True) -> None:
    """Tờ lịch trắng bo góc, dải đầu xanh, hai khoen, mặt trời cam ở giữa."""
    x0, y0, x1, y1 = box
    r = (x1 - x0) * 0.14
    if shadow:
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle((x0, y0 + 26, x1, y1 + 26), r, fill=(20, 10, 80, 110))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(28)))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(box, r, fill=WHITE)
    hh = (y1 - y0) * 0.24
    # Dải đầu tờ lịch: chuyển màu xanh dương -> tím
    hm = Image.new('L', img.size, 0)
    hd = ImageDraw.Draw(hm)
    hd.rounded_rectangle((x0, y0, x1, y0 + hh + r), r, fill=255)
    hd.rectangle((x0, y0 + hh, x1, y0 + hh + r + 3), fill=0)
    img.paste(gradient(img.size[0]), (0, 0), hm)
    d = ImageDraw.Draw(img)
    # Hai lỗ tròn trên dải đầu (chỗ treo lịch)
    hole_r = hh * 0.17
    for fx in (0.30, 0.70):
        cx, cy = x0 + (x1 - x0) * fx, y0 + hh * 0.5
        d.ellipse((cx - hole_r, cy - hole_r, cx + hole_r, cy + hole_r), fill=WHITE)
    draw_grid(d, (x0, y0 + hh, x1, y1), (219, 228, 243, 255), SUN, CELL_COLORS)


# Vài ô ngày tô màu (vị trí hàng, cột) như đánh dấu sự kiện trên lịch.
CELL_COLORS = {
    # Lưới 5 cột x 3 hàng, ô màu tạo chữ V cân đối, màu đi theo vòng màu:
    # đỏ -> cam -> xanh ngọc (đáy) -> xanh dương -> tím.
    (0, 0): (244, 63, 94, 255),    # hồng đỏ
    (1, 1): (249, 115, 22, 255),   # cam
    (2, 2): (20, 184, 166, 255),   # xanh ngọc
    (1, 3): (59, 130, 246, 255),   # xanh dương
    (0, 4): (139, 92, 246, 255),   # tím
}


def draw_grid(d: ImageDraw.ImageDraw, area, base, hi, extra=None, cols: int = 5, rows: int = 3) -> None:
    """Lưới ô ngày bo góc, ô (1, 2) màu `hi`, các ô trong `extra` tô màu riêng."""
    extra = extra or {}
    x0, y0, x1, y1 = area
    w, h = x1 - x0, y1 - y0
    mx, my = w * 0.10, h * 0.14
    gx, gy = w * 0.045, h * 0.07
    cw = (w - 2 * mx - (cols - 1) * gx) / cols
    ch = (h - 2 * my - (rows - 1) * gy) / rows
    for rr in range(rows):
        for cc in range(cols):
            cx0 = x0 + mx + cc * (cw + gx)
            cy0 = y0 + my + rr * (ch + gy)
            d.rounded_rectangle((cx0, cy0, cx0 + cw, cy0 + ch), min(cw, ch) * 0.28,
                                fill=extra.get((rr, cc), hi if not extra and (rr, cc) == (1, 2) else base))


def gradient(s: int) -> Image.Image:
    """Nền chuyển màu chéo xanh dương -> tím."""
    g = Image.linear_gradient('L').rotate(-45, expand=True)
    w, h = g.size
    g = g.crop((w // 4, h // 4, w * 3 // 4, h * 3 // 4)).resize((s, s), Image.LANCZOS)
    return Image.composite(Image.new('RGBA', (s, s), BG_B), Image.new('RGBA', (s, s), BG_A), g)


def draw_icon(size: int, pad_ratio: float = 0.06, background: bool = True, rounded: bool = True) -> Image.Image:
    s = 1024
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    p = s * pad_ratio
    if background:
        # Chỉ dùng cho iOS (icon iOS không được trong suốt): nền sáng phẳng.
        mask = Image.new('L', (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle((p, p, s - p, s - p), (s - 2 * p) * 0.23 if rounded else 0, fill=255)
        img.paste(Image.new('RGBA', (s, s), BG_LIGHT), (0, 0), mask)
        draw_page(img, (s * 0.17, s * 0.22, s * 0.83, s * 0.86), shadow=False)
    else:
        # Không nền: tờ lịch chiếm gần hết khung, nền trong suốt.
        m = s * pad_ratio
        draw_page(img, (m + s * 0.04, m + s * 0.06, s - m - s * 0.04, s - m - s * 0.06), shadow=False)
    return img.resize((size, size), Image.LANCZOS)

def white_silhouette(size: int) -> Image.Image:
    """Icon nhỏ trên thanh thông báo Android: tờ lịch trắng (viền + lưới) trên nền trong suốt."""
    s = 1024
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = s * 0.10, s * 0.10, s * 0.90, s * 0.90
    w = (255, 255, 255, 255)
    d.rounded_rectangle((x0, y0, x1, y1), s * 0.10, outline=w, width=int(s * 0.07))
    d.rectangle((x0, y0 + s * 0.04, x1, y0 + s * 0.22), fill=w)
    for fx in (0.32, 0.68):  # hai lỗ tròn (khoét trong suốt)
        cx, cy, hr = s * fx, y0 + s * 0.12, s * 0.035
        d.ellipse((cx - hr, cy - hr, cx + hr, cy + hr), fill=(0, 0, 0, 0))
    draw_grid(d, (x0, y0 + s * 0.22, x1, y1 - s * 0.02), w, w, cols=3, rows=2)
    return img.resize((size, size), Image.LANCZOS)


def make_splash(size: tuple[int, int]) -> Image.Image:
    w, hgt = size
    out = Image.new('RGB', (w, hgt), CREAM[:3])
    ic = draw_icon(max(16, int(min(w, hgt) * 0.26)), background=False)
    out.paste(ic, ((w - ic.width) // 2, (hgt - ic.height) // 2), ic)
    return out


def main():
    build = ROOT / 'build'
    build.mkdir(exist_ok=True)
    big = draw_icon(1024, pad_ratio=0.02, background=False)
    big.resize((512, 512), Image.LANCZOS).save(build / 'icon.png')
    big.save(build / 'icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    draw_icon(32, pad_ratio=0.0, background=False).save(build / 'tray.png')
    draw_icon(64, pad_ratio=0.0, background=False).save(build / 'tray@2x.png')
    public = ROOT / 'public'
    public.mkdir(exist_ok=True)
    big.resize((192, 192), Image.LANCZOS).save(public / 'icon.png')

    res = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'
    if res.exists():
        dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
        for name, k in dens.items():
            folder = res / f'mipmap-{name}'
            folder.mkdir(exist_ok=True)
            legacy = draw_icon(int(48 * k), pad_ratio=0.04, background=False)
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
                          '    <color name="ic_launcher_background">#F4F7FC</color>\n</resources>\n', encoding='utf-8')
        print('Đã tạo icon Android')

    ios = ROOT / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'AppIcon.appiconset'
    if ios.exists():
        flat = draw_icon(1024, pad_ratio=0.0, rounded=False).convert('RGB')
        for f in ios.glob('*.png'):
            flat.resize(Image.open(f).size, Image.LANCZOS).save(f)
        for f in (ROOT / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'Splash.imageset').glob('*.png'):
            make_splash(Image.open(f).size).save(f)
        print('Đã tạo icon iOS')
    print('Xong')


if __name__ == '__main__':
    main()
