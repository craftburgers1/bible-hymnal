"""하루 세 때 기도, 오늘의 잠언·시편, 성경 퀴즈 데이터 생성.  사용: python3 tools/build_daily.py
원고: devotional.txt, wisdom.txt, quiz.txt. 성경 본문은 언제나 data/bible에서 글자 그대로 가져온다."""
import json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
BOOKS = {x["a"]: i + 1 for i, x in enumerate(json.loads((ROOT / "data/books.json").read_text()))}


def verses(r):
    a, c, s, e = re.fullmatch(r"(\D+?)(\d+):(\d+)(?:-(\d+))?", r).groups()
    v = json.loads((ROOT / f"data/bible/{BOOKS[a]}/{c}.json").read_text())["v"][int(s) - 1:int(e or s)]
    assert v and all(v), r
    return " ".join(v)


def rows(name):
    return [l for l in (ROOT / "tools" / name).read_text().splitlines() if l and l[0] != "#"]


def dump(name, o):
    p = ROOT / "data" / name
    p.write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
    print(name, p.stat().st_size // 1024, "KB")


dev, key = {}, ""
for l in rows("devotional.txt"):
    if l[0] == "@":
        key = l[1:]; dev[key] = []; continue
    r, a, p = l.split("|")
    assert len(re.findall(r"\{[^}]+\}", p)) == 1 and p[-1] == ".", l
    dev[key].append({"r": r, "t": verses(r), "a": a, "p": p})
dump("devotional.json", dev)

wis, key = {"prov": [], "psalm": []}, ""
for l in rows("wisdom.txt"):
    if l[0] == "@":
        key = l[1:]; continue
    wis[key] += [[{"r": r, "t": verses(r)} for r in day.split()] for day in l.split("|")]
wis["psalm"] = [x[0] for x in wis["psalm"]]
dump("wisdom.json", wis)

quiz, bad = [], []
for l in rows("quiz.txt"):
    f = l.split("|")
    lv, cat, q, a, *w = f[:7]; r = f[7]; k = f[8] if len(f) > 8 else a; t = verses(r)
    if k not in t: bad.append(f"근거 없음: {q} / {k} / {t}")
    if len(set([a, *w])) != 4: bad.append("보기 중복: " + q)
    if k == a and any(x in t for x in w): bad.append(f"확인: {q} / {w} / {t}")
    quiz.append({"lv": int(lv), "c": cat, "q": q, "a": a, "w": w, "r": r, "k": k, "t": t})
print("\n".join(bad)); dump("quiz.json", quiz)
print("기도", {k: len(v) for k, v in dev.items()}, "잠언", len(wis["prov"]), "시편", len(wis["psalm"]), "퀴즈", len(quiz), [sum(x["lv"] == i for x in quiz) for i in (1, 2, 3)])
