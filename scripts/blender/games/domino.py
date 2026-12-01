# Dominoes: a chain on the table, match the open end (4) with a piece from the hand.
exec(open(r"d:\New folder\zestwell-—-citrus-season\scripts\blender\gn_helpers.py").read())
reset()
col = new_col('STAGE_domino')
stage(col)

DW, DL, DH = 0.034, 0.068, 0.009            # domino width, length, thickness
PIP = 0.0042
GRID = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)],
        4: [(-1, -1), (1, -1), (-1, 1), (1, 1)], 5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)],
        6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)], 0: []}

pip_proto = cyl('PipProto', PIP, 0.0005, (0, 0, -1), M('GD', 0.5), col, verts=16)


def domino(name, a, b, loc, rot_z=0.0, body_key='C', pip_key='GD'):
    """Long axis along X. Half `a` on the left (-x), half `b` on the right (+x). Rests on the felt at loc.z."""
    d = box(name, (DL, DW, DH), loc, M(body_key, 0.45), col, bevel=0.0012)
    d.rotation_euler = (0, 0, rot_z)
    box(name + '_bar', (0.0008, DW*0.7, 0.0004), (0, 0, DH/2 + 0.0002), M(pip_key, 0.5), col, d).location = (0, 0, DH/2 + 0.0002)
    for half, n_ in ((-1, a), (1, b)):
        for (gx, gy) in GRID[n_]:
            p = pip_proto.copy(); p.data = pip_proto.data
            if body_key == 'GD':
                p.data = pip_proto.data
            col.objects.link(p); p.parent = d
            p.location = (half*DL/4 + gx*0.0095*0.6*1.0, gy*0.0095, DH/2 + 0.00025)
    return d


ZT = TOP + DH/2
# chain along the upper part of the table: [1|3] [3|5] [5|4]; the open end on the right shows 4
chain = [(1, 3), (3, 5), (5, 4)]
cx0 = -0.12
y_chain = 0.07
chain_objs = []
for i, (a, b) in enumerate(chain):
    chain_objs.append(domino(f'Chain{i}', a, b, (cx0 + i*(DL + 0.004), y_chain, ZT)))
end_x = cx0 + 2*(DL + 0.004) + DL/2 + 0.002         # right edge of the chain

# hand at the bottom: [6|6] [0|1] and the matching piece [4|2]
hand_loc = [(-0.07, -0.15), (0.0, -0.15), (0.07, -0.15)]
h_a = domino('Hand0', 6, 6, (hand_loc[0][0], hand_loc[0][1], ZT), math.radians(90), body_key='C')
h_b = domino('Hand1', 4, 2, (hand_loc[1][0], hand_loc[1][1], ZT), math.radians(90))      # <- the piece that matches
h_c = domino('Hand2', 0, 1, (hand_loc[2][0], hand_loc[2][1], ZT), math.radians(90))

# the open end highlight ring (pulses in phase 1)
ring = cyl('Ring', 0.026, 0.0008, (end_x + 0.012, y_chain, TOP + 0.0004), M('O', 0.4), col, verts=40)
inner = cyl('RingHole', 0.021, 0.0012, (end_x + 0.012, y_chain, TOP + 0.0005), M('G', 0.95), col, verts=40)
for o in (ring, inner):
    key(o, 1, scl=(0.01, 0.01, 1)); key(o, 10, scl=(0.01, 0.01, 1)); key(o, 24, scl=(1.15, 1.15, 1))
    key(o, 34, scl=(0.95, 0.95, 1)); key(o, 42, scl=(1.1, 1.1, 1)); key(o, 78, scl=(1.1, 1.1, 1)); key(o, 88, scl=(0.01, 0.01, 1))

# phase 2 (40-85): the [4|2] piece rises, turns, and lands against the open end (its 4 touches the chain's 4)
tgt = (end_x + DL/2 + 0.001, y_chain, ZT)
p0 = tuple(h_b.location)
key(h_b, 1, p0, (0, 0, math.radians(90))); key(h_b, 36, p0, (0, 0, math.radians(90)))
key(h_b, 50, (p0[0] + 0.01, p0[1] + 0.04, ZT + 0.04), (0, 0, math.radians(30)))
key(h_b, 66, (tgt[0] + 0.01, tgt[1] - 0.02, ZT + 0.03), (0, 0, math.radians(8)))
key(h_b, 78, tgt, (0, 0, 0))

# phase 3 (85-120): the remaining hand closes the gap; the whole chain shifts left to keep it centred
for o, nx in ((h_a, -0.035), (h_c, 0.035)):
    q = tuple(o.location); key(o, 1, q, (0, 0, math.radians(90))); key(o, 86, q, (0, 0, math.radians(90)))
    key(o, 112, (nx, q[1], q[2]), (0, 0, math.radians(90)))

bpy.data.objects.remove(pip_proto, do_unlink=True)      # the copies keep sharing its mesh

preview_cam(dist=0.8)
print(export('domino', col))
