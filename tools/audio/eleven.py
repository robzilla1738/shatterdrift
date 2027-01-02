"""One cached door to the ElevenLabs API. The key never enters this project: ELEVEN_CURL names a private curl config that holds the header.
Raw takes are kept in AUDIO_RAW (outside the repository), named by a hash of the request, so nothing is ever paid for twice."""
import hashlib, json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
RAW = os.environ.get('AUDIO_RAW') or sys.exit('set AUDIO_RAW to a folder outside the repository')
API = 'https://api.elevenlabs.io'
os.makedirs(RAW, exist_ok=True)

def call(path, body, ext, tag=''):
    """POSTs JSON, returns (file, response headers). A take is remade only when its request changes; `tag` tells apart takes of the same words."""
    key = hashlib.sha1((path + json.dumps(body, sort_keys=True) + tag).encode()).hexdigest()[:16]
    out = f'{RAW}/{key}.{ext}'; head = f'{RAW}/{key}.h'
    if not os.path.exists(out):
        for n in range(6):
            r = subprocess.run(['curl', '-s', '-K', os.environ['ELEVEN_CURL'], '-D', head + '.t', '-o', out + '.t', '-w', '%{http_code}', '--max-time', '400', '-H', 'content-type: application/json', '--data-binary', '@-', API + path], input=json.dumps(body).encode(), capture_output=True)
            code = r.stdout.decode()
            if code == '200': os.replace(head + '.t', head); os.replace(out + '.t', out); break
            say = open(out + '.t', errors='replace').read()[:400] if os.path.exists(out + '.t') else ''
            print('retry', code, tag, say, file=sys.stderr)
            if code in ('400', '401', '403', '404', '422'): raise RuntimeError(f'{code} {say}')
            time.sleep(3 * 2 ** n)
        else: raise RuntimeError('gave up on ' + path)
    h = {}
    for l in open(head):
        if ':' in l: k, v = l.split(':', 1); h[k.strip().lower()] = v.strip()
    return out, h

def many(f, xs, n=4):
    with ThreadPoolExecutor(n) as ex: return list(ex.map(f, xs))
