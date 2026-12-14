// Helpers shared by the data-structure tabs.

/** Reads an integer from an <input>; returns null (and flags the field) when it is not a whole number in range. */
export function readInt(input, min = 0, max = 99) {
  const v = Number(input.value);
  const ok = input.value.trim() !== '' && Number.isInteger(v) && v >= min && v <= max;
  input.classList.toggle('invalid', !ok);
  return ok ? v : null;
}

export function randomInts(count, max = 99, exclude = []) {
  const taken = new Set(exclude);
  const out = [];
  while (out.length < count && taken.size < max) {
    const v = 1 + Math.floor(Math.random() * max);
    if (!taken.has(v)) {
      taken.add(v);
      out.push(v);
    }
  }
  return out;
}

export const stat = (label, value) => `<div class="row-between"><span>${label}</span><strong>${value}</strong></div>`;

/** Most values one box accepts at once, so a paste of a long list cannot start a minutes-long animation. */
export const MAX_BATCH = 20;

/** Splits text like "5, 12, 8" or "5 12 8" into whole numbers. Returns null for empty or bad input. */
export function parseInts(text, min = 0, max = 99, limit = MAX_BATCH) {
  const parts = String(text).split(/[\s,;]+/).filter(Boolean);
  if (!parts.length || parts.length > limit) return null;
  const nums = parts.map(Number);
  return nums.every((v) => Number.isInteger(v) && v >= min && v <= max) ? nums : null;
}

/** Reads one or more integers from an <input>; returns null (and flags the field) when any of them is invalid. */
export function readInts(input, min = 0, max = 99, limit = MAX_BATCH) {
  const nums = parseInts(input.value, min, max, limit);
  input.classList.toggle('invalid', !nums);
  return nums;
}

export const manyHint = (min = 0, max = 99, limit = MAX_BATCH) => `Enter whole numbers from ${min} to ${max}. Several at once work too: 5, 12, 8 (up to ${limit}).`;

/** Runs one operation per value and joins the frames. With several values each step is tagged "[insert 12]". */
export function many(op, values, fn) {
  if (values.length === 1) return fn(values[0]);
  return values.flatMap((v) => fn(v).map((f) => ({ ...f, message: `<small>[${op} ${v}]</small> ${f.message}` })));
}
