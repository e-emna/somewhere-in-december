import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { useGiftStore } from "../../store/useGiftStore";
import { STAR_MESSAGES } from "../../data";
import { damp, dampV3, dampE, easeOutBack, setCursor, seededRandom } from "../../utils/anim";

const HOME = { pos: [-0.6, 0.2, 0.3] as const, rot: [0, 0, 0] as const };
const STAGE = { pos: [0, 1.38, 1.3] as const, rot: [0, 0, 0] as const };

const STAR_COLORS = ["#e8c7cb", "#f5ebdd", "#a8b39a", "#c7a58b", "#eed4d8", "#f7efe2"];

function makeStarGeometry() {
  const shape = new THREE.Shape();
  const outer = 0.05;
  const inner = 0.024;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 1, steps: 1 });
  geo.center();
  return geo;
}

interface StarPlacement {
  pos: [number, number, number];
  rot: [number, number, number];
}

/** Smallest allowed distance between two star centres (a star is ~0.058 across from its centre). */
const STAR_SPACING = 0.12;

function makeStarPlacements(count: number): StarPlacement[] {
  const rnd = seededRandom(42);
  const list: StarPlacement[] = [];
  let spacing = STAR_SPACING;
  for (let i = 0; i < count; i++) {
    let placed: StarPlacement | null = null;
    // keep drawing random spots until one is far enough from every star already in the jar;
    // if the jar is too crowded for the current spacing, relax it slightly and carry on
    while (!placed) {
      for (let attempt = 0; attempt < 200 && !placed; attempt++) {
        const y = 0.06 + rnd() * 0.34;
        const r = Math.sqrt(rnd()) * 0.12;
        const a = rnd() * Math.PI * 2;
        const pos: [number, number, number] = [Math.cos(a) * r, y, Math.sin(a) * r];
        const clear = list.every((o) => Math.hypot(o.pos[0] - pos[0], o.pos[1] - pos[1], o.pos[2] - pos[2]) >= spacing);
        if (clear) placed = { pos, rot: [rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI] };
      }
      if (!placed) spacing *= 0.95;
    }
    list.push(placed);
  }
  return list;
}

interface JarStarProps {
  geometry: THREE.BufferGeometry;
  color: string;
  placement: StarPlacement;
  index: number;
  read: boolean;
  selected: boolean;
  active: boolean;
  onPick: (e: ThreeEvent<MouseEvent>) => void;
  onHoverChange: (hovering: boolean) => void;
}

/** One clickable paper star: unread stars glow softly, the chosen one lifts and brightens. */
function JarStar({ geometry, color, placement, index, read, selected, active, onPick, onHoverChange }: JarStarProps) {
  const mesh = useRef<THREE.Mesh>(null);
  const hov = useRef(false);
  const scale = useRef(1);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.85 });
    m.emissive = new THREE.Color("#fff1d6");
    m.emissiveIntensity = 0;
    return m;
  }, [color]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const target = selected ? 1.4 : hov.current && active ? 1.22 : 1;
    scale.current = damp(scale.current, target, 9, dt);
    mesh.current?.scale.setScalar(scale.current);
    let glow = 0;
    if (active && selected) glow = 0.32;
    else if (active && hov.current) glow = 0.28;
    else if (active && !read) glow = 0.1 + 0.08 * Math.sin(t * 2.2 + index * 1.3);
    material.emissiveIntensity = damp(material.emissiveIntensity, glow, 8, dt);
  });

  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      position={placement.pos}
      rotation={placement.rot}
      onClick={onPick}
      onPointerOver={(e) => {
        if (!active) return;
        e.stopPropagation();
        hov.current = true;
        onHoverChange(true);
        setCursor("pointer");
      }}
      onPointerOut={() => {
        if (!hov.current) return;
        hov.current = false;
        onHoverChange(false);
        setCursor("");
      }}
    />
  );
}

/** Glass jar of folded paper stars — click a star inside the jar to read its note. */
export function MemoryJar() {
  const focused = useGiftStore((s) => s.focused === "jar");
  const canFocus = useGiftStore((s) => s.phase === "open" && s.focused === null);
  const phase = useGiftStore((s) => s.phase);

  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const hover = useRef(0);
  const reveal = useRef(0);
  const openTime = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const starHover = useRef(false);
  const selectedStar = useGiftStore((s) => s.selectedStar);
  const readStars = useGiftStore((s) => s.readStars);

  const starGeo = useMemo(() => makeStarGeometry(), []);
  // one star per note, so the counter in the card always matches what's in the jar
  const placements = useMemo(() => makeStarPlacements(STAR_MESSAGES.length), []);
  const glassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#eaf1ec"),
        transparent: true,
        opacity: 0.19,
        roughness: 0.08,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        side: THREE.DoubleSide,
        depthWrite: false,
        envMapIntensity: 1.3,
      }),
    []
  );
  const profile = useMemo(
    () =>
      [
        [0.004, 0.012],
        [0.13, 0.004],
        [0.168, 0.02],
        [0.183, 0.06],
        [0.185, 0.36],
        [0.176, 0.43],
        [0.13, 0.49],
        [0.104, 0.54],
        [0.1, 0.6],
        [0.116, 0.625],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    []
  );

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const s = useGiftStore.getState();
    // while the jar is held, let clicks fall through the glass to the stars inside
    if (s.focused === "jar") return;
    e.stopPropagation();
    if (s.phase === "open" && s.focused === null) s.focus("jar");
  };
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    if (useGiftStore.getState().focused === "jar") return;
    e.stopPropagation();
    if (!canFocus) return;
    setHovered(true);
    setCursor("pointer");
  };
  const onOut = () => {
    setHovered(false);
    setCursor("");
  };
  const onStar = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    if (useGiftStore.getState().focused !== "jar") return; // not held yet: the jar click handles it
    e.stopPropagation();
    useGiftStore.getState().selectStar(i);
  };

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (phase === "open") {
      if (openTime.current === null) openTime.current = t;
      reveal.current = Math.min(1, Math.max(0, (t - openTime.current - 0.26) / 0.7));
    } else {
      openTime.current = null;
      reveal.current = Math.max(0, reveal.current - dt * 3);
    }

    const target = focused ? STAGE : HOME;
    if (outer.current) {
      dampV3(outer.current.position, target.pos[0], target.pos[1], target.pos[2], 4.2, dt);
      dampE(outer.current.rotation, target.rot[0], target.rot[1], target.rot[2], 4.2, dt);
      hover.current = damp(hover.current, hovered ? 1 : 0, 8, dt);
      const pop = 0.84 + 0.16 * easeOutBack(reveal.current);
      outer.current.scale.setScalar(1.25 * pop * (1 + 0.05 * hover.current));
    }
    if (inner.current) {
      // slow turntable while inspected + gentle sway on hover
      if (focused && !starHover.current) inner.current.rotation.y += dt * 0.45;
      const sway = hovered && !focused ? Math.sin(t * 3.2) * 0.03 : 0;
      inner.current.rotation.z = damp(inner.current.rotation.z, sway, 7, dt);
    }
  });

  return (
    <group ref={outer} position={HOME.pos} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
      <group ref={inner}>
        {/* folded stars inside */}
        {placements.map((p, i) => (
          <JarStar
            key={i}
            index={i}
            geometry={starGeo}
            color={STAR_MESSAGES[i]?.color ?? STAR_COLORS[i % STAR_COLORS.length]!}
            placement={p}
            read={readStars.includes(i)}
            selected={selectedStar === i}
            active={focused}
            onPick={onStar(i)}
            onHoverChange={(h) => (starHover.current = h)}
          />
        ))}

        {/* glass body */}
        <mesh castShadow material={glassMat}>
          <latheGeometry args={[profile, 36]} />
        </mesh>

        {/* The lip and thick glass base catch the window light. */}
        {[0.026, 0.608].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[y < 0.1 ? 0.15 : 0.109, 0.012, 8, 36]} />
            <meshPhysicalMaterial color="#eaf1ec" transparent opacity={0.4} roughness={0.12} depthWrite={false} />
          </mesh>
        ))}

        {/* cork stopper */}
        <mesh position={[0, 0.655, 0]} castShadow>
          <cylinderGeometry args={[0.099, 0.112, 0.1, 22]} />
          <meshStandardMaterial color="#c7a58b" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.706, 0]} castShadow>
          <cylinderGeometry args={[0.088, 0.099, 0.024, 22]} />
          <meshStandardMaterial color="#bb987d" roughness={0.95} />
        </mesh>
      </group>
    </group>
  );
}