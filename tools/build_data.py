"""정적 데이터 생성기.
사용: python3 -I tools/build_data.py <bible.sqlite> <cross_references.txt>
  - bible.sqlite: github.com/crizin/bible-db 릴리스 (source='krv' = 개역한글판 1961)
  - cross_references.txt: OpenBible.info 관주 (CC BY 4.0)
본문은 한 글자도 바꾸지 않는다. 수집처가 덧붙인 "(N절에 포함되어 있음)" 안내만 데이터(m)로 분리한다.
"""
import json, re, sqlite3, sys, collections, hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA, TOOLS = ROOT / "data", ROOT / "tools"
ABBR = "창 출 레 민 신 수 삿 룻 삼상 삼하 왕상 왕하 대상 대하 스 느 에 욥 시 잠 전 아 사 렘 애 겔 단 호 욜 암 옵 욘 미 나 합 습 학 슥 말 마 막 눅 요 행 롬 고전 고후 갈 엡 빌 골 살전 살후 딤전 딤후 딛 몬 히 약 벧전 벧후 요일 요이 요삼 유 계".split()
OSIS = "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split()


def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def ref(s):
    """'빌4:6-7' -> (book, chapter, from, to)"""
    m = re.fullmatch(r"([가-힣]+)(\d+):(\d+)(?:-(\d+))?", s.strip())
    assert m and m[1] in ABBR, f"성구 오류: {s}"
    a = int(m[3])
    return ABBR.index(m[1]) + 1, int(m[2]), a, int(m[4] or a)


def main(db, xref_path):
    con = sqlite3.connect(db)
    names = [r[0] for r in con.execute("select name_kr from books order by book")]
    text, canon, merged = collections.defaultdict(list), {}, collections.defaultdict(dict)
    for b, c, v, cc, cv, t in con.execute(
            "select book,chapter,verse,canon_chapter,canon_verse,text from verses where source='krv' order by book,chapter,verse"):
        assert len(text[b, c]) == v - 1, (b, c, v)
        m = re.fullmatch(r"\((\d+)절에 포함되어 있음\)", t)
        if m:
            merged[b, c][v] = int(m[1])
            t = ""
        text[b, c].append(t)
        canon[b, cc, cv] = (c, v)
    assert len(text) == 1189 and sum(map(len, text.values())) == 31101

    counts = [[len(text[b, c]) for c in range(1, 151) if (b, c) in text] for b in range(1, 67)]
    dump(DATA / "books.json", [{"n": n, "a": a, "v": v} for n, a, v in zip(names, ABBR, counts)])
    for (b, c), v in text.items():
        o = {"b": b, "c": c, "v": v}
        if merged[b, c]:
            o["m"] = merged[b, c]
        dump(DATA / f"bible/{b}/{c}.json", o)
    for b in range(1, 67):
        dump(DATA / f"search/{b}.json", [text[b, c + 1] for c in range(len(counts[b - 1]))])

    def fix(b, c, v):
        """KJV 좌표 -> 개역한글 좌표 (합쳐진 절은 본문이 있는 절로)"""
        c, v = canon.get((b, c, v), (c, v))
        v = merged.get((b, c), {}).get(v, v)
        return (c, v) if (b, c) in text and v <= len(text[b, c]) and text[b, c][v - 1] not in ("", "(없음)") else None

    # 관주: 절마다 추천 수가 높은 6개
    xr = collections.defaultdict(lambda: collections.defaultdict(list))
    rx = re.compile(r"(\w+)\.(\d+)\.(\d+)")
    for line in open(xref_path, encoding="utf-8"):
        p = line.rstrip("\n").split("\t")
        if len(p) < 3 or p[0].startswith("From") or int(p[2]) < 3:
            continue
        f, t = rx.match(p[0]), rx.findall(p[1])
        fb = OSIS.index(f[1]) + 1
        a = fix(fb, int(f[2]), int(f[3]))
        tb = OSIS.index(t[0][0]) + 1
        z = fix(tb, int(t[0][1]), int(t[0][2]))
        if not a or not z:
            continue
        end = ""
        if len(t) > 1 and t[1][:2] == t[0][:2]:
            e = fix(tb, int(t[1][1]), int(t[1][2]))
            if e and e[0] == z[0] and e[1] > z[1]:
                end = f"-{e[1]}"
        xr[fb, a[0]][a[1]].append((int(p[2]), f"{ABBR[tb-1]}{z[0]}:{z[1]}{end}"))
    for (b, c), vs in xr.items():
        out = {}
        for v, l in vs.items():
            seen = []
            for _, r in sorted(l, key=lambda x: -x[0]):
                if r not in seen:
                    seen.append(r)
            out[v] = seen[:6]
        dump(DATA / f"xref/{b}/{c}.json", out)

    # 큐레이션 구절 본문은 손으로 옮겨 적지 않고 원문에서 뽑는다
    curated = {}

    def cite(s):
        b, c, x, y = ref(s)
        x = merged[b, c].get(x, x)
        body = " ".join(filter(None, text[b, c][x - 1:y]))
        assert body and y <= len(text[b, c]), s
        curated[s] = body
        return s

    # 찬송
    hymns = []
    for block in re.split(r"^=", (TOOLS / "hymns.txt").read_text(encoding="utf-8"), flags=re.M)[1:]:
        head, body = block.split("\n", 1)
        no, title, new, modern, author, life, themes, refs = head.split("|")
        verses, refrain = [], None
        for st in re.split(r"\n\s*\n", body.strip()):
            if "후렴:" in st:
                st, refrain = [x.strip() for x in st.split("후렴:")]
            verses.append(st.strip().split("\n"))
        h = {"id": int(no), "t": title, "n": int(new), "m": modern, "by": author, "life": life,
             "th": themes.split(","), "r": [cite(r) for r in refs.split(",")], "v": verses}
        if refrain:
            h["c"] = refrain.split("\n")
        hymns.append(h)
    ids = {h["id"] for h in hymns}
    assert len(ids) == len(hymns)
    dump(DATA / "hymns.json", hymns)

    topics = json.loads((TOOLS / "topics.json").read_text(encoding="utf-8"))
    for t in topics:
        assert len(t["d"]) == 7 and set(t["h"]) <= ids, t["id"]
        [cite(r) for r in t["d"]]
    dump(DATA / "topics.json", topics)
    daily = [cite(r) for r in (TOOLS / "daily.txt").read_text(encoding="utf-8").split()]
    dump(DATA / "curated.json", {"daily": daily, "text": curated})
    dump(DATA / "glossary.json", json.loads((TOOLS / "glossary.json").read_text(encoding="utf-8")))

    digest = hashlib.sha256("\n".join(f"{b}.{c}." + "|".join(v) for (b, c), v in sorted(text.items())).encode()).hexdigest()
    dump(DATA / "manifest.json", {"chapters": len(text), "verses": 31101, "sha256": digest, "hymns": len(hymns)})
    print("chapters", len(text), "hymns", len(hymns), "topics", len(topics), "curated", len(curated), digest[:12])


if __name__ == "__main__":
    main(*sys.argv[1:3])
