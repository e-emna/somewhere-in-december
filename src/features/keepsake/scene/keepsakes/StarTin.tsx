import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useGiftStore } from "../../store/useGiftStore";
import { paperTexture } from "../../utils/textures";
import { damp, dampV3, dampE, easeOutBack, setCursor } from "../../utils/anim";

const HOME: { pos: [number, number, number]; rot: [number, number, number] } = {
  pos: [0.55, 0.33, -0.32],
  rot: [0, 0.25, 0],
};

const STAGE_ROT: [number, number, number] = [1.12, 0, 0];
const STAGE_BASE = { x: 0, y: 1.68, z: 1.32 };

const DESKTOP_CARD_PX = 464;
const DESKTOP_BREAKPOINT = 768;


function stageLayout(width: number, height: number) {
  const aspect = width / Math.max(1, height);
  const fov = THREE.MathUtils.clamp(40 + Math.max(0, 1 - aspect) * 30, 40, 62);
  const tan = Math.tan((fov * Math.PI) / 360);
  const dist = Math.max(1.3 / (2 * tan * aspect), 1.5 / (2 * tan), 2.15);
  const visH = 2 * dist * tan;
  const visW = visH * aspect;

  if (width >= DESKTOP_BREAKPOINT) {
    const cx = (width - DESKTOP_CARD_PX) / 2 / width;
    return { x: STAGE_BASE.x + (cx - 0.5) * visW, y: STAGE_BASE.y, scale: 1.6 };
  }
  const cy = 0.2;
  const scale = Math.min(1.1, (0.3 * visH) / 0.55, (0.6 * visW) / 0.55);
  return { x: STAGE_BASE.x, y: STAGE_BASE.y + (0.5 - cy) * visH, scale };
}

function makeStarGeometry(outer: number, inner: number, depth: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.45,
    bevelSize: depth * 0.5,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function StarTin() {
  const focused = useGiftStore((s) => s.focused === "stars");
  const canFocus = useGiftStore((s) => s.phase === "open" && s.focused === null);
  const phase = useGiftStore((s) => s.phase);
  const won = useGiftStore((s) => s.starsWon);
  const size = useThree((s) => s.size);

  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const hover = useRef(0);
  const reveal = useRef(0);
  const stageScale = useRef(1);
  const openTime = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);

  const paper = paperTexture("#f3e6d8");
  const starGeo = useMemo(() => makeStarGeometry(0.115, 0.054, 0.018), []);
  const starMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#d98f9d", roughness: 0.6 });
    m.emissive = new THREE.Color("#ffe1a8");
    m.emissiveIntensity = 0;
    return m;
  }, []);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const s = useGiftStore.getState();
    if (s.phase === "open" && s.focused === null) s.focus("stars");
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
      reveal.current = Math.min(1, Math.max(0, (t - openTime.current - 0.4) / 0.7));
    } else {
      openTime.current = null;
      reveal.current = Math.max(0, reveal.current - dt * 3);
    }

    const stage = stageLayout(size.width, size.height);
    const target = focused
      ? { pos: [stage.x, stage.y, STAGE_BASE.z] as const, rot: STAGE_ROT }
      : { pos: HOME.pos, rot: HOME.rot };

    if (outer.current) {
      dampV3(outer.current.position, target.pos[0], target.pos[1], target.pos[2], 4.2, dt);
      dampE(outer.current.rotation, target.rot[0], target.rot[1], target.rot[2], 4.2, dt);
      hover.current = damp(hover.current, hovered ? 1 : 0, 8, dt);
      stageScale.current = damp(stageScale.current, focused ? stage.scale : 1, 4.2, dt);
      const pop = 0.84 + 0.16 * easeOutBack(reveal.current);
      outer.current.scale.setScalar(pop * stageScale.current * (1 + 0.05 * hover.current));
    }
    if (inner.current) {
      if (focused) inner.current.rotation.y += dt * 0.5;
    }
    if (lid.current) {
      const lift = (hovered && !focused ? 0.03 : 0) + (focused ? 0.012 : 0);
      lid.current.position.y = damp(lid.current.position.y, lift, 8, dt);
    }
    const glow = won ? 0.45 + 0.15 * Math.sin(t * 2) : focused ? 0.08 : 0;
    starMat.emissiveIntensity = damp(starMat.emissiveIntensity, glow, 5, dt);
  });

  return (
    <group ref={outer} position={HOME.pos} rotation={HOME.rot} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
      <group ref={inner}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.25, 0.25, 0.15, 56]} />
          <meshStandardMaterial color="#e8c7cb" bumpMap={paper} bumpScale={0.004} roughness={0.55} metalness={0.04} />
        </mesh>
        <mesh castShadow>
          <cylinderGeometry args={[0.2515, 0.2515, 0.05, 56, 1, true]} />
          <meshStandardMaterial color="#f5ebdd" map={paper} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        {[-0.022, 0.022].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.2522, 0.0016, 6, 64]} />
            <meshStandardMaterial color="#722f40" roughness={0.6} />
          </mesh>
        ))}

        {/* lid */}
        <group ref={lid}>
          <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.262, 0.262, 0.04, 56]} />
            <meshStandardMaterial color="#f5ebdd" bumpMap={paper} bumpScale={0.004} roughness={0.5} metalness={0.04} />
          </mesh>
          <mesh position={[0, 0.116, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.262, 0.008, 10, 64]} />
            <meshStandardMaterial color="#efe0cf" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.1165, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.22, 56]} />
            <meshStandardMaterial color="#e8c7cb" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={starGeo} material={starMat} castShadow />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.18, 0.121, Math.sin(a) * 0.18]}>
                <sphereGeometry args={[0.0065, 10, 8]} />
                <meshStandardMaterial color="#fff7ea" roughness={0.6} />
              </mesh>
            );
          })}
        </group>
      </group>
    </group>
  );
}
