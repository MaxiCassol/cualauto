# Genera miniaturas de 320x240 (recorte centrado) en public/img/autos/mini/ para cada foto que no la tenga.
# Uso: python3 scripts/miniaturas.py   (requiere Pillow: pip install pillow)
import os, sys
from PIL import Image, ImageOps
SRC = "public/img/autos"; DST = os.path.join(SRC, "mini")
os.makedirs(DST, exist_ok=True)
hechas = 0
for f in sorted(os.listdir(SRC)):
    if not f.lower().endswith((".jpg", ".jpeg", ".png")): continue
    salida = os.path.join(DST, os.path.splitext(f)[0] + ".jpg")
    if os.path.exists(salida) and "--forzar" not in sys.argv: continue
    im = ImageOps.exif_transpose(Image.open(os.path.join(SRC, f))).convert("RGB")
    ImageOps.fit(im, (320, 240), Image.LANCZOS, centering=(0.5, 0.5)).save(salida, "JPEG", quality=78, optimize=True, progressive=True)
    hechas += 1
print(f"miniaturas nuevas: {hechas}")
