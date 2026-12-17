import * as THREE from "three";

/**
 * Procedural canvas textures — no external image assets required.
 * Everything (paper grain, wood tabletop, botanical print, handwriting)
 * is drawn at runtime and cached per session.
 */

const cache = new Map<string, THREE.CanvasTexture>();

function cached(key: string, make: (w: number, h: number) => HTMLCanvasElement): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = make(512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

function createCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d") as CanvasRenderingContext2D };
}

function addGrain(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] = (d[i] ?? 0) + n;
    d[i + 1] = (d[i + 1] ?? 0) + n;
    d[i + 2] = (d[i + 2] ?? 0) + n;
  }
  ctx.putImageData(img, 0, 0);
}

function drawLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  angle: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -len * 0.3, len, 0);
  ctx.quadraticCurveTo(len * 0.45, len * 0.3, 0, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,80,60,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(len * 0.95, 0);
  ctx.stroke();
  ctx.restore();
}

/** Warm cream paper with fibres and grain. */
export function paperTexture(base = "#f5ebdd", fiberColor = "rgba(150,120,95,0.35)") {
  return cached(`paper-${base}-${fiberColor}`, (w, h) => {
    const { c, ctx } = createCanvas(w, h);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 320; i++) {
      ctx.strokeStyle = Math.random() > 0.5 ? fiberColor : "rgba(255,255,255,0.5)";
      ctx.lineWidth = Math.random() * 0.45 + 0.15;
      const x = Math.random() * w;
      const y = Math.random() * h;
      const a = Math.random() * Math.PI;
      const l = 2 + Math.random() * 10;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
    addGrain(ctx, w, h, 14);
    return c;
  });
}

/** Warm wooden tabletop, single non-repeating tile mapped across the floor disc. */
export function woodTexture() {
  return cached("wood", (w, h) => {
    const { c, ctx } = createCanvas(w, h);
    ctx.fillStyle = "#d8c5ac";
    ctx.fillRect(0, 0, w, h);

    // planks (seams run along the v axis)
    const plankW = w / 6;
    for (let p = 0; p < 6; p++) {
      ctx.fillStyle = p % 2 === 0 ? "rgba(255,244,230,0.05)" : "rgba(96,64,44,0.05)";
      ctx.fillRect(p * plankW, 0, plankW, h);
      ctx.strokeStyle = "rgba(74,50,36,0.12)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(p * plankW, 0);
      ctx.lineTo(p * plankW, h);
      ctx.stroke();
    }

    // grain lines along the planks
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * w;
      ctx.strokeStyle =
        Math.random() > 0.45
          ? `rgba(90,60,40,${0.04 + Math.random() * 0.09})`
          : `rgba(255,240,220,${0.04 + Math.random() * 0.08})`;
      ctx.lineWidth = 0.6 + Math.random() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, -10);
      const drift = (Math.random() - 0.5) * 40;
      ctx.bezierCurveTo(x + drift, h * 0.3, x - drift, h * 0.6, x + drift * 0.4, h + 10);
      ctx.stroke();
    }

    // a couple of soft knots
    for (let k = 0; k < 3; k++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      for (let r = 12; r > 2; r -= 3) {
        ctx.strokeStyle = `rgba(84,55,38,${0.05 + (12 - r) * 0.012})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.7, r, 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    addGrain(ctx, w, h, 10);
    return c;
  });
}

/** Delicate botanical print for the lid patch. */
export function lidArtTexture() {
  return cached("lid-art", (w, h) => {
    const { c, ctx } = createCanvas(w, h);
    ctx.fillStyle = "#f4ecdc";
    ctx.fillRect(0, 0, w, h);
    addGrain(ctx, w, h, 10);

    // thin double frame
    ctx.strokeStyle = "rgba(114,47,64,0.7)";
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = "rgba(139,154,125,1)";
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // main sprig: gentle S-curve stem
    const sage = "#7f9070";
    const sageDark = "#5d6e51";
    ctx.strokeStyle = sageDark;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(70, h - 70);
    ctx.bezierCurveTo(150, h - 150, 240, 120, w - 80, 70);
    ctx.stroke();

    // leaves along the stem
    const leaves: [number, number, number][] = [
      [120, h - 118, -0.75],
      [155, h - 150, 2.5],
      [190, 300, -0.85],
      [235, 240, 2.4],
      [285, 185, -0.95],
      [335, 145, 2.3],
      [385, 110, -1.05],
      [430, 90, 2.2],
    ];
    leaves.forEach(([x, y, a], i) => drawLeaf(ctx, x, y, 44 + (i % 3) * 8, a, i % 2 ? sage : "#9caa8c"));

    // small dusty-rose blossom at the tip
    const bx = w - 78;
    const by = 68;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillStyle = i % 2 ? "#e8c7cb" : "#dfb3ba";
      ctx.beginPath();
      ctx.ellipse(bx + Math.cos(a) * 13, by + Math.sin(a) * 13, 11, 7, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#c7a58b";
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();

    // two tiny buds near the base
    ctx.fillStyle = "#a8b39a";
    ctx.beginPath();
    ctx.ellipse(95, h - 96, 9, 14, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(150, h - 66, 8, 12, 0.6, 0, Math.PI * 2);
    ctx.fill();

    return c;
  });
}

/** Faux handwriting on the letter paper (the readable text lives in the HTML overlay). */
export function letterPaperTexture() {
  return cached("letter-paper", (w, h) => {
    const { c, ctx } = createCanvas(w, h);
    ctx.fillStyle = "#f8f1e4";
    ctx.fillRect(0, 0, w, h);
    addGrain(ctx, w, h, 12);

    // faint ruled lines
    ctx.strokeStyle = "rgba(114,47,64,0.24)";
    ctx.lineWidth = 1;
    for (let y = 54; y < h - 20; y += 40) {
      ctx.beginPath();
      ctx.moveTo(34, y);
      ctx.lineTo(w - 34, y);
      ctx.stroke();
    }

    // little sprig doodle in the corner
    ctx.strokeStyle = "rgba(111,127,98,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w - 130, h - 60);
    ctx.quadraticCurveTo(w - 90, h - 95, w - 55, h - 120);
    ctx.stroke();
    drawLeaf(ctx, w - 112, h - 74, 26, -0.9, "rgba(139,154,125,0.9)");
    drawLeaf(ctx, w - 88, h - 96, 24, 2.3, "rgba(168,179,154,0.9)");
    drawLeaf(ctx, w - 70, h - 112, 22, -1.0, "rgba(139,154,125,0.9)");

    return c;
  });
}

/** Handwritten cassette inlay label. */
export function cassetteLabelTexture() {
  return cached("cassette-label", (w, h) => {
    const { c, ctx } = createCanvas(w, h);
    ctx.fillStyle = "#f7f0e2";
    ctx.fillRect(0, 0, w, h);
    addGrain(ctx, w, h, 12);

    ctx.strokeStyle = "rgba(114,47,64,0.6)";
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = "#722f40";
    ctx.font = "600 46px Caveat, 'Comic Sans MS', cursive";
    ctx.textBaseline = "middle";
    ctx.fillText("side a — for the quiet hours", 28, 52);

    ctx.strokeStyle = "rgba(114,47,64,0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(28, 84);
    ctx.lineTo(w - 28, 84);
    ctx.stroke();

    // squiggly track lines
    ctx.strokeStyle = "rgba(64,48,58,0.7)";
    ctx.lineWidth = 2.2;
    [116, 152].forEach((y, i) => {
      ctx.beginPath();
      ctx.moveTo(30, y);
      let x = 30;
      const end = i === 0 ? w - 120 : w - 190;
      while (x < end) {
        const step = 7 + Math.random() * 8;
        ctx.quadraticCurveTo(x + step * 0.5, y + (Math.random() > 0.5 ? -6 : 5), x + step, y);
        x += step;
      }
      ctx.stroke();
    });

    ctx.fillStyle = "rgba(114,47,64,0.75)";
    ctx.font = "500 30px Caveat, 'Comic Sans MS', cursive";
    ctx.fillText("no. 04", w - 110, h - 36);

    return c;
  });
}

/** Dusty-rose lining for the inside of the box. */
export function liningTexture() {
  return cached("lining", (w, h) => {
    const { c, ctx } = createCanvas(w, h);
    ctx.fillStyle = "#e8c7cb";
    ctx.fillRect(0, 0, w, h);
    // tiny cross-hatch weave
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    for (let i = -h; i < w; i += 9) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(114,47,64,0.10)";
    for (let i = -h; i < w; i += 9) {
      ctx.beginPath();
      ctx.moveTo(i + h, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
    }
    addGrain(ctx, w, h, 10);
    return c;
  });
}
