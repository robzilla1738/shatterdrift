"""Writes figures and clips as GLB by hand, so the skeleton keeps its exact rest turns and the ink attribute survives."""
import json, struct
import numpy as np
from skel import mat_quat
from paint import weld
from lib import unit
class Out:
    def __init__(s): s.j = {'asset': {'version': '2.0', 'generator': 'shatterdrift forge'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': []}; s.b = bytearray()
    def view(s, raw): 
        while len(s.b) % 4: s.b.append(0)
        o = len(s.b); s.b += raw; s.j['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(raw)}); return len(s.j['bufferViews'])-1
    def acc(s, a, kind, lim=False, norm=False):
        a = np.ascontiguousarray(a); c = {'f4': 5126, 'u1': 5121, 'u2': 5123, 'u4': 5125, 'i2': 5122}[a.dtype.str[1:]]; d = {'bufferView': s.view(a.tobytes()), 'componentType': c, 'count': len(a), 'type': kind}
        if norm: d['normalized'] = True
        if lim: d['min'], d['max'] = np.atleast_1d(a.min(0)).tolist(), np.atleast_1d(a.max(0)).tolist()
        s.j['accessors'].append(d); return len(s.j['accessors'])-1
    def rig(s, rig):
        n0 = len(s.j['nodes'])
        for i, n in enumerate(rig.names): t, R = rig.local(i); s.j['nodes'].append({'name': n, 'translation': np.round(t, 6).tolist(), 'rotation': np.round(mat_quat(R), 7).tolist()})
        for i, p in enumerate(rig.parent):
            if p >= 0: s.j['nodes'][n0+p].setdefault('children', []).append(n0+i)
            else: s.j['scenes'][0]['nodes'].append(n0+i)
        return n0
    def save(s, path):
        s.j['buffers'] = [{'byteLength': len(s.b)}]; s.j = {k: v for k, v in s.j.items() if v or k == 'scene'}; j = json.dumps(s.j, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); b = bytes(s.b)+b'\0'*(-len(s.b) % 4)
        open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(j)+len(b))+struct.pack('<II', len(j), 0x4E4F534A)+j+struct.pack('<II', len(b), 0x004E4942)+b); return path
def corner_normals(p):
    """Smooth within the crease angle, sharp past it."""
    F = p.F; V = p.V; c = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); q = F[:, 3] >= 0; c[q] += np.cross(V[F[q, 2]]-V[F[q, 0]], V[F[q, 3]]-V[F[q, 0]]); u = unit(c); W, inv = weld(V); k = np.where(F >= 0, inv[F], -1); fi, ci = np.nonzero(F >= 0); vi = k[fi, ci]; o = np.argsort(vi, kind='stable'); fi, ci, vi = fi[o], ci[o], vi[o]; st = np.searchsorted(vi, np.arange(len(W)+1)); N = np.zeros((*F.shape, 3)); lim = np.cos(np.radians(p.crease))
    for a, b in zip(st[:-1], st[1:]):
        f = fi[a:b]; U = u[f]; A = c[f]; m = (U@U.T) >= lim; N[f, ci[a:b]] = m@A
    N = unit(N)
    if getattr(p, 'soft', None) is not None: n, k = p.soft; q = np.maximum(F, 0); N = unit(N*(1-k[q])[..., None]+n[q]*k[q][..., None])  # a drawn face: shading follows a simple ball, not every hollow
    return N
def figure(path, name, parts, rig, img, mats=None, morphs=()):
    """parts need .uv and .W; img is an encoded WebP path."""
    o = Out(); J = o.rig(rig); n = len(rig.names); M = np.zeros((n, 16), np.float32)
    for i in range(n): m = np.eye(4); m[:3, :3] = rig.W[i].T; m[:3, 3] = -rig.W[i].T@rig.P[i]; M[i] = m.T.ravel()
    o.j['skins'] = [{'joints': list(range(J, J+n)), 'skeleton': J, 'inverseBindMatrices': o.acc(M, 'MAT4')}]; raw = open(img, 'rb').read(); o.j['images'] = [{'mimeType': 'image/webp', 'bufferView': o.view(raw)}]; o.j['textures'] = [{'extensions': {'EXT_texture_webp': {'source': 0}}, 'sampler': 0}]; o.j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]; o.j['extensionsUsed'] = ['EXT_texture_webp']; o.j['extensionsRequired'] = ['EXT_texture_webp']; total = 0
    for mat in dict.fromkeys(p.mat for p in parts):
        cols = [[] for _ in range(6)]; I = []; base = 0; keys = [k for k in morphs if any(hasattr(p, 'morph') and k in p.morph for p in parts if p.mat == mat)]; mo = {k: [] for k in keys}
        for p in [q for q in parts if q.mat == mat]:
            N = corner_normals(p); fi, ci = np.nonzero(p.F >= 0); v = p.F[fi, ci]; W, inv = weld(p.V); sn = np.zeros((len(W), 3)); tr = p.tris(); cr = np.cross(p.V[tr[:, 1]]-p.V[tr[:, 0]], p.V[tr[:, 2]]-p.V[tr[:, 0]])
            e = [p.V[tr[:, (k+1) % 3]]-p.V[tr[:, k]] for k in range(3)]; uc = unit(cr)
            for k in range(3): ang = np.arccos(np.clip((unit(e[k])*unit(-e[(k+2) % 3])).sum(1), -1, 1)); np.add.at(sn, inv[tr[:, k]], uc*ang[:, None])
            sn = unit(sn)[inv]; key = np.concatenate([v[:, None], np.round(p.uv[fi, ci]*65535).astype(int), np.round(N[fi, ci]*200).astype(int)], 1); u, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); back = back.ravel(); vv = v[first]; idx = np.full(p.F.shape, -1); idx[fi, ci] = back; t = np.concatenate([idx[:, :3], idx[idx[:, 3] >= 0][:, [0, 2, 3]]]); a = np.linalg.norm(np.cross(p.V[vv[t[:, 1]]]-p.V[vv[t[:, 0]]], p.V[vv[t[:, 2]]]-p.V[vv[t[:, 0]]]), axis=1); t = t[a > 1e-12]
            w = p.W[vv]; jo = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, jo, 1); ww = np.where(ww < .015, 0, ww); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-9); cols[0].append(p.V[vv]); cols[1].append(N[fi, ci][first]); cols[2].append(p.uv[fi, ci][first]); cols[3].append(np.where(ww > 0, jo, 0)); cols[4].append(ww); cols[5].append(np.concatenate([sn[vv], p.ink[vv][:, None]], 1)); I.append(t+base); base += len(vv)
            for k in keys: mo[k].append(p.morph[k][vv] if hasattr(p, 'morph') and k in p.morph else np.zeros((len(vv), 3)))
        C = [np.concatenate(c) for c in cols]; I = np.concatenate(I); total += len(I); q = np.round(C[4]*255).astype(int); q[:, 0] += 255-q.sum(1); mi = len(o.j['materials']); o.j['materials'].append({'name': mat, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0., 'roughnessFactor': 1.}, **((mats or {}).get(mat, {}))})
        pr = {'attributes': {'POSITION': o.acc(C[0].astype('<f4'), 'VEC3', True), 'NORMAL': o.acc(C[1].astype('<f4'), 'VEC3'), 'TEXCOORD_0': o.acc(C[2].astype('<f4'), 'VEC2'), 'JOINTS_0': o.acc(C[3].astype('u1'), 'VEC4'), 'WEIGHTS_0': o.acc(q.astype('u1'), 'VEC4', norm=True), '_INK': o.acc(C[5].astype('<f4'), 'VEC4')}, 'indices': o.acc(I.astype('<u4').ravel(), 'SCALAR'), 'material': mi}
        me = {'name': f'{name}_{mat}', 'primitives': [pr]}
        if keys: pr['targets'] = [{'POSITION': o.acc(np.concatenate(mo[k]).astype('<f4'), 'VEC3', True)} for k in keys]; me['extras'] = {'targetNames': keys}
        o.j['meshes'].append(me); o.j['nodes'].append({'name': f'{name}_{mat}', 'mesh': len(o.j['meshes'])-1, 'skin': 0}); o.j['scenes'][0]['nodes'].append(len(o.j['nodes'])-1); print(f'  {mat}: {len(I)} triangles, {base} points')
    print(f'{name}: {total} triangles'); return o.save(path)
def clips(path, rig, anims):
    """anims: {name: (fps, {bone: quaternions (n, 4)}, {bone: places (n, 3)})}."""
    o = Out(); J = o.rig(rig); o.j['animations'] = []; T = {}
    for nm, (fps, R, P) in anims.items():
        n = len(next(iter(R.values()))); key = (fps, n); T.setdefault(key, None)
        if T[key] is None: T[key] = o.acc((np.arange(n)/fps).astype('<f4'), 'SCALAR', True)
        a = {'name': nm, 'channels': [], 'samplers': []}
        for b, v, path_, kind in [(b, v, 'rotation', 'VEC4') for b, v in R.items()]+[(b, v, 'translation', 'VEC3') for b, v in P.items()]:
            tk = T[key]; v = np.asarray(v, float)
            if np.ptp(v, 0).max() < 1e-4:
                v = v[:1]; z = ('one',); T.setdefault(z, None)
                if T[z] is None: T[z] = o.acc(np.zeros(1, '<f4'), 'SCALAR', True)
                tk = T[z]
            a['channels'].append({'sampler': len(a['samplers']), 'target': {'node': J+rig.i(b), 'path': path_}}); a['samplers'].append({'input': tk, 'output': o.acc(v.astype('<f4'), kind), 'interpolation': 'LINEAR'})
        o.j['animations'].append(a)
    return o.save(path)
