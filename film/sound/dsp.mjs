// Small audio toolbox: filters, noise, reverb, limiter, WAV writer. No dependencies.
export const SR = 48000, TAU = Math.PI * 2;
export const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => cl((t - a) / (b - a));
export const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
export const db = (x) => Math.pow(10, x / 20);
export const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };

/* state-variable filter (TPT): stays stable even when the frequency moves at every block */
export class SVF {
  constructor(f = 1000, q = 0.7) { this.a = 0; this.b = 0; this.set(f, q); }
  set(f, q = 0.7) { const g = Math.tan((Math.PI * cl(f, 12, SR * 0.46)) / SR); this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2; return this; }
  run(x) { const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.v1 = v1; this.lo = v2; return v2; }
  lp(x) { return this.run(x); }
  bp(x) { this.run(x); return this.v1 * this.k; }
  hp(x) { this.run(x); return x - this.k * this.v1 - this.lo; }
}

/* noise tables read at a variable speed: slowing the reading lowers the pitch, stopping it freezes the sound */
const N = 1 << 19, R = rng(77);
const table = (f) => { const a = new Float32Array(N); f(a); let m = 0, e = 0; for (const v of a) m += v; m /= N; for (let i = 0; i < N; i++) { a[i] -= m; e += a[i] * a[i]; } e = Math.sqrt(e / N); for (let i = 0; i < N; i++) a[i] /= e; for (let i = 0; i < 4096; i++) { const k = i / 4096; a[i] = a[i] * Math.sqrt(k) + a[N - 4096 + i] * Math.sqrt(1 - k); } return a; };
const white = () => table((a) => { for (let i = 0; i < N; i++) a[i] = R() * 2 - 1; });
const pink = () => table((a) => { let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < N; i++) { const w = R() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; a[i] = b0 + b1 + b2 + w * 0.1848; } });
const brown = () => table((a) => { let b = 0; for (let i = 0; i < N; i++) { b = b * 0.997 + (R() * 2 - 1) * 0.06; a[i] = b; } });
export const TAB = { white: [white(), white()], pink: [pink(), pink()], brown: [brown(), brown()] };
export class Noise {
  constructor(kind, ch = 0, at = R()) { this.t = TAB[kind][ch]; this.p = at * (N - 8192); }
  next(rate = 1) { const i = this.p | 0, k = this.p - i, v = this.t[i] + (this.t[i + 1] - this.t[i]) * k; this.p += rate; if (this.p >= N - 4098) this.p -= N - 4098 - 1; return v; }
}

/* in-place complex FFT, then block convolution (reverb) */
const fft = (re, im, inv) => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
  for (let l = 2; l <= n; l <<= 1) {
    const a = ((inv ? 2 : -2) * Math.PI) / l, h = l >> 1, c = new Float64Array(h), s = new Float64Array(h); for (let k = 0; k < h; k++) { c[k] = Math.cos(a * k); s[k] = Math.sin(a * k); }
    for (let i = 0; i < n; i += l) for (let k = 0; k < h; k++) { const p = i + k, q = p + h, x = re[q] * c[k] - im[q] * s[k], y = re[q] * s[k] + im[q] * c[k]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
};
export function convolve(x, ir) {
  let n = 1; while (n < ir.length * 2) n <<= 1; const step = n - ir.length + 1, out = new Float32Array(x.length), hr = new Float64Array(n), hi = new Float64Array(n); hr.set(ir); fft(hr, hi);
  for (let o = 0; o < x.length; o += step) {
    const re = new Float64Array(n), im = new Float64Array(n); let e = 0; for (let i = 0; i < step && o + i < x.length; i++) { re[i] = x[o + i]; e += re[i] * re[i]; } if (e === 0) continue;
    fft(re, im); for (let i = 0; i < n; i++) { const a = re[i] * hr[i] - im[i] * hi[i]; im[i] = re[i] * hi[i] + im[i] * hr[i]; re[i] = a; } fft(re, im, true);
    for (let i = 0; i < n && o + i < x.length; i++) out[o + i] += re[i];
  }
  return out;
}
/* impulse response: decaying noise, darker and darker, with a few clear echoes */
export function impulse({ dur, bright, dark, pre = 0.012, echoes = [], seed = 1 }) {
  const r = rng(seed), n = Math.round(dur * SR), a = new Float32Array(n), f = new SVF(bright), p = Math.round(pre * SR);
  for (let i = 0; i < n - p; i++) { const t = i / SR, k = t / dur; if (i % 64 === 0) f.set(bright * Math.pow(dark / bright, Math.sqrt(k))); a[i + p] = f.lp(r() * 2 - 1) * Math.exp(-6.2 * k) * Math.min(1, t / 0.006); }
  for (const [t, g] of echoes) { const o = Math.round(t * SR), l = new SVF(900); for (let i = 0; i < 2400 && o + i < n; i++) a[o + i] += l.lp(r() * 2 - 1) * g * Math.exp(-i / 500); }
  let e = 0; for (const v of a) e += v * v; e = Math.sqrt(e); return a.map((v) => v / e);
}
/* look-ahead limiter: loud hits keep their attack and never clip */
export function limit(L, Rr, ceil, look = 0.004, rel = 0.16) {
  const n = L.length, w = Math.round(look * SR), g = new Float32Array(n + w + 1).fill(1), q = new Int32Array(n), k = Math.exp(-1 / (rel * SR)); let h = 0, e = 0;
  const need = (i) => { const p = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); return p > ceil ? ceil / p : 1; }, nd = new Float32Array(n); for (let i = 0; i < n; i++) nd[i] = need(i);
  for (let i = 0; i < n; i++) { while (e > h && nd[q[e - 1]] >= nd[i]) e--; q[e++] = i; while (q[h] < i - w) h++; g[i] = nd[q[h]]; } // sliding minimum
  let cur = 1, sum = 0, low = 1, when = 0; const buf = new Float32Array(w).fill(1); sum = w;
  for (let i = 0; i < n; i++) { const m = g[i]; cur = m < cur ? m : 1 - (1 - cur) * k < m ? 1 - (1 - cur) * k : m; sum += cur - buf[i % w]; buf[i % w] = cur; const j = i - w + 1; if (j >= 0) { const a = sum / w; if (a < low) { low = a; when = j; } L[j] *= a; Rr[j] *= a; } }
  for (let i = n - w + 1; i < n; i++) { L[i] *= cur; Rr[i] *= cur; }
  return [low, when];
}
export function wav(L, Rr) {
  const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(cl(L[i], -1, 1) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(cl(Rr[i], -1, 1) * 32767), 46 + i * 4); } return b;
}
