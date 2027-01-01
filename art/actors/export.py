"""Export two GLB variants from a saved .blend in a disposable Blender process."""
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from atelier import textile

# Triangle budgets per garment. Leave the glove cage and boot contact profile
# intact. Decimating the entire dressed body loses thin, highly visible seams.
BUDGETS = {
    'Glove': None, 'Sole': None, 'Trousers': 120, 'Balmoral': 231, 'Boot hardware': 24,
    'Sleeve': 196, 'Sleeve buttons': 68, 'Glove piping': 0, 'Waistcoat': 152,
    'Lapel and buttons': 586, 'Button placket': 309, 'Ivory cameo': 65,
    'Split riding coat': 487, 'Hem braid': 475, 'Coach mantle': 479, 'Burgundy lining': 55,
    'Couching': 1172, 'Dispatch satchel': 164, 'Watch and fittings': 230, 'Ribbon tails': 73,
    'Neck': 63, 'Visage': 627, 'Eyes': 438, 'Brows and mouth': 191, 'Earrings': 46,
    'Crown': 158, 'Tapered locks': 2154, 'Railway beret': 326, 'Beret band': 67,
    'Golden leaf': 64, 'High collar': 91, 'Spectacles': 215, 'Garnet hair tie': 46,
    'Drop earrings': 47,
}


def field_mesh(ob, material):
    key = ob.name.removesuffix('_L').removesuffix('_R')
    budget = BUDGETS.get(key)
    if budget == 0:
        bpy.data.objects.remove(ob, do_unlink=True)
        return
    ob.modifiers.clear()
    ob.data.materials.clear()
    ob.data.materials.append(material)
    if budget:
        mod = ob.modifiers.new('Field mesh', 'DECIMATE')
        mod.ratio = min(1., budget / sum(len(f.vertices)-2 for f in ob.data.polygons))
        bpy.ops.object.modifier_apply(modifier=mod.name)
        # Tiny closed shirt studs can collapse to coincident triangles.
        ob.data.validate()
    elif key == 'Glove':
        mod = ob.modifiers.new('Relax cage', 'SMOOTH')
        mod.factor = .52
        mod.iterations = 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.select_set(True)


def export_variant(code, target, light):
    scene = bpy.context.scene
    rig = next(ob for ob in scene.objects if ob.type == 'ARMATURE')
    rig.hide_set(False)
    bpy.ops.object.select_all(action='DESELECT')
    meshes = [ob for ob in scene.objects if ob.type == 'MESH']
    if light:
        material = textile('Travel', .69, 0.)
    for ob in meshes:
        bpy.context.view_layer.objects.active = ob
        if light:
            field_mesh(ob, material)
        else:
            for mod in list(ob.modifiers):
                if mod.type == 'SUBSURF':
                    bpy.ops.object.modifier_apply(modifier=mod.name)
            ob.select_set(True)
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    body = bpy.context.active_object
    body.name = body.data.name = 'Traveller_' + code
    if light:
        body.modifiers.new('Skin','ARMATURE').object = rig
    if body.data.validate():
        raise ValueError('Invalid geometry on merged export of ' + code)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    filename = code + ('-field.glb' if light else '.glb')
    bpy.ops.export_scene.gltf(
        filepath=str(target/filename), export_format='GLB', export_yup=True,
        export_animations=False, export_skins=True, export_texcoords=False,
        export_vertex_color='ACTIVE', export_materials='EXPORT', export_morph=False,
        export_lights=False, export_cameras=False, export_copyright='Mistline original character')
    print(f"{filename}: {len(body.data.vertices)} vertices, {len(rig.data.bones)} joints")


def export_both(code, target):
    # Never save either reduced working scene over the editable source.
    if not bpy.app.background or not bpy.data.filepath:
        raise ValueError('Run this exporter in the background with a saved .blend file.')
    source = bpy.context.blend_data.filepath
    target.mkdir(parents=True, exist_ok=True)
    export_variant(code, target, False)
    bpy.ops.wm.open_mainfile(filepath=source, load_ui=False)
    export_variant(code, target, True)


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--actor', choices=['iris','noel','ember','ash'], required=True)
    parser.add_argument('--target', type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    export_both(args.actor, args.target.resolve())
