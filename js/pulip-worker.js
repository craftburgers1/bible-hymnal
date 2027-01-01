// 풀잎TTS 합성 워커. 모델과 실행기를 처음 한 번만 내려받아 이 기기에 두고, 글을 24kHz 음성으로 바꾼다.
// 글은 기기 밖으로 나가지 않는다. 출처와 라이선스는 vendor/와 data/LICENSES.md 참고.
import { CACHE, FILES, BASE } from "./pulip.js";
let session, ort, queue = [], busy = false;

const hex = async (b) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("");
async function gunzip(b) { // 서버가 이미 풀어서 주는 곳도 있어 앞 두 바이트로 확인한다
  const h = new Uint8Array(b, 0, 2);
  return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
}
async function download(url, tick) {
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const parts = []; let got = 0;
      for (const rd = r.body.getReader(); ;) {
        const { done, value } = await rd.read();
        if (done) return new Blob(parts).arrayBuffer();
        parts.push(value); tick(got += value.length);
      }
    } catch (e) {
      if (n === 3) throw e;
      await new Promise((ok) => setTimeout(ok, n * 800));
    }
  }
}
async function file(f, cache, before) {
  const url = new URL(f.url, BASE).href, hit = await cache?.match(url);
  if (hit) try { return await gunzip(await hit.arrayBuffer()); } catch { await cache.delete(url); } // 저장본이 상했으면 다시 받는다
  const gz = await download(url, (n) => postMessage({ type: "progress", got: before + Math.min(n, f.size) })), out = await gunzip(gz);
  if (await hex(out) !== f.sha) throw new Error("받은 파일이 원본과 다릅니다");
  await cache?.put(url, new Response(gz)).catch(() => {}); // 저장 공간이 모자라도 이번에는 읽는다
  return out;
}
async function init() {
  const cache = await globalThis.caches?.open(CACHE).catch(() => null), [model, wasm] = FILES;
  const m = await file(model, cache, 0), w = await file(wasm, cache, model.size);
  const small = ["ort/ort.wasm.min.mjs", "ort/ort-wasm-simd-threaded.mjs", "pulip/korean-g2p.js"].map((u) => new URL(u, BASE).href);
  await Promise.all(small.map(async (u) => { if (cache && !(await cache.match(u))) await cache.add(u); })).catch(() => {}); // 인터넷 없이 열 때 sw.js가 꺼내 준다
  ort = await import(small[0]);
  await import(small[2]);
  ort.env.wasm.numThreads = 1; // GitHub Pages에는 여러 스레드에 필요한 헤더가 없다
  ort.env.wasm.wasmPaths = new URL("ort/", BASE).href;
  ort.env.wasm.wasmBinary = w;
  session = await ort.InferenceSession.create(new Uint8Array(m), { executionProviders: ["wasm"] });
  postMessage({ type: "ready" });
}

function trim(x) { // 앞뒤 무음을 걷어내고 끝을 부드럽게 줄인다
  let a = 0, b = x.length - 1;
  while (a < x.length && Math.abs(x[a]) < 0.008) a++;
  if (a >= x.length) return new Float32Array(0);
  while (Math.abs(x[b]) < 0.008) b--;
  const out = x.slice(Math.max(0, a - 600), b + 1320), n = Math.min(192, out.length);
  for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n;
  return out;
}
async function say({ id, text, tone, rate }) {
  const t0 = performance.now(), { ids, stress } = PulipG2P.phonemize(text);
  let pcm = new Float32Array(0);
  if (ids.length > 2) {
    const ints = (a) => new ort.Tensor("int64", BigInt64Array.from(a, BigInt), [1, a.length]), num = (v) => new ort.Tensor("float32", Float32Array.of(v), [1]);
    const { audio } = await session.run({ tokens: ints(ids), stress: ints(stress), voice: new ort.Tensor("int64", BigInt64Array.of(BigInt(tone)), [1]), speed: num(rate), pitch_shift: num(0), pitch_range: num(1) });
    pcm = trim(audio.data);
  }
  postMessage({ type: "pcm", id, pcm, ms: performance.now() - t0 }, [pcm.buffer]);
}
async function pump() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    const job = queue.shift();
    try { await say(job); } catch (e) { postMessage({ type: "fail", id: job.id, message: String(e?.message || e) }); }
    await new Promise((ok) => setTimeout(ok)); // 그사이 온 '그만'을 먼저 듣는다
  }
  busy = false;
}
onmessage = ({ data }) => {
  if (data.type === "init") init().catch((e) => postMessage({ type: "error", message: String(e?.message || e) }));
  else if (data.type === "drop") queue = [];
  else { queue.push(data); pump(); }
};
