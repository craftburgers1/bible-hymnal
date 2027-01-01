// 말씀 카드: 기기 안에서 캔버스로 그린다. 어디에도 올리지 않는다.
import { refText, refName } from "./data.js";
import { artUrl } from "./growth.js";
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
  $("#csave", el).onclick = () => blob().then((b) => saveImage(b, name)).catch(() => toast("이미지를 만들지 못했어요"));
  $("#cshare", el).onclick = async () => {
    try { await shareImage(await blob(), name); } catch (e) { if (e.name !== "AbortError") toast("공유하지 못했어요. 이미지 저장을 눌러 주세요"); }
  };
}
export function saveImage(blob, name) {
  const u = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: u, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
  toast("이미지를 저장했어요");
}
// 파일 공유를 못 하는 브라우저면 저장으로 대신하고 false를 돌려준다
export async function shareImage(blob, name, text) {
  const files = [new File([blob], name, { type: "image/png" })];
  if (!navigator.canShare?.({ files })) { saveImage(blob, name); return false; }
  await navigator.share(text ? { files, text } : { files });
  return true;
}

// 묻기 카드 앞면을 1080×1920 그림으로. 화면의 카드와 같은 무대, 같은 종이.
export async function drawAnswer(text, ref, { art: th, lv }) {
  await document.fonts?.load('40px "BH Serif"', text + ref).catch(() => {});
  const W = 1080, H = 1920, cv = document.createElement("canvas"), x = cv.getContext("2d");
  cv.width = W; cv.height = H;
  const rad = (cx, cy, r, stops) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); stops.forEach(([p, c]) => g.addColorStop(p, c)); x.fillStyle = g; };
  rad(W / 2, 860, 1250, [[0, "#4a3f31"], [0.45, "#26221c"], [1, "#12100d"]]); x.fillRect(0, 0, W, H);
  const cw = 860, ch = 1290, l = (W - cw) / 2, t = 312;
  // 화면과 같은 배경. 그림을 못 불러와도 카드는 만든다
  const art = (n) => { const i = new Image(); i.src = n.startsWith("data:") ? n : artUrl(n); return i.decode().then(() => i, () => null); };
  const mark = lv.i && icon(lv.icon).replace('class="i"', 'xmlns="http://www.w3.org/2000/svg" width="52" height="52" fill="none" stroke="#9a7743" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"');
  const [bg, olive, pray, seal] = await Promise.all([th.bg, th.olive, th.pray, mark && `data:image/svg+xml,${encodeURIComponent(mark)}`].map((n) => n && art(n)));
  if (bg) x.drawImage(bg, 0, 0, W, W * bg.height / bg.width);
  if (olive) x.drawImage(olive, 0, H - W * olive.height / olive.width, W, W * olive.height / olive.width);
  if (pray) x.drawImage(pray, (W - 460) / 2, t + 12 - 460 * pray.height / pray.width, 460, 460 * pray.height / pray.width);
  x.save(); x.shadowColor = "#000000a0"; x.shadowBlur = 90; x.shadowOffsetY = 40;
  const paper = x.createLinearGradient(l, t, l + cw, t + ch); paper.addColorStop(0, "#fbf6ea"); paper.addColorStop(1, "#ecdcbc");
  x.fillStyle = paper; x.beginPath(); x.roundRect(l, t, cw, ch, 56); x.fill(); x.restore();
  x.save(); x.beginPath(); x.roundRect(l, t, cw, ch, 56); x.clip();
  for (let i = 0; i < 9000; i++) { x.fillStyle = i % 2 ? "#7a5d330d" : "#ffffff24"; x.fillRect(l + Math.random() * cw, t + Math.random() * ch, 2, 2); }
  x.restore();
  x.strokeStyle = "#c9ab7a"; x.lineWidth = 3; x.beginPath(); x.roundRect(l + 30, t + 30, cw - 60, ch - 60, 36); x.stroke();
  x.lineWidth = 1.5; x.beginPath(); x.roundRect(l + 42, t + 42, cw - 84, ch - 84, 28); x.stroke();
  if (seal) { // 새싹부터는 아래 테두리 가운데에 레벨 문양을 얹는다
    const y = t + ch - 36; x.fillStyle = "#eddfc1"; x.fillRect(W / 2 - 58, y - 12, 116, 24); x.drawImage(seal, W / 2 - 26, y - 30);
  }
  x.fillStyle = "#b08d55"; x.fillRect(W / 2 - 2, t + 100, 4, 64); x.fillRect(W / 2 - 18, t + 117, 36, 4);
  x.textAlign = "center"; x.textBaseline = "middle";
  const top = t + 210, room = ch - 420;
  let fs = 74, lines, lh;
  do { fs -= 2; x.font = `${fs}px ${FONT}`; lines = wrap(x, text, cw - 190); lh = fs * 1.72; } while (lines.length * lh > room && fs > 24);
  x.fillStyle = "#2b2318";
  lines.forEach((s, i) => x.fillText(s, W / 2, top + (room - lines.length * lh) / 2 + lh / 2 + i * lh));
  x.fillStyle = "#7d6136"; x.font = `40px ${FONT}`; x.fillText(ref, W / 2, t + ch - 130);
  x.fillStyle = "#c9ab7a99"; x.font = `24px ${FONT}`; x.fillText("성경전서 개역한글판 · 대한성서공회", W / 2, H - 190);
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), "image/png"));
}
