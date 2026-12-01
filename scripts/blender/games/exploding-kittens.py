# Exploding Kittens: draw a card, it is a bomb cat, cover it with a Defuse card.
exec(open(r"d:\New folder\zestwell-—-citrus-season\scripts\blender\gn_helpers.py").read())
reset()
col = new_col('STAGE_exploding-kittens')
stage(col)
K = 1.3
rnd = random.Random(5)
Z0 = TOP + CT/2
FZ = CT/2 + 0.0003                 # just above the card face


def cat(card):
    """Orange cat head with X eyes, drawn on the face of `card` (local coordinates)."""
    flat_poly('Ear1', [(-0.020, 0.006), (-0.014, 0.026), (-0.004, 0.012)], FZ, M('O', 0.4), col, card)
    flat_poly('Ear2', [(0.020, 0.006), (0.014, 0.026), (0.004, 0.012)], FZ, M('O', 0.4), col, card)
    disc('Head', 0.0215, FZ, M('O', 0.4), col, card, sx=1.1, sy=0.95).location = (0, -0.002, FZ)
    for sx_ in (-1, 1):
        e = disc('Eye', 0.0058, FZ + 0.0001, M('C', 0.4), col, card); e.location = (sx_*0.0095, 0.002, FZ + 0.0001)
        for ang in (45, -45):
            b = box('X', (0.0095, 0.0014, 0.0003), (0, 0, 0), M('GD', 0.5), col, card)
            b.location = (sx_*0.0095, 0.002, FZ + 0.0003); b.rotation_euler = (0, 0, math.radians(ang))
    flat_poly('Nose', [(-0.0025, -0.006), (0.0025, -0.006), (0, -0.0095)], FZ + 0.0001, M('GD', 0.5), col, card)


# draw pile (face down, orange backs) left of centre
pile = []
for i in range(8):
    c = make_card(f'Draw{i}', col, front='GD', back='O', emblem='GD', k=K)
    c.location = (-0.095 + rnd.uniform(-.0015, .0015), 0.035, Z0 + i*CT*1.2)
    c.rotation_euler = (math.pi, 0, math.radians(rnd.uniform(-4, 4)))
    pile.append(c)
bomb = pile[-1]
cat(bomb)

# Defuse card in hand (green, cream plus)
defuse = make_card('Defuse', col, front='G', back='O', emblem='G', k=K)
defuse.location = (0.0, -0.165, Z0)
box('PlusA', (0.026, 0.006, 0.0003), (0, 0, 0), M('C', 0.4), col, defuse).location = (0, 0, FZ)
box('PlusB', (0.006, 0.026, 0.0003), (0, 0, 0), M('C', 0.4), col, defuse).location = (0, 0, FZ)
# a decoy second card in hand
decoy = make_card('Decoy', col, front='C', back='O', emblem='O', k=K)
decoy.location = (-0.07, -0.17, Z0); decoy.rotation_euler = (0, 0, math.radians(8))

# explosion burst behind the bomb card
pts = [((0.075 if i % 2 else 0.04)*math.cos(i*math.pi/8), (0.075 if i % 2 else 0.04)*math.sin(i*math.pi/8)) for i in range(16)]
burst = flat_poly('Burst', pts, TOP + 0.0006, M('Y', 0.4), col)
burst.location = (0.075, 0.035, 0)
key(burst, 1, scl=(0.001, 0.001, 1)); key(burst, 44, scl=(0.001, 0.001, 1)); key(burst, 52, scl=(1.25, 1.25, 1))
key(burst, 60, scl=(1.0, 1.0, 1)); key(burst, 96, scl=(1.0, 1.0, 1)); key(burst, 108, scl=(0.001, 0.001, 1))

# phase 1 (1-40): top card lifts and flips face up beside the pile
b0, br0 = tuple(bomb.location), tuple(bomb.rotation_euler)
land = (0.075, 0.035, Z0)
key(bomb, 1, b0, br0); key(bomb, 8, b0, br0)
key(bomb, 22, (-0.01, 0.06, TOP + 0.08), (math.pi/2, 0, math.radians(-10)))
key(bomb, 40, land, (0, 0, 0))

# phase 2 (40-80): it shakes
for f, a in ((44, 7), (48, -7), (52, 6), (56, -6), (60, 4), (64, -4), (68, 2), (72, -2), (78, 0)):
    key(bomb, f, land, (0, 0, math.radians(a)))

# phase 3 (80-120): the Defuse card slides over the bomb, then both go back under the pile
d0 = tuple(defuse.location)
key(defuse, 1, d0, (0, 0, 0)); key(defuse, 80, d0, (0, 0, 0))
key(defuse, 96, (0.03, -0.04, TOP + 0.05), (0, 0, math.radians(-12)))
key(defuse, 106, (0.075, 0.035, Z0 + CT*1.6), (0, 0, 0))
key(bomb, 106, land, (0, 0, 0)); key(bomb, 118, (-0.095, 0.035, Z0 + 8*CT*1.2 + CT*1.6), (0, 0, math.radians(3)))
key(defuse, 118, (-0.095, 0.035, Z0 + 8*CT*1.2 + CT*3.0), (0, 0, math.radians(3)))

preview_cam(dist=0.8)
print(export('exploding-kittens', col))
