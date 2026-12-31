// 말씀 길잡이. 화면은 ask(question) 하나만 부른다.
// 나중에 실제 AI를 붙일 때: 같은 모양의 답을 돌려주는 provider를 만들어 setProvider()로 바꿔 끼우면 된다.
//   provider: async (question) => { kind:"answer", topic, sure } | { kind:"crisis" } | { kind:"none", near:[topic] }
// 주의: API 키는 정적 사이트에 넣으면 공개되므로 반드시 별도 서버를 거칠 것.
import { D } from "./data.js";

const CRISIS = /죽고\s*싶|죽고싶|자살|자해|살기\s*싫|살고\s*싶지\s*않|사라지고\s*싶|목숨을\s*끊|끝내고\s*싶|죽어\s*버리|죽는\s*게\s*나|뛰어내리|살아야\s*할\s*이유|살\s*이유가|죽을까|죽을래|없어지고\s*싶/;
const VIOLENCE = /때려요|때린|때렸|맞고\s*(살|있)|폭행|폭력|학대|성폭|협박|스토킹/;

export function match(q, topics = D.topics) {
  const s = q.trim();
  return topics.map((t) => ({ t, s: t.q === s ? 99 : t.kw.reduce((a, k) => a + (s.includes(k) ? k.length : 0), 0) }))
    .filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
}
export async function localProvider(q) {
  if (CRISIS.test(q)) return { kind: "crisis", why: "life" };
  if (VIOLENCE.test(q)) return { kind: "crisis", why: "violence" };
  const m = match(q);
  if (!m.length) return { kind: "none", near: ["tired", "anxiety", "lonely", "thanks"].map((id) => D.topics.find((t) => t.id === id)) };
  return { kind: "answer", topic: m[0].t, also: m.slice(1, 3).map((x) => x.t) };
}
let provider = localProvider;
export const setProvider = (p) => { provider = p; };
export const ask = (q) => provider(q);
