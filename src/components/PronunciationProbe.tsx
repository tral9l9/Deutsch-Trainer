import { trackWorker, inference, invalidate } from "./PerformancePanel";
import { modelFiles } from "./modelFiles";

// No remote imports or implicit model downloads.
import React, { useEffect, useRef, useState } from "react";
export function PronunciationProbe({ recording }: { recording?: Blob }) {
  const [files, F] = useState<File[]>([]),
    [audio, A] = useState<File>(),
    [target, T] = useState<File>(),
    [result, R] = useState(""),
    [busy, B] = useState(false);
  const alive = useRef(true);
  const abort = useRef<AbortController | null>(null);
  const worker = useRef<Worker | null>(null);
  const [loading, L] = useState(false);
  async function load() {
    cleanup();
    const ctl = new AbortController();
    abort.current = ctl;
    L(true);
    R("Загрузка проверенных файлов");
    try {
      const get = await modelFiles(
        "pronunciada",
        "speech-lab-pronunciada-1.6.0",
        ctl.signal,
      );
      const list: File[] = [];
      for (const n of [
        "index.mjs",
        "pronunciada-module.mjs",
        "pronunciada-module.wasm",
        "model.onnx",
        "pronunciada-de.bin",
        "target.json",
      ]) {
        R("Загрузка / проверка " + n);
        list.push(await get(n));
      }
      get.done();
      F(list.filter((f) => f.name !== "target.json"));
      T(list.find((f) => f.name === "target.json"));
      R("Готово. Произнесите: Kannst du mir kurz helfen?");
    } catch (e) {
      R(String(e));
    } finally {
      L(false);
    }
  }
  const urls = useRef<string[]>([]);
  const timer = useRef<number | undefined>(undefined),
    started = useRef(0);
  function cleanup() {
    clearTimeout(timer.current);
    worker.current?.terminate();
    worker.current = null;
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    urls.current = [];
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      abort.current?.abort();
      cleanup();
    };
  }, []);
  async function run() {
    started.current = performance.now();
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      cleanup();
      B(false);
      R("Тайм-аут оценки");
    }, 120000);
    B(true);
    R("Подготовка локальных файлов");
    try {
      const get = (name: string) => {
        const f = files.find((x) => x.name === name);
        if (!f) throw Error("Нет файла " + name);
        return f;
      };
      const expected = JSON.parse(await target!.text());
      const context = new AudioContext();
      let decoded: AudioBuffer;
      try {
        decoded = await context.decodeAudioData(
          await (audio || recording)!.arrayBuffer(),
        );
      } finally {
        await context.close();
      }
      if (decoded.duration > 15)
        throw Error("Для первого теста используйте запись до 15 секунд");
      const offline = new OfflineAudioContext(
        1,
        Math.ceil(decoded.duration * 16000),
        16000,
      );
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start();
      const samples = (await offline.startRendering()).getChannelData(0);
      if (!alive.current) return;
      if (worker.current) {
        worker.current.postMessage({ samples, expected }, [samples.buffer]);
        return;
      }
      const module = await get("index.mjs").text();
      if (!alive.current) return;
      const runtime = URL.createObjectURL(get("pronunciada-module.mjs"));
      urls.current.push(runtime);
      const wasm = URL.createObjectURL(get("pronunciada-module.wasm"));
      urls.current.push(wasm);
      const entry = URL.createObjectURL(
        new Blob(
          [
            module.replace(
              /(['"])\.\/pronunciada-module\.mjs\1/g,
              JSON.stringify(runtime),
            ),
          ],
          { type: "text/javascript" },
        ),
      );
      urls.current.push(entry);
      const model = await get("model.onnx").arrayBuffer(),
        bundle = await get("pronunciada-de.bin").arrayBuffer();
      if (!alive.current) {
        cleanup();
        return;
      }
      const script = URL.createObjectURL(
        new Blob(
          [
            `let scorer;self.onmessage=async({data:d})=>{try{let initMs=0;const reused=!!scorer;if(!scorer){const wasm=d.wasm;const api=await import(d.entry);const t=performance.now();scorer=await api.createScorer({lang:'de',model:d.model,bundle:d.bundle,locateFile:()=>wasm});initMs=performance.now()-t;}const a=performance.now();const result=scorer.score(d.samples,d.expected);const scoreMs=performance.now()-a;self.postMessage({reused,initMs,scoreMs,rtf:scoreMs/(d.samples.length/16),result})}catch(e){self.postMessage({error:String(e)})}}`,
          ],
          { type: "text/javascript" },
        ),
      );
      urls.current.push(script);
      if (!alive.current) {
        cleanup();
        return;
      }
      const w = trackWorker(
        "Pronunciada",
        new Worker(script, { type: "module" }),
      );
      worker.current = w;
      w.onmessage = (e) => {
        clearTimeout(timer.current);
        e.data.totalMs = performance.now() - started.current;
        inference("Pronunciada", e.data);
        R(JSON.stringify(e.data, null, 2));
        if (e.data.error) cleanup();
        else timer.current = window.setTimeout(cleanup, 15000);
        B(false);
      };
      w.onerror = (e) => {
        R(e.message || "Ошибка Worker");
        cleanup();
        B(false);
      };
      w.postMessage({ entry, wasm, model, bundle, samples, expected }, [
        model,
        bundle,
        samples.buffer,
      ]);
    } catch (e) {
      R(String(e));
      cleanup();
      B(false);
    }
  }
  return (
    <section>
      <h3>Pronunciada · локальный эксперимент</h3>
      <p>Запишите фразу «Kannst du mir kurz helfen?» и загрузите модель.</p>
      <button disabled={busy || loading} onClick={load}>
        Загрузить Pronunciada и тестовую фразу
      </button>
      <button
        disabled={busy || loading}
        onClick={async () => {
          cleanup();
          await caches.delete("speech-lab-pronunciada-1.6.0");
          invalidate();
          F([]);
          T(undefined);
          R("Кэш удалён");
        }}
      >
        Удалить кэш
      </button>
      <p>
        {recording
          ? "Доступна запись из Speech Lab (или выберите другой файл)."
          : "Сделайте запись выше или выберите файл."}
      </p>
      <label>
        Запись
        <input
          type="file"
          accept="audio/*"
          disabled={busy}
          onChange={(e) => A(e.target.files?.[0])}
        />
      </label>
      <button
        disabled={
          busy ||
          loading ||
          (!audio && !recording) ||
          !target ||
          files.length < 5
        }
        onClick={run}
      >
        Запустить локальную оценку
      </button>
      <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {result}
      </pre>
    </section>
  );
}
