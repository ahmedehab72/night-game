# Scrabble: pick tiles from the rack, build the word كلمة on the board, refill the rack.
exec(open(r"d:\New folder\zestwell-—-citrus-season\scripts\blender\gn_helpers.py").read())
TEX = r"d:\New folder\zestwell-—-citrus-season\scripts\blender\tex"

reset()
col = new_col('STAGE_scrabble')
stage(col)

# ---- board (9x9 cells) ----
BS, BY = 0.30, 0.03                 # board size, board centre y
BZ = TOP + 0.009                     # top surface of the board
box('Board', (BS, BS, 0.010), (0, BY, TOP + 0.004), M('CS', 0.6), col, bevel=0.0015)
cell = BS/9
for i in range(1, 9):               # grid lines
    off = -BS/2 + i*cell
    box(f'GridX{i}', (0.0006, BS, 0.0004), (off, BY, BZ + 0.0002), M('GD', 0.7), col)
    box(f'GridY{i}', (BS, 0.0006, 0.0004), (0, BY + off, BZ + 0.0002), M('GD', 0.7), col)
# a few premium squares
for (cx, cy, key_) in [(4, 4, 'O'), (0, 0, 'O'), (8, 0, 'O'), (0, 8, 'O'), (8, 8, 'O'),
                       (2, 2, 'W'), (6, 2, 'W'), (2, 6, 'W'), (6, 6, 'W'), (4, 0, 'W'), (4, 8, 'W')]:
    x = -BS/2 + (cx + 0.5)*cell; y = BY - BS/2 + (cy + 0.5)*cell
    box(f'Prem{cx}{cy}', (cell*0.92, cell*0.92, 0.0006), (x, y, BZ + 0.0003), M(key_, 0.5), col)

# ---- rack ----
RY = -0.185
box('Rack', (0.215, 0.042, 0.012), (0, RY, TOP + 0.006), M('W', 0.5), col, bevel=0.002)

TS = 0.028                          # tile size


def tile(name, idx, x, y, z=None):
    z = TOP + 0.012 + 0.0045 if z is None else z
    body = box(name, (TS, TS, 0.009), (x, y, z), M('T', 0.45), col, bevel=0.0012)
    face = quad(name + '_face', TS*0.94, TS*0.94, 0.0046, tex_mat(f'Tile{idx}', f'{TEX}\\tile_{idx}.png'), col, body)
    return body


# rack slots, left -> right (reading right-to-left gives كلمة then the spare letters)
slots = [(-3 + i)*0.03 for i in range(7)]
# tile ids: 0 ك, 1 ل, 2 م, 3 ة, 4 ع, 5 ب, 6 ا, 7 و, 8 ن, 9 ر, 10 س
rack_ids = [6, 5, 4, 3, 2, 1, 0]            # ا ب ع ة م ل ك  (left -> right)
rack = {tid: tile(f'T{tid}', tid, slots[i], RY) for i, tid in enumerate(rack_ids)}

# word targets on the middle row of the board, right-to-left: ك ل م ة
row_y = BY
tx = {0: 0.045, 1: 0.015, 2: -0.015, 3: -0.045}
board_z = BZ + 0.0045 + 0.0008      # a tile resting on the board

# phase 1 (1-40): the four word tiles lift up off the rack
# phase 2 (40-85): they travel to the board and land in order
for n_, tid in enumerate([0, 1, 2, 3]):
    t = rack[tid]
    p0 = tuple(t.location)
    key(t, 1, p0, (0, 0, 0)); key(t, 8 + n_*4, p0, (0, 0, 0))
    key(t, 30 + n_*3, (p0[0], p0[1] + 0.015, p0[2] + 0.03), (0, 0, math.radians(6)))
    key(t, 52 + n_*7, (tx[tid], row_y - 0.02, p0[2] + 0.035), (0, 0, math.radians(-4)))
    key(t, 64 + n_*7, (tx[tid], row_y, board_z), (0, 0, 0))

# phase 3 (85-120): spare tiles slide to the right of the rack, new tiles pop in on the left
spare_new_x = {6: slots[4], 5: slots[5], 4: slots[6]}
for tid, nx in spare_new_x.items():
    t = rack[tid]; p0 = tuple(t.location)
    key(t, 1, p0, (0, 0, 0)); key(t, 88, p0, (0, 0, 0)); key(t, 108, (nx, p0[1], p0[2]), (0, 0, 0))
for j, tid in enumerate([7, 8, 9, 10]):
    t = tile(f'T{tid}', tid, slots[j], RY)
    key(t, 1, scl=(0.001, 0.001, 0.001)); key(t, 100 + j*3, scl=(0.001, 0.001, 0.001)); key(t, 112 + j*3, scl=(1, 1, 1))

preview_cam(dist=0.8)
print(export('scrabble', col))
