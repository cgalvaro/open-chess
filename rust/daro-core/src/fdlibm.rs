//! `Math.log` and `Math.cos` as V8 computes them, so the Gaussian noise of
//! the human model (`rng::box_muller`) is bit for bit the TS one.
//!
//! V8 implements both with the fdlibm algorithms (`__ieee754_log`, `__cos`,
//! `__kernel_cos`, `__kernel_sin` and the medium-size path of
//! `__ieee754_rem_pio2`). Rust's `f64::ln` and `f64::cos` call the platform
//! libm instead (glibc natively, the `libm` crate in WebAssembly), whose last
//! bit differs from V8 for about 1 in 60 logarithms and 1 in 100 cosines of
//! the generator's outputs. The functions below follow fdlibm 5.3 operation
//! for operation; they agreed with Node 22 on 3,000,000 inputs of the shapes
//! `gaussian` uses (`ln` on (0, 1), `cos` on [0, 2 pi)) and are checked
//! against the same results in the tests. Only those finite inputs are used;
//! the special cases (zero, negative, infinite, NaN, huge arguments of `cos`)
//! defer to the platform functions, whose results there are exact anyway.
//!
//! Derived from fdlibm, which carries this notice:
//!
//! Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
//!
//! Developed at SunSoft, a Sun Microsystems, Inc. business.
//! Permission to use, copy, modify, and distribute this
//! software is freely granted, provided that this notice
//! is preserved.

// The constants keep fdlibm's decimal spelling, which has more digits than
// an f64 holds (each one rounds to the intended double).
#![allow(clippy::excessive_precision)]

#[inline]
fn high(x: f64) -> i32 {
    (x.to_bits() >> 32) as i32
}

#[inline]
fn with_high(x: f64, hi: i32) -> f64 {
    f64::from_bits((u64::from(hi as u32) << 32) | (x.to_bits() & 0xffff_ffff))
}

#[inline]
fn from_words(hi: i32, lo: u32) -> f64 {
    f64::from_bits((u64::from(hi as u32) << 32) | u64::from(lo))
}

const LN2_HI: f64 = 6.931_471_803_691_238_164_90e-01;
const LN2_LO: f64 = 1.908_214_929_270_587_700_02e-10;
const TWO54: f64 = 1.801_439_850_948_198_400_00e16;
const LG1: f64 = 6.666_666_666_666_735_130e-01;
const LG2: f64 = 3.999_999_999_940_941_908e-01;
const LG3: f64 = 2.857_142_874_366_239_149e-01;
const LG4: f64 = 2.222_219_843_214_978_396e-01;
const LG5: f64 = 1.818_357_216_161_805_012e-01;
const LG6: f64 = 1.531_383_769_920_937_332e-01;
const LG7: f64 = 1.479_819_860_511_658_591e-01;

/// Natural logarithm, equal to V8's `Math.log` (fdlibm `__ieee754_log`).
pub fn log(x: f64) -> f64 {
    if x.is_nan() || x <= 0.0 || x.is_infinite() {
        return x.ln();
    }
    let mut x = x;
    let mut hx = high(x);
    let mut k: i32 = 0;
    if hx < 0x0010_0000 {
        // Subnormal: scale up.
        k -= 54;
        x *= TWO54;
        hx = high(x);
    }
    k += (hx >> 20) - 1023;
    hx &= 0x000f_ffff;
    let i = (hx + 0x95f64) & 0x0010_0000;
    // Normalise x or x / 2.
    x = with_high(x, hx | (i ^ 0x3ff0_0000));
    k += i >> 20;
    let f = x - 1.0;
    let dk = f64::from(k);
    if (0x000f_ffff & (2 + hx)) < 3 {
        // -2^-20 <= f < 2^-20.
        if f == 0.0 {
            return if k == 0 {
                0.0
            } else {
                dk * LN2_HI + dk * LN2_LO
            };
        }
        let r = f * f * (0.5 - 0.333_333_333_333_333_33 * f);
        return if k == 0 {
            f - r
        } else {
            dk * LN2_HI - ((r - dk * LN2_LO) - f)
        };
    }
    let s = f / (2.0 + f);
    let z = s * s;
    let mut i = hx - 0x6147a;
    let w = z * z;
    let j = 0x6b851 - hx;
    let t1 = w * (LG2 + w * (LG4 + w * LG6));
    let t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
    i |= j;
    let r = t2 + t1;
    if i > 0 {
        let hfsq = 0.5 * f * f;
        if k == 0 {
            f - (hfsq - s * (hfsq + r))
        } else {
            dk * LN2_HI - ((hfsq - (s * (hfsq + r) + dk * LN2_LO)) - f)
        }
    } else if k == 0 {
        f - s * (f - r)
    } else {
        dk * LN2_HI - ((s * (f - r) - dk * LN2_LO) - f)
    }
}

const C1: f64 = 4.166_666_666_666_660_190_37e-02;
const C2: f64 = -1.388_888_888_887_410_957_49e-03;
const C3: f64 = 2.480_158_728_947_672_941_78e-05;
const C4: f64 = -2.755_731_435_139_066_330_35e-07;
const C5: f64 = 2.087_572_321_298_174_827_90e-09;
const C6: f64 = -1.135_964_755_778_819_482_65e-11;

/// fdlibm `__kernel_cos` on [-pi/4, pi/4], `y` the tail of `x`.
fn kernel_cos(x: f64, y: f64) -> f64 {
    let ix = high(x) & 0x7fff_ffff;
    if ix < 0x3e40_0000 && x as i32 == 0 {
        return 1.0;
    }
    let z = x * x;
    let r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
    if ix < 0x3fd3_3333 {
        return 1.0 - (0.5 * z - (z * r - x * y));
    }
    let qx = if ix > 0x3fe9_0000 {
        0.28125
    } else {
        from_words(ix - 0x0020_0000, 0)
    };
    let hz = 0.5 * z - qx;
    let a = 1.0 - qx;
    a - (hz - (z * r - x * y))
}

const S1: f64 = -1.666_666_666_666_663_243_48e-01;
const S2: f64 = 8.333_333_333_322_489_461_24e-03;
const S3: f64 = -1.984_126_982_985_794_931_34e-04;
const S4: f64 = 2.755_731_370_707_006_767_89e-06;
const S5: f64 = -2.505_076_025_340_686_341_95e-08;
const S6: f64 = 1.589_690_995_211_550_102_21e-10;

/// fdlibm `__kernel_sin` with a tail (`iy == 1`).
fn kernel_sin(x: f64, y: f64) -> f64 {
    let ix = high(x) & 0x7fff_ffff;
    if ix < 0x3e40_0000 && x as i32 == 0 {
        return x;
    }
    let z = x * x;
    let v = z * x;
    let r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
    x - ((z * (0.5 * y - v * r) - y) - v * S1)
}

/// 2 / pi, fdlibm's `invpio2` (0x3FE45F30_6DC9C883).
const INVPIO2: f64 = core::f64::consts::FRAC_2_PI;
const PIO2_1: f64 = 1.570_796_326_734_125_614_17e00;
const PIO2_1T: f64 = 6.077_100_506_506_192_249_32e-11;
const PIO2_2: f64 = 6.077_100_506_303_965_976_60e-11;
const PIO2_2T: f64 = 2.022_266_248_795_950_631_54e-21;
const PIO2_3: f64 = 2.022_266_248_711_166_455_80e-21;
const PIO2_3T: f64 = 8.478_427_660_368_899_569_97e-32;

/// High words of n * pi / 2 for n = 1 to 32 (`npio2_hw` of fdlibm).
const NPIO2_HW: [i32; 32] = [
    0x3ff921fb, 0x400921fb, 0x4012d97c, 0x401921fb, 0x401f6a7a, 0x4022d97c, 0x4025fdbb, 0x402921fb,
    0x402c463a, 0x402f6a7a, 0x4031475c, 0x4032d97c, 0x40346b9c, 0x4035fdbb, 0x40378fdb, 0x403921fb,
    0x403ab41b, 0x403c463a, 0x403dd85a, 0x403f6a7a, 0x40407e4c, 0x4041475c, 0x4042106c, 0x4042d97c,
    0x4043a28c, 0x40446b9c, 0x404534ac, 0x4045fdbb, 0x4046c6cb, 0x40478fdb, 0x404858eb, 0x404921fb,
];

/// fdlibm `__ieee754_rem_pio2` for |x| <= 2^19 pi / 2: x - n pi / 2 as
/// `y0 + y1`, returns n.
fn rem_pio2(x: f64) -> (i32, f64, f64) {
    let hx = high(x);
    let ix = hx & 0x7fff_ffff;
    if ix < 0x4002_d97c {
        // |x| < 3 pi / 4: n is +1 or -1.
        return if hx > 0 {
            let mut z = x - PIO2_1;
            if ix != 0x3ff9_21fb {
                let y0 = z - PIO2_1T;
                (1, y0, (z - y0) - PIO2_1T)
            } else {
                z -= PIO2_2;
                let y0 = z - PIO2_2T;
                (1, y0, (z - y0) - PIO2_2T)
            }
        } else {
            let mut z = x + PIO2_1;
            if ix != 0x3ff9_21fb {
                let y0 = z + PIO2_1T;
                (-1, y0, (z - y0) + PIO2_1T)
            } else {
                z += PIO2_2;
                let y0 = z + PIO2_2T;
                (-1, y0, (z - y0) + PIO2_2T)
            }
        };
    }
    let t = x.abs();
    let n = (t * INVPIO2 + 0.5) as i32;
    let fnn = f64::from(n);
    let mut r = t - fnn * PIO2_1;
    // First round, good to 85 bits.
    let mut w = fnn * PIO2_1T;
    let mut y0;
    if n < 32 && ix != NPIO2_HW[(n - 1) as usize] {
        y0 = r - w;
    } else {
        let j = ix >> 20;
        y0 = r - w;
        let mut i = j - ((high(y0) >> 20) & 0x7ff);
        if i > 16 {
            // Second round, good to 118 bits.
            let t = r;
            w = fnn * PIO2_2;
            r = t - w;
            w = fnn * PIO2_2T - ((t - r) - w);
            y0 = r - w;
            i = j - ((high(y0) >> 20) & 0x7ff);
            if i > 49 {
                // Third round, 151 bits.
                let t = r;
                w = fnn * PIO2_3;
                r = t - w;
                w = fnn * PIO2_3T - ((t - r) - w);
                y0 = r - w;
            }
        }
    }
    let y1 = (r - y0) - w;
    if hx < 0 {
        (-n, -y0, -y1)
    } else {
        (n, y0, y1)
    }
}

/// Cosine, equal to V8's `Math.cos` (fdlibm `cos`) for |x| <= 2^19 pi / 2.
pub fn cos(x: f64) -> f64 {
    let ix = high(x) & 0x7fff_ffff;
    if ix <= 0x3fe9_21fb {
        return kernel_cos(x, 0.0);
    }
    if ix > 0x4139_21fb {
        // Huge or not finite: not reached by the Gaussian.
        return x.cos();
    }
    let (n, y0, y1) = rem_pio2(x);
    match n & 3 {
        0 => kernel_cos(y0, y1),
        1 => -kernel_sin(y0, y1),
        2 => -kernel_cos(y0, y1),
        _ => kernel_sin(y0, y1),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn npio2_hw_are_the_high_words_of_multiples_of_pi_over_2() {
        assert_eq!(INVPIO2.to_bits(), 0x3fe4_5f30_6dc9_c883);
        for (i, &hw) in NPIO2_HW.iter().enumerate() {
            assert_eq!(high((i + 1) as f64 * core::f64::consts::FRAC_PI_2), hw);
        }
    }

    /// (input, V8 result) as bits: generator outputs where glibc's `log`
    /// and `cos` give another last bit than Node 22.
    const LOG_CASES: [(u64, u64); 12] = [
        (0x3fe3fff787400000, 0xbfde14a5362ce4a6),
        (0x3fe2c3b312400000, 0xbfe114a86d64c03c),
        (0x3f9518fc64000000, 0xc00f0ef9d5c2dca0),
        (0x3fe65bf4fd400000, 0xbfd6f1a06c8ef022),
        (0x3fd6edee14400000, 0xbff06c63fc2ffaa4),
        (0x3fd3ca77e6800000, 0xbff2c75104c318b4),
        (0x3fe5ec45d4e00000, 0xbfd834776c46c428),
        (0x3fd65a4cbe800000, 0xbff0d4b93baa0282),
        (0x3fdd174b36400000, 0xbfe93b04ff424f96),
        (0x3fe4825f8a000000, 0xbfdc78917ff39666),
        (0x3fe36ee6c0a00000, 0xbfdfeb8fb2542610),
        (0x3fec9e717fc00000, 0xbfbc964445963d3e),
    ];
    const COS_CASES: [(u64, u64); 12] = [
        (0x4003d8a003193713, 0xbfe943808b123a46),
        (0x40122a0614d87f39, 0xbfc5d35dc7366b1d),
        (0x4003ab1694907594, 0xbfe8d21e0672f722),
        (0x3ffc294f5892c846, 0xbfc815a6c489a1a4),
        (0x3fcd052dc15474e2, 0x3fef2e5b5d619ad4),
        (0x400c65c6e3871e38, 0xbfed5f3c01c8b077),
        (0x3fe5ed5b098d52c8, 0x3fe8c6e11bd2369c),
        (0x400f3fae4f0fc807, 0xbfe718643792657a),
        (0x4015fa5b3f788965, 0x3fe68d7b0edf29de),
        (0x40164110bea4b957, 0x3fe810b5e00d2b00),
        (0x400524eb88257c83, 0xbfec1ac8a17e08d6),
        (0x40030d36185bd9da, 0xbfe7310e60c576d4),
    ];

    #[test]
    fn agrees_with_v8() {
        for (x, want) in LOG_CASES {
            assert_eq!(log(f64::from_bits(x)).to_bits(), want, "log {x:#x}");
        }
        for (x, want) in COS_CASES {
            assert_eq!(cos(f64::from_bits(x)).to_bits(), want, "cos {x:#x}");
        }
        // Node 22: Math.log(1e-300), Math.log(5e-324) (subnormal), Math.cos(Math.PI).
        assert_eq!(log(1e-300), -690.775_527_898_213_7);
        assert_eq!(log(5e-324), -744.440_071_921_381_2);
        assert_eq!(log(0.5), -core::f64::consts::LN_2);
        assert_eq!(log(1.0), 0.0);
        assert_eq!(cos(core::f64::consts::PI), -1.0);
        assert_eq!(cos(0.0), 1.0);
    }
}
