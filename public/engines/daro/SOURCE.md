# Daro WebAssembly build

`daro_bg.wasm` is the Daro chess engine, the project's own code, compiled from `rust/daro-wasm` and `rust/daro-core` in this repository (same licence as the rest of the app). It also contains compiled code of the Rust crates `wasm-bindgen`, `serde` and `serde_json` (MIT or Apache-2.0) and the Rust standard library (MIT or Apache-2.0).

Built by `npm run wasm` with the versions pinned in `rust/README.md`; `src/lib/engines/daro/wasm/build.ts` records its sha256. Rebuild instructions are in `rust/README.md`.
