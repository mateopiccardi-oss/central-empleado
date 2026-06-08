"""Generate favicon / PWA icon / OG-image assets from the vertical Movistar Arena logo.

Source: '-02-vertical negro (2).png' (2212x1350 RGBA, black shapes on transparent).
- Small favicons use only the M+parentheses mark (more legible at 16-32px).
- Large icons / OG image use the full vertical lockup (mark + 'Movistar Arena').
- All output is white shapes on the site's background color (#050D1A).
"""
from PIL import Image, ImageOps

SRC = '-02-vertical negro (2).png'
BG = (5, 13, 26, 255)         # site --bg #050D1A
FG = (237, 242, 255, 255)     # site --white #EDF2FF


def recolor_to_white(src_path: str) -> Image.Image:
    """Use alpha channel as a mask; output is white-on-transparent at full size."""
    src = Image.open(src_path).convert('RGBA')
    alpha = src.split()[-1]
    out = Image.new('RGBA', src.size, (FG[0], FG[1], FG[2], 0))
    white_layer = Image.new('RGBA', src.size, FG)
    out.paste(white_layer, mask=alpha)
    return out


def trim_to_content(img: Image.Image) -> Image.Image:
    """Crop to bounding box of non-transparent pixels."""
    bbox = img.split()[-1].getbbox()
    return img.crop(bbox) if bbox else img


def isolate_mark(full_white: Image.Image) -> Image.Image:
    """Crop just the M + parentheses (top region). The vertical logo has the mark
    above the wordmark; the wordmark sits in roughly the bottom 38% of the bbox."""
    trimmed = trim_to_content(full_white)
    w, h = trimmed.size
    # mark occupies ~top 62% of the trimmed logo for this vertical lockup
    mark = trimmed.crop((0, 0, w, int(h * 0.62)))
    return trim_to_content(mark)


def square_on_bg(content: Image.Image, size: int, pad_ratio: float = 0.16) -> Image.Image:
    """Fit `content` into a `size`x`size` square filled with BG, leaving padding."""
    canvas = Image.new('RGBA', (size, size), BG)
    inner = int(size * (1 - 2 * pad_ratio))
    cw, ch = content.size
    scale = min(inner / cw, inner / ch)
    nw, nh = max(1, int(cw * scale)), max(1, int(ch * scale))
    scaled = content.resize((nw, nh), Image.LANCZOS)
    x = (size - nw) // 2
    y = (size - nh) // 2
    canvas.paste(scaled, (x, y), scaled)
    return canvas


def og_image(content: Image.Image, w: int = 1200, h: int = 630) -> Image.Image:
    """OG image (link preview): logo centered on the dark background."""
    canvas = Image.new('RGBA', (w, h), BG)
    cw, ch = content.size
    target_h = int(h * 0.62)
    scale = target_h / ch
    nw, nh = int(cw * scale), int(ch * scale)
    scaled = content.resize((nw, nh), Image.LANCZOS)
    canvas.paste(scaled, ((w - nw) // 2, (h - nh) // 2), scaled)
    return canvas


def main() -> None:
    white_full = recolor_to_white(SRC)
    full_trim = trim_to_content(white_full)
    mark = isolate_mark(white_full)

    # small favicons -> use the mark only
    square_on_bg(mark, 32, pad_ratio=0.12).convert('RGB').save('favicon-32.png', optimize=True)
    square_on_bg(mark, 64, pad_ratio=0.12).convert('RGB').save('favicon-64.png', optimize=True)
    # .ico bundle (16/32/48) using the mark
    ico = square_on_bg(mark, 48, pad_ratio=0.12).convert('RGBA')
    ico.save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])

    # apple-touch / PWA / OG -> use the full vertical lockup so the text reads
    square_on_bg(full_trim, 180, pad_ratio=0.14).convert('RGB').save('apple-touch-icon.png', optimize=True)
    square_on_bg(full_trim, 192, pad_ratio=0.14).convert('RGB').save('icon-192.png', optimize=True)
    square_on_bg(full_trim, 512, pad_ratio=0.14).convert('RGB').save('icon-512.png', optimize=True)
    og_image(full_trim).convert('RGB').save('og-image.png', optimize=True)

    print('done')


if __name__ == '__main__':
    main()
