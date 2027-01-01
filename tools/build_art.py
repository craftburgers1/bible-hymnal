"""말씀 카드 무대의 배경 그림(icons/stage-*.webp)을 그린다.  사용: python3 tools/build_art.py
이 프로젝트에서 좌표로 직접 그린 그림이다. 필요: playwright, pillow"""
import io, math, random, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "icons"
R, N = random.Random(7), random.Random(21)  # N은 나중에 보탠 배경용. 앞 그림이 바뀌지 않게 따로 쓴다


def lancet(x, w, top, bottom):  # 뾰족 아치
    return f"M{x} {bottom}V{top + w * .8:.1f}C{x} {top + w * .42:.1f} {x + w * .22:.1f} {top + w * .14:.1f} {x + w / 2} {top}C{x + w * .78:.1f} {top + w * .14:.1f} {x + w} {top + w * .42:.1f} {x + w} {top + w * .8:.1f}V{bottom}z"


def branch(n, size):  # 올리브 가지: 휘어진 줄기에 잎을 어긋나게
    pts = [(t * 300, -70 * math.sin(t * 2.1) + 12 * math.sin(t * 7)) for t in [i / n for i in range(n + 1)]]
    out = [f'<path d="M{" L".join(f"{x:.1f} {y:.1f}" for x, y in pts)}" fill="none" stroke="#a88650" stroke-width="2" stroke-linecap="round"/>']
    for i in range(1, n + 1):
        (x0, y0), (x, y) = pts[i - 1], pts[i]
        base = math.degrees(math.atan2(y - y0, x - x0))
        for side in (-1, 1):
            a, k = base + side * R.uniform(34, 52), size * R.uniform(.8, 1.1) * (1.15 - .5 * i / n)
            out.append(f'<g transform="translate({x:.1f} {y:.1f}) rotate({a:.1f}) scale({k:.2f})"><path d="M0 0C12 -9 34 -10 52 0C34 8 12 7 0 0z" fill="url(#{"lf" if side < 0 else "lb"})"/><path d="M2 0H48" stroke="#e9cf9d" stroke-width=".7" opacity=".5"/></g>')
        if i % 3 == 1:
            out.append(f'<ellipse cx="{x + 7:.1f}" cy="{y + 13:.1f}" rx="5.5" ry="7.5" fill="url(#ol)"/>')
    return "".join(out)


DEFS = '''<linearGradient id="lf"><stop offset="0" stop-color="#6f5730"/><stop offset="1" stop-color="#c9a86a"/></linearGradient><linearGradient id="lb"><stop offset="0" stop-color="#4b3b22"/><stop offset="1" stop-color="#8d6f40"/></linearGradient>
<radialGradient id="ol" cx=".35" cy=".3"><stop offset="0" stop-color="#d9bd85"/><stop offset="1" stop-color="#4a3920"/></radialGradient>
<filter id="b6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter><filter id="b14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter><filter id="b40" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="40"/></filter>'''


def backdrop():
    W, H, cx, cy = 900, 1948, 450, 210
    beams = ""
    for i in range(15):  # 창에서 부채꼴로 번지는 빛줄기
        a = math.radians(90 + (i - 7) * 8.4 + R.uniform(-2, 2)); w = math.radians(R.uniform(1.2, 3.4)); L = 2100
        beams += f'<path d="M{cx} {cy}L{cx + L * math.cos(a - w):.0f} {cy + L * math.sin(a - w):.0f}L{cx + L * math.cos(a + w):.0f} {cy + L * math.sin(a + w):.0f}z" fill="url(#beam)" opacity="{R.uniform(.28, .75):.2f}"/>'
    dust = "".join(f'<circle cx="{R.uniform(0, W):.0f}" cy="{R.uniform(60, H * .95):.0f}" r="{R.uniform(.8, 2.6):.1f}" fill="#f0dfb8" opacity="{R.uniform(.08, .42):.2f}"/>' for _ in range(90))
    col = "".join(f'<rect x="{x}" y="0" width="{w}" height="{H}" fill="{c}" opacity="{o}"/>' for x, w, c, o in [(0, 26, "#0c0907", .55), (26, 3, "#c9a86a", .2), (34, 10, "#3b2e1e", .5), (46, 2, "#c9a86a", .12), (874, 26, "#0c0907", .55), (871, 3, "#c9a86a", .2), (856, 10, "#3b2e1e", .5), (852, 2, "#c9a86a", .12)])
    arch = f'<g fill="none" stroke="#c9a86a"><path d="{lancet(48, 804, -40, H)}" stroke-width="2.5" opacity=".3"/><path d="{lancet(64, 772, -10, H)}" stroke-width="1.2" opacity=".2"/></g>'
    return W, H, f'''<defs>{DEFS}<radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="{cx}" cy="330" r="1500"><stop offset="0" stop-color="#5a4730"/><stop offset=".28" stop-color="#33281c"/><stop offset=".62" stop-color="#1c1611"/><stop offset="1" stop-color="#110d0a"/></radialGradient>
<radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="{cx}" cy="{cy}" r="1750"><stop offset="0" stop-color="#f0d9a6" stop-opacity=".5"/><stop offset=".45" stop-color="#d3b074" stop-opacity=".22"/><stop offset="1" stop-color="#c9a86a" stop-opacity="0"/></radialGradient>
<radialGradient id="vg" cx=".5" cy=".42" r=".78"><stop offset=".5" stop-color="#0c0907" stop-opacity="0"/><stop offset="1" stop-color="#0c0907" stop-opacity=".78"/></radialGradient></defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>{col}{arch}<g filter="url(#b14)">{beams}</g>{dust}
<ellipse cx="450" cy="1700" rx="420" ry="150" fill="#c9a86a" opacity=".1" filter="url(#b40)"/><rect width="{W}" height="{H}" fill="url(#vg)"/>'''


def olive():  # 아래 두 귀퉁이의 올리브 가지
    return 900, 430, f'''<defs>{DEFS}</defs><g opacity=".6"><g transform="translate(-30 40) rotate(56) scale(1.05)">{branch(9, .95)}</g><g transform="translate(930 40) scale(-1.05 1.05) rotate(56)">{branch(9, .95)}</g></g>'''


ROBE = '''<linearGradient id="robe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2317"/><stop offset="1" stop-color="#0f0b08"/></linearGradient><linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeec8"/><stop offset=".6" stop-color="#d9b26a" stop-opacity=".75"/><stop offset="1" stop-color="#8a6a3a" stop-opacity="0"/></linearGradient>'''
FIG = "M326 620C332 604 352 596 372 590C392 584 404 572 412 552C420 530 420 500 430 468C438 442 450 424 468 412C470 384 474 354 496 338C516 326 538 334 546 352C550 364 547 378 541 392C537 402 530 408 524 412C530 418 535 426 539 436C552 428 566 418 577 406C583 392 590 374 598 358C602 351 609 353 608 361C607 378 604 394 600 408C603 414 603 420 600 426C592 458 578 488 556 510C550 530 551 552 556 574C560 594 568 608 578 620z"
PERSON = f'''<path d="{FIG}" fill="#f5d99c" opacity=".6" filter="url(#b14)"/><path d="{FIG}" fill="url(#robe)"/>
<path d="M372 590C392 584 404 572 412 552C420 530 420 500 430 468C438 442 450 424 468 412C470 384 474 354 496 338C516 326 538 334 546 352C550 364 547 378 541 392M539 436C552 428 566 418 577 406C583 392 590 374 598 358C602 351 609 353 608 361C607 378 604 394 600 408C603 414 603 420 600 426C592 458 578 488 556 510" fill="none" stroke="url(#rim)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<g fill="none" stroke="#c9a86a" stroke-width="1.5" opacity=".34" stroke-linecap="round"><path d="M476 420C456 466 448 520 430 586M500 424C488 486 484 540 470 610M520 440C514 490 520 540 512 612M539 436C534 462 540 488 556 510M577 406C584 412 592 412 600 408M490 352C482 372 480 392 484 410"/></g>'''


def praying():  # 창 앞에 무릎 꿇고 기도하는 뒷모습. 얼굴은 그리지 않는다
    W, H, x, w, top = 900, 620, 330, 240, 24
    L, panes = lancet(x, w, top, 620), ""
    tint = ["#d9b26a", "#b98d4c", "#8a6a3a", "#a3794a", "#6d6a55", "#8f5d3a", "#c9a86a", "#5f6658"]
    for r in range(-1, 24):
        for c in range(-1, 9):  # 마름모 유리와 납선
            px, py = x + c * 34 + (r % 2) * 17, top + r * 28
            panes += f'<path d="M{px} {py}l17 -28l17 28l-17 28z" fill="{R.choice(tint)}" opacity="{R.uniform(.35, .85):.2f}"/>'
    lead = "".join(f'<path d="M{x + c * 34 - 400} -100l480 790M{x + c * 34 + 400} -100l-480 790"/>' for c in range(-6, 16))
    return W, H, f'''<defs>{DEFS}<clipPath id="win"><path d="{L}"/></clipPath><radialGradient id="lit" gradientUnits="userSpaceOnUse" cx="450" cy="230" r="330"><stop offset="0" stop-color="#fff3d2" stop-opacity=".95"/><stop offset=".45" stop-color="#f0d29a" stop-opacity=".5"/><stop offset="1" stop-color="#7a5a30" stop-opacity=".12"/></radialGradient>
{ROBE}</defs>
<ellipse cx="450" cy="300" rx="250" ry="250" fill="#e0b870" opacity=".38" filter="url(#b40)"/>
<path d="{lancet(x - 16, w + 32, top - 20, 620)}" fill="#1a130d" stroke="#c9a86a" stroke-width="2" stroke-opacity=".7"/>
<g clip-path="url(#win)">{panes}<rect x="{x}" y="0" width="{w}" height="620" fill="url(#lit)"/><g stroke="#2a1f14" stroke-width="1.6" opacity=".55">{lead}</g>
<path d="M450 150v470M450 250" stroke="#21180f" stroke-width="7"/><path d="{lancet(x + 4, 112, 170, 640)}{lancet(x + 124, 112, 170, 640)}" fill="none" stroke="#21180f" stroke-width="6"/><circle cx="450" cy="132" r="42" fill="#f5dfae" fill-opacity=".5" stroke="#21180f" stroke-width="6"/><path d="M450 96v72M420 120h60" stroke="#3a2a18" stroke-width="5"/></g>
<path d="{L}" fill="none" stroke="#f0d9a6" stroke-width="1.6" opacity=".55"/>
{PERSON}'''


def night():  # 감람산 밤하늘: 별과 달무리
    W, H = 900, 1948
    stars = "".join(f'<circle cx="{N.uniform(0, W):.0f}" cy="{N.random() ** 1.5 * 1500:.0f}" r="{N.choice([.9, 1.1, 1.3, 1.7, 2.4]):.1f}" fill="{N.choice(["#fff6dd", "#f0dfb8", "#dfe3ea"])}" opacity="{N.uniform(.25, .95):.2f}"/>' for _ in range(330))
    big = "".join(f'<g transform="translate({x} {y})" opacity="{o}"><circle r="9" fill="#f5e3b8" opacity=".25" filter="url(#b6)"/><path d="M0 -{r}L1.400 -1.400L{r} 0L1.400 1.400L0 {r}L-1.400 1.400L-{r} 0L-1.400 -1.400z" fill="#fff3d2"/></g>' for x, y, r, o in [(120, 250, 13, .9), (792, 330, 15, .9), (690, 96, 9, .8), (52, 720, 10, .7), (856, 880, 11, .7), (236, 110, 8, .8)])
    milky = "".join(f'<ellipse cx="{150 + i * 75:.0f}" cy="{1020 - i * 105 + N.uniform(-40, 40):.0f}" rx="{N.uniform(90, 170):.0f}" ry="{N.uniform(40, 90):.0f}" fill="{N.choice(["#8d7a5a", "#5f6a7c", "#a88650"])}" opacity=".16"/>' for i in range(11))
    return W, H, f'''<defs>{DEFS}<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1319"/><stop offset=".45" stop-color="#1a1d22"/><stop offset=".8" stop-color="#2a241c"/><stop offset="1" stop-color="#15110d"/></linearGradient></defs>
<rect width="{W}" height="{H}" fill="url(#sky)"/><g filter="url(#b40)">{milky}</g>{stars}{big}'''


def hill():  # 달빛 받은 능선과 감람나무
    def tree(x, y, k):
        crown = "".join(f'<ellipse cx="{N.gauss(0, 34):.0f}" cy="{N.gauss(-96, 20):.0f}" rx="{N.uniform(16, 30):.0f}" ry="{N.uniform(12, 20):.0f}"/>' for _ in range(26))
        lit = "".join(f'<path d="M{N.gauss(6, 32):.0f} {N.gauss(-108, 16):.0f}q5 -4 11 -2" />' for _ in range(34))
        return f'<g transform="translate({x} {y}) scale({k})"><path d="M-10 4C-4 -22 -16 -44 -26 -72L-18 -76C-10 -56 -2 -48 1 -40C4 -56 12 -66 22 -78L28 -72C16 -52 10 -28 13 4z" fill="#0d0b09"/><g fill="#14130f">{crown}</g><g fill="none" stroke="#c9b07c" stroke-width="2" stroke-linecap="round" opacity=".5">{lit}</g></g>'
    return 900, 430, f'''<defs>{DEFS}<linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2a28"/><stop offset="1" stop-color="#14120f"/></linearGradient><linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1a16"/><stop offset="1" stop-color="#0c0a08"/></linearGradient></defs>
<path d="M0 120C140 60 260 96 420 130C600 168 740 70 900 92V430H0z" fill="url(#h1)"/><path d="M0 120C140 60 260 96 420 130C600 168 740 70 900 92" fill="none" stroke="#c9a86a" stroke-width="1.600" opacity=".4"/>
{tree(70, 168, 1.25)}{tree(836, 150, 1.35)}{tree(196, 176, .7)}
<path d="M0 206C180 150 330 214 480 236C660 262 780 196 900 186V430H0z" fill="url(#h2)"/><path d="M0 206C180 150 330 214 480 236C660 262 780 196 900 186" fill="none" stroke="#c9a86a" stroke-width="1.400" opacity=".28"/>'''


def moonlit():  # 달 앞에서 기도하는 사람
    return 900, 620, f'''<defs>{DEFS}{ROBE}<radialGradient id="moon" cx=".42" cy=".38"><stop offset="0" stop-color="#fff8e4"/><stop offset=".7" stop-color="#f0dcae"/><stop offset="1" stop-color="#d3b27a"/></radialGradient></defs>
<circle cx="450" cy="300" r="250" fill="#d9bd85" opacity=".3" filter="url(#b40)"/><circle cx="450" cy="300" r="176" fill="url(#moon)" opacity=".94"/>
<g fill="#b9965c" opacity=".2" filter="url(#b6)"><ellipse cx="388" cy="230" rx="46" ry="30"/><ellipse cx="520" cy="206" rx="30" ry="20"/><ellipse cx="360" cy="330" rx="30" ry="38"/><ellipse cx="480" cy="276" rx="26" ry="16"/></g>{PERSON}'''


JEWEL = ["#7d2f2b", "#2f4a63", "#b98d3c", "#3f5a42", "#5a3a5e", "#9a6a34", "#d3b074", "#23384c"]


def glass():  # 색유리를 지난 빛이 내려앉은 벽
    W, H, cx, cy = 900, 1948, 450, 210
    beams = ""
    for i in range(17):
        a = math.radians(90 + (i - 8) * 7.6 + N.uniform(-2, 2)); w = math.radians(N.uniform(1.6, 3.6)); L = 2100
        beams += f'<path d="M{cx} {cy}L{cx + L * math.cos(a - w):.0f} {cy + L * math.sin(a - w):.0f}L{cx + L * math.cos(a + w):.0f} {cy + L * math.sin(a + w):.0f}z" fill="{N.choice(["#a8483f", "#46709a", "#d9b26a", "#5f8a63", "#855a8c", "#d9b26a"])}" opacity="{N.uniform(.16, .34):.2f}"/>'
    pool = "".join(f'<ellipse cx="{N.uniform(20, 880):.0f}" cy="{N.uniform(1380, 1900):.0f}" rx="{N.uniform(40, 110):.0f}" ry="{N.uniform(18, 46):.0f}" fill="{N.choice(["#a8483f", "#46709a", "#d9b26a", "#5f8a63"])}" opacity="{N.uniform(.1, .24):.2f}"/>' for _ in range(26))
    return W, H, f'''<defs>{DEFS}<radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="{cx}" cy="330" r="1500"><stop offset="0" stop-color="#4a3c2b"/><stop offset=".3" stop-color="#2b231a"/><stop offset=".65" stop-color="#191410"/><stop offset="1" stop-color="#100c0a"/></radialGradient><linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".85" stop-color="#fff" stop-opacity=".25"/></linearGradient><mask id="m"><rect width="{W}" height="{H}" fill="url(#fd)"/></mask></defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/><g mask="url(#m)"><g filter="url(#b14)">{beams}</g></g><g filter="url(#b14)">{pool}</g>
<g fill="none" stroke="#c9a86a"><path d="{lancet(48, 804, -40, H)}" stroke-width="2.500" opacity=".3"/><path d="{lancet(64, 772, -10, H)}" stroke-width="1.200" opacity=".2"/></g>'''


def rose():  # 장미창 앞에서 기도하는 사람
    cx, cy = 450, 262
    def petal(r0, r1, a0, a1, c, o):
        p = lambda r, a: f"{cx + r * math.cos(a):.1f} {cy + r * math.sin(a):.1f}"
        return f'<path d="M{p(r0, a0)}L{p(r1, a0)}A{r1} {r1} 0 0 1 {p(r1, a1)}L{p(r0, a1)}A{r0} {r0} 0 0 0 {p(r0, a0)}z" fill="{c}" opacity="{o:.2f}"/>'
    g, T = "", 2 * math.pi
    for r0, r1, n, off in ((34, 78, 8, 0), (78, 142, 16, .5), (142, 200, 24, 0)):
        for i in range(n):
            a = T * (i + off) / n
            for h in (0, 1):
                m = (r0 + r1) / 2; g += petal(r0 if not h else m, m if not h else r1, a, a + T / n, N.choice(JEWEL), N.uniform(.72, 1))
    lead = "".join(f'<circle cx="{cx}" cy="{cy}" r="{r}"/>' for r in (34, 78, 142, 200)) + "".join(f'<path d="M{cx + r0 * math.cos(T * (i + off) / n):.1f} {cy + r0 * math.sin(T * (i + off) / n):.1f}L{cx + r1 * math.cos(T * (i + off) / n):.1f} {cy + r1 * math.sin(T * (i + off) / n):.1f}"/>' for r0, r1, n, off in ((34, 78, 8, 0), (78, 142, 16, .5), (142, 200, 24, 0)) for i in range(n))
    foil = "".join(f'<circle cx="{cx + 110 * math.cos(T * i / 8):.1f}" cy="{cy + 110 * math.sin(T * i / 8):.1f}" r="27"/>' for i in range(8))
    return 900, 620, f'''<defs>{DEFS}{ROBE}<radialGradient id="lit" gradientUnits="userSpaceOnUse" cx="{cx}" cy="{cy}" r="205"><stop offset="0" stop-color="#fff3d2" stop-opacity=".85"/><stop offset=".4" stop-color="#f0d29a" stop-opacity=".34"/><stop offset="1" stop-color="#f0d29a" stop-opacity=".06"/></radialGradient></defs>
<circle cx="{cx}" cy="{cy}" r="250" fill="#c99a5c" opacity=".34" filter="url(#b40)"/><circle cx="{cx}" cy="{cy}" r="214" fill="#17110c" stroke="#c9a86a" stroke-width="2"/>{g}<circle cx="{cx}" cy="{cy}" r="34" fill="#f5dfae"/><circle cx="{cx}" cy="{cy}" r="200" fill="url(#lit)"/>
<g fill="none" stroke="#17110c" stroke-width="4">{lead}<g stroke-width="5">{foil}</g></g><path d="M{cx} {cy - 24}v48M{cx - 15} {cy - 9}h30" stroke="#3a2a18" stroke-width="4"/>
<path d="M372 470V620M528 470V620" stroke="#17110c" stroke-width="5" opacity="0"/>{PERSON}'''


def main():
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, (w, h, body), q in (("stage-bg", backdrop(), 74), ("stage-olive", olive(), 74), ("stage-pray", praying(), 80),
                                   ("stage-night-bg", night(), 72), ("stage-night-hill", hill(), 74), ("stage-night-pray", moonlit(), 80), ("stage-glass-bg", glass(), 72), ("stage-glass-pray", rose(), 80)):
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.set_content(f'<style>*{{margin:0}}svg{{display:block}}html,body{{background:transparent}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>')
            im = Image.open(io.BytesIO(pg.screenshot(omit_background=True)))
            if name.endswith("-bg"):  # 밋밋한 띠가 지지 않게 고운 결을 얹는다
                im = im.convert("RGB"); g = Image.effect_noise(im.size, 9).convert("L")
                im = Image.merge("RGB", [Image.composite(c.point(lambda v: min(255, v + 5)), c.point(lambda v: max(0, v - 4)), g) for c in im.split()])
            im.save(OUT / f"{name}.webp", quality=q, method=6); print(name, im.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
        b.close()


if __name__ == "__main__":
    main()
