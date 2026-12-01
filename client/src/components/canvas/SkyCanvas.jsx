import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DEMO_USER_LIST, OVERVIEW_CAMERA, resolvePlanetForMoment } from '../../config/demoUsers.js';
import { useSkyStore } from '../../store/useSkyStore.js';
import BackgroundStars from './BackgroundStars.jsx';
import MomentStar from './MomentStar.jsx';
import NebulaBackdrop from './NebulaBackdrop.jsx';
import ShootingStar from './ShootingStar.jsx';
import UserPlanet from './UserPlanet.jsx';

function createGlowSpriteTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const center = size / 2;

  const grad = ctx.createRadialGradient(center, center, 2, center, center, center);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.2, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.24)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function CameraNavigator({ controlsRef }) {
  const { camera } = useThree();
  const cameraGoal = useSkyStore((s) => s.cameraGoal);
  const zoomCommand = useSkyStore((s) => s.zoomCommand);
  const clearCameraGoal = useSkyStore((s) => s.clearCameraGoal);

  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalTarget = useMemo(() => new THREE.Vector3(), []);
  const offsetVec = useMemo(() => new THREE.Vector3(), []);
  const keysPressed = useRef(new Set());
  const lastZoomIdRef = useRef(0);

  // Keyboard WASD / Arrow navigation when no input/modal is open
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        keysPressed.current.add(key);
        useSkyStore.getState().clearCameraGoal();
        useSkyStore.getState().markInteracted();
      }
    };
    const onKeyUp = (e) => {
      keysPressed.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    // Handle HUD zoom buttons
    if (zoomCommand && zoomCommand.id !== lastZoomIdRef.current) {
      lastZoomIdRef.current = zoomCommand.id;
      clearCameraGoal();
      offsetVec.subVectors(camera.position, controls.target);
      const currentDist = offsetVec.length();
      const factor = zoomCommand.direction === 'in' ? 0.78 : 1.28;
      const nextDist = THREE.MathUtils.clamp(currentDist * factor, 4.5, 82);
      offsetVec.setLength(nextDist);
      camera.position.copy(controls.target).add(offsetVec);
      controls.update();
    }

    // Handle keyboard smooth flight
    if (keysPressed.current.size > 0) {
      const speed = 18 * Math.min(delta, 0.05);
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();

      if (keysPressed.current.has('w') || keysPressed.current.has('arrowup')) {
        camera.position.addScaledVector(forward, speed);
        controls.target.addScaledVector(forward, speed);
      }
      if (keysPressed.current.has('s') || keysPressed.current.has('arrowdown')) {
        camera.position.addScaledVector(forward, -speed);
        controls.target.addScaledVector(forward, -speed);
      }
      if (keysPressed.current.has('a') || keysPressed.current.has('arrowleft')) {
        camera.position.addScaledVector(right, -speed);
        controls.target.addScaledVector(right, -speed);
      }
      if (keysPressed.current.has('d') || keysPressed.current.has('arrowright')) {
        camera.position.addScaledVector(right, speed);
        controls.target.addScaledVector(right, speed);
      }
      controls.update();
      return;
    }

    // Smoothly fly camera to selected planet / star / overview
    if (cameraGoal) {
      goalPos.set(...cameraGoal.position);
      goalTarget.set(...cameraGoal.target);
      const alpha = 1 - Math.exp(-4.2 * Math.min(delta, 0.05));

      camera.position.lerp(goalPos, alpha);
      controls.target.lerp(goalTarget, alpha);
      controls.update();

      if (
        camera.position.distanceTo(goalPos) < 0.08 &&
        controls.target.distanceTo(goalTarget) < 0.08
      ) {
        clearCameraGoal();
      }
    }
  });

  return null;
}

function SkyScene() {
  const controlsRef = useRef(null);

  const mode = useSkyStore((s) => s.mode);
  const momentsById = useSkyStore((s) => s.momentsById);
  const momentIds = useSkyStore((s) => s.momentIds);
  const activeShootingIds = useSkyStore((s) => s.activeShootingIds);
  const shootingDelays = useSkyStore((s) => s.shootingDelays);

  const replayQueue = useSkyStore((s) => s.replayQueue);
  const replaySpawnedIds = useSkyStore((s) => s.replaySpawnedIds);
  const replayActiveShootingIds = useSkyStore((s) => s.replayActiveShootingIds);

  const completeShootingStar = useSkyStore((s) => s.completeShootingStar);
  const hoveredMomentId = useSkyStore((s) => s.hoveredMomentId);
  const hoveredPlanetKey = useSkyStore((s) => s.hoveredPlanetKey);
  const selectedMomentId = useSkyStore((s) => s.selectedMomentId);
  const isCreateModalOpen = useSkyStore((s) => s.isCreateModalOpen);
  const cameraGoal = useSkyStore((s) => s.cameraGoal);
  const markInteracted = useSkyStore((s) => s.markInteracted);
  const clearCameraGoal = useSkyStore((s) => s.clearCameraGoal);

  const sharedAssets = useMemo(() => {
    const sphereGeometry = new THREE.SphereGeometry(0.28, 16, 16);
    const glowTexture = createGlowSpriteTexture();
    return { sphereGeometry, glowTexture };
  }, []);

  useEffect(() => {
    return () => {
      sharedAssets.sphereGeometry.dispose();
      sharedAssets.glowTexture.dispose();
    };
  }, [sharedAssets]);

  const isAutoRotatePaused =
    hoveredMomentId !== null ||
    hoveredPlanetKey !== null ||
    selectedMomentId !== null ||
    isCreateModalOpen ||
    cameraGoal !== null;

  const { settledMoments, shootingMoments, planetCounts } = useMemo(() => {
    const counts = { lyra: 0, orion: 0 };
    for (const id of momentIds) {
      const m = momentsById[id];
      if (!m) continue;
      const p = resolvePlanetForMoment(m);
      counts[p.key] = (counts[p.key] || 0) + 1;
    }

    if (mode === 'replay') {
      const replayMap = new Map(replayQueue.map((m) => [m.moment_id, m]));
      const settled = [];
      const shooting = [];

      for (const id of replaySpawnedIds) {
        const m = replayMap.get(id);
        if (!m) continue;
        if (replayActiveShootingIds.has(id)) {
          shooting.push(m);
        } else {
          settled.push(m);
        }
      }
      return { settledMoments: settled, shootingMoments: shooting, planetCounts: counts };
    }

    const settled = [];
    const shooting = [];
    for (const id of momentIds) {
      const m = momentsById[id];
      if (!m) continue;
      if (activeShootingIds.has(id)) {
        shooting.push(m);
      } else {
        settled.push(m);
      }
    }
    return { settledMoments: settled, shootingMoments: shooting, planetCounts: counts };
  }, [
    mode,
    momentIds,
    momentsById,
    activeShootingIds,
    replayQueue,
    replaySpawnedIds,
    replayActiveShootingIds,
  ]);

  return (
    <>
      <ambientLight intensity={0.65} color="#CBD5E1" />
      <directionalLight position={[18, 22, 16]} intensity={1.85} color="#FFF8E7" />
      <pointLight position={[-25, -10, -10]} intensity={0.9} color="#818CF8" />

      <NebulaBackdrop />
      <BackgroundStars />

      {/* Two Demo User Planets */}
      {DEMO_USER_LIST.map((planet) => (
        <UserPlanet
          key={planet.key}
          planet={planet}
          memoryCount={planetCounts[planet.key] || 0}
        />
      ))}

      {/* Settled interactive memory stars */}
      {settledMoments.map((moment) => (
        <MomentStar
          key={`star-${moment.moment_id}`}
          moment={moment}
          sphereGeometry={sharedAssets.sphereGeometry}
          glowTexture={sharedAssets.glowTexture}
        />
      ))}

      {/* Orbiting & straying memory comets */}
      {shootingMoments.map((moment) => (
        <ShootingStar
          key={`shoot-${mode}-${moment.moment_id}`}
          moment={moment}
          delay={mode === 'live' ? shootingDelays[moment.moment_id] || 0 : 0}
          sphereGeometry={sharedAssets.sphereGeometry}
          glowTexture={sharedAssets.glowTexture}
          onComplete={completeShootingStar}
        />
      ))}

      <CameraNavigator controlsRef={controlsRef} />

      <OrbitControls
        ref={controlsRef}
        target={OVERVIEW_CAMERA.target}
        enableDamping
        dampingFactor={0.05}
        enablePan={true}
        enableZoom={true}
        minDistance={4.5}
        maxDistance={85}
        minPolarAngle={Math.PI * 0.12}
        maxPolarAngle={Math.PI * 0.88}
        autoRotate={!isAutoRotatePaused}
        autoRotateSpeed={0.25}
        onStart={() => {
          markInteracted();
          clearCameraGoal();
        }}
      />
    </>
  );
}

export default function SkyCanvas() {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 0 }}>
      <Canvas
        dpr={[1, 2]}
        camera={{
          position: OVERVIEW_CAMERA.position,
          fov: 55,
          near: 0.1,
          far: 320,
        }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <SkyScene />
      </Canvas>
    </div>
  );
}
