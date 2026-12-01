# Playing cards: riffle-shuffle the deck, deal round the table, players fan their hands.
exec(open(r"d:\New folder\zestwell-—-citrus-season\scripts\blender\gn_helpers.py").read())
reset()
col = new_col('STAGE_kotshina')
stage(col)
K = 1.15
rnd = random.Random(11)
Z0 = TOP + CT/2

# players around the table: (x, y, facing angle)
PLAYERS = [(0, -0.17, 0), (0.18, 0, 90), (0, 0.17, 180), (-0.18, 0, 270)]

# deck in the middle: 14 cards, face down
deck = []
for i in range(14):
    c = make_card(f'Deck{i}', col, front='C', back='G', emblem='O', k=K)
    c.location = (0, 0, Z0 + i*CT*1.2)
    c.rotation_euler = (math.pi, 0, math.radians(rnd.uniform(-3, 3)))
    deck.append(c)

# phase 1 (1-40): riffle. the top half lifts, slides aside, and drops back interleaved
top_half = deck[7:]
for j, c in enumerate(top_half):
    p0, r0 = tuple(c.location), tuple(c.rotation_euler)
    key(c, 1, p0, r0); key(c, 6, p0, r0)
    key(c, 16, (p0[0] + 0.05, p0[1] + 0.012, p0[2] + 0.012), (r0[0], r0[1], r0[2] + math.radians(14)))
    key(c, 30, (p0[0] + 0.012, p0[1], p0[2] + 0.004 + j*0.0004), (r0[0], r0[1], r0[2] + math.radians(3)))
    key(c, 38, (0, 0, p0[2]), r0)

# phase 2 (40-90): deal 8 cards round the table, one at a time
order = list(reversed(deck))[:8]
for n_, c in enumerate(order):
    px, py, ang = PLAYERS[n_ % 4]
    stack_i = n_ // 4                                  # 0 or 1: second card goes on top
    p0, r0 = tuple(c.location), tuple(c.rotation_euler)
    s = 40 + n_*5
    key(c, 1, p0, r0) if c not in top_half else None
    key(c, s, p0, r0) if True else None
    land = (px*0.78 + stack_i*0.004, py*0.78 + stack_i*0.004, Z0 + stack_i*CT*1.3)
    key(c, s + 8, ((p0[0] + land[0])/2, (p0[1] + land[1])/2, Z0 + 0.06), (math.pi*1.2, 0, math.radians(ang)/2))
    key(c, s + 16, land, (math.pi, 0, math.radians(ang) + math.radians(rnd.uniform(-6, 6))))

# phase 3 (90-120): the near player flips and fans their two cards, others nudge
for n_, c in enumerate(order):
    px, py, ang = PLAYERS[n_ % 4]
    if n_ % 4 != 0:
        continue
    stack_i = n_ // 4
    land = (px*0.78 + stack_i*0.004, py*0.78 + stack_i*0.004, Z0 + stack_i*CT*1.3)
    key(c, 96, land, (math.pi, 0, math.radians(ang)))
    key(c, 106, (px*0.9 + (stack_i - 0.5)*0.07, py*0.95, Z0 + 0.03), (math.pi/2, 0, math.radians(ang) + math.radians((stack_i - 0.5)*-14)))
    key(c, 118, (px*0.9 + (stack_i - 0.5)*0.07, py*0.95, Z0 + stack_i*CT*1.6),
        (0, 0, math.radians(ang) + math.radians((stack_i - 0.5)*-14)))

preview_cam(dist=0.8)
print(export('kotshina', col))
