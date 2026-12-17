import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { useGiftStore } from "../../store/useGiftStore";
import { paperTexture } from "../../utils/textures";
import { damp, dampV3, dampE, easeOutBack, setCursor, seededRandom } from "../../utils/anim";

const HOME = { pos: [0.2, 0.42, 0.58] as const, rot: [0, 0.5, -Math.PI / 2] as const };
const STAGE = { pos: [0, 1.2, 1.3] as const, rot: [0.2, 0.5, -0.14] as const };

/** Soft, muted palette (matches the rest of the keepsake box). */
const COLORS = {
  dustyRose: "#E3B9BF",
  roseInner: "#D6A3AD",
  cream: "#F7EFE3",
  creamInner: "#EBDCC6",
  beige: "#E6D3BF",
  sage: "#A8B39A",
  leaf: "#8FA382",
  leafDark: "#7F9370",
  gold: "#D8BE96",
  breath: "#F9F4EA",
};

/** The posy was modelled at ~0.2 units tall; scale it up to the keepsake's size. */
const S = 4.4;
/** Lifts the posy so the wrap tip sits on the group's origin. */
const TIP_OFFSET = 0.097;

type BloomKind = "rose" | "daisy" | "bud";
type Tone = "rose" | "cream" | "beige";

interface Stem {
  top: THREE.Vector3;
  mid: THREE.Vector3;
  quat: THREE.Quaternion;
  len: number;
  kind: BloomKind;
  tone: Tone;
  leaf: boolean;
  leafSide: number;
  roll: number;
}

interface Sprig {
  mid: THREE.Vector3;
  quat: THREE.Quaternion;
  len: number;
  dots: { p: THREE.Vector3; r: number }[];
}

type Mats = ReturnType<typeof makeMaterials>;

function makeMaterials(paper: THREE.Texture) {
  const std = (color: string, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  return {
    wrap: new THREE.MeshStandardMaterial({
      map: paper,
      bumpMap: paper,
      bumpScale: 0.01,
      roughness: 0.93,
      side: THREE.DoubleSide,
      color: "#FFF9F0",
    }),
    stem: std(COLORS.leaf, 0.9),
    leaf: std(COLORS.leafDark, 0.85, { side: THREE.DoubleSide }),
    tie: new THREE.MeshPhysicalMaterial({
      color: COLORS.dustyRose,
      roughness: 0.4,
      sheen: 1,
      sheenColor: new THREE.Color(COLORS.cream),
    }),
    roseOut: std(COLORS.dustyRose, 0.8),
    roseIn: std(COLORS.roseInner, 0.8),
    creamOut: std(COLORS.cream, 0.85),
    creamIn: std(COLORS.creamInner, 0.85),
    beigeOut: std(COLORS.beige, 0.85),
    beigeIn: std("#D9C1A8", 0.85),
    center: std(COLORS.gold, 0.9),
    bud: std(COLORS.sage, 0.85),
    breath: std(COLORS.breath, 0.9),
  };
}

function toneMats(tone: Tone, m: Mats) {
  if (tone === "rose") return { outer: m.roseOut, inner: m.roseIn };
  if (tone === "beige") return { outer: m.beigeOut, inner: m.beigeIn };
  return { outer: m.creamOut, inner: m.creamIn };
}

/** A ring of soft petals (flattened spheres) around the stem axis. */
function petalRing(
  count: number,
  radius: number,
  y: number,
  tilt: number,
  scale: [number, number, number],
  mat: THREE.Material,
  prefix: string,
  offset = 0
) {
  return Array.from({ length: count }, (_, i) => (
    <group key={`${prefix}-${i}`} rotation={[0, offset + (i / count) * Math.PI * 2, 0]}>
      <mesh position={[0, y, radius]} rotation={[tilt, 0, 0]} scale={scale} castShadow material={mat}>
        <sphereGeometry args={[0.011, 14, 10]} />
      </mesh>
    </group>
  ));
}

function renderBloom(stem: Stem, m: Mats) {
  const { outer, inner } = toneMats(stem.tone, m);

  if (stem.kind === "bud") {
    return (
      <group position={stem.top} rotation={[0, stem.roll, 0]}>
        <mesh rotation={[0.2, 0, 0.3]} scale={[0.65, 1.5, 0.65]} castShadow material={m.bud}>
          <sphereGeometry args={[0.009, 14, 10]} />
        </mesh>
        <mesh position={[0.002, 0.014, 0]} scale={[0.4, 0.75, 0.4]} castShadow material={outer}>
          <sphereGeometry args={[0.007, 12, 8]} />
        </mesh>
      </group>
    );
  }

  if (stem.kind === "daisy") {
    return (
      <group position={stem.top} rotation={[0.25, stem.roll, 0]}>
        {Array.from({ length: 12 }, (_, i) => (
          <group key={i} rotation={[0, (i / 12) * Math.PI * 2, 0]}>
            <mesh position={[0, 0.001, 0.0115]} rotation={[-0.12, 0, 0]} scale={[0.42, 0.28, 1.5]} castShadow material={i % 2 ? outer : inner}>
              <sphereGeometry args={[0.008, 10, 8]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.003, 0]} scale={[1, 0.8, 1]} castShadow material={m.center}>
          <sphereGeometry args={[0.0052, 14, 10]} />
        </mesh>
      </group>
    );
  }

  // rose: three overlapping rings of soft petals folding into a tight heart
  return (
    <group position={stem.top} rotation={[0.15, stem.roll, 0]}>
      {petalRing(8, 0.0115, 0.002, -0.55, [0.95, 0.4, 1.3], outer, "o")}
      {petalRing(6, 0.0075, 0.006, -0.9, [0.8, 0.36, 1.1], inner, "m", 0.3)}
      {petalRing(4, 0.0035, 0.01, -1.2, [0.65, 0.34, 0.9], outer, "i", 0.6)}
      <mesh position={[0, 0.0105, 0]} castShadow material={m.center}>
        <sphereGeometry args={[0.0035, 10, 8]} />
      </mesh>
    </group>
  );
}

/** Hand-tied posy: roses, daisies, buds and baby's breath in a cream paper cone. */
export function Bouquet() {
  const focused = useGiftStore((s) => s.focused === "bouquet");
  const canFocus = useGiftStore((s) => s.phase === "open" && s.focused === null);
  const phase = useGiftStore((s) => s.phase);

  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const hover = useRef(0);
  const reveal = useRef(0);
  const openTime = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);

  const paper = paperTexture("#f6efe2");
  const mats = useMemo(() => makeMaterials(paper), [paper]);

  const leafGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.011, 0.012, 0.03, 0);
    shape.quadraticCurveTo(0.011, -0.012, 0, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0012, bevelEnabled: false });
    geo.translate(0, 0, -0.0006);
    return geo;
  }, []);

  /** Sixteen main stems fanning out from the binding point, in two staggered rings. */
  const stems = useMemo<Stem[]>(() => {
    const rand = seededRandom(17);
    const up = new THREE.Vector3(0, 1, 0);
    const COUNT = 16;
    const kinds: BloomKind[] = ["rose", "rose", "daisy", "rose", "bud", "rose", "daisy", "rose"];
    const tones: Tone[] = ["rose", "cream", "rose", "beige", "rose", "cream"];
    return Array.from({ length: COUNT }, (_, i) => {
      const outerRing = i % 2 === 1;
      const a = (i / COUNT) * Math.PI * 2 + rand() * 0.3;
      const spread = outerRing ? 0.032 + rand() * 0.016 : 0.008 + rand() * 0.016;
      const len = (outerRing ? 0.08 : 0.105) + rand() * 0.035;
      const base = new THREE.Vector3(Math.cos(a) * 0.008, -0.02, Math.sin(a) * 0.008);
      const top = new THREE.Vector3(
        Math.cos(a) * spread + (rand() - 0.5) * 0.012,
        -0.02 + len,
        Math.sin(a) * spread + (rand() - 0.5) * 0.012
      );
      const dir = top.clone().sub(base);
      const kind = kinds[i % kinds.length] as BloomKind;
      return {
        top,
        mid: base.clone().add(top).multiplyScalar(0.5),
        quat: new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize()),
        len: dir.length(),
        kind,
        tone: (kind === "daisy" ? "cream" : tones[i % tones.length]) as Tone,
        leaf: rand() > 0.45,
        leafSide: rand() * Math.PI * 2,
        roll: rand() * Math.PI * 2,
      };
    });
  }, []);

  /** Airy baby's-breath sprigs between the blooms. */
  const sprigs = useMemo<Sprig[]>(() => {
    const rand = seededRandom(43);
    const up = new THREE.Vector3(0, 1, 0);
    return Array.from({ length: 10 }, () => {
      const a = rand() * Math.PI * 2;
      const spread = 0.016 + rand() * 0.036;
      const len = 0.075 + rand() * 0.05;
      const base = new THREE.Vector3(0, -0.02, 0);
      const top = new THREE.Vector3(Math.cos(a) * spread, -0.02 + len, Math.sin(a) * spread);
      const dir = top.clone().sub(base);
      const dots = Array.from({ length: 4 }, () => ({
        p: new THREE.Vector3(
          top.x + (rand() - 0.5) * 0.022,
          top.y + (rand() - 0.5) * 0.027,
          top.z + (rand() - 0.5) * 0.022
        ),
        r: 0.0022 + rand() * 0.0018,
      }));
      return {
        mid: base.clone().add(top).multiplyScalar(0.5),
        quat: new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize()),
        len: dir.length(),
        dots,
      };
    });
  }, []);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const s = useGiftStore.getState();
    if (s.phase === "open" && s.focused === null) s.focus("bouquet");
  };
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!canFocus) return;
    setHovered(true);
    setCursor("pointer");
  };
  const onOut = () => {
    setHovered(false);
    setCursor("");
  };

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (phase === "open") {
      if (openTime.current === null) openTime.current = t;
      reveal.current = Math.min(1, Math.max(0, (t - openTime.current - 0.14) / 0.7));
    } else {
      openTime.current = null;
      reveal.current = Math.max(0, reveal.current - dt * 3);
    }

    const target = focused ? STAGE : HOME;
    if (outer.current) {
      dampV3(outer.current.position, target.pos[0], target.pos[1], target.pos[2], 4.2, dt);
      dampE(outer.current.rotation, target.rot[0], target.rot[1], target.rot[2], 4.2, dt);
      hover.current = damp(hover.current, hovered ? 1 : 0, 8, dt);
      const pop = 0.86 + 0.14 * easeOutBack(reveal.current);
      outer.current.scale.setScalar(pop * (1 + 0.05 * hover.current));
    }
    if (inner.current) {
      const sway = focused ? Math.sin(t * 0.9) * 0.03 : 0;
      const swayZ = focused ? Math.sin(t * 0.7 + 0.6) * 0.025 : 0;
      inner.current.rotation.z = damp(inner.current.rotation.z, sway, 5, dt);
      inner.current.rotation.x = damp(inner.current.rotation.x, swayZ, 5, dt);
    }
  });

  return (
    <group ref={outer} position={[HOME.pos[0], HOME.pos[1], HOME.pos[2]]} rotation={[HOME.rot[0], HOME.rot[1], HOME.rot[2]]} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
      <group ref={inner}>
        <group scale={S} position={[0, TIP_OFFSET * S, 0]}>
          {/* stems, leaves and blooms */}
          {stems.map((s, i) => (
            <group key={i}>
              <mesh position={s.mid} quaternion={s.quat} castShadow material={mats.stem}>
                <cylinderGeometry args={[0.002, 0.0028, s.len, 8]} />
              </mesh>
              {s.leaf && (
                <group position={[s.mid.x, s.mid.y - 0.006, s.mid.z]} rotation={[0, s.leafSide, 0]}>
                  <mesh geometry={leafGeo} rotation={[-Math.PI / 2 + 0.9, 0, 0.0]} castShadow material={mats.leaf} />
                </group>
              )}
              {renderBloom(s, mats)}
            </group>
          ))}

          {/* baby's breath */}
          {sprigs.map((b, i) => (
            <group key={`b-${i}`}>
              <mesh position={b.mid} quaternion={b.quat} material={mats.stem}>
                <cylinderGeometry args={[0.001, 0.0014, b.len, 5]} />
              </mesh>
              {b.dots.map((d, j) => (
                <mesh key={j} position={d.p} material={mats.breath}>
                  <sphereGeometry args={[d.r, 10, 8]} />
                </mesh>
              ))}
            </group>
          ))}

          {/* paper wrap, two overlapping sheets */}
          <mesh position={[0, -0.045, 0]} castShadow receiveShadow material={mats.wrap}>
            <cylinderGeometry args={[0.04, 0.012, 0.1, 28, 1, true]} />
          </mesh>
          <mesh position={[0.004, -0.042, -0.004]} rotation={[0.05, 0.9, 0.06]} castShadow receiveShadow material={mats.wrap}>
            <cylinderGeometry args={[0.044, 0.014, 0.095, 28, 1, true]} />
          </mesh>

          {/* ribbon tie */}
          <mesh position={[0, -0.012, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={mats.tie}>
            <torusGeometry args={[0.038, 0.0038, 10, 36]} />
          </mesh>
          <mesh position={[0.008, -0.004, 0.036]} rotation={[0.4, 0.2, 0.5]} castShadow material={mats.tie}>
            <boxGeometry args={[0.012, 0.03, 0.002]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}