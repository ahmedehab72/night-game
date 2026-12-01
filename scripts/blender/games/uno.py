# UNO: play a matching card onto the discard pile, the hand closes up, then draw one.
# Run inside Blender:  exec(open(r"<this file>").read())
exec(open(r"d:\New folder\zestwell-—-citrus-season\scripts\blender\gn_helpers.py").read())

reset()
col = new_col('STAGE_uno')
stage(col)
K = 1.25                      # cards drawn larger than real so they read on screen
rnd = random.Random(3)

# draw pile (face down), left of centre
pile = []
for i in range(9):
    c = make_card(f'Draw{i}', col, back='G', emblem='C', k=K)
    c.location = (-0.105 + rnd.uniform(-.0015, .0015), 0.03, TOP + CT/2 + i*CT*1.15)
    c.rotation_euler = (math.pi, 0, math.radians(rnd.uniform(-5, 5)))
    pile.append(c)

# discard pile: top card is orange
disc_cards = []
for i, f in enumerate(['G', 'GD', 'O']):
    c = make_card(f'Disc{i}', col, front=f, emblem='C', k=K)
    c.location = (0.045 + rnd.uniform(-.004, .004), 0.03 + rnd.uniform(-.004, .004), TOP + CT/2 + i*CT*1.15)
    c.rotation_euler = (0, 0, math.radians(rnd.uniform(-14, 14)))
    disc_cards.append(c)
top_z = TOP + CT/2 + 3*CT*1.15


def fan_pose(i, n, spread=0.052):
    t = i - (n - 1)/2
    return (t*spread, -0.165 - 0.0016*t*t, TOP + CT/2 + i*CT*1.4), (0, 0, math.radians(-t*7))


hand = []
for i, f in enumerate(['GD', 'G', 'O', 'OD', 'GD']):
    c = make_card(f'Hand{i}', col, front=f, emblem='C', k=K)
    c.location, c.rotation_euler = fan_pose(i, 5)
    hand.append(c)

# 1) the orange card matches the discard colour: lift, glide, land
play = hand[2]
l0, r0 = fan_pose(2, 5)
key(play, 1, l0, r0); key(play, 18, l0, r0)
key(play, 34, (l0[0], l0[1] + 0.02, TOP + 0.05), (0, 0, r0[2]))
key(play, 58, (0.045, 0.03, TOP + 0.05), (0, 0, math.radians(8)))
key(play, 70, (0.047, 0.031, top_z + CT*0.6), (0, 0, math.radians(8)))

# 2) the rest of the hand closes the gap
for j, h in enumerate([h for h in hand if h is not play]):
    a_loc, a_rot = tuple(h.location), tuple(h.rotation_euler)
    b_loc, b_rot = fan_pose(j, 4, spread=0.06)
    key(h, 1, a_loc, a_rot); key(h, 60, a_loc, a_rot)
    key(h, 88, b_loc, b_rot)

# 3) draw: the top of the pile flips over into the hand
d = pile[-1]
dl, dr = tuple(d.location), tuple(d.rotation_euler)
key(d, 1, dl, dr); key(d, 92, dl, dr)
key(d, 104, (-0.05, -0.06, TOP + 0.07), (math.pi/2, 0, math.radians(-8)))
nl, nr = fan_pose(4, 5, spread=0.06)
key(d, 118, (nl[0], nl[1], TOP + CT/2 + 4*CT*1.4), (0, 0, nr[2]))
front = [c for c in d.children if c.name.endswith('_f')][0]
front.data.materials.clear(); front.data.materials.append(M('G', 0.4))

preview_cam(dist=0.8)
print(export('uno', col))
