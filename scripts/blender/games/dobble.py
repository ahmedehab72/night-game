# Dobble: two round cards share exactly one symbol. Find it (the orange star), take the card.
exec(open(r"d:\New folder\zestwell-—-citrus-season\scripts\blender\gn_helpers.py").read())
reset()
col = new_col('STAGE_dobble')
stage(col)

R_CARD, T_CARD = 0.105, 0.0016
Z0 = TOP + T_CARD/2


def symbol(kind, key_, size, parent, x, y, rot, z):
    m = M(key_, 0.4)
    if kind == 'circle':
        o = disc(f'S_{kind}', size, z, m, col, parent)
    elif kind == 'square':
        o = flat_poly('S_square', [(-size, -size), (size, -size), (size, size), (-size, size)], z, m, col, parent)
    elif kind == 'tri':
        o = flat_poly('S_tri', [(0, size*1.15), (size*1.05, -size*0.75), (-size*1.05, -size*0.75)], z, m, col, parent)
    elif kind == 'star':
        o = flat_poly('S_star', star_pts(size*1.25), z, m, col, parent)
    elif kind == 'ring':
        o = disc('S_ring', size, z, m, col, parent)
        disc('S_ringhole', size*0.55, z + 0.0002, M('CS', 0.4), col, parent).location = (x, y, z + 0.0002)
    o.location = (x, y, z); o.rotation_euler = (0, 0, math.radians(rot))
    return o


def round_card(name, loc, shared_xy, others):
    c = cyl(name, R_CARD, T_CARD, loc, M('CS', 0.5), col, verts=64)
    cyl(name + '_rim', R_CARD, 0.0004, (0, 0, 0), M('O', 0.5), col, verts=64, parent=c).location = (0, 0, T_CARD/2 - 0.0001)
    cyl(name + '_face', R_CARD - 0.006, 0.0004, (0, 0, 0), M('CS', 0.5), col, verts=64, parent=c).location = (0, 0, T_CARD/2 + 0.0001)
    zt = T_CARD/2 + 0.0004
    star = symbol('star', 'O', 0.016, c, shared_xy[0], shared_xy[1], 18, zt + 0.0001)
    for (kind, k, sz, x, y, rot) in others:
        symbol(kind, k, sz, c, x, y, rot, zt + 0.0001)
    return c, star


# card A (centre) and card B (the one the player compares against)
A, starA = round_card('CardA', (-0.105, 0.045, Z0), (0.03, 0.03),
                      [('circle', 'G', 0.017, -0.045, 0.045, 0), ('square', 'GD', 0.014, -0.02, -0.04, 20),
                       ('tri', 'O', 0.016, 0.045, -0.035, -10), ('ring', 'G', 0.017, -0.005, 0.01, 0),
                       ('square', 'O', 0.011, 0.0, 0.07, 35)])
B, starB = round_card('CardB', (0.105, 0.045, Z0), (-0.04, -0.02),
                      [('tri', 'GD', 0.017, 0.03, 0.045, 25), ('circle', 'O', 0.015, -0.03, 0.05, 0),
                       ('ring', 'GD', 0.016, 0.035, -0.03, 0), ('square', 'G', 0.013, -0.005, 0.015, -15),
                       ('circle', 'G', 0.011, 0.01, -0.065, 0)])

# player's pile at the bottom (face down)
pile = []
for i in range(5):
    p = cyl(f'Pile{i}', R_CARD*0.9, T_CARD, (0, -0.17, TOP + T_CARD/2 + i*T_CARD*1.2), M('G', 0.5), col, verts=48)
    cyl(f'Pile{i}_e', R_CARD*0.28, 0.0004, (0, 0, 0), M('O', 0.5), col, verts=40, parent=p).location = (0, 0, T_CARD/2 + 0.0001)
    pile.append(p)

# highlight rings that pop around both stars in phase 1
rings = []
for st, par in ((starA, A), (starB, B)):
    r = cyl('Hit', 0.03, 0.0006, (0, 0, 0), M('Y', 0.4), col, verts=40, parent=par)
    h = cyl('HitHole', 0.025, 0.0008, (0, 0, 0), M('CS', 0.5), col, verts=40, parent=par)
    for o in (r, h):
        o.location = (st.location.x, st.location.y, T_CARD/2 + 0.0004 + (0.0001 if o is h else 0))
        key(o, 1, scl=(0.001, 0.001, 1)); key(o, 12, scl=(0.001, 0.001, 1)); key(o, 26, scl=(1.2, 1.2, 1))
        key(o, 34, scl=(1.0, 1.0, 1)); key(o, 96, scl=(1.0, 1.0, 1)); key(o, 108, scl=(0.001, 0.001, 1))
    rings += [r, h]

# the stars pulse
for st in (starA, starB):
    s0 = tuple(st.scale)
    key(st, 1, scl=s0); key(st, 14, scl=s0); key(st, 24, scl=(1.45, 1.45, 1)); key(st, 34, scl=s0)
    key(st, 44, scl=(1.3, 1.3, 1)); key(st, 54, scl=s0)

# phase 2 (40-85): both cards lift and lean toward each other (they must not overlap)
a0, b0 = tuple(A.location), tuple(B.location)
key(A, 1, a0, (0, 0, 0)); key(A, 40, a0, (0, 0, 0)); key(A, 62, (a0[0], a0[1], Z0 + 0.014), (0, math.radians(-7), math.radians(-6))); key(A, 80, a0, (0, 0, 0))
key(B, 1, b0, (0, 0, 0)); key(B, 40, b0, (0, 0, 0)); key(B, 62, (b0[0], b0[1], Z0 + 0.014), (0, math.radians(7), math.radians(6))); key(B, 80, b0, (0, 0, 0))

# phase 3 (85-120): card A is taken to the player's pile, spinning
key(A, 88, a0, (0, 0, 0))
key(A, 102, (-0.05, -0.06, Z0 + 0.05), (0, 0, math.radians(-120)))
key(A, 118, (0, -0.17, TOP + T_CARD/2 + 5*T_CARD*1.2 + 0.0004), (0, 0, math.radians(-220)))

preview_cam(dist=0.8)
print(export('dobble', col))
