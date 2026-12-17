import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useGiftStore } from "../../store/useGiftStore";
import { paperTexture, letterPaperTexture } from "../../utils/textures";
import { damp, dampV3, dampE, easeOutBack, setCursor } from "../../utils/anim";

const HOME = { pos: [-0.6, 0.19, -0.35] as const, rot: [0, -0.13, 0] as const };
const STAGE = { pos: [-0.4, 1.82, 1.3] as const, rot: [Math.PI / 2 - 0.12, 0, 0] as const };

const DESKTOP_CARD_PX = 432;
const DESKTOP_BREAKPOINT = 768;

function stageLayout(width: number, height: number) {
  const aspect = width / Math.max(1, height);
  const fov = THREE.MathUtils.clamp(40 + Math.max(0, 1 - aspect) * 30, 40, 62);
  const tan = Math.tan((fov * Math.PI) / 360);
  const dist = Math.max(1.3 / (2 * tan * aspect), 1.5 / (2 * tan), 2.15);
  const visH = 2 * dist * tan; // world height visible at the letter's distance
  const visW = visH * aspect;

  if (width >= DESKTOP_BREAKPOINT) {
    const cx = (width - DESKTOP_CARD_PX) / 2 / width; // centre of the free area, 0..1 from the left
    return { x: (cx - 0.5) * visW, y: STAGE.pos[1], scale: 1 };
  }
  // phone: reading card takes the lower ~half, so the letter lives in the top half
  const cy = 0.245; // vertical centre of the letter, 0 = top of the screen, 1 = bottom
  const scale = Math.min(1, (0.44 * visH) / 1.2, (0.94 * visW) / 1.05);
  return { x: 0, y: STAGE.pos[1] + (0.5 - cy) * visH, scale };
}

/** Folded letter that lifts out of the box and unfolds for reading. */
export function Letter() {
  const size = useThree((s) => s.size);
  const stageScale = useRef(1);
  const phase = useGiftStore((s) => s.phase);
  const focused = useGiftStore((s) => s.focused === "letter");
  const canFocus = useGiftStore((s) => s.phase === "open" && s.focused === null);

  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const hinge = useRef<THREE.Group>(null);
  const hover = useRef(0);
  const reveal = useRef(0);
  const openTime = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);

  const paper = paperTexture("#f8f1e4");
  const handwriting = letterPaperTexture();
  const sealGeometry = useMemo(() => {
    const outline = new THREE.Shape();
    for (let i = 0; i <= 48; i++) {
      const a = i / 48 * Math.PI * 2;
      const r = 0.082 + Math.sin(a * 7) * 0.003 + Math.cos(a * 5) * 0.004;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) outline.moveTo(x, y); else outline.lineTo(x, y);
    }
    return new THREE.ExtrudeGeometry(outline, { depth: 0.014, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, steps: 1 });
  }, []);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const s = useGiftStore.getState();
    if (s.phase === "open" && s.focused === null) s.focus("letter");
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

    // staggered reveal once the lid is open
    if (phase === "open") {
      if (openTime.current === null) openTime.current = t;
      const elapsed = t - openTime.current - 0.02;
      reveal.current = Math.min(1, Math.max(0, elapsed / 0.7));
    } else {
      openTime.current = null;
      reveal.current = Math.max(0, reveal.current - dt * 3);
    }

    const stage = stageLayout(size.width, size.height);
    const target = focused ? { pos: [stage.x, stage.y, STAGE.pos[2]] as const, rot: STAGE.rot } : HOME;
    if (outer.current) {
      dampV3(outer.current.position, target.pos[0], target.pos[1], target.pos[2], 4.4, dt);
      dampE(outer.current.rotation, target.rot[0], target.rot[1], target.rot[2], 4.4, dt);

      hover.current = damp(hover.current, hovered ? 1 : 0, 8, dt);
      stageScale.current = damp(stageScale.current, focused ? stage.scale : 1, 4.4, dt);
      const pop = 0.88 + 0.12 * easeOutBack(reveal.current);
      outer.current.scale.setScalar(pop * stageScale.current * (1 + 0.05 * hover.current));
    }
    if (hinge.current) {
      const foldTarget = focused ? 0 : Math.PI;
      hinge.current.rotation.x = damp(hinge.current.rotation.x, foldTarget, 5, dt);
    }
    if (inner.current) {
      const floatY = focused ? Math.sin(t * 1.15) * 0.018 : 0;
      const floatZ = focused ? Math.sin(t * 0.8 + 1) * 0.02 : 0;
      inner.current.position.y = damp(inner.current.position.y, floatY, 6, dt);
      inner.current.rotation.z = damp(inner.current.rotation.z, floatZ, 6, dt);
    }
  });

  const mat = (
    <meshStandardMaterial map={paper} bumpMap={paper} bumpScale={0.006} color="#fffaf2" roughness={0.95} metalness={0} />
  );

  return (
    <group ref={outer} position={HOME.pos} rotation={[...HOME.rot] as [number, number, number]} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
      <group ref={inner}>
        {/* bottom panel */}
        <mesh position={[0, 0, 0.3]} castShadow receiveShadow>
          <boxGeometry args={[1.05, 0.02, 0.6]} />
          {mat}
        </mesh>
        <mesh position={[0, 0.011, 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.01, 0.56]} />
          <meshStandardMaterial map={handwriting} roughness={0.95} />
        </mesh>
        {/* top panel, hinged at the crease */}
        <group ref={hinge} position={[0, 0.032, 0]} rotation={[Math.PI, 0, 0]}>
          <mesh position={[0, 0, -0.3]} castShadow receiveShadow>
            <boxGeometry args={[1.05, 0.02, 0.6]} />
            {mat}
          </mesh>
          <mesh position={[0, -0.011, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.01, 0.56]} />
            <meshStandardMaterial map={handwriting} roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.011, -0.3]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.01, 0.56]} />
            <meshStandardMaterial map={handwriting} roughness={0.95} />
          </mesh>
        </group>
        {/* burgundy band keeping the letter folded */}
        <mesh position={[-0.055, 0.052, 0.34]} rotation={[0, -0.65, 0]} castShadow>
          <boxGeometry args={[0.07, 0.012, 0.28]} />
          <meshStandardMaterial color="#b86c80" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.065, 0.28]} rotation={[-Math.PI / 2, 0, 0]} geometry={sealGeometry} castShadow>
          <meshStandardMaterial color="#b9687c" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.086, 0.28]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.045, 0.002, 6, 28, Math.PI]} />
          <meshStandardMaterial color="#965264" roughness={0.85} />
        </mesh>
        {/* generous tap target */}
        <mesh position={[0, 0.05, 0]} visible={false}>
          <boxGeometry args={[0.95, 0.1, 0.7]} />
        </mesh>
      </group>
    </group>
  );
}