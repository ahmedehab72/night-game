# Monopoly Deal: lay down property sets, play a Rent card, the opponent pays into your bank.
exec(open(r"d:\New folder\zestwell-—-citrus-season\scripts\blender\gn_helpers.py").read())
reset()
col = new_col('STAGE_monopoly-deal')
stage(col)
K = 1.0
Z0 = TOP + CT/2
FZ = CT/2 + 0.0003


def prop_card(name, stripe_key, loc):
    c = make_card(name, col, front='C', back='G', emblem='C', k=K)
    box(name + '_stripe', (CW*0.8, 0.016, 0.0003), (0, 0, 0), M(stripe_key, 0.45), col, c).location = (0, CH/2 - 0.017, FZ)
    box(name + '_l1', (CW*0.55, 0.004, 0.0003), (0, 0, 0), M('GD', 0.5), col, c).location = (0, 0.008, FZ)
    box(name + '_l2', (CW*0.4, 0.004, 0.0003), (0, 0, 0), M('GD', 0.5), col, c).location = (0, -0.004, FZ)
    c.location = loc
    return c


# three property sets along the top: orange x3, yellow x2, deep-green x2
sets = [('O', [(-0.15, 0.115), (-0.15, 0.092), (-0.15, 0.069)]),
        ('Y', [(-0.03, 0.115), (-0.03, 0.092)]),
        ('GD', [(0.09, 0.115), (0.09, 0.092)])]
dropped = []
for si, (k_, spots) in enumerate(sets):
    for ci, (x, y) in enumerate(spots):
        c = prop_card(f'Prop{si}{ci}', k_, (x, y, Z0 + ci*CT*1.2))
        dropped.append((c, len(dropped)))

# phase 1 (1-40): the cards drop onto the table one after another
for c, n_ in dropped:
    end = tuple(c.location)
    s = 4 + n_*4
    key(c, 1, (end[0], end[1], end[2] + 0.07), scl=(0.001, 0.001, 0.001)) if False else None
    c.scale = (0.001, 0.001, 0.001); c.location = (end[0], end[1], end[2] + 0.07)
    key(c, 1, (end[0], end[1], end[2] + 0.07), (0, 0, 0), (0.001, 0.001, 0.001))
    key(c, s, (end[0], end[1], end[2] + 0.07), (0, 0, math.radians(8)), (1, 1, 1))
    key(c, s + 9, end, (0, 0, 0), (1, 1, 1))

# Rent card in hand (orange, cream coin)
rent = make_card('Rent', col, front='O', back='G', emblem='C', k=K)
box('RentBar', (0.04, 0.006, 0.0003), (0, 0, 0), M('C', 0.4), col, rent).location = (0, -0.022, FZ)
rent.location = (-0.085, -0.165, Z0)
rent.rotation_euler = (0, 0, math.radians(6))
r0 = tuple(rent.location)
key(rent, 1, r0, (0, 0, math.radians(6)), (1, 1, 1)); key(rent, 44, r0, (0, 0, math.radians(6)), (1, 1, 1))
# phase 2 (40-85): the Rent card is played in the middle and pulses
key(rent, 58, (-0.04, -0.07, TOP + 0.05), (0, 0, math.radians(-4)), (1.2, 1.2, 1.2))
key(rent, 70, (0.0, -0.035, Z0 + 0.012), (0, 0, 0), (1.25, 1.25, 1.25))
key(rent, 78, (0.0, -0.035, Z0 + 0.012), (0, 0, 0), (1.15, 1.15, 1.15))
key(rent, 86, (0.0, -0.035, Z0 + 0.012), (0, 0, 0), (1.25, 1.25, 1.25))
key(rent, 108, (0.0, -0.035, Z0 + 0.012), (0, 0, 0), (1.25, 1.25, 1.25))
key(rent, 119, (-0.085, -0.115, Z0 + CT), (0, 0, math.radians(-8)), (1, 1, 1))

# phase 3 (85-120): the opponent pays: three money cards fly in from the top to your bank
for i in range(3):
    m = make_card(f'Money{i}', col, front='C', back='G', emblem='C', k=K)
    disc(f'Coin{i}', 0.0135, FZ, M('O', 0.4), col, m).location = (0, 0.012, FZ)
    disc(f'CoinIn{i}', 0.0095, FZ + 0.0001, M('C', 0.4), col, m).location = (0, 0.012, FZ + 0.0001)
    box(f'CoinBar{i}', (0.032, 0.005, 0.0003), (0, 0, 0), M('GD', 0.5), col, m).location = (0, -0.022, FZ)
    start = (0.02 - i*0.012, 0.215, Z0 + 0.03)
    end = (0.145, -0.115, Z0 + i*CT*1.4)
    m.scale = (0.001, 0.001, 0.001); m.location = start
    s = 84 + i*10
    key(m, 1, start, (0, 0, math.radians(20)), (0.001, 0.001, 0.001)); key(m, s, start, (0, 0, math.radians(20)), (0.001, 0.001, 0.001))
    key(m, s + 1, start, (0, 0, math.radians(20)), (1, 1, 1))
    key(m, s + 12, ((start[0] + end[0])/2 - 0.03, (start[1] + end[1])/2, TOP + 0.06), (0, 0, math.radians(-30)), (1, 1, 1))
    key(m, s + 22 if s + 22 <= 119 else 119, end, (0, 0, math.radians(-6 + i*5)), (1, 1, 1))

# the bank pad the money lands on
box('BankPad', (0.085, 0.11, 0.0008), (0.145, -0.115, TOP + 0.0004), M('GD', 0.8), col, bevel=0.0004)

preview_cam(dist=0.8)
print(export('monopoly-deal', col))
