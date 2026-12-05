"""Hình vẽ icon Lịch Việt: hoa sen, tờ lịch cam đỏ ghi LỊCH / năm / VIỆT, huy hiệu vàng ÂM/DƯƠNG.

Vẽ ở khung 1024x1024 rồi thu nhỏ. Dùng chung cho scripts/make_icons.py.
"""
import math
from PIL import Image, ImageDraw, ImageFilter, ImageFont

S = 1024
FONT_YEAR = 'C:/Windows/Fonts/Roboto-Black.ttf'   # số năm (Apache 2.0)
FONT_TEXT = 'C:/Windows/Fonts/Roboto-Bold.ttf'    # LỊCH, VIỆT, ÂM/DƯƠNG

# Bảng màu chủ đạo (đồng bộ với màu mặc định của app trong src/theme.ts).
PAGE_TOP = (247, 127, 72)
PAGE_BOT = (226, 64, 40)
PAGE_DARK = (196, 48, 30)
LOTUS_FILL = (255, 236, 222)
LOTUS_LINE = (238, 96, 52)
GOLD_A = (250, 214, 120)
GOLD_B = (214, 158, 46)
GOLD_TEXT = (110, 60, 10)
TILE_A = (253, 249, 245)
TILE_B = (240, 230, 220)
WHITE = (255, 255, 255, 255)


def vgrad(size, box, top, bot) -> Image.Image:
    """Ảnh chuyển màu dọc trong khung box (ngoài khung giữ màu đầu/cuối)."""
    w, h = size
    y0, y1 = box[1], box[3]
    col = Image.new('RGBA', (1, h))
    for y in range(h):
        t = min(1, max(0, (y - y0) / max(1, y1 - y0)))
        col.putpixel((0, y), tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,))
    return col.resize((w, h))


def fit_font(path, text, max_w, max_h):
    size = int(max_h)
    while size > 6:
        f = ImageFont.truetype(path, size)
        bb = f.getbbox(text)
        if bb[2] - bb[0] <= max_w and bb[3] - bb[1] <= max_h:
            return f, bb
        size -= 2
    f = ImageFont.truetype(path, 6)
    return f, f.getbbox(text)


def text_center(d, cx, cy, text, font, bb, fill):
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    d.text((cx - w / 2 - bb[0], cy - h / 2 - bb[1]), text, font=font, fill=fill)


def petal(cx, cy, length, width, angle_deg, n=40):
    """Cánh sen nhọn: gốc tại (cx, cy), mọc theo góc angle (0 = thẳng lên)."""
    a = math.radians(angle_deg)
    pts = []
    for side in (1, -1):
        rng = range(n + 1) if side == 1 else range(n, -1, -1)
        for i in rng:
            t = i / n
            x = side * width / 2 * math.sin(math.pi * t) ** 0.85 * (1 - 0.25 * t)
            y = -length * t
            rx = x * math.cos(a) - y * math.sin(a)
            ry = x * math.sin(a) + y * math.cos(a)
            pts.append((cx + rx, cy + ry))
    return pts


def draw_lotus(img, cx, base_y, scale):
    d = ImageDraw.Draw(img)
    lw = max(2, int(14 * scale))
    specs = [(-68, 0.66, 0.42), (68, 0.66, 0.42), (-34, 0.88, 0.42), (34, 0.88, 0.42), (0, 1.0, 0.44)]
    L = 190 * scale
    for ang, k, wk in specs:
        pts = petal(cx, base_y, L * k, L * wk * 1.15, ang)
        d.polygon(pts, fill=LOTUS_FILL + (255,))
        d.line(pts + [pts[0]], fill=LOTUS_LINE + (255,), width=lw, joint='curve')
    # Đế sen: vòng cung dưới gốc cánh.
    r = L * 0.55
    d.arc((cx - r, base_y - r * 0.55, cx + r, base_y + r * 0.35), 15, 165, fill=LOTUS_LINE + (255,), width=lw)


def draw_badge(img, cx, cy, r):
    m = Image.new('L', img.size, 0)
    ImageDraw.Draw(m).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    img.paste(vgrad(img.size, (0, cy - r, 0, cy + r), GOLD_A, GOLD_B), (0, 0), m)
    d = ImageDraw.Draw(img)
    d.ellipse((cx - r * 0.86, cy - r * 0.86, cx + r * 0.86, cy + r * 0.86), outline=(255, 240, 190, 255), width=max(1, int(r * 0.05)))
    f1, b1 = fit_font(FONT_TEXT, 'ÂM/', r * 1.0, r * 0.42)
    f2, b2 = fit_font(FONT_TEXT, 'DƯƠNG', r * 1.35, r * 0.40)
    text_center(d, cx, cy - r * 0.26, 'ÂM/', f1, b1, GOLD_TEXT + (255,))
    text_center(d, cx, cy + r * 0.30, 'DƯƠNG', f2, b2, GOLD_TEXT + (255,))


def draw_calendar(img, box, year, detail=True):
    """Tờ lịch cam đỏ. detail=False: chỉ số năm (icon nhỏ như khay hệ thống)."""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    r = w * 0.10
    d = ImageDraw.Draw(img)
    # Xấp giấy trắng phía sau, lệch xuống phải.
    if detail:
        for k, c in ((2, (236, 226, 218, 255)), (1, (250, 245, 240, 255))):
            o = w * 0.018 * k
            d.rounded_rectangle((x0 + o, y0 + o * 1.4, x1 + o * 0.6, y1 + o * 1.4), r, fill=c)
    m = Image.new('L', img.size, 0)
    md = ImageDraw.Draw(m)
    md.rounded_rectangle(box, r, fill=255)
    fold = w * 0.16
    if detail:
        # Góc dưới phải bị gấp: khoét tam giác.
        md.polygon([(x1 - fold, y1 + 2), (x1 + 2, y1 + 2), (x1 + 2, y1 - fold)], fill=0)
    img.paste(vgrad(img.size, box, PAGE_TOP, PAGE_BOT), (0, 0), m)
    d = ImageDraw.Draw(img)
    if detail:
        d.polygon([(x1 - fold, y1), (x1, y1 - fold), (x1 - fold * 0.95, y1 - fold * 0.95)], fill=(255, 248, 243, 255))
        d.line([(x1 - fold, y1), (x1 - fold * 0.95, y1 - fold * 0.95), (x1, y1 - fold)], fill=(230, 200, 185, 255), width=max(1, int(w * 0.006)))
        # Viền trắng mảnh bên trong.
        ins = w * 0.045
        d.rounded_rectangle((x0 + ins, y0 + ins, x1 - ins - fold * 0.35, y1 - ins), r * 0.6, outline=(255, 196, 170, 255), width=max(1, int(w * 0.008)))
    # Dải gáy trên cùng màu đậm hơn, hai khoen trắng.
    band = h * (0.11 if detail else 0.16)
    bm = Image.new('L', img.size, 0)
    ImageDraw.Draw(bm).rounded_rectangle((x0, y0, x1, y0 + band + r), r, fill=255)
    ImageDraw.Draw(bm).rectangle((x0, y0 + band, x1, y1), fill=0)
    img.paste(Image.new('RGBA', img.size, PAGE_DARK + (255,)), (0, 0), bm)
    d = ImageDraw.Draw(img)
    hr = band * 0.24
    for fx in (0.28, 0.72):
        cx, cy = x0 + w * fx, y0 + band * 0.5
        d.ellipse((cx - hr, cy - hr, cx + hr, cy + hr), fill=(255, 240, 232, 255))
    cx = (x0 + x1) / 2
    body0, body1 = y0 + band, y1
    bh = body1 - body0
    if not detail:
        f, bb = fit_font(FONT_YEAR, str(year), w * 0.86, bh * 0.62)
        text_center(d, cx, body0 + bh * 0.5, str(year), f, bb, WHITE)
        return
    f, bb = fit_font(FONT_TEXT, 'LỊCH', w * 0.42, bh * 0.15)
    text_center(d, cx, body0 + bh * 0.17, 'LỊCH', f, bb, WHITE)
    f, bb = fit_font(FONT_YEAR, str(year), w * 0.80, bh * 0.36)
    text_center(d, cx, body0 + bh * 0.45, str(year), f, bb, WHITE)
    f, bb = fit_font(FONT_TEXT, 'VIỆT', w * 0.36, bh * 0.14)
    vy = body0 + bh * 0.72
    text_center(d, cx, vy, 'VIỆT', f, bb, WHITE)
    # Nét cười dưới chữ VIỆT.
    sw = w * 0.30
    d.arc((cx - sw / 2, vy - bh * 0.06, cx + sw / 2, vy + bh * 0.16), 25, 155, fill=WHITE, width=max(2, int(w * 0.022)))


def draw_art(year: int, detail: bool = True, tile: bool = False, shadow: bool = True) -> Image.Image:
    """Icon 1024x1024. tile=True: nền ô vuông bo góc màu kem (iOS, nền adaptive). detail=False: bản đơn giản."""
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    if tile:
        m = Image.new('L', (S, S), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, S, S), S * 0.22 if tile == 'round' else 0, fill=255)
        img.paste(vgrad((S, S), (0, 0, 0, S), TILE_A, TILE_B), (0, 0), m)
    if not detail:
        draw_calendar(img, (S * 0.06, S * 0.10, S * 0.94, S * 0.92), year, detail=False)
        return img
    box = (S * 0.17, S * 0.27, S * 0.80, S * 0.90)
    if shadow:
        sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle((box[0], box[1] + 20, box[2] + 10, box[3] + 24), 60, fill=(120, 40, 10, 90))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)))
    draw_calendar(img, box, year)
    draw_lotus(img, S * 0.485, S * 0.30, 0.95)
    draw_badge(img, S * 0.76, S * 0.27, S * 0.105)
    return img


if __name__ == '__main__':
    import sys
    out = sys.argv[1] if len(sys.argv) > 1 else 'icon_preview.png'
    sheet = Image.new('RGBA', (1400, 560), (40, 40, 48, 255))
    sheet.alpha_composite(draw_art(2026, tile='round').resize((512, 512), Image.LANCZOS), (20, 24))
    sheet.alpha_composite(draw_art(2027).resize((256, 256), Image.LANCZOS), (560, 24))
    sheet.alpha_composite(draw_art(2026).resize((128, 128), Image.LANCZOS), (840, 24))
    sheet.alpha_composite(draw_art(2026).resize((64, 64), Image.LANCZOS), (990, 24))
    sheet.alpha_composite(draw_art(2026, detail=False).resize((32, 32), Image.LANCZOS), (1080, 24))
    sheet.alpha_composite(draw_art(2026, detail=False).resize((16, 16), Image.LANCZOS), (1130, 24))
    sheet.save(out)
