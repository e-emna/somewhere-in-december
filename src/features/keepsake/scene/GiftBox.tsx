import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useGiftStore } from "../store/useGiftStore";
import { paperTexture, lidArtTexture, liningTexture } from "../utils/textures";
import { damp, setCursor } from "../utils/anim";

const LID_OPEN_ANGLE = -2.42;

export function GiftBox() {
  const phase = useGiftStore((s) => s.phase);
  const lidGroup = useRef<THREE.Group>(null);
  const openAmt = useRef(0);
  const [hovered, setHovered] = useState(false);
  const finished = useRef(false);

  const outerPaper = paperTexture("#f2e6d4");
  const lidPaper = paperTexture("#efe1cd");
  const lining = liningTexture();
  const lidArt = lidArtTexture();

  const canOpen = phase === "untied";
  const isOpening = phase === "opening" || phase === "open"; 
  useEffect(() => {
    if (phase !== "opening") return;
    const id = window.setTimeout(() => useGiftStore.getState().finishOpen(), 2600);
    return () => window.clearTimeout(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "open") finished.current = false;
  }, [phase]);

  useFrame((_, dt) => {
    let target = 0;
    if (isOpening) target = 1;
    else if (canOpen && hovered) target = 0.045;

    openAmt.current = damp(openAmt.current, target, 3.4, dt);
    if (lidGroup.current) {
      lidGroup.current.rotation.x = LID_OPEN_ANGLE * openAmt.current;
    }
    if (phase === "opening" && !finished.current && openAmt.current > 0.97) {
      finished.current = true;
      useGiftStore.getState().finishOpen();
    }
  });

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!canOpen) return;
    setHovered(true);
    setCursor("pointer");
  };
  const handleOut = () => {
    setHovered(false);
    setCursor("");
  };
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (canOpen) useGiftStore.getState().openBox();
  };

  const wallMat = (
    <meshStandardMaterial map={outerPaper} bumpMap={outerPaper} bumpScale={0.012} color="#fff8ee" roughness={0.88} metalness={0} />
  );

  return (
    <group>
      {/* base: floor slab + four walls */}
      <group
        onPointerMove={handleOver}
        onPointerOut={handleOut}
        onClick={handleClick}
      >
        <RoundedBox args={[2.4, 0.18, 1.7]} radius={0.04} smoothness={3} position={[0, 0.09, 0]} castShadow receiveShadow>
          {wallMat}
        </RoundedBox>

        {/* front / back walls */}
        <mesh position={[0, 0.59, 0.805]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 0.82, 0.09]} />
          {wallMat}
        </mesh>
        <mesh position={[0, 0.59, -0.805]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 0.82, 0.09]} />
          {wallMat}
        </mesh>
        {/* side walls */}
        <mesh position={[1.155, 0.59, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.09, 0.82, 1.52]} />
          {wallMat}
        </mesh>
        <mesh position={[-1.155, 0.59, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.09, 0.82, 1.52]} />
          {wallMat}
        </mesh>

        {/* interior lining (visible only from inside) */}
        <mesh position={[0, 0.55, 0]} receiveShadow>
          <boxGeometry args={[2.21, 0.73, 1.43]} />
          <meshStandardMaterial map={lining} side={THREE.BackSide} roughness={0.95} />
        </mesh>
      </group>

      {/* A narrow rolled-paper rim gives the box a tangible edge. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[0, 1.005, side * 0.805]} castShadow>
            <boxGeometry args={[2.4, 0.025, 0.095]} />
            {wallMat}
          </mesh>
          <mesh position={[side * 1.155, 1.005, 0]} castShadow>
            <boxGeometry args={[0.095, 0.025, 1.52]} />
            {wallMat}
          </mesh>
        </group>
      ))}

      {/* lid — hinged along the back edge */}
      <group
        ref={lidGroup}
        position={[0, 1.0, -0.91]}
        onPointerMove={handleOver}
        onPointerOut={handleOut}
        onClick={handleClick}
      >
        <RoundedBox
          args={[2.5, 0.3, 1.82]}
          radius={0.045}
          smoothness={3}
          position={[0, 0.15, 0.91]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial map={lidPaper} bumpMap={lidPaper} bumpScale={0.009} color="#fff8ee" roughness={0.85} metalness={0} />
        </RoundedBox>

        {/* botanical print patch on top of the lid */}
        <mesh position={[0, 0.306, 0.91]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1.7, 1.12]} />
          <meshStandardMaterial map={lidArt} roughness={0.9} />
        </mesh>

        {/* soft lining on the underside of the lid */}
        <mesh position={[0, -0.004, 0.91]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.3, 1.62]} />
          <meshStandardMaterial map={lining} side={THREE.DoubleSide} roughness={0.95} />
        </mesh>
      </group>

    </group>
  );
}
