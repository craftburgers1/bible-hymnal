"""말씀 알림 카드의 배경 그림(assets/push-*.jpg, 1200×600)을 그린다.  사용: python3 tools/build_push_art.py
이 프로젝트에서 좌표로 직접 그린 그림이다. 글자와 사람은 넣지 않는다. 필요: playwright, pillow"""
import io, math, random
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from build_art import DEFS, branch
OUT = Path(__file__).resolve().parent.parent / "assets"
W, H, R = 1200, 600, random.Random(20270102)
LIMIT = 100_000


def sky(*stops):
    return '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' + "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + "</linearGradient>"


def glow(i, cx, cy, r, c, a):
    return f'<radialGradient id="{i}" gradientUnits="userSpaceOnUse" cx="{cx}" cy="{cy}" r="{r}"><stop offset="0" stop-color="{c}" stop-opacity="{a}"/><stop offset=".4" stop-color="{c}" stop-opacity="{a * .42:.2f}"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>'


def rays(cx, cy, a0, a1, n, o):  # (cx, cy)에서 부채꼴로 번지는 빛줄기. 색은 #ray
    out = ""
    for i in range(n):
        a, w = math.radians(a0 + (a1 - a0) * (i + .5) / n + R.uniform(-2.5, 2.5)), math.radians(R.uniform(1, 3.2))
        out += f'<path d="M{cx} {cy}L{cx + 1400 * math.cos(a - w):.0f} {cy + 1400 * math.sin(a - w):.0f}L{cx + 1400 * math.cos(a + w):.0f} {cy + 1400 * math.sin(a + w):.0f}z" fill="url(#ray)" opacity="{R.uniform(o * .45, o):.2f}"/>'
    return f'<g filter="url(#b14)">{out}</g>'


def clouds(n, y0, y1, cols, o):
    return '<g filter="url(#b14)">' + "".join(f'<ellipse cx="{R.uniform(-60, W + 60):.0f}" cy="{R.uniform(y0, y1):.0f}" rx="{R.uniform(110, 300):.0f}" ry="{R.uniform(6, 20):.0f}" fill="{R.choice(cols)}" opacity="{R.uniform(o * .4, o):.2f}"/>' for _ in range(n)) + "</g>"


def ridge(y, amp, c, seed):  # 완만한 능선
    pts = [(x, y + amp * math.sin(x / 210 + seed) + amp * .5 * math.sin(x / 93 + seed * 2.3)) for x in range(0, W + 1, 20)]
    return f'<path d="M0 {H}L' + "L".join(f"{x} {v:.1f}" for x, v in pts) + f'L{W} {H}z" fill="{c}"/>'


def morning():
    return f'''<defs>{DEFS}{sky((0, "#b9a6cc"), (.32, "#dcb3c4"), (.58, "#f2c3b4"), (.78, "#fbdcb6"), (1, "#fdeccb"))}{glow("sun", 600, 478, 620, "#fff4d6", 1)}{glow("ray", 600, 478, 900, "#fff0c8", .8)}</defs>
<rect width="{W}" height="{H}" fill="url(#sky)"/>{clouds(16, 120, 400, ["#fbe3d6", "#e9bccb", "#f7cdb8"], .55)}<rect width="{W}" height="{H}" fill="url(#sun)"/>{rays(600, 478, 186, 354, 17, .62)}
<circle cx="600" cy="478" r="44" fill="#fffaf0" filter="url(#b6)"/>{ridge(498, 12, "#d9a9a8", 1.2)}<rect x="-90" y="470" width="{W + 180}" height="90" fill="#fbe0c2" opacity=".32" filter="url(#b14)"/>{ridge(532, 14, "#b98a93", 3.1)}{ridge(568, 9, "#8d6a74", 5)}'''


def noon():
    return f'''<defs>{DEFS}{sky((0, "#a9d2cb"), (.4, "#cfe5dc"), (.75, "#f1efdf"), (1, "#faf3e0"))}{glow("sun", 860, 40, 760, "#fffbe8", 1)}{glow("ray", 860, 40, 1000, "#fffbe6", .8)}</defs>
<rect width="{W}" height="{H}" fill="url(#sky)"/>{clouds(18, 170, 430, ["#ffffff", "#f8f5e6", "#e3efe6"], .7)}<rect width="{W}" height="{H}" fill="url(#sun)"/>{rays(860, 40, 40, 160, 13, .55)}
{ridge(500, 12, "#c9dbc9", 2)}<rect x="-90" y="470" width="{W + 180}" height="90" fill="#fdf8e8" opacity=".45" filter="url(#b14)"/>{ridge(546, 11, "#a9c2aa", 4.4)}
<g opacity=".62" transform="translate(-34 96) rotate(8) scale(1.15)">{branch(9, .95)}</g>'''


def evening():
    stars = "".join(f'<circle cx="{R.uniform(0, W):.0f}" cy="{R.random() ** 1.4 * 360:.0f}" r="{R.choice([.9, 1.1, 1.4, 1.9]):.1f}" fill="{R.choice(["#fff6dd", "#f0dfb8", "#e6e0f0"])}" opacity="{R.uniform(.3, .9):.2f}"/>' for _ in range(95))
    return f'''<defs>{DEFS}{sky((0, "#1f1a2c"), (.34, "#3a2a45"), (.6, "#6b4352"), (.78, "#b06f4c"), (.88, "#e0a45e"), (1, "#e9b873"))}{glow("sun", 600, 520, 640, "#f7c987", .8)}</defs>
<rect width="{W}" height="{H}" fill="url(#sky)"/>{stars}{clouds(12, 300, 440, ["#8d5658", "#c98a5c", "#573a4e"], .5)}<rect width="{W}" height="{H}" fill="url(#sun)"/>
{ridge(492, 15, "#5a3b3f", 0.6)}{ridge(530, 15, "#3b2a2b", 2.7)}{ridge(566, 10, "#211a18", 4.9)}'''


def main():
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={"width": W, "height": H})
        for name, body in (("morning", morning()), ("noon", noon()), ("evening", evening())):
            pg.set_content(f'<style>*{{margin:0}}svg{{display:block}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{body}</svg>')
            im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
            for q in range(90, 50, -2):
                buf = io.BytesIO(); im.save(buf, "JPEG", quality=q, optimize=True, progressive=True)
                if buf.tell() <= LIMIT: break
            assert buf.tell() <= LIMIT
            (OUT / f"push-{name}.jpg").write_bytes(buf.getvalue()); print(name, im.size, q, buf.tell() // 1024, "KB")
        b.close()


if __name__ == "__main__":
    main()
