"""Two pieces of the dome that the rigid body run of fx_dome.py (seed 7) leaves where they cannot lie: 79 hangs a metre above the
floor on the corners of its neighbours, 85 comes to rest in the shaft under the vessel. Their falls are bent a little, from
the start to the landing. Run once after fx_dome.py:
   py -3 tools/blender/fx_rest.py assets/fx"""
import gzip, json, os, sys
import numpy as np

D = sys.argv[1]
J = json.load(open(os.path.join(D, 'dome.json')))
B = bytearray(gzip.open(os.path.join(D, 'dome.bin.gz')).read())
L = J['layout']['shardPosition']
P = np.frombuffer(B, '<f4', int(np.prod(L['shape'])), L['offset']).reshape(L['shape']).copy()
if J.get('rested'):
    sys.exit('done before')
for i, move in ((79, (0, -1.0, .6)), (85, (0, 0, -5.6))):
    still = np.linalg.norm(P[:, i] - P[-1, i], axis=1) < .25
    end = int(np.argmax(still))  # the frame in which it lies
    go = int(np.argmax(np.linalg.norm(P[:, i] - P[0, i], axis=1) > .05))
    k = np.clip((np.arange(len(P)) - go) / (end - go), 0, 1)
    P[:, i] += (k * k * (3 - 2 * k))[:, None] * np.array(move)
    print(i, 'falls from', go, 'to', end)
B[L['offset']:L['offset'] + P.nbytes] = P.astype('<f4').tobytes()
open(os.path.join(D, 'dome.bin.gz'), 'wb').write(gzip.compress(bytes(B), 9, mtime=0))
J['rested'] = [79, 85]
json.dump(J, open(os.path.join(D, 'dome.json'), 'w', newline='\n'), indent=1)
