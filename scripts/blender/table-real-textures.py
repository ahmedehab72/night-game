# Generates the textures for the realistic card table (walnut wood + green felt, each with a normal map).
# Run inside Blender:  exec(open(r"<this file>").read())      (needs numpy, which Blender bundles)
import bpy, numpy as np, os

OUT = r"d:\New folder\zestwell-—-citrus-season\scripts\blender\tex"
os.makedirs(OUT, exist_ok=True)
N = 1024
rng = np.random.default_rng(7)


def smooth_noise(w, h, cells_x, cells_y, seed):
    """Value noise on a wrapping grid, bilinear-upsampled to (h, w)."""
    r = np.random.default_rng(seed)
    g = r.random((cells_y + 1, cells_x + 1)).astype(np.float32)
    g[:, -1] = g[:, 0]
    g[-1, :] = g[0, :]
    xs = np.linspace(0, cells_x, w, endpoint=False)
    ys = np.linspace(0, cells_y, h, endpoint=False)
    x0 = xs.astype(int); fx = (xs - x0).astype(np.float32); fx = fx * fx * (3 - 2 * fx)
    y0 = ys.astype(int); fy = (ys - y0).astype(np.float32); fy = fy * fy * (3 - 2 * fy)
    a = g[np.ix_(y0, x0)]; b = g[np.ix_(y0, x0 + 1)]
    c = g[np.ix_(y0 + 1, x0)]; d = g[np.ix_(y0 + 1, x0 + 1)]
    top = a + (b - a) * fx[None, :]
    bot = c + (d - c) * fx[None, :]
    return top + (bot - top) * fy[:, None]


def fbm(w, h, cx, cy, octaves, seed):
    out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0.0
    for o in range(octaves):
        out += amp * smooth_noise(w, h, cx * 2 ** o, cy * 2 ** o, seed + o)
        tot += amp; amp *= 0.5
    return out / tot


def lerp(a, b, t):
    return a + (b - a) * t[..., None]


def normal_from_height(hgt, strength):
    gx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)
    gy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
    nx, ny, nz = -gx * strength, -gy * strength, np.ones_like(hgt)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l, ny / l, nz / l], -1) * 0.5 + 0.5


def s2l(c):  # sRGB (0..1) -> linear, for colour images
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def save(name, rgb, srgb):
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True)
    # set the colour space FIRST: changing it after the pixels are written wipes the buffer
    img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    rgba = np.concatenate([rgb, np.ones((h, w, 1), np.float32)], -1).astype(np.float32)  # values are written as-is
    img.pixels.foreach_set(rgba.ravel())
    img.file_format = 'JPEG'
    img.filepath_raw = os.path.join(OUT, name + '.jpg')
    img.save()
    return img.filepath_raw


# ---------------- walnut wood: grain runs along X (u) ----------------
yy = np.linspace(0, 1, N, dtype=np.float32)[:, None]
warp = fbm(N, N, 3, 6, 4, 11)
rings = np.sin((yy * 38 + warp * 9.0) * np.pi)                  # long grain lines
rings = 0.5 + 0.5 * rings
fine = fbm(N, N, 40, 140, 3, 21)                                  # fine fibres, stretched along X
pores = (fbm(N, N, 120, 220, 2, 31) > 0.62).astype(np.float32) * 0.5
t = np.clip(0.55 * rings + 0.45 * fine, 0, 1)
dark = np.array([0.20, 0.105, 0.055], np.float32)
light = np.array([0.47, 0.285, 0.15], np.float32)
wood = lerp(dark, light, t) * (1 - pores[..., None] * 0.35)
wood *= (0.93 + 0.14 * fbm(N, N, 5, 5, 2, 41))[..., None]        # slight blotchiness
wood_h = 0.6 * fine + 0.4 * rings - pores * 0.6
a = save('table_wood', np.clip(wood, 0, 1), True)
b = save('table_wood_n', normal_from_height(wood_h, 3.2), False)

# ---------------- felt: brand green with fibres ----------------
fib1 = fbm(N, N, 150, 150, 3, 51)
fib2 = smooth_noise(N, N, 400, 400, 52)
nap = fbm(N, N, 6, 6, 3, 53)
base = np.array([35, 84, 81], np.float32) / 255.0                  # #235451
felt = base[None, None, :] * (0.80 + 0.30 * fib1[..., None] + 0.12 * (fib2[..., None] - 0.5)) * (0.94 + 0.12 * nap[..., None])
felt += (fib2[..., None] > 0.93) * 0.05                            # a few bright fibres
c = save('table_felt', np.clip(felt, 0, 1), True)
d = save('table_felt_n', normal_from_height(fib1 * 0.7 + fib2 * 0.3, 2.4), False)
print(a, b, c, d)
