# Turns src/assets/night-game-logo.webp (white background) into public/brand/logo.webp (transparent, cropped).
# Run inside Blender (needs numpy, which Blender bundles):  exec(open(r"<this file>").read())
import bpy, numpy as np, os

SRC = r"d:\New folder\zestwell-—-citrus-season\src\assets\night-game-logo.webp"
OUT_DIR = r"d:\New folder\zestwell-—-citrus-season\public\brand"
os.makedirs(OUT_DIR, exist_ok=True)

img = bpy.data.images.load(SRC, check_existing=False)
w, h = img.size
px = np.empty(w * h * 4, dtype=np.float32)
img.pixels.foreach_get(px)
px = px.reshape(h, w, 4)
rgb = px[..., :3]
mn = rgb.min(axis=2)

# 1) near-white pixels connected to the image border = background (white inside the letters is kept)
white = mn > 0.93
ext = np.zeros((h, w), bool)
ext[0, :] = white[0, :]; ext[-1, :] = white[-1, :]; ext[:, 0] = white[:, 0]; ext[:, -1] = white[:, -1]
for _ in range(3000):
    n = ext.copy()
    n[1:, :] |= ext[:-1, :]; n[:-1, :] |= ext[1:, :]; n[:, 1:] |= ext[:, :-1]; n[:, :-1] |= ext[:, 1:]
    n &= white
    if (n == ext).all():
        break
    ext = n

# 2) soften a 2px fringe: light pixels next to the background become partially transparent
near = ext.copy()
for _ in range(2):
    m = near.copy()
    m[1:, :] |= near[:-1, :]; m[:-1, :] |= near[1:, :]; m[:, 1:] |= near[:, :-1]; m[:, :-1] |= near[:, 1:]
    near = m
fringe = near & ~ext
alpha = np.ones((h, w), np.float32)
alpha[ext] = 0.0
alpha[fringe] = np.clip((1.0 - mn) / (1.0 - 0.28), 0.0, 1.0)[fringe]
out = px.copy()
af = np.maximum(alpha[..., None], 1e-3)
out[..., :3] = np.where(fringe[..., None], np.clip((rgb - (1 - af)) / af, 0, 1), rgb)
out[..., 3] = alpha

# 3) tight crop
ys, xs = np.where(alpha > 0.02)
pad = 8
crop = out[max(0, ys.min() - pad):min(h, ys.max() + pad + 1), max(0, xs.min() - pad):min(w, xs.max() + pad + 1)]
ch, cw = crop.shape[:2]

res = bpy.data.images.new('logo_out', cw, ch, alpha=True)
res.pixels.foreach_set(np.ascontiguousarray(crop).ravel())
res.alpha_mode = 'STRAIGHT'
scn = bpy.context.scene
scn.render.image_settings.file_format = 'WEBP'
scn.render.image_settings.color_mode = 'RGBA'
scn.render.image_settings.quality = 92
res.save_render(os.path.join(OUT_DIR, 'logo.webp'), scene=scn)
print('logo', cw, 'x', ch)
