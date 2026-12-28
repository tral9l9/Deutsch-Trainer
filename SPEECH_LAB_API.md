# Speech Lab — upstream API checkpoint

Pronunciada upstream cpp/npm/package.json declares 1.6.0 (npm publication not yet verified).
API: createScorer({lang:'de',model?,bundle?,locateFile?}); scorer.score(mono16kFloat32,target); scorer.free(); to16k(audioBuffer).
Target JSON must be generated with matching Python pronunciada.core.phones_for(text,'de'). WASM does not phonemize arbitrary text. No server dependency accepted; precompute existing prompts, investigate local G2P later.
Upstream estimates: WASM 13 MB, model 52 MB, language bundle 4–18 MB; exact German bytes and hashes pending. Cache Storage default. Upstream Node memory 270 MB/11s, 460 MB/30s, 890 MB/60s; not device measurements. Use short utterances, single scorer and worker. Live scoring and recording quality checks absent in WASM.
Sources:
- https://github.com/moglearn/pronunciada/tree/main/cpp/npm
- https://github.com/moglearn/pronunciada/blob/main/NOTICE
- https://k2-fsa.github.io/sherpa/onnx/tts/wasm/hf-spaces.html
- https://huggingface.co/spaces/k2-fsa/web-assembly-tts-sherpa-onnx-de

Sherpa German WASM demo confirmed by upstream docs; exact release, model, runtime, license and SHA256 still pending.
No inference performed. Do not mark model integration complete.
