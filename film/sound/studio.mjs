// Sound studio for 3D films: everything a soundtrack script needs, synced to the film's own camera and clock.
//
//   const st = createStudio({ open, end, camera, time });   // same functions as the picture, see read.mjs
//   st.part('wind', () => { st.run(...); st.put(...); });     // one family of sounds per part
//   st.master({ out: 'my-talk/assets/film-x.js', key: T });   // reverb, music, limiter, Ogg Opus in a .js file
//
// Two ways to bring a sound in: put(t, buffer, options) for a short one, run(t0, t1, control, generator, options) for a
// continuous one. place(point, t) gives the level, side and low-pass of a point seen from the film's camera.
// Command line (read by the studio): --wav x.wav  also writes the uncompressed mix, to listen or measure
//                                    --solo a,b   only those parts; does not write the soundtrack
//                                    --gain -3    level of the effects, in dB
// ffmpeg with libopus is needed here only, never while presenting.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SR, TAU, cl, mix, seg, sm, db, rng, SVF, Noise, convolve, impulse, limit, wav } from './dsp.mjs';

/* open, end: film times; tail: seconds kept after the end; camera(t): { eye, r }; time(t): simulated time (slow motion, freeze);
   samples: folder of recorded .ogg takes; air: distance at which high frequencies start to fade; speed: speed of sound, in world units per second */
export function createStudio({ open, end, tail = 4, camera, time = (t) => t, samples = '', air: dull = 9, speed = 42, args = process.argv.slice(2) }) {
  const opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; }, S = time;
  const N = Math.ceil((end + tail - open) * SR), B = 256;
  const bus = () => [new Float32Array(N), new Float32Array(N)];
  const dry = bus(), room = bus(), field = bus(); // direct sound, short reverb (interface, indoors), open air
  const R = rng(2026), rr = (a, b) => a + (b - a) * R();

  /* ---------------- time and space ---------------- */
  const rate = (t) => (S(t + 0.012) - S(t - 0.012)) / 0.024;      // 1 = real speed, 0 = frozen picture
  const slow = (t) => 0.28 + 0.72 * Math.pow(cl(rate(t)), 0.65);   // pitch of sounds in slow motion
  const alive = (t) => sm(rate(t) / 0.12);                         // silence while time is stopped
  const rel = (p, t) => {
    const c = camera(t), x = [p[0] - c.eye[0], p[1] - c.eye[1], p[2] - c.eye[2]], d = Math.hypot(...x);
    return { d, s: (x[0] * c.r[0] + x[1] * c.r[1] + x[2] * c.r[2]) / Math.max(d, 0.01) };
  };
  const place = (p, t, ref = 3, roll = 1) => {
    const { d, s } = rel(p, t);
    return { d, g: Math.min(1.5, Math.pow(ref / Math.max(d, 0.8), roll)), pan: s * 0.8 * sm(d / 2), lp: 17000 / (1 + Math.pow(d / dull, 1.4)) };
  };
  const doppler = (f, t) => { const v = (rel(f(t + 0.03), t + 0.03).d - rel(f(t - 0.03), t - 0.03).d) / 0.06; return cl(1 / (1 + v / speed), 0.78, 1.3); };

  /* ---------------- recorded takes ---------------- */
  const takes = new Map();
  const decode = (file) => {
    const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 29 }), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~7)));
    const out = [0, 1].map((ch) => { const a = new Float32Array(x.length / 2); for (let i = 0; i < a.length; i++) a[i] = x[i * 2 + ch]; return a; }); return out;
  };
  const take = (name) => takes.get(name) || (takes.set(name, decode(path.join(samples, `${name}.ogg`))), takes.get(name));
  /* reads a take at another speed (cubic): slower = lower and longer */
  const pitch = (st, k, flip = false) => (flip ? [st[1], st[0]] : st).map((a) => {
    const n = Math.floor((a.length - 4) / k), o = new Float32Array(Math.max(0, n));
    for (let i = 0; i < n; i++) { const p = i * k + 1, j = p | 0, u = p - j, y0 = a[j - 1], y1 = a[j], y2 = a[j + 1], y3 = a[j + 2]; o[i] = y1 + 0.5 * u * (y2 - y0 + u * (2 * y0 - 5 * y1 + 4 * y2 - y3 + u * (3 * (y1 - y2) + y3 - y0))); }
    return o;
  });
  /* soft compression: lifts the echo that a loud attack hides; amt = 0 nothing, 1 constant level */
  const squash = (st, amt, rel = 0.12) => {
    const k = Math.exp(-1 / (rel * SR)), n = st[0].length; let e = 0;
    const g = new Float32Array(n); for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(st[0][i]), Math.abs(st[1][i])); e = v > e ? v : v + (e - v) * k; g[i] = Math.pow(Math.max(e, 0.006), -amt); }
    return st.map((a) => a.map((x, i) => x * g[i]));
  };

  /* ---------------- two ways to bring a sound in ---------------- */
  const only = (opt('--solo') || '').split(',').filter(Boolean);
  const part = (name, fn) => { if (!only.length || only.includes(name)) fn(); };
  /* short sound, already computed (mono or [left, right]), placed at time t */
  const put = (t, buf, { g = 1, pan = 0, lp = 0, rm = 0, fd = 0, to = dry } = {}) => {
    const st = Array.isArray(buf), l = st ? buf[0] : buf, r = st ? buf[1] : buf, o = Math.round((t - open) * SR);
    const a = ((cl(pan, -1, 1) + 1) * Math.PI) / 4, gl = g * Math.cos(a) * 1.414, gr = g * Math.sin(a) * 1.414, fl = lp && new SVF(lp), fr = lp && new SVF(lp);
    for (let i = 0; i < l.length; i++) {
      const j = o + i; if (j < 0 || j >= N) continue;
      let x = l[i] * gl, y = r[i] * gr; if (lp) { x = fl.lp(x); y = fr.lp(y); }
      to[0][j] += x; to[1][j] += y;
      if (rm) { room[0][j] += x * rm; room[1][j] += y * rm; }
      if (fd) { field[0][j] += x * fd; field[1][j] += y * fd; }
    }
  };
  /* continuous sound: ctl(t) gives level, side and settings every 5 ms; gen(settings, out) fills [left, right] */
  const run = (t0, t1, ctl, gen, { rm = 0, fd = 0, fi = 0.05, fo = 0.2, lp = true } = {}) => {
    const a = Math.max(0, Math.round((t0 - open) * SR)), b = Math.min(N, Math.round((t1 - open) * SR)), fl = new SVF(8000), fr = new SVF(8000), out = [0, 0];
    let pl = 0, pr = 0;
    for (let i = a; i < b; i += B) {
      const t = i / SR + open, c = ctl(t), env = sm(seg(t, t0, t0 + fi)) * (1 - sm(seg(t, t1 - fo, t1))), g = (c.g ?? 1) * env;
      const q = ((cl(c.pan || 0, -1, 1) + 1) * Math.PI) / 4, gl = g * Math.cos(q) * 1.414, gr = g * Math.sin(q) * 1.414;
      if (lp) { fl.set(c.lp || 18000); fr.set(c.lp || 18000); }
      if (g < 1e-5 && pl < 1e-5 && pr < 1e-5) { pl = gl; pr = gr; continue; }
      for (let k = 0; k < B && i + k < b; k++) {
        gen(c, out); const u = k / B, j = i + k;
        let x = out[0] * (pl + (gl - pl) * u), y = out[1] * (pr + (gr - pr) * u); if (lp) { x = fl.lp(x); y = fr.lp(y); }
        dry[0][j] += x; dry[1][j] += y;
        if (rm) { room[0][j] += x * rm; room[1][j] += y * rm; }
        if (fd) { field[0][j] += x * fd; field[1][j] += y * fd; }
      }
      pl = gl; pr = gr;
    }
  };
  const buf = (d, f) => {
    const n = Math.round(d * SR), a = new Float32Array(n), e = Math.min(240, n);
    for (let i = 0; i < n; i++) a[i] = f(i / SR);
    for (let i = 0; i < e; i++) a[n - 1 - i] *= i / e;
    return a;
  };

  /* ---------------- short sounds ---------------- */
  /* interface cue: short, soft note */
  const tick = (f, d = 0.07) => buf(d * 5, (t) => (Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t / (d * 0.4))) * Math.exp(-t / d) * Math.min(1, t / 0.0015));
  /* glass: two FM operators, for values and layers */
  const glass = (f, d = 0.55) => buf(d * 4, (t) => {
    const m = Math.sin(TAU * f * 3.51 * t) * 1.5 * Math.exp(-t / (d * 0.22));
    return (Math.sin(TAU * f * t + m) * 0.8 + Math.sin(TAU * f * 2.002 * t) * 0.18 * Math.exp(-t / (d * 0.5))) * Math.exp(-t / d) * Math.min(1, t / 0.002);
  });
  /* plain electronic beep */
  const beep = (f, d = 0.11) => buf(d, (t) => Math.tanh(Math.sin(TAU * f * t) * 1.5) * Math.min(1, t / 0.003) * Math.min(1, (d - t) / 0.012));
  /* sonar echo */
  const ping = (f, d) => buf(d * 4, (t) => (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 1.5 * t) * Math.exp(-t / 0.1)) * Math.exp(-t / d) * Math.min(1, t / 0.004));
  /* dull hit: a sheet landing, a heartbeat */
  const thud = (f, d = 0.12, hard = 0.3) => {
    const n = new Noise('white'), l = new SVF(f * 9); let ph = 0;
    return buf(d * 6, (t) => { ph += (TAU * f * (1 + 1.4 * Math.exp(-t / 0.018))) / SR; return (Math.sin(ph) * Math.exp(-t / d) + l.lp(n.next()) * hard * Math.exp(-t / (d * 0.25))) * Math.min(1, t / 0.0012); });
  };
  /* counter or tile clack: three heavily damped modes */
  const clack = (f, d = 0.03, hard = 0.6) => {
    const n = new Noise('white'), b = new SVF(f * 2.1, 1.2), a = rr(0, TAU);
    return buf(d * 7, (t) => (Math.sin(TAU * f * t + a) * Math.exp(-t / d) + 0.55 * Math.sin(TAU * f * 2.63 * t) * Math.exp(-t / (d * 0.55)) + 0.3 * Math.sin(TAU * f * 4.87 * t) * Math.exp(-t / (d * 0.3)) + b.bp(n.next()) * hard * Math.exp(-t / (d * 0.3))) * Math.min(1, t / 0.0008));
  };
  /* metal latch */
  const clunk = (f) => {
    const n = new Noise('white'), b = new SVF(f * 6, 2), m = [1, 2.31, 3.87, 5.4];
    return buf(0.5, (t) => Math.min(1, t / 0.0008) * (Math.sin(TAU * f * t) * Math.exp(-t / 0.09) + m.reduce((s, k, i) => s + Math.sin(TAU * f * 2.2 * k * t + i) * Math.exp(-t / (0.06 / (1 + i * 0.6))) * 0.28, 0) + b.bp(n.next()) * 0.9 * Math.exp(-t / 0.012)));
  };
  /* burst of compressed air: catapult, brakes */
  const air = (d, f, tail = 0.17) => { const n = new Noise('white'), h = new SVF(f, 0.6); return buf(d, (t) => h.bp(n.next()) * Math.min(1, t / 0.008) * Math.exp(-t / tail)); };
  /* whoosh: filtered noise gliding from f0 to f1; k = where it peaks */
  const swoosh = (t0, d, f0, f1, g, { k = 0.5, p0 = 0, p1 = 0, q = 0.9, rm = 0.25, fd = 0 } = {}) => {
    const a = new Noise('pink', 0), b = new Noise('pink', 1), fa = new SVF(), fb = new SVF();
    run(t0, t0 + d, (t) => {
      const u = seg(t, t0, t0 + d), e = u < k ? Math.pow(u / k, 2) : Math.pow((1 - u) / (1 - k), 1.6), f = f0 * Math.pow(f1 / f0, u);
      fa.set(f, q); fb.set(f * 1.06, q); return { g: g * e, pan: mix(p0, p1, u) };
    }, (c, o) => { o[0] = fa.bp(a.next()); o[1] = fb.bp(b.next()); }, { rm, fd, fi: 0.004, fo: 0.004, lp: false });
  };
  /* data crackle: n very short grains; when(u) gives the time, f(u) the pitch */
  const grains = (n, when, f, g, pan = () => rr(-0.5, 0.5)) => { for (let i = 0; i < n; i++) put(when((i + R()) / n), tick(f(i / n), rr(0.006, 0.016)), { g: g * rr(0.4, 1), pan: pan(i / n), rm: 0.35 }); };
  /* electric motor (hyd = 0) or hydraulic ram (hyd = 1): gear whine that rises, then falls */
  const servo = (t0, t1, f, g, p, hyd = 0) => {
    const n = new Noise('pink'), b = new SVF(), h = new SVF(260, 1.1); let a = 0;
    run(t0, t1, (t) => {
      const u = sm(seg(t, t0, t0 + 0.3)) * (1 - sm(seg(t, t1 - 0.35, t1))), q = place(p, t, 3); b.set(f * 5 * (0.5 + 0.5 * u), 1.6);
      return { g: g * q.g * (0.25 + 0.75 * u), pan: q.pan, lp: q.lp, f: f * (0.45 + 0.55 * u) * (1 + 0.06 * hyd * seg(t, t0, t1)) };
    }, (c, o) => {
      a += (TAU * c.f) / SR; const w = n.next();
      o[0] = o[1] = 0.5 * ((Math.sin(a) * 0.5 + Math.sin(a * 2) * 0.35 + Math.sin(a * 5.02) * 0.2 + Math.sin(a * 8) * 0.08) * (1 - 0.4 * hyd) + b.bp(w) * (0.5 + hyd * 0.7) + h.bp(w) * hyd * 0.8);
    }, { fd: 0.1, fi: 0.06, fo: 0.12 });
  };
  /* diesel engine: uneven firing between cylinders, resonant exhaust, turbo whistle */
  const diesel = (t0, t1, ctl, { cyl = 12, seed = 3, fi = 0.5, fo = 0.8 } = {}) => {
    const r = rng(seed), amp = Array.from({ length: cyl }, () => 0.7 + r() * 0.6), tau = 1 - Math.exp(-1 / (0.0035 * SR));
    const A = [0, 1].map((ch) => ({ n: new Noise('pink', ch), r1: new SVF(78, 2.2), r2: new SVF(163, 1.8), r3: new SVF(395, 1.4), air: new SVF(1400, 0.6) })); let ph = r() * cyl, e = 0, a = 1, wh = 0, dr = 0;
    run(t0, t1, ctl, (c, o) => {
      const i0 = ph | 0; dr += (r() - 0.5) * 0.0004 - dr * 0.00004; ph += (((c.rpm * (1 + dr)) / 60) * (cyl / 2)) / SR; if (ph >= cyl) ph -= cyl;
      if ((ph | 0) !== i0) { e = 1; a = amp[ph | 0] * (0.85 + r() * 0.3); } e -= e * tau; wh += (TAU * c.rpm * 0.62) / SR;
      for (let k = 0; k < 2; k++) {
        const l = A[k], n = l.n.next(), x = e * a * (1 + n * 0.45) - 0.25;
        o[k] = Math.tanh((l.r1.bp(x) * 2.1 + l.r2.bp(x) * 1.5 + l.r3.bp(x) * 0.9 + l.air.bp(n) * (0.08 + 0.2 * c.load) * (0.4 + e) + Math.sin(wh) * 0.018 * c.load) * (1 + c.load * 0.6));
      }
    }, { fd: 0.1, fi, fo });
  };
  /* ground rumble */
  const rumble = (t0, t1, f, env, drive = 1.6) => { const b = [0, 1].map((ch) => new Noise('brown', ch)), l = [new SVF(f), new SVF(f * 1.07)]; run(t0, t1, (t) => ({ g: env(t) }), (c, o) => { for (let k = 0; k < 2; k++) o[k] = Math.tanh(l[k].lp(b[k].next()) * drive); }, { fd: 0.2 }); };

  /* ---------------- mix: reverbs, low cut, music, limiter, output file ----------------
     music: file; levels: [[t, dB], …] follows the acts, and the music ducks by itself behind loud effects */
  const master = ({ out: js, key, music: tune, levels, hear = 'music', lead = 1.2, label = 'Film soundtrack', by = 'the sound script', global = 'FILM_SOUND', rate: kbps = 128 }) => {
    const irR = [1, 2].map((s) => impulse({ dur: 1.1, bright: 7000, dark: 1600, seed: s }));
    const irF = [3, 4].map((s) => impulse({ dur: 2.7, bright: 3800, dark: 420, pre: 0.03, seed: s, echoes: [[0.17 + s * 0.011, 1.1], [0.36 - s * 0.013, 0.8], [0.63 + s * 0.017, 0.5]] }));
    const GAIN = db(Number(opt('--gain') ?? 0)), out = bus(), last = end + tail;
    out.forEach((o, k) => {
      const a = convolve(room[k], irR[k]), b = convolve(field[k], irF[k]), h = new SVF(36, 0.7), hf = new SVF(110, 0.6), top = new SVF(16500, 0.6);
      for (let i = 0; i < N; i++) { const t = i / SR + open; o[i] = top.lp(h.hp(dry[k][i] + a[i] * 0.5 + hf.hp(b[i]) * 0.55)) * GAIN * sm(seg(t, open, open + 0.25)) * (1 - sm(seg(t, last - 1.2, last - 0.05))); }
    });
    const music = !tune || (only.length && !only.includes(hear)) ? null : decode(tune);
    if (music) {
      let e = 0, j = 0, m = 0; const up = 1 - Math.exp(-1 / (0.012 * SR)), dn = 1 - Math.exp(-1 / (0.7 * SR));
      for (let i = 0; i < N; i++) {
        const t = i / SR + open, v = Math.max(Math.abs(out[0][i]), Math.abs(out[1][i])); e += (v - e) * (v > e ? up : dn);
        if (i % 64 === 0) { while (j < levels.length - 2 && levels[j + 1][0] < t) j++; m = db(mix(levels[j][1], levels[j + 1][1], sm(seg(t, levels[j][0], levels[j + 1][0])))) * sm(seg(t, open, open + lead)) * (1 - sm(seg(t, last - 3.6, last - 0.1))); }
        const g = m / (1 + 1.6 * Math.max(0, e - 0.18)); for (let k = 0; k < 2; k++) out[k][i] += (music[k][i] || 0) * g;
      }
    }
    const [low, when] = limit(out[0], out[1], db(-1.5));
    console.log(`limiter: at most ${(20 * Math.log10(low)).toFixed(1)} dB, at t = ${(when / SR + open).toFixed(2)}`);
    const tmp = path.join(os.tmpdir(), `film-sound-${process.pid}`), W = opt('--wav') ? path.resolve(opt('--wav')) : tmp + '.wav'; fs.writeFileSync(W, wav(...out));
    if (!only.length) {
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', W, '-c:a', 'libopus', '-b:a', `${kbps}k`, '-application', 'audio', tmp + '.ogg']);
      const ogg = fs.readFileSync(tmp + '.ogg'); fs.mkdirSync(path.dirname(js), { recursive: true });
      fs.writeFileSync(js, `/* ${label} (Ogg Opus, stereo), generated by ${by}: do not edit by hand.\n   at: film time where the sound starts; key: the storyboard it was made for, to spot an outdated soundtrack. */\nwindow.${global} = { at: ${open}, key: ${JSON.stringify(JSON.stringify(key))}, ogg: '${ogg.toString('base64')}' };\n`);
      fs.unlinkSync(tmp + '.ogg'); console.log(`wrote ${js} (${(fs.statSync(js).size / 1048576).toFixed(2)} MB, ${(N / SR).toFixed(1)} s)`);
    } else console.log(`only ${only.join(', ')}: soundtrack not written`);
    if (!opt('--wav')) fs.unlinkSync(W);
  };

  return { N, B, R, rr, opt, only, bus, dry, room, field, rate, slow, alive, rel, place, doppler, decode, take, pitch, squash, part, put, run, buf, tick, glass, beep, ping, thud, clack, clunk, air, swoosh, grains, servo, diesel, rumble, master };
}
export { SR, TAU, cl, mix, seg, sm, db, rng, SVF, Noise } from './dsp.mjs';
