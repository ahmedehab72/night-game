# Taboo: flip a card, describe the big word while the sand runs, say a forbidden word and the buzzer goes.
exec(open(r"d:\New folder\zestwell-—-citrus-season\scripts\blender\gn_helpers.py").read())
reset()
col = new_col('STAGE_taboo')
stage(col)
K = 1.55
Z0 = TOP + CT/2
FZ = CT/2 + 0.0003

# the card: big word bar on top, five forbidden-word bars below. Starts face down.
card = make_card('TabooCard', col, front='C', back='G', emblem='C', k=K)
card.location = (-0.07, 0.04, Z0)
card.rotation_euler = (math.pi, 0, math.radians(-4))
box('Word', (0.062, 0.016, 0.0003), (0, 0, 0), M('O', 0.4), col, card).location = (0, 0.034, FZ)
for i in range(5):
    box(f'Ban{i}', (0.05 - (i % 2)*0.012, 0.0065, 0.0003), (0, 0, 0), M('GD', 0.5), col, card).location = (0, 0.008 - i*0.0125, FZ)
    disc(f'BanDot{i}', 0.0028, FZ, M('OD', 0.4), col, card).location = (-0.032, 0.008 - i*0.0125, FZ)

# hourglass (sand cones in orange, wooden caps + posts)
HX, HY = 0.115, 0.04
capB = cyl('CapB', 0.021, 0.005, (HX, HY, TOP + 0.0025), M('W', 0.45), col)
capT = cyl('CapT', 0.021, 0.005, (HX, HY, TOP + 0.0025 + 0.0665), M('W', 0.45), col)
for k_ in range(3):
    a = math.radians(90 + k_*120)
    cyl(f'Post{k_}', 0.0016, 0.062, (HX + 0.0185*math.cos(a), HY + 0.0185*math.sin(a), TOP + 0.034), M('W', 0.5), col, verts=12)


def cone(name, r_bottom, r_top, depth, loc, key_):
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=r_bottom, radius2=r_top, depth=depth, location=loc)
    o = bpy.context.active_object; o.name = name; o.data.materials.append(M(key_, 0.4)); smooth(o)
    return put(o, col)


zc = TOP + 0.034
upper = cone('SandUp', 0.0015, 0.0155, 0.026, (HX, HY, zc + 0.0165), 'O')     # apex down
lower = cone('SandLow', 0.0155, 0.0015, 0.026, (HX, HY, zc - 0.0165), 'O')    # apex up
# sand level: lower fills (scale about its centre, shifted so it grows from the base), upper drains
key(upper, 1, scl=(1, 1, 1)); key(upper, 40, scl=(1, 1, 1)); key(upper, 100, scl=(1, 1, 0.08))
upper.location = (HX, HY, zc + 0.0165); key(upper, 1, loc=(HX, HY, zc + 0.0165)); key(upper, 40, loc=(HX, HY, zc + 0.0165))
key(upper, 100, loc=(HX, HY, zc + 0.0165 + 0.012))
key(lower, 1, scl=(1, 1, 0.06), loc=(HX, HY, zc - 0.0165 - 0.012)); key(lower, 40, scl=(1, 1, 0.06), loc=(HX, HY, zc - 0.0165 - 0.012))
key(lower, 100, scl=(1, 1, 1), loc=(HX, HY, zc - 0.0165))

# buzzer
BX, BY = 0.0, -0.165
cyl('BuzzBase', 0.03, 0.012, (BX, BY, TOP + 0.006), M('GD', 0.5), col)
btn = cyl('BuzzBtn', 0.021, 0.01, (BX, BY, TOP + 0.017), M('O', 0.4), col)
key(btn, 1, loc=(BX, BY, TOP + 0.017)); key(btn, 96, loc=(BX, BY, TOP + 0.017))
key(btn, 102, loc=(BX, BY, TOP + 0.0125)); key(btn, 112, loc=(BX, BY, TOP + 0.0125)); key(btn, 119, loc=(BX, BY, TOP + 0.017))
# shock rings
for j in range(2):
    r = cyl(f'Shock{j}', 0.034, 0.0006, (BX, BY, TOP + 0.0005), M('Y', 0.4), col, verts=48)
    h = cyl(f'ShockHole{j}', 0.031, 0.0008, (BX, BY, TOP + 0.0006), M('G', 0.95), col, verts=48)
    s0 = 100 + j*6
    for o in (r, h):
        key(o, 1, scl=(0.001, 0.001, 1)); key(o, s0, scl=(0.001, 0.001, 1))
        key(o, s0 + 14, scl=((1.0 + j*0.5) * (1 if o is r else 0.91), (1.0 + j*0.5) * (1 if o is r else 0.91), 1))
        key(o, s0 + 15, scl=(0.001, 0.001, 1))

# phase 1 (1-40): the card flips face up
c0 = tuple(card.location)
key(card, 1, c0, (math.pi, 0, math.radians(-4))); key(card, 6, c0, (math.pi, 0, math.radians(-4)))
key(card, 22, (c0[0], c0[1], TOP + 0.07), (math.pi/2, 0, math.radians(-2)))
key(card, 40, c0, (0, 0, math.radians(2)))
# phase 2 (40-85): it leans toward the player while the sand runs
key(card, 62, (c0[0], c0[1] - 0.004, Z0 + 0.01), (math.radians(-8), 0, math.radians(0)))
key(card, 85, c0, (0, 0, math.radians(2)))
# phase 3: it jolts when the buzzer goes
key(card, 100, c0, (0, 0, math.radians(2))); key(card, 104, (c0[0], c0[1], Z0 + 0.01), (math.radians(5), 0, math.radians(-3)))
key(card, 112, c0, (0, 0, math.radians(2)))

# make the hourglass 1.5x so the sand reads on screen (scaled about its base)
hg = bpy.data.objects.new('Hourglass', None); bpy.context.scene.collection.objects.link(hg); put(hg, col)
hg.location = (HX, HY, TOP)
bpy.context.view_layer.update()
for o in [capB, capT, upper, lower] + [bpy.data.objects[f'Post{k_}'] for k_ in range(3)]:
    o.parent = hg
    o.matrix_parent_inverse = hg.matrix_world.inverted()
hg.scale = (1.5, 1.5, 1.5)

preview_cam(dist=0.8)
print(export('taboo', col))
