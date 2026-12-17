import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useGiftStore } from "../store/useGiftStore.ts";

/* ----------------------------- easy-to-edit text ---------------------------- */

/** How many stars must be caught to finish the game. */
export const STAR_GAME_TARGET = 20;
const WIN_NOTE = "Not one of them fell for nothing :)";

/* ------------------------------- game settings ------------------------------ */

const COLORS = ["#e8c7cb", "#f5ebdd", "#a8b39a", "#c7a58b", "#eed4d8", "#f7efe2"];
const INK = "114,47,64"; // burgundy, as r,g,b
const EASE = [0.22, 0.9, 0.3, 1] as const;

type Phase = "ready" | "playing" | "won";

interface Falling {
  x0: number; // centre line the star sways around
  x: number;
  y: number;
  vy: number;
  r: number;
  rot: number;
  vr: number;
  amp: number;
  freq: number;
  phase: number;
  color: string;
  resolved: boolean; // already passed the jar mouth (caught or missed)
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

/* ---------------------------------- drawing --------------------------------- */

function starPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.48;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** A folded-paper star: soft fill, faint fold lines, burgundy outline. */
function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, color: string, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  starPath(ctx, r);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = `rgba(${INK},0.16)`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    ctx.stroke();
  }
  starPath(ctx, r);
  ctx.lineJoin = "round";
  ctx.strokeStyle = `rgba(${INK},0.85)`;
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.stroke();
  ctx.restore();
}

function chime(ctx: AudioContext, step: number, gain = 0.08) {
  const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  const f = notes[step % notes.length] ?? 523.25;
  const t0 = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(f, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + 0.75);
}

/* ---------------------------------- component -------------------------------- */

/**
 * Catch the falling paper stars in a little glass jar.
 * Move with the mouse, a finger, or the arrow keys / A and D.
 */
export function StarGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef<() => void>(() => {});
  const soundRef = useRef(true);
  const [phase, setPhase] = useState<Phase>("ready");
  const [caught, setCaught] = useState(0);
  const [sound, setSound] = useState(true);

  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let W = 300;
    let H = 300;
    let raf = 0;
    let last = performance.now();
    let time = 0;
    let state: Phase = "ready";
    let count = 0;
    let spawnTimer = 0.4;
    let audio: AudioContext | null = null;

    let jarX = 150;
    let jarTarget = 150;
    const keys = { left: false, right: false };
    const stars: Falling[] = [];
    const sparks: Spark[] = [];
    // fixed little wobble for the stars resting inside the jar
    const rest = Array.from({ length: STAR_GAME_TARGET }, (_, i) => ({
      dx: Math.sin(i * 12.9898) * 0.09,
      dy: Math.cos(i * 78.233) * 0.03,
      rot: Math.sin(i * 3.7) * 0.9,
      color: COLORS[i % COLORS.length] ?? COLORS[0]!,
    }));
    const twinkles = Array.from({ length: 34 }, (_, i) => ({
      x: (Math.sin(i * 91.17) * 0.5 + 0.5),
      y: (Math.cos(i * 47.31) * 0.5 + 0.5) * 0.85,
      p: i * 1.7,
      s: 0.8 + ((i * 7) % 5) * 0.25,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    jarX = jarTarget = W / 2;
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const jarSize = () => {
      const jw = Math.min(92, Math.max(58, W * 0.24));
      return { jw, jh: jw * 1.15, neck: jw * 0.78 };
    };
    const floorY = () => H - Math.max(12, H * 0.045);

    const ensureAudio = () => {
      if (audio || !soundRef.current) return;
      try {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) audio = new Ctor();
      } catch {
        audio = null;
      }
    };
    const ding = (step: number, gain?: number) => {
      if (!soundRef.current || !audio) return;
      try {
        if (audio.state === "suspended") void audio.resume();
        chime(audio, step, gain);
      } catch {
        /* sound is a nicety, never a requirement */
      }
    };

    const spawn = () => {
      const r = Math.min(24, Math.max(15, W * 0.058));
      // most stars fall anywhere, some drift near the jar so the game stays kind
      const nearJar = Math.random() < 0.4;
      const { jw } = jarSize();
      const x0 = nearJar
        ? Math.min(W - r - 6, Math.max(r + 6, jarX + (Math.random() - 0.5) * jw * 3.2))
        : r + 6 + Math.random() * (W - 2 * r - 12);
      const speedUp = 1 + count * 0.03;
      stars.push({
        x0,
        x: x0,
        y: -r,
        vy: (H / 3.3) * (0.85 + Math.random() * 0.4) * speedUp,
        r,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 1.6,
        amp: 4 + Math.random() * 9,
        freq: 1 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? COLORS[0]!,
        resolved: false,
      });
    };

    const burst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
        const sp = 40 + Math.random() * 70;
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color });
      }
    };

    const finish = () => {
      state = "won";
      stars.length = 0;
      setPhase("won");
      useGiftStore.getState().setStarsWon();
      [0, 2, 4, 5].forEach((n, i) => window.setTimeout(() => ding(n, 0.07), i * 140));
    };

    const start = () => {
      ensureAudio();
      stars.length = 0;
      sparks.length = 0;
      count = 0;
      spawnTimer = 0.3;
      state = "playing";
      setCaught(0);
      setPhase("playing");
    };
    startRef.current = start;

    const update = (dt: number) => {
      const { jw, neck } = jarSize();
      const speed = W * 0.9;
      if (keys.left) jarTarget -= speed * dt;
      if (keys.right) jarTarget += speed * dt;
      jarTarget = Math.min(W - jw / 2 - 4, Math.max(jw / 2 + 4, jarTarget));
      jarX += (jarTarget - jarX) * (1 - Math.exp(-14 * dt));

      if (state === "playing") {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawn();
          spawnTimer = Math.max(0.5, 0.95 - count * 0.035) * (0.8 + Math.random() * 0.4);
        }
        const mouthY = floorY() - jarSize().jh;
        for (let i = stars.length - 1; i >= 0; i--) {
          const s = stars[i]!;
          s.y += s.vy * dt;
          s.rot += s.vr * dt;
          s.x = s.x0 + Math.sin(time * s.freq + s.phase) * s.amp;
          if (!s.resolved && s.y >= mouthY) {
            s.resolved = true;
            if (Math.abs(s.x - jarX) <= neck / 2 + s.r * 0.3) {
              stars.splice(i, 1);
              burst(jarX, mouthY, s.color);
              count += 1;
              setCaught(count);
              ding(count - 1);
              if (count >= STAR_GAME_TARGET) {
                finish();
                break;
              }
              continue;
            }
          }
          if (s.y > H + s.r) stars.splice(i, 1);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]!;
        p.life -= dt * 1.6;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 140 * dt;
        if (p.life <= 0) sparks.splice(i, 1);
      }
    };

    const draw = () => {
      // paper sky
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#faf3e8");
      g.addColorStop(1, "#efdcd9");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      for (const t of twinkles) {
        const a = 0.22 + 0.2 * Math.sin(time * 1.4 + t.p);
        ctx.fillStyle = `rgba(${INK},${a * 0.6})`;
        ctx.beginPath();
        ctx.arc(t.x * W, t.y * H, t.s, 0, Math.PI * 2);
        ctx.fill();
      }

      // shelf
      const fy = floorY();
      ctx.fillStyle = "#e6d4c0";
      ctx.fillRect(0, fy, W, H - fy);
      ctx.strokeStyle = `rgba(${INK},0.18)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, fy + 0.5);
      ctx.lineTo(W, fy + 0.5);
      ctx.stroke();

      // falling stars (behind the jar)
      for (const s of stars) {
        const fade = s.y > fy ? Math.max(0, 1 - (s.y - fy) / (s.r * 2)) : 1;
        drawStar(ctx, s.x, s.y, s.r, s.rot, s.color, fade);
      }

      // the jar
      const { jw, jh, neck } = jarSize();
      const left = jarX - jw / 2;
      const right = jarX + jw / 2;
      const nl = jarX - neck / 2;
      const nr = jarX + neck / 2;
      const top = fy - jh;
      const shoulder = top + jh * 0.22;
      const shoulderEnd = shoulder + jh * 0.1;
      const bottom = fy;

      // stars resting inside
      const rr = jw * 0.115;
      for (let i = 0; i < count && i < rest.length; i++) {
        const q = rest[i]!;
        const col = i % 3;
        const row = Math.floor(i / 3);
        drawStar(ctx, jarX + (col - 1) * jw * 0.27 + q.dx * jw, bottom - 7 - rr - row * rr * 1.45 + q.dy * jw, rr, q.rot, q.color);
      }

      ctx.beginPath();
      ctx.moveTo(nl, top);
      ctx.lineTo(nl, shoulder - 3);
      ctx.quadraticCurveTo(nl, shoulder, left, shoulderEnd);
      ctx.lineTo(left, bottom - 9);
      ctx.quadraticCurveTo(left, bottom, left + 9, bottom);
      ctx.lineTo(right - 9, bottom);
      ctx.quadraticCurveTo(right, bottom, right, bottom - 9);
      ctx.lineTo(right, shoulderEnd);
      ctx.quadraticCurveTo(nr, shoulder, nr, shoulder - 3);
      ctx.lineTo(nr, top);
      ctx.fillStyle = "rgba(234,241,236,0.32)";
      ctx.fill();
      ctx.lineJoin = "round";
      ctx.strokeStyle = `rgba(${INK},0.55)`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // glass highlight
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left + 7, shoulderEnd + 8);
      ctx.lineTo(left + 7, bottom - 18);
      ctx.stroke();
      // rim
      ctx.fillStyle = "#c7a58b";
      ctx.beginPath();
      ctx.roundRect(nl - 3, top - 4, neck + 6, 6, 3);
      ctx.fill();

      // sparkles from caught stars
      for (const p of sparks) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = `rgba(${INK},0.6)`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      update(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      jarTarget = e.clientX - rect.left;
    };
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture?.(e.pointerId);
      onPointer(e);
    };
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") {
        keys.left = down;
        if (state === "playing") e.preventDefault();
      } else if (k === "arrowright" || k === "d") {
        keys.right = down;
        if (state === "playing") e.preventDefault();
      }
    };
    const kd = onKey(true);
    const ku = onKey(false);

    canvas.addEventListener("pointermove", onPointer);
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      void audio?.close();
    };
  }, []);

  const left = STAR_GAME_TARGET - caught;

  return (
    <div>
      <div className="flex flex-col items-center gap-2" aria-live="polite">
        <div className="flex items-center gap-1.5" aria-hidden>
          {Array.from({ length: STAR_GAME_TARGET }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                i < caught ? "bg-[#722f40]" : "bg-[#722f40]/20"
              }`}
            />
          ))}
        </div>
        <p className="caps text-[#722f40]">
          {caught} of {STAR_GAME_TARGET} caught · {left === 0 ? "none left" : `${left} left`}
        </p>
      </div>

      <div className="relative mt-3 aspect-[3/3] w-full overflow-hidden rounded-xl border border-[#722f40]/15 md:aspect-[4/5]">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label="star catching game" />

        <AnimatePresence>
          {phase !== "playing" && (
            <motion.div
              key={phase}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#faf3e8]/80 px-6 text-center backdrop-blur-[1.5px]"
            >
              {phase === "ready" ? (
                <>
                  <p className="font-display text-xl italic leading-snug text-[#5c4148]">
                    slide the jar to catch
                    <br />
                    the falling stars.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-display text-2xl italic text-[#722f40]">all {STAR_GAME_TARGET} caught.</p>
                  <p className="font-hand text-xl leading-snug text-[#41343a]">{WIN_NOTE}</p>
                </>
              )}
              <button
                onClick={() => startRef.current()}
                className="caps mt-1 rounded-full bg-[#722f40] px-5 py-2.5 text-[#f7f0e3] shadow-[0_10px_24px_-10px_rgba(114,47,64,0.9)] transition-transform duration-150 hover:scale-[1.03] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#722f40]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf3e8]"
              >
                {phase === "ready" ? "begin" : "catch them again"}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </div>
  );
}
