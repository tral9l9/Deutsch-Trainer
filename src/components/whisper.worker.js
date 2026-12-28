let recognizer;
const fail = (e) => postMessage({ error: String(e) });
function decode(samples, initMs = 0) {
  let stream;
  try {
    stream = recognizer.createStream();
    stream.acceptWaveform(16000, samples);
    const start = performance.now();
    recognizer.decode(stream);
    const { text } = recognizer.getResult(stream);
    const ms = performance.now() - start;
    postMessage({
      text,
      initMs,
      ms,
      rtf: ms / (samples.length / 16),
      wasmBytes: self.Module.HEAPU8?.byteLength ?? (typeof HEAPU8 !== "undefined" ? HEAPU8.byteLength : undefined),
    });
  } catch (e) {
    fail(e);
  } finally {
    stream?.free();
  }
}
self.onmessage = async ({ data: d }) => {
  if (recognizer) return decode(d.samples);
  try {
    self.Module = {
      locateFile: () => d.paths[2],
      onAbort: fail,
      onRuntimeInitialized: async () => {
        try {
          const fs = Module.FS || (typeof FS !== "undefined" ? FS : null);
          if (!fs) throw Error("FS unavailable");
          for (const [i, n] of [
            "encoder.onnx",
            "decoder.onnx",
            "tokens.txt",
          ].entries()) {
            const bytes = new Uint8Array(
              await (await fetch(d.paths[i + 3])).arrayBuffer(),
            );
            fs.writeFile("/de-" + n, bytes, { canOwn: true });
          }
          const t = performance.now();
          recognizer = new OfflineRecognizer(
            {
              modelConfig: {
                tokens: "/de-tokens.txt",
                numThreads: 1,
                provider: "cpu",
                debug: 0,
                whisper: {
                  encoder: "/de-encoder.onnx",
                  decoder: "/de-decoder.onnx",
                  language: "de",
                  task: "transcribe",
                },
              },
            },
            Module,
          );
          if (!recognizer.handle) throw Error("ASR init");
          const initMs = performance.now() - t;
          // ONNX sessions now own their weights. Drop the in-memory file copies.
          for (const n of ["encoder.onnx", "decoder.onnx", "tokens.txt"])
            fs.unlink("/de-" + n);
          decode(d.samples, initMs);
          d.samples = null;
        } catch (e) {
          fail(e);
        }
      },
    };
    // Pinned Sherpa 1.12.20 glue bundles an unused English preloader.
    importScripts(d.paths[0]);
    const glue = await (await fetch(d.paths[1])).text();
    const marker = "var moduleOverrides=Object.assign({},Module);";
    const offset = glue.indexOf(marker);
    if (offset < 0 || !glue.slice(0, offset).includes("whisper-encoder.onnx"))
      throw Error("Unknown ASR runtime");
    const url = URL.createObjectURL(
      new Blob([glue.slice(offset)], { type: "text/javascript" }),
    );
    try {
      importScripts(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (e) {
    fail(e);
  }
};
