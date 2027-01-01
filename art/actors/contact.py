"""Check actual skinned GLB triangles for glove self-collision and clothing contact."""
import json
from pathlib import Path
import sys

import numpy as np
from mathutils.bvhtree import BVHTree


def compact(triangles):
    ids, idx = np.unique(triangles, return_inverse=True)
    return ids, idx.reshape(-1, 3).tolist()


def tree(points, mesh):
    ids, faces = mesh
    return BVHTree.FromPolygons(points[ids].tolist(), faces, all_triangles=True)


def verify(file):
    data = json.loads(file.read_text())
    heights = np.asarray(data['heights'])
    body = np.asarray(data['body'], dtype='i4')
    hands = {side: compact(tris) for side, tris in data['hands'].items()}
    # The top 29 mm are inside the cuff by design. Check the full glove for
    # self-intersections, and the exposed hand for clothing intersections.
    exposed = {side: heights[tris].max(axis=1) < .827 for side, tris in data['hands'].items()}
    samples = np.memmap(file.with_suffix('.f32'), mode='r', dtype='f4').reshape(-1, len(heights), 3)
    assert len(samples) == len(data['frames'])
    errors = []
    for name, points in zip(data['frames'], samples):
        triangles = points[body]
        low, high = triangles.min(axis=1), triangles.max(axis=1)
        for side, mesh in hands.items():
            hand = tree(points, mesh)
            ids, faces = mesh
            hits = [(a,b) for a,b in hand.overlap(hand) if a < b and set(faces[a]).isdisjoint(faces[b])]
            if hits:
                errors.append(f'{name} {side} self-intersection {hits[0]}')
            lo, hi = points[ids].min(axis=0), points[ids].max(axis=0)
            near = body[np.all((low <= hi) & (high >= lo), axis=1)]
            if len(near):
                obstacle = tree(points, compact(near))
                touches = [(a,b) for a,b in hand.overlap(obstacle) if exposed[side][a]]
                if touches:
                    first = near[touches[0][1]].tolist()
                    errors.append(f'{name} {side} clothing contact at triangle {first}')
    print(f'{file.stem}: {len(samples)} poses, {len(samples)*2} hands checked, {len(errors)} findings')
    for error in errors[:10]:
        print('  ', error)
    return len(errors)


directory = Path(sys.argv[sys.argv.index('--')+1])
files = sorted(directory.glob('*.json'))
if not files or sum(map(verify, files)):
    raise RuntimeError('Check contact samples and marked triangles')
