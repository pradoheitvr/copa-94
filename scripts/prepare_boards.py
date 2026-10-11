"""Turn the sponsor logos (assets/boards/src) into 16-bit style board panels:
160x32 px, 16-colour palette, no dithering, brand background colour. The game
scales them up with nearest-neighbour. Local, private use only. Needs Pillow.
"""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
src, out = root/'assets/boards/src', root/'assets/boards'
PW, PH = 160, 32

def load(name):
    im = Image.open(src/name).convert('RGBA'); bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
    return Image.alpha_composite(bg, im).convert('RGB')

def bbox(im, bg=(255, 255, 255), tol=40):
    px = im.load(); w, h = im.size; xs = []; ys = []
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if abs(r-bg[0])+abs(g-bg[1])+abs(b-bg[2]) > tol: xs.append(x); ys.append(y)
    return (min(xs), min(ys), max(xs)+1, max(ys)+1)

def fit(logo, panel, margin=(2, 2)):
    mw, mh = PW-2*margin[0], PH-2*margin[1]; s = min(mw/logo.width, mh/logo.height)
    small = logo.resize((max(1, round(logo.width*s)), max(1, round(logo.height*s))), Image.LANCZOS)
    panel.paste(small, ((PW-small.width)//2, (PH-small.height)//2)); return panel

def finish(panel, name):
    q = panel.quantize(colors=16, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    q.save(out/f'{name}.png'); return q

panels = {}
# Ypioca: the yellow plate itself fills the panel.
im = load('ypioca.jpg'); px = im.load(); ys = [(x, y) for y in range(im.height) for x in range(im.width) if px[x, y][0] > 200 and px[x, y][1] > 150 and px[x, y][2] < 110]
plate = im.crop((min(p[0] for p in ys), min(p[1] for p in ys), max(p[0] for p in ys)+1, max(p[1] for p in ys)+1))
panels['ypioca'] = finish(fit(plate, Image.new('RGB', (PW, PH), plate.getpixel((plate.width//2, 4)))), 'ypioca')
# Marlboro: red roof band over white, black wordmark.
im = load('marlboro.png'); word = im.crop((0, int(im.height*.47), im.width, im.height))
p = Image.new('RGB', (PW, PH), (255, 255, 255)); d = ImageDraw.Draw(p); red = im.getpixel((5, 5))
d.polygon([(0, 0), (PW, 0), (PW, 11), (PW//2, 4), (0, 11)], fill=red)
mw = word.resize((round(word.width*(19/word.height)), 19), Image.LANCZOS)
if mw.width > PW-6: mw = word.resize((PW-6, round(word.height*(PW-6)/word.width)), Image.LANCZOS)
p.paste(mw, ((PW-mw.width)//2, PH-mw.height-1)); panels['marlboro'] = finish(p, 'marlboro')
# Marabraz: the blue rounded plate fills the panel.
im = load('marabraz.png'); plate = im.crop(bbox(im))
panels['marabraz'] = finish(fit(plate, Image.new('RGB', (PW, PH), plate.getpixel((plate.width//2, plate.height//2-2))), (1, 1)), 'marabraz')
# Dolly: green outlined wordmark on white.
im = load('dolly.png'); panels['dolly'] = finish(fit(im.crop(bbox(im)), Image.new('RGB', (PW, PH), (255, 255, 255)), (2, 1)), 'dolly')
# Sonda: mascot + wordmark on white.
im = load('sonda.webp'); panels['sonda'] = finish(fit(im.crop(bbox(im)), Image.new('RGB', (PW, PH), (255, 255, 255)), (2, 1)), 'sonda')
# Second batch: logo cropped from its background (or a fixed box), fitted on the brand colour.
def logo(name, bgsrc=None, box=None, bg=None, margin=(2, 1), bgpt=(1, 1)):
    im = load(name); corner = im.getpixel((2, 2)) if bgsrc is None else bgsrc
    crop = im.crop(box if box else bbox(im, corner, 60))
    # Gradient backgrounds: match the fill to the crop's own edge so no box shows.
    fill = bg or (crop.getpixel((bgpt[0], bgpt[1] if bgpt[1] >= 0 else crop.height+bgpt[1])) if box else corner)
    return finish(fit(crop, Image.new('RGB', (PW, PH), fill), margin), name.split('.')[0])
panels['tim'] = logo('tim.png', margin=(3, 3))
panels['borracharia'] = logo('borracharia.jpg')
panels['tabacaria'] = logo('tabacaria.jpg', box=(25, 200, 425, 335), bgpt=(1, -2))
panels['espetos'] = logo('espetos.jpg', box=(110, 160, 390, 342))
panels['shopee'] = logo('shopee.jpg', margin=(4, 3))
panels['guaravita'] = logo('guaravita.png', margin=(4, 4))
panels['anuncie'] = logo('anuncie.png', margin=(3, 1))
# Preview sheet (4x) for inspection.
sheet = Image.new('RGB', (PW*4, PH*4*len(panels)+8*len(panels)), (20, 40, 30))
for i, (k, v) in enumerate(panels.items()): sheet.paste(v.resize((PW*4, PH*4), Image.NEAREST), (0, i*(PH*4+8)))
sheet.save(out/'preview.png'); print('ok', list(panels))
