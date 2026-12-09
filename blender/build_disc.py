# Builds the "Hit Anatomy" record and exports it as GLB.
# Run: npm run disc  (blender -b --factory-startup -P blender/build_disc.py -- public/disc.glb)
# Nodes: base (matte black body), grooves (top face with a generated groove texture), core (dark label), core_ring, led (green rim light).
# The glowing topographic soundwave lines are drawn in the browser, because their height comes from the data.
import sys, math
import bpy, bmesh
import numpy as np

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)

def srgb(h):  # "#1db954" -> linear rgb (glTF stores linear)
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def material(name, hexcol, rough, metal=0.0, glow=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*srgb(hexcol), 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if glow:
        p.inputs["Emission Color"].default_value = (*srgb(hexcol), 1)
        p.inputs["Emission Strength"].default_value = glow
    return m

def obj(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()  # flat shading: smooth normals across the rims made the record look like a pillow
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(mat)
    bpy.context.collection.objects.link(o)
    return o

def annulus(bm, r_in, r_out, z0, z1, seg=160):
    """Closed ring between two radii and two heights."""
    ring = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        ca, sa = math.cos(a), math.sin(a)
        ring.append([bm.verts.new((r * ca, r * sa, z)) for r, z in ((r_in, z0), (r_out, z0), (r_out, z1), (r_in, z1))])
    for i in range(seg):
        a, b = ring[i], ring[(i + 1) % seg]
        for k in range(4):
            bm.faces.new((a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]))

# base record, 1.0 = outer rim
bm = bmesh.new(); annulus(bm, 0.025, 1.0, -0.015, 0.015, seg=192)
obj("base", bm, material("vinyl", "#0b0c0e", rough=0.62))  # matte: no bright highlights

# Top face: one flat disc carrying a groove texture made here with numpy (fine satin grooves,
# six thin dark gaps between tracks, a smooth lip before the edge, a dark run-out round the label).
N = 2048
def vinyl_texture():
    c = (np.arange(N) + 0.5) / N * 2 - 1
    x, y = np.meshgrid(c, c)
    r = np.sqrt(x * x + y * y)
    drift = np.convolve(np.random.default_rng(3).normal(0, 1, 600), np.ones(5) / 5, mode="same")  # groove-to-groove shimmer
    v = 0.095 + 0.014 * np.interp(r, np.linspace(0, 1, 600), drift) + 0.015 * r  # no fine cosine: at 2048 px it aliases into moire rings
    for g in (0.40, 0.49, 0.58, 0.68, 0.78, 0.88):
        v *= 1 - 0.8 * np.exp(-((r - g) / 0.0035) ** 2)
    v = np.where(r > 0.972, 0.12, v)
    v *= 1 - 0.7 * np.exp(-((r - 0.972) / 0.002) ** 2)
    v = np.where(r < 0.335, 0.055, v)
    v = np.clip(v, 0, 1)
    img = bpy.data.images.new("vinyl_top", N, N)
    img.pixels.foreach_set(np.stack([v, v, v * 1.03, np.ones_like(v)], -1).astype(np.float32).ravel())
    img.pack()
    return img

m = material("groove", "#ffffff", rough=0.78)  # satin, not gloss
tex = m.node_tree.nodes.new("ShaderNodeTexImage")
tex.image = vinyl_texture()
m.node_tree.links.new(tex.outputs["Color"], m.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
bm = bmesh.new(); uv = bm.loops.layers.uv.new()
seg, z = 256, 0.0158
inner = [bm.verts.new((0.025 * math.cos(2 * math.pi * i / seg), 0.025 * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)]
outer = [bm.verts.new((0.993 * math.cos(2 * math.pi * i / seg), 0.993 * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)]
for i in range(seg):
    f = bm.faces.new((inner[i], outer[i], outer[(i + 1) % seg], inner[(i + 1) % seg]))
    for l in f.loops:
        l[uv].uv = (l.vert.co.x * 0.5 + 0.5, l.vert.co.y * 0.5 + 0.5)  # planar: texture spans the whole record
obj("grooves", bm, m)

# brushed metal core label
bm = bmesh.new(); annulus(bm, 0.025, 0.31, 0.015, 0.021, seg=160)
obj("core", bm, material("label", "#0e0f12", rough=0.75))

# thin inner ring on the core
bm = bmesh.new(); annulus(bm, 0.12, 0.128, 0.021, 0.0225, seg=128)
obj("core_ring", bm, material("label_ring", "#26292e", rough=0.6))

# green LED band wrapped round the outer edge
bm = bmesh.new(); annulus(bm, 0.993, 1.012, -0.013, 0.02, seg=256)
obj("led", bm, material("led", "#1db954", rough=0.4, glow=6.0))

# Blender is Z-up; the glTF exporter converts to Y-up.
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True,
                          export_image_format="JPEG", export_image_quality=92)
print("exported", out, [o.name for o in bpy.data.objects])
