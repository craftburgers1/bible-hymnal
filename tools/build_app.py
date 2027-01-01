"""글꼴 부분집합, 아이콘, 서비스워커 생성.  사용: python3 tools/build_app.py <NotoSerifKR .otf/.ttc> [글꼴번호]
필요: fonttools, brotli, playwright(아이콘 PNG)"""
import hashlib, json, re, shutil, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent

ICON = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{bg}<g transform="translate(256 262) scale({s}) translate(-256 -262)"><path d="M256 182c-38-26-86-34-140-29v196c54-5 102 3 140 29z" fill="#f4f1ec"/><path d="M256 182c38-26 86-34 140-29v196c-54-5-102 3-140 29z" fill="#e6d3b1"/><path d="M302 306V214l54-12v88" fill="none" stroke="#6b5230" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="288" cy="307" r="15" fill="#6b5230"/><circle cx="342" cy="291" r="15" fill="#6b5230"/><path d="M152 212c25 0 46 4 66 12M152 250c25 0 46 4 66 12M152 288c25 0 46 4 66 12" fill="none" stroke="#b89a6a" stroke-width="9" stroke-linecap="round"/></g></svg>'''
BG = '<rect width="512" height="512" rx="{r}" fill="#2a2621"/>'


def font(src, num):
    chars = set(map(chr, range(0x20, 0x7F))) | set("ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ")
    for p in [*ROOT.glob("data/search/*.json"), *ROOT.glob("data/*.json"), *ROOT.glob("js/*.js"), ROOT / "index.html"]:
        chars |= set(p.read_text(encoding="utf-8"))
    chars = "".join(sorted(c for c in chars if c >= " "))
    tmp = ROOT / "fonts/.chars"; tmp.write_text(chars, encoding="utf-8")
    subprocess.run(["pyftsubset", src, f"--font-number={num}", f"--text-file={tmp}", "--flavor=woff2", f"--output-file={ROOT/'fonts/bh-serif.woff2'}", "--layout-features=kern,liga", "--no-hinting", "--desubroutinize", "--name-IDs=0,1,2,13,14"], check=True)
    tmp.unlink(); print("글자", len(chars), (ROOT / "fonts/bh-serif.woff2").stat().st_size // 1024, "KB")


def icons():
    from playwright.sync_api import sync_playwright
    (ROOT / "icons/icon.svg").write_text(ICON.format(bg=BG.format(r=116), s=1))
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        for name, size, r, s in [("icon-192", 192, 116, 1), ("icon-512", 512, 116, 1), ("maskable-512", 512, 0, .78), ("apple-touch-icon", 180, 0, .92)]:
            pg.set_viewport_size({"width": size, "height": size})
            pg.set_content(f"<style>*{{margin:0}}svg{{display:block;width:{size}px}}</style>" + ICON.format(bg=BG.format(r=r), s=s))
            pg.screenshot(path=ROOT / f"icons/{name}.png", omit_background=True)
        pg.set_viewport_size({"width": 1200, "height": 630})
        pg.set_content("<style>*{margin:0}body{height:630px;background:linear-gradient(140deg,#faf7f2,#f1dcb9);display:flex;align-items:center;gap:64px;padding-left:110px;font-family:'Noto Serif CJK KR';color:#1e1c18}svg{width:250px}h1{font-size:68px;font-weight:500;line-height:1.35}p{font-size:30px;color:#7a5d33;margin-top:22px}</style>" + ICON.format(bg=BG.format(r=116), s=1) + "<div><h1>마음을 말하면,<br>말씀이 옵니다</h1><p>성경곁에 · 광고 없는 무료 성경 앱</p></div>")
        pg.screenshot(path=ROOT / "icons/og.png"); b.close()


def sw():
    files = ["index.html", "manifest.webmanifest", "terms.html", "css/page.css", "css/app.css", *sorted(str(p.relative_to(ROOT)) for p in ROOT.glob("js/*.js")), "fonts/bh-serif.woff2", "icons/icon.svg", "icons/icon-192.png", "assets/prayer_chime.ogg", *sorted(str(p.relative_to(ROOT)) for p in ROOT.glob("assets/push-*.jpg")), *sorted(str(p.relative_to(ROOT)) for p in ROOT.glob("icons/stage-*.webp")), *[f"data/{n}.json" for n in ("books", "hymns", "topics", "curated", "glossary", "devotional", "wisdom", "quiz", "testimonies")]]
    v = hashlib.sha256(b"".join((ROOT / f).read_bytes() for f in [*files, "tools/sw.template.js"])).hexdigest()[:10]
    shell = ["./", *files[1:]]
    (ROOT / "sw.js").write_text((ROOT / "tools/sw.template.js").read_text(encoding="utf-8").replace("__VERSION__", v).replace("__SHELL__", json.dumps(shell)), encoding="utf-8")
    print("sw", v)


def csp():
    """로그인을 켰을 때만 확인에 필요한 주소를 index.html의 CSP에 연다. 꺼져 있으면 외부 연결을 하나도 허락하지 않는다."""
    conf = (ROOT / "js/firebase-config.js").read_text(encoding="utf-8")
    val = lambda k: (re.search(rf'{k}\s*[:=]\s*"([^"]*)"', conf) or ["", ""])[1]
    on = re.search(r"AUTH_ENABLED\s*=\s*true", conf) and val("projectId")
    add = f" connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://{val('FUNCTIONS_REGION')}-{val('projectId')}.cloudfunctions.net https://firestore.googleapis.com;" if on else ""
    p = ROOT / "index.html"; html = p.read_text(encoding="utf-8")
    new = re.sub(r"(script-src 'self' 'wasm-unsafe-eval';)(?: connect-src [^;]*;)?", lambda m: m[1] + add, html)
    assert "script-src 'self' 'wasm-unsafe-eval';" in new
    if new != html: p.write_text(new, encoding="utf-8")
    print("로그인", "켜짐" if on else "꺼짐")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        font(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "0"); icons()
    shutil.copyfile(ROOT / "data/devotional.json", ROOT / "functions/devotional.json")  # 알림 서버가 같은 말씀을 보내도록
    books = json.loads((ROOT / "data/books.json").read_text(encoding="utf-8"))
    (ROOT / "functions/books.json").write_text(json.dumps({b["a"]: b["n"] for b in books}, ensure_ascii=False), encoding="utf-8")
    res = ROOT / "android-native/app/src/main/res"  # 안드로이드 앱이 같은 기도문·종소리·그림을 쓰도록
    for a, b in [("data/devotional.json", "raw/devotional.json"), ("assets/prayer_chime.ogg", "raw/prayer_chime.ogg"), *[(f"assets/push-{n}.jpg", f"drawable-nodpi/prayer_bg_{n}.jpg") for n in ("morning", "noon", "evening")]]:
        shutil.copyfile(ROOT / a, res / b)
    csp()
    sw()
