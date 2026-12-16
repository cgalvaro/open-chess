//! Seeded random numbers, a port of `src/lib/engines/daro/rng.ts`.
//!
//! mulberry32 with the same arithmetic as the TS code (every step is a 32-bit
//! wrapping operation there too), so a seed gives the same stream of `u32`
//! values and the same `f64` in [0, 1). `gaussian` uses `log` and `cos` in
//! the fdlibm form V8 uses (`fdlibm.rs`), so its samples equal V8's too.

use crate::fdlibm;

/// mulberry32, as `createRng(seed)` in rng.ts.
#[derive(Clone, Debug)]
pub struct Rng {
    state: u32,
}

impl Rng {
    pub const fn new(seed: u32) -> Rng {
        Rng { state: seed }
    }

    /// The next raw 32-bit output (what rng.ts divides by 2^32).
    #[inline]
    pub const fn next_u32(&mut self) -> u32 {
        let (state, out) = mulberry32_step(self.state);
        self.state = state;
        out
    }

    /// The next number in [0, 1), equal to the TS `rng()`.
    #[inline]
    pub fn next_f64(&mut self) -> f64 {
        f64::from(self.next_u32()) / 4_294_967_296.0
    }
}

/// One mulberry32 step: (new state, output). `const` so the Zobrist keys are
/// computed at compile time.
#[inline]
pub const fn mulberry32_step(state: u32) -> (u32, u32) {
    let a = state.wrapping_add(0x6d2b_79f5);
    let mut t = (a ^ (a >> 15)).wrapping_mul(1 | a);
    t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
    (a, t ^ (t >> 14))
}

/// Standard normal sample (Box-Muller), as `gaussian(rng)` in rng.ts.
pub fn gaussian(rng: &mut Rng) -> f64 {
    let mut u = 0.0;
    while u == 0.0 {
        u = rng.next_f64();
    }
    let v = rng.next_f64();
    box_muller(u, v)
}

/// The Box-Muller transform of `gaussian` for two draws `u` (not 0) and `v`,
/// with the operations of rng.ts in the same order:
/// `Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)`. `log` and
/// `cos` are V8's (fdlibm, see `fdlibm.rs`); `sqrt` is correctly rounded on
/// every platform. So the sample is bit for bit the one of V8.
#[inline]
pub fn box_muller(u: f64, v: f64) -> f64 {
    (-2.0 * fdlibm::log(u)).sqrt() * fdlibm::cos(2.0 * std::f64::consts::PI * v)
}

/// FNV-1a over the UTF-16 code units of `text` (JS `charCodeAt`), as
/// `hashString(text, seed)` in rng.ts. The TS default seed is
/// [`FNV_OFFSET`].
pub fn hash_string(text: &str, seed: u32) -> u32 {
    let mut h = seed;
    for unit in text.encode_utf16() {
        h ^= u32::from(unit);
        h = h.wrapping_mul(0x0100_0193);
    }
    h
}

/// The default seed of `hashString`.
pub const FNV_OFFSET: u32 = 0x811c_9dc5;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mulberry32_matches_the_ts_stream() {
        // createRng(1): first outputs times 2^32, computed with rng.ts in Node.
        let mut rng = Rng::new(1);
        let got: Vec<u32> = (0..3).map(|_| rng.next_u32()).collect();
        assert_eq!(got, vec![2_693_262_067, 11_749_833, 2_265_367_787]);
    }

    #[test]
    fn hash_string_uses_utf16_units() {
        assert_eq!(
            hash_string("h\u{e9}llo \u{265e} \u{1d11e}", FNV_OFFSET),
            3_777_212_425
        );
        assert_eq!(hash_string("abc", 42), 1_535_769_566);
    }
}
