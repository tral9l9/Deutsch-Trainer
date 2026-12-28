import code from "./whisper.worker.js?raw";
import { trackWorker, inference, invalidate } from "./PerformancePanel";
import { modelFiles } from "./modelFiles";
import React, { useEffect, useRef, useState } from "react";
const names = [
  "sherpa-onnx-asr.js",
  "sherpa-onnx-wasm-main-vad-asr.js",
  "sherpa-onnx-wasm-main-vad-asr.wasm",
  "encoder.onnx",
  "decoder.onnx",
  "tokens.txt",
];
const cacheName = "speech-lab-asr-de-v1.12.20";
export function AsrProbe({ recording }: { recording?: Blob }) {
  const [status, S] = useState(""),
    [busy, B] = useState(false);
  const active = useRef<Worker | null>(null),
    abort = useRef<AbortController | null>(null);
  const idle = useRef<number | undefined>(undefined);
  const [warm, setWarm] = useState(false);
  function release() {
    clearTimeout(idle.current);
    active.current?.terminate();
    active.current = null;
    setWarm(false);
  }
  useEffect(
    () => () => {
      abort.current?.abort();
      clearTimeout(idle.current);
      active.current?.terminate();
    },
    [],
  );
  async function run() {
    if (!recording) return;
    clearTimeout(idle.current);
    const started = performance.now(),
      reused = !!active.current;
    B(true);
    const urls: string[] = [];
    const controller = new AbortController();
    abort.current = controller;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const ctx = new AudioContext();
      let a: AudioBuffer;
      try {
        a = await ctx.decodeAudioData(await recording.arrayBuffer());
      } finally {
        await ctx.close();
      }
      if (a.duration > 15) throw Error("Для ASR максимум 15 секунд");
      const off = new OfflineAudioContext(
          1,
          Math.ceil(a.duration * 16000),
          16000,
        ),
        src = off.createBufferSource();
      src.buffer = a;
      src.connect(off.destination);
      src.start();
      const samples = (await off.startRendering()).getChannelData(0);

      controller.signal.throwIfAborted();
      if (!active.current) {
        const get = await modelFiles(
          "asr",
          "speech-lab-asr-de-v1.12.20",
          controller.signal,
        );
        for (const n of names) {
          S("Загрузка / проверка " + n);
          urls.push(URL.createObjectURL(await get(n)));
        }
        get.done();
        if (controller.signal.aborted) throw Error("Cancelled");
        const u = URL.createObjectURL(
          new Blob([code], { type: "text/javascript" }),
        );
        urls.push(u);
        const w = trackWorker("ASR", new Worker(u));
        active.current = w;
      }
      const w = active.current;
      S("Распознавание…");
      const result = await new Promise<Record<string, unknown>>(
        (resolve, reject) => {
          timer = setTimeout(() => reject(Error("ASR timeout")), 180000);
          controller.signal.addEventListener(
            "abort",
            () => reject(Error("Cancelled")),
            { once: true },
          );
          w.onmessage = (e) =>
            e.data.error ? reject(Error(e.data.error)) : resolve(e.data);
          w.onerror = (e) => reject(Error(e.message));
          w.postMessage({ paths: urls.slice(0, 6), samples }, [samples.buffer]);
        },
      );
      controller.signal.throwIfAborted();
      result.totalMs = performance.now() - started;
      result.reused = reused;
      inference("ASR", result);
      w.onmessage = null;
      w.onerror = release;
      setWarm(true);
      idle.current = window.setTimeout(release, 15000);
      S(JSON.stringify(result, null, 2));
    } catch (e) {
      release();
      S(String(e));
    } finally {
      clearTimeout(timer);
      abort.current = null;
      urls.forEach(URL.revokeObjectURL);
      B(false);
    }
  }
  return (
    <section>
      <h3>Whisper Tiny · Deutsch</h3>
      <p>Локальная транскрипция, не оценка произношения.</p>
      <button disabled={busy || !recording} onClick={run}>
        Распознать запись
      </button>
      <button disabled={!busy} onClick={() => abort.current?.abort()}>
        Отмена
      </button>
      <button
        disabled={busy}
        onClick={async () => {
          release();
          await caches.delete(cacheName);
          invalidate();
          S("Кэш удалён");
        }}
      >
        Удалить кэш ASR
      </button>
      {warm && !busy && (
        <button onClick={release}>
          Выгрузить Whisper сейчас · автоматически через 15 с
        </button>
      )}
      <pre style={{ whiteSpace: "pre-wrap" }}>{status}</pre>
    </section>
  );
}
