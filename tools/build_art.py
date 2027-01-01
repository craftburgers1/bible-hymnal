"""말씀 카드 무대의 배경 그림(icons/stage-*.webp)을 그린다.  사용: python3 tools/build_art.py
이 프로젝트에서 좌표로 직접 그린 그림이다. 필요: playwright, pillow"""
import io, math, random, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "icons"
R = random.Random(7)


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


def praying():  # 창 앞에 무릎 꿇고 기도하는 뒷모습. 얼굴은 그리지 않는다
    W, H, x, w, top = 900, 620, 330, 240, 24
    L, panes = lancet(x, w, top, 620), ""
    tint = ["#d9b26a", "#b98d4c", "#8a6a3a", "#a3794a", "#6d6a55", "#8f5d3a", "#c9a86a", "#5f6658"]
    for r in range(-1, 24):
        for c in range(-1, 9):  # 마름모 유리와 납선
            px, py = x + c * 34 + (r % 2) * 17, top + r * 28
            panes += f'<path d="M{px} {py}l17 -28l17 28l-17 28z" fill="{R.choice(tint)}" opacity="{R.uniform(.35, .85):.2f}"/>'
    lead = "".join(f'<path d="M{x + c * 34 - 400} -100l480 790M{x + c * 34 + 400} -100l-480 790"/>' for c in range(-6, 16))
    fig = "M326 620C332 604 352 596 372 590C392 584 404 572 412 552C420 530 420 500 430 468C438 442 450 424 468 412C470 384 474 354 496 338C516 326 538 334 546 352C550 364 547 378 541 392C537 402 530 408 524 412C530 418 535 426 539 436C552 428 566 418 577 406C583 392 590 374 598 358C602 351 609 353 608 361C607 378 604 394 600 408C603 414 603 420 600 426C592 458 578 488 556 510C550 530 551 552 556 574C560 594 568 608 578 620z"
    return W, H, f'''<defs>{DEFS}<clipPath id="win"><path d="{L}"/></clipPath><radialGradient id="lit" gradientUnits="userSpaceOnUse" cx="450" cy="230" r="330"><stop offset="0" stop-color="#fff3d2" stop-opacity=".95"/><stop offset=".45" stop-color="#f0d29a" stop-opacity=".5"/><stop offset="1" stop-color="#7a5a30" stop-opacity=".12"/></radialGradient>
<linearGradient id="robe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2317"/><stop offset="1" stop-color="#0f0b08"/></linearGradient><linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeec8"/><stop offset=".6" stop-color="#d9b26a" stop-opacity=".75"/><stop offset="1" stop-color="#8a6a3a" stop-opacity="0"/></linearGradient>
</defs>
<ellipse cx="450" cy="300" rx="250" ry="250" fill="#e0b870" opacity=".38" filter="url(#b40)"/>
<path d="{lancet(x - 16, w + 32, top - 20, 620)}" fill="#1a130d" stroke="#c9a86a" stroke-width="2" stroke-opacity=".7"/>
<g clip-path="url(#win)">{panes}<rect x="{x}" y="0" width="{w}" height="620" fill="url(#lit)"/><g stroke="#2a1f14" stroke-width="1.6" opacity=".55">{lead}</g>
<path d="M450 150v470M450 250" stroke="#21180f" stroke-width="7"/><path d="{lancet(x + 4, 112, 170, 640)}{lancet(x + 124, 112, 170, 640)}" fill="none" stroke="#21180f" stroke-width="6"/><circle cx="450" cy="132" r="42" fill="#f5dfae" fill-opacity=".5" stroke="#21180f" stroke-width="6"/><path d="M450 96v72M420 120h60" stroke="#3a2a18" stroke-width="5"/></g>
<path d="{L}" fill="none" stroke="#f0d9a6" stroke-width="1.6" opacity=".55"/>
<path d="{fig}" fill="#f5d99c" opacity=".6" filter="url(#b14)"/><path d="{fig}" fill="url(#robe)"/>
<path d="M372 590C392 584 404 572 412 552C420 530 420 500 430 468C438 442 450 424 468 412C470 384 474 354 496 338C516 326 538 334 546 352C550 364 547 378 541 392M539 436C552 428 566 418 577 406C583 392 590 374 598 358C602 351 609 353 608 361C607 378 604 394 600 408C603 414 603 420 600 426C592 458 578 488 556 510" fill="none" stroke="url(#rim)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<g fill="none" stroke="#c9a86a" stroke-width="1.5" opacity=".34" stroke-linecap="round"><path d="M476 420C456 466 448 520 430 586M500 424C488 486 484 540 470 610M520 440C514 490 520 540 512 612M539 436C534 462 540 488 556 510M577 406C584 412 592 412 600 408M490 352C482 372 480 392 484 410"/></g>'''


def main():
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, (w, h, body), q in (("stage-bg", backdrop(), 74), ("stage-olive", olive(), 74), ("stage-pray", praying(), 80)):
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.set_content(f'<style>*{{margin:0}}svg{{display:block}}html,body{{background:transparent}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>')
            im = Image.open(io.BytesIO(pg.screenshot(omit_background=True)))
            if name == "stage-bg":  # 밋밋한 띠가 지지 않게 고운 결을 얹는다
                im = im.convert("RGB"); g = Image.effect_noise(im.size, 9).convert("L")
                im = Image.merge("RGB", [Image.composite(c.point(lambda v: min(255, v + 5)), c.point(lambda v: max(0, v - 4)), g) for c in im.split()])
            im.save(OUT / f"{name}.webp", quality=q, method=6); print(name, im.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
        b.close()


if __name__ == "__main__":
    main()
