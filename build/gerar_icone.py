# Gera assets/icon.png (512) e assets/icon.ico (16-256): velocímetro neon com raio (XPC Booster - Xerife Tech).
import math, os
from PIL import Image, ImageDraw, ImageFilter

S = 1024
AQUI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(AQUI, '..', 'assets')
os.makedirs(OUT, exist_ok=True)
CIANO, VERDE = (34, 225, 255), (61, 255, 154)

def mistura(t):
    return tuple(int(CIANO[i] + (VERDE[i] - CIANO[i]) * t) for i in range(3))

def grad(w, h):
    g = Image.new('RGBA', (w, h))
    px = g.load()
    for y in range(h):
        for x in range(w):
            px[x, y] = mistura(min(1, x / w * 0.55 + y / h * 0.45)) + (255,)
    return g

img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle((40, 40, S - 40, S - 40), 220, fill=(9, 16, 28, 255), outline=(28, 46, 70, 255), width=10)

# arco do velocímetro (de 135° a 405°), com brilho
cx, cy, r = S // 2, S // 2 + 30, 330
arco = Image.new('L', (S, S), 0)
ImageDraw.Draw(arco).arc((cx - r, cy - r, cx + r, cy + r), 140, 400, fill=255, width=58)
# trilho apagado
trilho = Image.new('RGBA', (S, S), (0, 0, 0, 0))
ImageDraw.Draw(trilho).arc((cx - r, cy - r, cx + r, cy + r), 140, 400, fill=(28, 46, 70, 255), width=58)
img.alpha_composite(trilho)
# parte "cheia" (até ~85%)
cheio = Image.new('L', (S, S), 0)
ImageDraw.Draw(cheio).arc((cx - r, cy - r, cx + r, cy + r), 140, 360, fill=255, width=58)
cor = grad(S, S)
brilho = Image.new('RGBA', (S, S), (0, 0, 0, 0))
brilho.paste(cor, (0, 0), cheio.filter(ImageFilter.GaussianBlur(28)))
img.alpha_composite(brilho)
cam = Image.new('RGBA', (S, S), (0, 0, 0, 0))
cam.paste(cor, (0, 0), cheio)
img.alpha_composite(cam)

# marcas do mostrador
for k in range(9):
    a = math.radians(140 + k * 32.5)
    r1, r2 = r - 70, r - 110
    d.line((cx + r1 * math.cos(a), cy + r1 * math.sin(a), cx + r2 * math.cos(a), cy + r2 * math.sin(a)), fill=(120, 150, 190, 255), width=14)

# raio central
raio = [(560, 250), (390, 560), (500, 560), (450, 800), (650, 470), (535, 470), (600, 250)]
mr = Image.new('L', (S, S), 0)
ImageDraw.Draw(mr).polygon(raio, fill=255)
gl = Image.new('RGBA', (S, S), (0, 0, 0, 0))
gl.paste(grad(S, S), (0, 0), mr.filter(ImageFilter.GaussianBlur(26)))
img.alpha_composite(gl)
corpo = Image.new('RGBA', (S, S), (0, 0, 0, 0))
corpo.paste(grad(S, S), (0, 0), mr)
img.alpha_composite(corpo)
ImageDraw.Draw(img).polygon(raio, outline=(230, 255, 250, 255), width=8)

png = img.resize((512, 512), Image.LANCZOS)
png.save(os.path.join(OUT, 'icon.png'))
img.save(os.path.join(OUT, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print('ok')
