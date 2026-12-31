"""Turn the quran-align word timings into one small file per surah.

    python3 scripts/build_timings.py <folder with the unpacked release>

Data: https://github.com/cpfair/quran-align/releases (CC BY 4.0). Each ayah
becomes a flat list: first word, word after the last, start ms, end ms, ...
Words are counted without the basmala and without free-standing pause marks.
"""
import json
import re
import sys
from pathlib import Path

# Abdul Basit was timed on the 64 kbps files; the 192 kbps ones run 30 ms later.
SOURCES = {
    "abdul_basit": ("Abdul_Basit_Murattal_64kbps.json", 30),
    "husary": ("Husary_Muallim_128kbps.json", 0),
}

source = Path(sys.argv[1])
public = Path(__file__).resolve().parent.parent / "public"
target = public / "timings"
target.mkdir(parents=True, exist_ok=True)

is_word = re.compile("[\u0621-\u064a\u0671]").search
text = {}
for line in (public / "quran-uthmani.txt").read_text(encoding="utf-8").splitlines():
    if match := re.match(r"(\d+)\|(\d+)\|(.+)", line):
        surah, ayah, words = int(match[1]), int(match[2]), match[3].split(" ")
        text[surah, ayah] = words[4:] if ayah == 1 and surah not in (1, 9) else words


def corrected(segments, words):
    segments = sorted(segments, key=lambda s: s[2])
    # The pause mark after some opening letters was counted as a word.
    if len(words) > 1 and not is_word(words[1]) and all(s[0] != 1 for s in segments):
        segments = [[a - (a > 1), b - (b > 1), start, end] for a, b, start, end in segments]
    # Where timing broke off, the last word was stretched over the rest.
    count = sum(1 for word in words if is_word(word))
    if max(s[1] for s in segments) < count and segments[-1][3] - segments[-1][2] > 5000:
        segments = segments[:-1]
    return segments


surahs = {}
for voice, (name, shift) in SOURCES.items():
    for entry in sorted(json.loads((source / name).read_text()),
                        key=lambda e: (e["surah"], e["ayah"])):
        flat = []
        for first, end, start_ms, end_ms in corrected(
                entry["segments"], text[entry["surah"], entry["ayah"]]):
            flat += [first, end, start_ms + shift, end_ms + shift]
        ayat = surahs.setdefault(entry["surah"], {}).setdefault(voice, [])
        ayat.append(flat)
        assert len(ayat) == entry["ayah"]
for surah, voices in surahs.items():
    (target / f"{surah}.json").write_text(json.dumps(voices, separators=(",", ":")))
print(len(surahs), "surahs")
