// 말씀 카드: 기기 안에서 캔버스로 그린다. 어디에도 올리지 않는다.
import { refText, refName } from "./data.js";
import { $, $$, openSheet, icon, toast, esc } from "./ui.js";

const T = {
  paper: ["종이", "#faf7f2", "#eee6d9", "#1e1c18", "#7d6136"], espresso: ["에스프레소", "#2a2621", "#181612", "#f4f1ec", "#c9ab7a"],
  butter: ["버터", "#fbf0dc", "#f0d9b3", "#3a2c17", "#7d5a26"], sage: ["세이지", "#e9eee4", "#c9d5c2", "#26301f", "#4c6142"],
};
const FONT = '"BH Serif","Noto Serif KR","AppleMyungjo",serif';

export function wrap(ctx, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  return line ? [...lines, line] : lines;
}
function draw(cv, text, ref, theme, wall) {
  const W = 1080, H = wall ? 1920 : 1350, [, a, b, ink, acc] = T[theme], x = cv.getContext("2d");
  cv.width = W; cv.height = H;
  const g = x.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W * 0.8, H * 0.12, 0, W * 0.8, H * 0.12, W * 0.8);
  glow.addColorStop(0, theme === "espresso" ? "#c9ab7a30" : "#ffffffaa"); glow.addColorStop(1, "#ffffff00");
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  // 배경화면은 시계와 버튼 자리를 비워 둔다
  const top = wall ? 640 : 190, room = wall ? 860 : 850;
  let fs = 76, lines, lh;
  do { fs -= 2; x.font = `${fs}px ${FONT}`; lines = wrap(x, text, W - 240); lh = fs * 1.72; } while (lines.length * lh > room && fs > 20);
  x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "middle";
  const y = top + (room - lines.length * lh) / 2 + lh / 2;
  lines.forEach((l, i) => x.fillText(l, W / 2, y + i * lh));
  const yr = y + lines.length * lh + 30;
  x.strokeStyle = acc; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 34, yr - 40); x.lineTo(W / 2 + 34, yr - 40); x.stroke();
  x.fillStyle = acc; x.font = `40px ${FONT}`; x.fillText(ref, W / 2, yr + 18);
  x.globalAlpha = 0.75; x.font = `24px ${FONT}`; x.fillText("성경전서 개역한글판 · 대한성서공회", W / 2, H - (wall ? 260 : 80)); x.globalAlpha = 1;
}
export async function openCard(r, { wall = false, dark = false } = {}) {
  const text = await refText(r), ref = refName(r);
  let theme = dark ? "espresso" : "paper";
  const el = openSheet(`<h2>말씀 카드</h2><canvas id="cv" role="img" aria-label="${esc(ref)} 말씀 카드 미리보기"></canvas>
  <div class="seg wide" id="cs"><button data-w="" aria-pressed="${!wall}">나눔 카드</button><button data-w="1" aria-pressed="${wall}">배경화면</button></div>
  <div class="sw" id="ct">${Object.entries(T).map(([k, v]) => `<button data-t="${k}" aria-pressed="${k === theme}" style="background:linear-gradient(140deg,${v[1]},${v[2]});color:${v[3]}">${v[0]}</button>`).join("")}</div>
  <div class="two"><button class="btn" id="cshare">${icon("share")}공유</button><button class="btn soft" id="csave">이미지 저장</button></div>`, { label: "말씀 카드 만들기" });
  const cv = $("#cv", el), paint = () => draw(cv, text, ref, theme, wall);
  paint();
  document.fonts?.load(`40px "BH Serif"`, text + ref).then(paint).catch(() => {});
  const press = (box, b) => $$("button", $(box, el)).forEach((n) => n.setAttribute("aria-pressed", n === b));
  $("#cs", el).onclick = (e) => { const b = e.target.closest("button"); if (b) { wall = !!b.dataset.w; press("#cs", b); paint(); } };
  $("#ct", el).onclick = (e) => { const b = e.target.closest("button"); if (b) { theme = b.dataset.t; press("#ct", b); paint(); } };
  const blob = () => new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), "image/png"));
  const name = `말씀카드_${ref.replace(/[: ]/g, "_")}.png`;
  const down = async () => { const u = URL.createObjectURL(await blob()), a = Object.assign(document.createElement("a"), { href: u, download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast("이미지를 저장했어요"); };
  $("#csave", el).onclick = () => down().catch(() => toast("이미지를 만들지 못했어요"));
  $("#cshare", el).onclick = async () => {
    try {
      const f = new File([await blob()], name, { type: "image/png" });
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else await down();
    } catch (e) { if (e.name !== "AbortError") toast("공유하지 못했어요. 이미지 저장을 눌러 주세요"); }
  };
}
