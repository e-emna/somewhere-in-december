import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useGiftStore } from "../store/useGiftStore";
import { damp, clamp01, easeInCubic, easeOutCubic, setCursor } from "../utils/anim";

/** A broad, folded satin strip rather than a tubular bow loop. */
function bowLoopGeometry() {
  const points: number[] = [];
  const indices: number[] = [];
  const segments = 48;
  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const x = Math.cos(t) * 0.22;
    const y = Math.sin(t) * 0.115;
    const z = Math.sin(t * 2) * 0.045;
    for (const side of [-1, 1]) {
      points.push(x, y + side * 0.012 * Math.cos(t), z + side * 0.065);
    }
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Burgundy satin ribbon: crossed straps over the lid plus a bow.
 * Untying: the bow unravels, the straps retract and fade, and the loosened
 * bow slides off and lands on the table in front of the box.
 */
export function Ribbon() {
  const phase = useGiftStore((s) => s.phase);
  const untied = phase !== "closed";

  const strapsRef = useRef<THREE.Group>(null);
  const bowRef = useRef<THREE.Group>(null);
  const loopL = useRef<THREE.Group>(null);
  const loopR = useRef<THREE.Group>(null);
  const startT = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);

  const loopGeometry = useMemo(bowLoopGeometry, []);

  const satin = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#722f40"),
        roughness: 0.28,
        side: THREE.DoubleSide,
        metalness: 0.02,
        sheen: 1,
        sheenColor: new THREE.Color("#c98b98"),
        sheenRoughness: 0.45,
        clearcoat: 0.18,
        clearcoatRoughness: 0.4,
      }),
    []
  );

  const strapMat = useMemo(() => {
    const m = satin.clone();
    m.transparent = true;
    m.opacity = 1;
    return m;
  }, [satin]);

  const hitMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    []
  );

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (useGiftStore.getState().phase === "closed") useGiftStore.getState().untie();
  };
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (useGiftStore.getState().phase !== "closed") return;
    setHovered(true);
    setCursor("pointer");
  };
  const onOut = () => {
    setHovered(false);
    setCursor("");
  };

  useFrame((state, dt) => {
    if (untied && startT.current === null) startT.current = state.clock.elapsedTime;
    const t = startT.current !== null ? state.clock.elapsedTime - startT.current : 0;

    // 1) bow unravels
    const loose = untied ? 1 : 0;
    if (loopL.current && loopR.current) {
      loopL.current.rotation.z = damp(loopL.current.rotation.z, 0.35 + 0.75 * loose, 4, dt);
      loopR.current.rotation.z = damp(loopR.current.rotation.z, -0.35 - 0.75 * loose, 4, dt);
      loopL.current.rotation.y = damp(loopL.current.rotation.y, -0.4 - 0.35 * loose, 4, dt);
      loopR.current.rotation.y = damp(loopR.current.rotation.y, 0.4 + 0.35 * loose, 4, dt);
      const s = 1 - 0.12 * loose;
      loopL.current.scale.setScalar(s);
      loopR.current.scale.setScalar(s);
    }

    // 2) straps retract upward and fade out
    const strapOut = untied ? clamp01((t - 0.15) / 0.8) : 0;
    const so = easeInCubic(strapOut);
    if (strapsRef.current) {
      strapsRef.current.scale.set(
        Math.max(0.001, 1 - so),
        Math.max(0.001, 1 - so * 0.92),
        Math.max(0.001, 1 - so)
      );
      strapsRef.current.position.y = so * 1.15;
      strapsRef.current.visible = strapOut < 0.99;
    }
    if (strapMat) {
      strapMat.opacity = 1 - easeOutCubic(strapOut);
    }

    // 3) loosened bow tumbles onto the table
    if (bowRef.current) {
      const p = untied ? easeInCubic(clamp01((t - 0.5) / 1.05)) : 0;
      const x = THREE.MathUtils.lerp(0, 0.62, easeOutCubic(p));
      const y = THREE.MathUtils.lerp(1.36, 0.075, p);
      const z = THREE.MathUtils.lerp(0, 1.78, easeOutCubic(p));
      bowRef.current.position.set(x, y, z);
      bowRef.current.rotation.x = THREE.MathUtils.lerp(0, -1.42, easeOutCubic(p));
      bowRef.current.rotation.y = THREE.MathUtils.lerp(0, 0.5, p);
      bowRef.current.rotation.z = THREE.MathUtils.lerp(0, 0.35, p);
      // tiny squash as it lands + gentle hover lift
      const squash = p > 0.92 ? 1 - Math.sin(((p - 0.92) / 0.08) * Math.PI) * 0.14 : 1;
      const hs = hovered ? 1.05 : 1;
      bowRef.current.scale.set(
        (1 + (1 - squash) * 0.5) * hs,
        squash * hs,
        (1 + (1 - squash) * 0.5) * hs
      );
    }
  });

  const strap = (args: [number, number, number], position: [number, number, number], rotation?: [number, number, number]) => (
    <mesh position={position} {...(rotation ? { rotation } : {})} castShadow receiveShadow material={strapMat}>
      <boxGeometry args={args} />
    </mesh>
  );

  return (
    <group>
      {/* straps wrapping the lid (world space, independent of the lid hinge) */}
      <group ref={strapsRef}>
        {/* top pieces */}
        {strap([2.56, 0.018, 0.24], [0, 1.31, 0])}
        {strap([0.24, 0.018, 1.86], [0, 1.31, 0])}
        {/* side pieces, hinged at the lid top so they retract upward */}
        <group position={[1.27, 1.3, 0]}>
          <mesh position={[-0.014, -0.45, 0]} rotation={[0, 0, -0.055]} castShadow receiveShadow material={strapMat}>
            <boxGeometry args={[0.05, 0.92, 0.24]} />
          </mesh>
        </group>
        <group position={[-1.27, 1.3, 0]}>
          <mesh position={[0.014, -0.45, 0]} rotation={[0, 0, 0.055]} castShadow receiveShadow material={strapMat}>
            <boxGeometry args={[0.05, 0.92, 0.24]} />
          </mesh>
        </group>
        <group position={[0, 1.3, 0.93]}>
          <mesh position={[0, -0.45, -0.025]} rotation={[0.055, 0, 0]} castShadow receiveShadow material={strapMat}>
            <boxGeometry args={[0.24, 0.92, 0.05]} />
          </mesh>
        </group>
        <group position={[0, 1.3, -0.93]}>
          <mesh position={[0, -0.45, 0.025]} rotation={[-0.055, 0, 0]} castShadow receiveShadow material={strapMat}>
            <boxGeometry args={[0.24, 0.92, 0.05]} />
          </mesh>
        </group>
      </group>

      {/* invisible click target over the lid straps — only while the ribbon is tied */}
      {phase === "closed" && (
        <group onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
          <mesh position={[0, 1.325, 0]} material={hitMat}>
            <boxGeometry args={[2.7, 0.2, 2]} />
          </mesh>
        </group>
      )}

      {/* the bow */}
      <group
        ref={bowRef}
        position={[0, 1.36, 0]}
        onClick={onClick}
        onPointerOver={onOver}
        onPointerOut={onOut}
      >
        {/* generous hit area for touch */}
        <mesh material={hitMat}>
          <sphereGeometry args={[0.4, 12, 12]} />
        </mesh>

        <RoundedBox args={[0.22, 0.13, 0.17]} radius={0.045} smoothness={3} material={satin} castShadow />

        <group ref={loopL} position={[-0.2, 0.04, 0]} rotation={[0, -0.4, 0.35]}>
          <mesh castShadow receiveShadow material={satin} geometry={loopGeometry} />
        </group>
        <group ref={loopR} position={[0.2, 0.04, 0]} rotation={[0, 0.4, -0.35]}>
          <mesh castShadow receiveShadow material={satin} geometry={loopGeometry} />
        </group>

        {/* tails draped over the lid */}
        <mesh position={[-0.08, -0.01, 0.3]} rotation={[0.22, 0.14, 0]} castShadow material={satin}>
          <boxGeometry args={[0.13, 0.012, 0.44]} />
        </mesh>
        <mesh position={[0.08, -0.01, 0.3]} rotation={[0.22, -0.14, 0]} castShadow material={satin}>
          <boxGeometry args={[0.13, 0.012, 0.44]} />
        </mesh>
      </group>
    </group>
  );
}
