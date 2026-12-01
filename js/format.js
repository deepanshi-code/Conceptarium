// Number formatting for text students read (questions, worked steps, readouts).
// Never show JavaScript's e-notation ("6.4e-23"): very large or small values are written as
// "6.4 × 10⁻²³", everything else as a plain number without trailing zeros.

const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const MINUS = '−'; // a real minus sign, not a hyphen

/** "10⁻²³" style exponent text. */
export const superscript = (n) => String(n).split('').map((c) => SUPERSCRIPT[c] ?? c).join('');

/**
 * Scientific notation with a real × and superscript exponent: sci(6.4e-23, 2) → "6.4 × 10⁻²³".
 * `digits` is the number of significant figures in the mantissa.
 */
export function sci(x, digits = 3) {
  if (!Number.isFinite(x)) return String(x);
  if (x === 0) return '0';
  let exp = Math.floor(Math.log10(Math.abs(x)));
  let mant = Number((x / 10 ** exp).toPrecision(digits));
  if (Math.abs(mant) >= 10) { mant /= 10; exp += 1; } // rounding pushed 9.99… up to 10
  const m = String(mant).replace('-', MINUS);
  return exp === 0 ? m : `${m} × 10${superscript(exp)}`;
}

/**
 * Plain decimals for everyday sizes, scientific notation for very small or very large ones.
 * num(0.000012, 3) → "1.2 × 10⁻⁵"; num(12.5) → "12.5"; num(-3) → "−3".
 */
export function num(x, digits = 3) {
  if (!Number.isFinite(x)) return String(x);
  const a = Math.abs(x);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return sci(x, digits);
  const s = String(Number(x.toPrecision(Math.max(digits, Math.ceil(Math.log10(a + 1)) + 1))));
  return s.replace('-', MINUS);
}

/** A signed term inside a sum, bracketed when negative: term(-2) → "(−2)", term(3) → "3". */
export const term = (x, digits = 3) => (x < 0 ? `(${num(x, digits)})` : num(x, digits));
