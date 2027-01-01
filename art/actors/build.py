"""Run via Blender 4.5+ in a clean background process. See README.md."""
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from atelier import Traveller, textile
from glove import glove
from export import export_both
from portrait import portrait
from tailoring import tailor

COLORS = {
    'iris': dict(coat='33344c', edge='3d4162', trousers='373347', boot='352c3c', red='9d3149',
                 bag='71473d', hair='dfdce5', eye='80acce', skin='ffdbca'),
    'noel': dict(coat='283e3c', edge='385046', trousers='373640', boot='302934', red='304958',
                 bag='825339', hair='252435', eye='84a36f', skin='f2c2a6'),
    'ember': dict(coat='553739', edge='794d40', trousers='382c37', boot='402934', red='ba683e',
                  bag='774032', hair='b85a3b', eye='e39847', skin='f9d3be'),
    'ash': dict(coat='293969', edge='374e7b', trousers='303046', boot='332937', red='e1d6d7',
                bag='6a422d', hair='e3c396', eye='91baea', skin='ffdbc4'),
}


def build(code, target):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.name=code.capitalize()
    scene.unit_settings.system='METRIC'
    scene.view_settings.view_transform='Standard'
    scene.world=bpy.data.worlds.new('Atelier')
    scene.world.color=(.4,.43,.5)
    palette={
        'Cloth': textile('Cloth',.84,.0),
        'Leather': textile('Leather',.42,.08),
        'Metal': textile('Metal',.31,.47),
        'Face': textile('Face',.67,.0),
        'Ink': textile('Ink',.53,.0),
        'Hair': textile('Hair',.45,.04),
    }
    person=Traveller(code,COLORS[code])
    person.skeleton()
    for s in (-1,1): glove(person,s)
    tailor(person)
    portrait(person)
    rig=person.realize(palette,scene.collection)
    bpy.context.view_layer.update()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.type='SOLID'
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=2.78
            view.region_3d.view_location=(0,0,.87)
            view.region_3d.view_rotation=(.77,.63,.07,.085)
            view.overlay.show_floor=False
            view.overlay.show_extras=False
    rig.hide_set(True)
    bpy.context.preferences.filepaths.save_version=0
    target.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(target/(code+'.blend')),compress=True)
    out=target if target!=HERE else HERE.parents[1]/'public'/'actors'
    export_both(code,out)


if __name__=='__main__':
    import argparse
    if not bpy.app.background:
        raise ValueError('Use Blender background mode to build the characters from a clean scene.')
    parser=argparse.ArgumentParser()
    parser.add_argument('--actor',choices=list(COLORS))
    parser.add_argument('--target',type=Path,default=HERE)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    for code in [args.actor] if args.actor else COLORS:
        build(code,args.target.resolve())
