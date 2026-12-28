"""When each word of a recording is said. Called by tools/narrate.mjs, no network.

  py -3 tools/align.py <language>      a list of [name, file, [words]] on stdin as JSON

The words are known, so nothing is recognised: Whisper only says where in the sound each of them falls. It is a
little loose at the edges, so every pause that the sound itself shows moves the words beside it to where it begins
and ends, and a word that was squeezed to nothing gets its share back from its neighbour. Prints
{name: [start, end, ...]} in hundredths of a second, one pair for each word. Needs faster-whisper and its model "base".
"""
import json
import sys

import numpy as np

RATE, STEP = 16000, 160  # 10 ms


def pauses(x, least=0.09):
    """[start, end] in seconds of every silence in the middle of the sound, and where the sound begins and ends."""
    n = len(x) // STEP
    e = np.sqrt((x[: n * STEP].reshape(n, STEP) ** 2).mean(1) + 1e-12)
    e = np.convolve(e, np.ones(3) / 3, "same")
    loud = np.flatnonzero(e > np.percentile(e, 95) * 0.035)
    gaps = [(a + 1, b) for a, b in zip(loud, loud[1:]) if b - a - 1 >= least * 100]
    return [(float(a / 100), float(b / 100)) for a, b in gaps], float(loud[0] / 100), float((loud[-1] + 1) / 100)


def listen(model, tok, path, words):
    """Where Whisper puts the edges of the words, and what the sound itself shows."""
    from faster_whisper.audio import decode_audio, pad_or_trim

    x = decode_audio(path, sampling_rate=RATE)
    toks = [tok.encode(" " + w.replace("\u00a0", " ")) for w in words]
    enc = model.encode(pad_or_trim(model.feature_extractor(x)))
    r = model.model.align(enc, tok.sot_sequence, [sum(toks, [])], len(x) // STEP, median_filter_width=7)[0]
    ti = np.array([a for a, _ in r.alignments])
    fr = np.array([b for _, b in r.alignments]) * 0.02
    jump = np.append(fr[np.append(True, np.diff(ti) > 0)], len(x) / RATE)
    at = np.cumsum([0] + [len(t) for t in toks])
    return [float(jump[min(i, len(jump) - 1)]) for i in at], *pauses(x)


def settle(words, edge, gaps, first, last):
    """The pairs, and how far the edges were from the pauses that put them right."""
    N = len(words)
    start, end = [first] + edge[1:N], edge[1:N] + [last]
    stops = [i for i, w in enumerate(words[:-1]) if w.rstrip('»"” \u00a0')[-1:] in ".,:;?!…"]
    free, slips, held = list(gaps), [], {0}
    # the longest pauses belong to the stops of the text; the rest to whatever edge is right there
    for strict in (True, False):
        for g in sorted(free, key=lambda g: g[0] - g[1]):
            best = None
            for i in stops if strict else range(N - 1):
                if i + 1 in held:
                    continue
                d = max(0, g[0] - edge[i + 1], edge[i + 1] - g[1])
                # a tenth of a second of silence is often only a "t": it must be right at the comma to count
                if d < (min(0.45, 1.5 * (g[1] - g[0]) - 0.07) if strict else 0.1) and (best is None or d < best[0]):
                    best = (d, i)
            if best:
                i = best[1]
                end[i], start[i + 1] = g
                held.add(i + 1)
                free.remove(g)
                if strict:
                    slips.append(edge[i + 1] - g[1])
    # between two pauses: no word much shorter than its letters ask for
    size = [sum(5 if c.isdigit() else 1 for c in w) + 1.5 for w in words]
    marks = sorted(held) + [N]
    for a, b in zip(marks, marks[1:]):
        t0, t1 = start[a], max(end[b - 1], start[a] + 0.05 * (b - a))
        cut = [t0] + [min(t1, max(t0, start[i])) for i in range(a + 1, b)] + [t1]
        cut = list(np.maximum.accumulate(cut))
        d, s = np.diff(cut), np.array(size[a:b])
        for _ in range(60):
            q = d / s / ((t1 - t0) / s.sum())
            i = int(q.argmin())
            if q[i] >= 0.5 or len(d) < 2:
                break
            j = max((k for k in (i - 1, i + 1) if 0 <= k < len(d)), key=lambda k: q[k])
            both = d[i] + d[j]
            d[i] = both * s[i] / (s[i] + s[j])
            d[j] = both - d[i]
        t = t0 + np.append(0, np.cumsum(d))
        for i in range(a, b):
            start[i], end[i] = t[i - a], t[i - a + 1]
    out = [round(float(v) * 100) for p in zip(start, end) for v in p]
    return [int(v) for v in np.maximum.accumulate(out)], slips, len(stops) - len(slips)


def main():
    from faster_whisper import WhisperModel
    from faster_whisper.tokenizer import Tokenizer

    lang = sys.argv[1]
    model = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True)
    tok = Tokenizer(model.hf_tokenizer, True, task="transcribe", language=lang)
    out, slips, lost, heard = {}, [], 0, {}
    for name, path, words in json.loads(sys.stdin.buffer.read().decode("utf8")):
        heard[name] = listen(model, tok, path, words)
        out[name], q, n = settle(words, *heard[name])
        slips += q
        lost += n
    s = np.abs(slips or [0])
    print(
        f"{lang}: {len(out)} lines timed; the pauses moved {len(slips)} words by {np.median(s):.2f} s "
        f"(nine in ten by less than {np.percentile(s, 90):.2f}), {lost} commas without a pause",
        file=sys.stderr,
    )
    if len(sys.argv) > 2:  # what was heard, to try another way of settling it
        with open(sys.argv[2], "w") as f:
            json.dump(heard, f)
    print(json.dumps(out))


if __name__ == "__main__":
    main()
