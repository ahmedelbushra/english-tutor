"""Record natural-voice audio for everything the app reads aloud.

Uses the open-source Kokoro neural voice (Apache-2.0) through kokoro-onnx, offline.
Each text is saved once as audio/<key>.mp3, where key = first 12 hex chars of SHA-1 of the
normalised text (the browser computes the same key in js/tts.js). audio/index.json lists every key.
Already-recorded texts are skipped, so re-run it after adding content.

Setup (once):
    uv venv --python 3.12 ttsenv && uv pip install --python ttsenv kokoro-onnx soundfile lameenc
    download kokoro-v1.0.onnx + voices-v1.0.bin from
    https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
Run:
    ttsenv/Scripts/python tools/make_audio.py --models <folder with the two model files> [--workers 3] [--only-tier 1]
"""
import argparse, hashlib, json, os, re, sys, time
from multiprocessing import Pool

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio')
VOICE, SPEED = 'am_michael', 0.92

LETTER_NAMES = {'A': 'ay', 'B': 'bee', 'C': 'see', 'D': 'dee', 'E': 'ee', 'F': 'eff', 'G': 'jee', 'H': 'aitch', 'I': 'eye',
                'J': 'jay', 'K': 'kay', 'L': 'ell', 'M': 'em', 'N': 'en', 'O': 'oh', 'P': 'pee', 'Q': 'cue', 'R': 'ar', 'S': 'ess',
                'T': 'tee', 'U': 'you', 'V': 'vee', 'W': 'double you', 'X': 'ex', 'Y': 'why', 'Z': 'zee'}
# Fixed English instructions spoken in Grade 1 activities (must match js/young.js INSTR keys' text).
YOUNG_INSTRUCTIONS = ['Listen and tap.', 'Listen and tap the picture.', 'Look and listen.', 'Tap the first letter.', 'Which letter?',
                      'How many?', 'Count and tap.', 'Trace the letter.', 'Match the big and small letters.', 'Listen and choose the answer.',
                      'Great job!', 'Well done!', 'Try again.', 'Excellent!', 'Let’s learn new words.', 'Tap the picture to hear it.',
                      'Listen. Which letter does it start with?', 'Read and tap the picture.', 'Find the missing letter.', 'Spell the word.',
                      'Listen. Is it a question?', 'Which one is written correctly?']


def norm(text):
    """Must match normKey() in js/tts.js."""
    t = str(text).replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    return re.sub(r'\s+', ' ', t).strip()


def key(text):
    return hashlib.sha1(norm(text).encode('utf-8')).hexdigest()[:12]


EMOJI = re.compile('[\U0001F000-\U0001FAFF☀-➿️‍⬀-⯿]')


def speakable(text):
    return EMOJI.sub('', text).replace('___', ' ').strip()


def collect():
    """[(tier, key_text, synth_text)] in priority order. Mirrors every speak() call in the app."""
    items = []
    add = lambda tier, text, synth=None: text and items.append((tier, norm(text), synth or speakable(text)))
    courses = json.load(open(os.path.join(ROOT, 'content', 'courses.json'), encoding='utf-8'))
    for c in courses:
        for u in c['units']:
            f = os.path.join(ROOT, c['dir'], f'{u}.json')
            if not os.path.exists(f):
                continue
            p = json.load(open(f, encoding='utf-8'))
            if c.get('type') == 'young':
                for w in p.get('words', []):
                    add(1, w['word'])
                for l in p.get('letters', []):
                    add(1, l['upper'], LETTER_NAMES[l['upper']] + '.')
                    add(1, l['word'])
                    add(2, f"{l['upper']} is for {l['word']}.", f"{LETTER_NAMES[l['upper']]}, is for {l['word']}.")
                for ph in p.get('phrases', []):
                    add(1, ph['q']); add(1, ph['a'])
                for line in p.get('chant', {}).get('lines', []):
                    add(3, line)
                add(3, ' '.join(p.get('chant', {}).get('lines', [])))
            else:
                for v in p.get('vocab', []):
                    add(1, v['word']); add(2, v['example'])
                for g in p.get('grammar', []):
                    for ex in g.get('examples', []):
                        add(2, ex)
                    for n in g.get('notes', []):  # rules sheet examples
                        for ex in n.get('examples', []):
                            add(2, ex)
                    for it in g.get('items', []):  # sentences with a 🔊 button in exercises
                        if it['type'] == 'mc' and '___' in it['prompt']:
                            add(5, it['prompt'].replace('___', it['answer']))
                        elif it['type'] == 'transform':
                            add(5, it['prompt'])
                for r in p.get('reading', []):
                    add(4, r['text'])
    for s in YOUNG_INSTRUCTIONS:
        add(1, s)
    seen, out = set(), []
    for t in sorted(items, key=lambda x: x[0]):
        k = key(t[1])
        if k not in seen:
            seen.add(k); out.append((t[0], k, t[2]))
    return out


_k = None


def _init(models, threads):
    global _k
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    so = ort.SessionOptions(); so.intra_op_num_threads = threads; so.inter_op_num_threads = 1
    sess = ort.InferenceSession(os.path.join(models, 'kokoro-v1.0.onnx'), sess_options=so, providers=['CPUExecutionProvider'])
    _k = Kokoro.from_session(sess, os.path.join(models, 'voices-v1.0.bin'))


def _make(job):
    import numpy as np, lameenc
    tier, k, text = job
    path = os.path.join(OUT, k + '.mp3')
    try:
        samples, sr = _k.create(text, voice=VOICE, speed=SPEED, lang='en-us')
        pad = np.zeros(int(sr * 0.08), dtype=np.float32)  # tiny silence so playback doesn't clip the start
        pcm = (np.clip(np.concatenate([pad, samples, pad]), -1, 1) * 32767).astype(np.int16).tobytes()
        enc = lameenc.Encoder(); enc.set_bit_rate(48); enc.set_in_sample_rate(sr); enc.set_channels(1); enc.set_quality(2)
        tmp = path + '.part'
        open(tmp, 'wb').write(enc.encode(pcm) + enc.flush())
        os.replace(tmp, path)
        return k, None
    except Exception as e:  # keep going; the app falls back to the device voice for this text
        return k, str(e)


def write_index():
    keys = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3'))
    json.dump(keys, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    return len(keys)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', required=True)
    ap.add_argument('--workers', type=int, default=3)
    ap.add_argument('--threads', type=int, default=4)
    ap.add_argument('--only-tier', type=int, default=0)
    ap.add_argument('--max-tier', type=int, default=9)
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    jobs = [j for j in collect() if (not a.only_tier or j[0] == a.only_tier) and j[0] <= a.max_tier]
    todo = [j for j in jobs if not os.path.exists(os.path.join(OUT, j[1] + '.mp3'))]
    tiers = {}
    for j in todo:
        tiers[j[0]] = tiers.get(j[0], 0) + 1
    print(f'{len(jobs)} texts, {len(todo)} to record, by tier {dict(sorted(tiers.items()))}', flush=True)
    if a.dry or not todo:
        print('index:', write_index()); return
    t0, done, failed = time.time(), 0, 0
    with Pool(a.workers, initializer=_init, initargs=(a.models, a.threads)) as pool:
        for k, err in pool.imap_unordered(_make, todo, chunksize=1):
            done += 1
            if err:
                failed += 1; print('FAILED', k, err[:120], flush=True)
            if done % 50 == 0 or done == len(todo):
                n = write_index()
                rate = done / (time.time() - t0)
                print(f'{done}/{len(todo)} recorded ({failed} failed), {n} in index, ~{(len(todo)-done)/rate/60:.0f} min left', flush=True)
    print('index:', write_index())


if __name__ == '__main__':
    main()
