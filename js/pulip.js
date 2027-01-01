// 풀잎TTS(PulipTTS v1.0.0, Apache-2.0)를 쓰는 쪽. 처음 들을 때만 음성 파일을 내려받는다.
// 파일을 바꾸면 CACHE 이름도 바꾼다. "bh-"로 시작하면 sw.js가 앱을 갱신할 때 지워 버리므로 쓰지 않는다.
export const CACHE = "pulip-1.0.0", BASE = new URL("../vendor/", import.meta.url).href;
export const FILES = [
  { url: "pulip/pulip-tts-v1.0.0-int8.onnx.gz", size: 6641374, sha: "b3c7a7da0675a85e1a6c1ebdcfd43598cdd7cd336beacd3c941806b3db2389ad" },
  { url: "ort/ort-wasm-simd-threaded.wasm.gz", size: 2961275, sha: "207d02be4591c156b0a98f024f3d58005b5b04c92274d759fb390338c63559ea" },
];
export const TOTAL = FILES.reduce((n, f) => n + f.size, 0), TONES = ["풀잎", "서리", "바람"];
export const supported = () => ["Worker", "WebAssembly", "DecompressionStream", "AudioContext", "BigInt64Array"].every((k) => k in globalThis) && !!globalThis.crypto?.subtle;

let worker, loading, fail, serial = 0;
const jobs = new Map(), made = new Map();
export const timing = []; // 최근 합성 기록(글자 수, 걸린 ms, 소리 길이 초). 성능 확인용

// 파일이 이미 있으면 여는 데만 잠깐 걸린다. onProgress는 내려받을 때만 불린다.
export function load(onProgress) {
  return loading ||= new Promise((ok, no) => {
    fail = (e) => { worker?.terminate(); worker = loading = null; for (const j of jobs.values()) j.no(e); jobs.clear(); made.clear(); no(e); };
    worker = new Worker(new URL("./pulip-worker.js", import.meta.url), { type: "module" });
    worker.onerror = (e) => { e.preventDefault?.(); fail(new Error(e.message || "워커를 열지 못했습니다")); };
    worker.onmessage = ({ data: m }) => {
      if (m.type === "progress") onProgress?.(m.got / TOTAL);
      else if (m.type === "ready") { navigator.storage?.persist?.(); ok(); }
      else if (m.type === "error") fail(new Error(m.message));
      else {
        const j = jobs.get(m.id);
        jobs.delete(m.id);
        if (m.type === "fail") return j?.no(new Error(m.message));
        if (j) { timing.push([j.n, Math.round(m.ms), +(m.pcm.length / 24000).toFixed(2)]); if (timing.length > 50) timing.shift(); j.ok(m.pcm); }
      }
    };
    worker.postMessage({ type: "init" });
  });
}
export function unload(why = "cancel") { fail?.(new Error(why)); fail = null; }

// 같은 글을 두 번 만들지 않는다. 미리 만들어 둔 것은 take로 꺼내며 비운다.
export function make(text, tone, rate) {
  const k = `${tone}|${rate}|${text}`;
  if (!made.has(k)) {
    const p = new Promise((ok, no) => { jobs.set(++serial, { ok, no, n: text.length }); worker.postMessage({ id: serial, text, tone, rate }); });
    p.catch(() => {});
    made.set(k, p);
  }
  return { k, p: made.get(k) };
}
export async function take(text, tone, rate) { const { k, p } = make(text, tone, rate); try { return await p; } finally { if (made.get(k) === p) made.delete(k); } }
export function drop() { worker?.postMessage({ type: "drop" }); for (const j of jobs.values()) j.no(new Error("drop")); jobs.clear(); made.clear(); }

export async function stored() { // 기기에 저장된 크기(바이트). 덜 받았으면 0
  const c = globalThis.caches && (await caches.has(CACHE).catch(() => false)) && await caches.open(CACHE);
  if (!c) return 0;
  const big = await Promise.all(FILES.map((f) => c.match(BASE + f.url)));
  return big.every(Boolean) ? TOTAL : 0;
}
export async function remove() { unload(); await globalThis.caches?.delete(CACHE); }
