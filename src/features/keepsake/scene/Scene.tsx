import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { GiftBox } from "./GiftBox.tsx";
import { Ribbon } from "./Ribbon.tsx";
import { Letter } from "./keepsakes/Letter.tsx";
import { Bouquet } from "./keepsakes/Bouquet.tsx";
import { MemoryJar } from "./keepsakes/MemoryJar.tsx";
import { StarTin } from "./keepsakes/StarTin.tsx";
import { useGiftStore, Phase } from "../store/useGiftStore";
import { woodTexture } from "../utils/textures";
import { damp } from "../utils/anim";

const FOCUS_TARGET = new THREE.Vector3(0, 1.68, 1.3);
const BASE_DIR = new THREE.Vector3(0.38, 0.7, 1).normalize();
const OPEN_DIR = new THREE.Vector3(0.1, 1.6, 1).normalize();
const FOCUS_DIR = new THREE.Vector3(0, 0.07, 1).normalize();

function targetYForPhase(phase: Phase) {
  return phase === "open" ? 1.05 : 0.78;
}


function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as
    | { target: THREE.Vector3; enabled: boolean }
    | null;
  const phase = useGiftStore((s) => s.phase);
  const focused = useGiftStore((s) => s.focused);

  const returning = useRef(true);
  const wasFocused = useRef(false);
  const savedPos = useRef<THREE.Vector3 | null>(null);
  const savedTarget = useRef<THREE.Vector3 | null>(null);

  const aspect = size.width / Math.max(1, size.height);
  const fov = THREE.MathUtils.clamp(40 + Math.max(0, 1 - aspect) * 30, 40, 62);
  const tan = Math.tan((fov * Math.PI) / 360);
  const isOpen = phase === "open";
  const needW = isOpen ? 4.1 : 3.9;
  const needH = isOpen ? 4.2 : 3.2;
  const baseDist = Math.max(needW / (2 * tan * aspect), needH / (2 * tan), 4.6);
  const focusDist = Math.max(1.3 / (2 * tan * aspect), 1.5 / (2 * tan), 2.15);

  // phase change → reframe gently (unless mid-focus)
  useEffect(() => {
    const s = useGiftStore.getState();
    if (!s.focused) {
      savedPos.current = null;
      savedTarget.current = null;
      returning.current = true;
    }
  }, [phase]);

  useFrame((_, dt) => {
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (!controls) return;

    if (focused) {
      if (!wasFocused.current) {
        savedPos.current = camera.position.clone();
        savedTarget.current = controls.target.clone();
        wasFocused.current = true;
        returning.current = false;
      }
      const fx = FOCUS_TARGET.x + FOCUS_DIR.x * focusDist;
      const fy = FOCUS_TARGET.y + FOCUS_DIR.y * focusDist;
      const fz = FOCUS_TARGET.z + FOCUS_DIR.z * focusDist;
      camera.position.x = damp(camera.position.x, fx, 3.4, dt);
      camera.position.y = damp(camera.position.y, fy, 3.4, dt);
      camera.position.z = damp(camera.position.z, fz, 3.4, dt);
      controls.target.x = damp(controls.target.x, FOCUS_TARGET.x, 3.4, dt);
      controls.target.y = damp(controls.target.y, FOCUS_TARGET.y, 3.4, dt);
      controls.target.z = damp(controls.target.z, FOCUS_TARGET.z, 3.4, dt);
      // Disabled OrbitControls no longer points the camera at its target.
      camera.lookAt(controls.target);
      return;
    }

    if (wasFocused.current) {
      wasFocused.current = false;
      returning.current = true;
    }
    if (!returning.current) return;

    const ty = targetYForPhase(phase);
    const dir = phase === "open" ? OPEN_DIR : BASE_DIR;
    const gx = savedPos.current ? savedPos.current.x : dir.x * baseDist;
    const gy = savedPos.current ? savedPos.current.y : ty + dir.y * baseDist;
    const gz = savedPos.current ? savedPos.current.z : dir.z * baseDist;
    const tx = savedTarget.current ? savedTarget.current.x : 0;
    const tgy = savedTarget.current ? savedTarget.current.y : ty;
    const tz = savedTarget.current ? savedTarget.current.z : 0;

    camera.position.x = damp(camera.position.x, gx, 2.4, dt);
    camera.position.y = damp(camera.position.y, gy, 2.4, dt);
    camera.position.z = damp(camera.position.z, gz, 2.4, dt);
    controls.target.x = damp(controls.target.x, tx, 2.4, dt);
    controls.target.y = damp(controls.target.y, tgy, 2.4, dt);
    controls.target.z = damp(controls.target.z, tz, 2.4, dt);

    const done =
      camera.position.distanceTo(new THREE.Vector3(gx, gy, gz)) < 0.05 &&
      controls.target.distanceTo(new THREE.Vector3(tx, tgy, tz)) < 0.05;
    if (done) returning.current = false;
  });

  return null;
}

function Table() {
  const wood = woodTexture();
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[24, 64]} />
        <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.008} color="#f5ebdd" roughness={0.9} metalness={0} />
      </mesh>
      <ContactShadows
        position={[0, 0.012, 0]}
        opacity={0.34}
        scale={9}
        blur={2.8}
        far={2.4}
        resolution={512}
        color="#4b3327"
      />
    </>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.65} color="#fff3e4" />
      <directionalLight
        position={[-3.5, 7, 4.5]}
        intensity={1.65}
        color="#fff2dd"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={4}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={0.5}
        shadow-camera-far={22}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[-5.5, 4, -3.5]} intensity={0.55} color="#e3ead9" />
      <Environment resolution={128} frames={1}>
        <Lightformer
          form="rect"
          intensity={2}
          position={[0, 6, 2]}
          rotation-x={Math.PI / 2}
          scale={[10, 8, 1]}
          color="#fff4e4"
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[-6, 3, -2]}
          rotation-y={Math.PI / 2}
          scale={[7, 6, 1]}
          color="#e9eef4"
        />
        <Lightformer
          form="rect"
          intensity={0.8}
          position={[5, 2, 4]}
          rotation-y={-Math.PI / 4}
          scale={[5, 5, 1]}
          color="#f6e3e4"
        />
      </Environment>
    </>
  );
}

/** Reactive wrapper — OrbitControls `enabled` tracks the store. */
function Controls() {
  const focused = useGiftStore((s) => s.focused);
  return (
    <OrbitControls
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.55}
      zoomSpeed={0.6}
      minDistance={1.9}
      maxDistance={13}
      minPolarAngle={0.32}
      maxPolarAngle={1.45}
      enabled={!focused}
    />
  );
}

function FrameReady() {
  const signaled = useRef(false);
  useFrame(() => {
    if (!signaled.current) {
      signaled.current = true;
      useGiftStore.getState().setSceneReady();
    }
  });
  return null;
}

function SceneContentsWithControls() {
  return (
    <>
      <FrameReady />
      <fog attach="fog" args={["#ecdfcd", 13, 30]} />
      <Lights />
      <Table />
      <GiftBox />
      <Ribbon />
      <Letter />
      <Bouquet />
      <MemoryJar />
      <StarTin />
      <CameraRig />
      <Controls />
    </>
  );
}

export function Experience() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 40, near: 0.1, far: 80, position: [1.4, 3.4, 7] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
      }}
    >
      <Suspense fallback={null}>
        <SceneContentsWithControls />
      </Suspense>
    </Canvas>
  );
}
