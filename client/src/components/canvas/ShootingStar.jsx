import { Trail } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { resolvePlanetForMoment } from '../../config/demoUsers.js';
import { useSkyStore } from '../../store/useSkyStore.js';

const ORBIT_DURATION = 2.8; // Seconds spent revolving around the user's planet
const STRAY_DURATION = 2.2; // Seconds spent straying off to final constellation star
const PULSE_DURATION = 0.35;
const WAKE_COUNT = 28;

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function createSparkleTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const center = size / 2;
  const grad = ctx.createRadialGradient(center, center, 0, center, center, center);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export default function ShootingStar({
  moment,
  delay = 0,
  sphereGeometry,
  glowTexture,
  onComplete,
}) {
  const headRef = useRef(null);
  const pulseSpriteRef = useRef(null);
  const wakeRef = useRef(null);
  const elapsedRef = useRef(0);
  const completedRef = useRef(false);
  const wakeIndexRef = useRef(0);

  // Pre-allocated vectors for zero per-frame allocations
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const prevPos = useMemo(() => new THREE.Vector3(), []);
  const tmpVel = useMemo(() => new THREE.Vector3(), []);

  const activeUserKey = useSkyStore.getState().activeUserKey;

  const trajectory = useMemo(() => {
    const planet = resolvePlanetForMoment(moment, activeUserKey);
    const planetPos = new THREE.Vector3(...planet.position);
    const endPos = new THREE.Vector3(moment.star_x, moment.star_y, moment.star_z);

    // Deterministic orbital plane & radius per moment_id
    const seed = Number(moment.moment_id) || 1;
    const orbitRadius = planet.radius + 1.85 + (seed % 4) * 0.45;
    const tiltX = ((seed % 5) - 2) * 0.24;
    const tiltZ = (((seed * 3) % 5) - 2) * 0.22;
    const orbitEuler = new THREE.Euler(tiltX, 0, tiltZ);

    const thetaStart = (seed * 1.37) % (Math.PI * 2);
    const totalSweep = Math.PI * 3.1; // ~1.55 revolutions around the planet
    const thetaEnd = thetaStart + totalSweep;

    const getOrbitPoint = (theta, out) => {
      out.set(Math.cos(theta) * orbitRadius, 0, Math.sin(theta) * orbitRadius);
      out.applyEuler(orbitEuler);
      out.add(planetPos);
      return out;
    };

    const startPos = getOrbitPoint(thetaStart, new THREE.Vector3());
    const exitPos = getOrbitPoint(thetaEnd, new THREE.Vector3());

    // Exact tangent velocity at orbit exit for C1-continuous Hermite slingshot
    const exitTangent = new THREE.Vector3(
      -Math.sin(thetaEnd) * orbitRadius,
      0,
      Math.cos(thetaEnd) * orbitRadius
    )
      .applyEuler(orbitEuler)
      .normalize()
      .multiplyScalar(22.0);

    return {
      startPos,
      exitPos,
      exitTangent,
      endPos,
      orbitRadius,
      orbitEuler,
      planetPos,
      thetaStart,
      totalSweep,
    };
  }, [moment, activeUserKey]);

  const resources = useMemo(() => {
    const color = new THREE.Color(moment.star_color || '#FFE9B8');
    const headMaterial = new THREE.MeshBasicMaterial({
      color,
      toneMapped: false,
    });
    const headGlowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const pulseMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    // Particle wake ring buffer
    const wakePositions = new Float32Array(WAKE_COUNT * 3);
    for (let i = 0; i < WAKE_COUNT; i += 1) {
      wakePositions[i * 3] = trajectory.startPos.x;
      wakePositions[i * 3 + 1] = trajectory.startPos.y;
      wakePositions[i * 3 + 2] = trajectory.startPos.z;
    }
    const wakeGeo = new THREE.BufferGeometry();
    wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3));
    const wakeTex = createSparkleTexture();
    const wakeMat = new THREE.PointsMaterial({
      size: 0.42,
      map: wakeTex,
      color,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return {
      headMaterial,
      headGlowMaterial,
      pulseMaterial,
      wakeGeo,
      wakeTex,
      wakeMat,
      wakePositions,
    };
  }, [moment.star_color, glowTexture, trajectory.startPos]);

  useEffect(() => {
    return () => {
      resources.headMaterial.dispose();
      resources.headGlowMaterial.dispose();
      resources.pulseMaterial.dispose();
      resources.wakeGeo.dispose();
      resources.wakeTex.dispose();
      resources.wakeMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    if (completedRef.current) return;

    elapsedRef.current += Math.min(delta, 0.05);
    if (elapsedRef.current < delay) {
      return;
    }

    const activeTime = elapsedRef.current - delay;
    const totalFlight = ORBIT_DURATION + STRAY_DURATION;

    if (headRef.current) {
      prevPos.copy(headRef.current.position);
    } else {
      prevPos.copy(trajectory.startPos);
    }

    if (activeTime < ORBIT_DURATION) {
      // Phase 1: Revolve around user's planet
      const u = activeTime / ORBIT_DURATION;
      const theta = trajectory.thetaStart + trajectory.totalSweep * easeInOutQuad(u);
      tmpPos
        .set(
          Math.cos(theta) * trajectory.orbitRadius,
          0,
          Math.sin(theta) * trajectory.orbitRadius
        )
        .applyEuler(trajectory.orbitEuler)
        .add(trajectory.planetPos);
    } else if (activeTime < totalFlight) {
      // Phase 2: Slingshot tangent off orbit & stray into constellation coordinate
      const u = (activeTime - ORBIT_DURATION) / STRAY_DURATION;
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;

      tmpPos
        .copy(trajectory.exitPos)
        .multiplyScalar(h00)
        .addScaledVector(trajectory.exitTangent, h10)
        .addScaledVector(trajectory.endPos, h01);
    } else {
      tmpPos.copy(trajectory.endPos);
    }

    if (headRef.current) {
      headRef.current.position.copy(tmpPos);
      headRef.current.visible = true;
    }

    // Update trailing sparkle wake ring buffer (zero allocations)
    if (wakeRef.current && activeTime < totalFlight) {
      tmpVel.subVectors(tmpPos, prevPos);
      const wIdx = (wakeIndexRef.current % WAKE_COUNT) * 3;
      resources.wakePositions[wIdx] =
        tmpPos.x - tmpVel.x * 0.4 + (Math.random() - 0.5) * 0.25;
      resources.wakePositions[wIdx + 1] =
        tmpPos.y - tmpVel.y * 0.4 + (Math.random() - 0.5) * 0.25;
      resources.wakePositions[wIdx + 2] =
        tmpPos.z - tmpVel.z * 0.4 + (Math.random() - 0.5) * 0.25;
      wakeIndexRef.current += 1;
      resources.wakeGeo.attributes.position.needsUpdate = true;
    }

    if (activeTime >= totalFlight) {
      const pulseElapsed = activeTime - totalFlight;
      const pulseT = Math.min(pulseElapsed / PULSE_DURATION, 1);

      if (pulseSpriteRef.current) {
        const pulseScale = 1.6 + pulseT * 4.5;
        pulseSpriteRef.current.scale.set(pulseScale, pulseScale, 1);
        resources.pulseMaterial.opacity = Math.max(0, (1 - pulseT) * 0.95);
      }

      if (pulseT >= 1 && !completedRef.current) {
        completedRef.current = true;
        onComplete(moment.moment_id);
      }
    }
  });

  return (
    <group>
      <Trail
        width={1.9}
        length={13}
        color={moment.star_color || '#FFE9B8'}
        attenuation={(t) => t * t}
      >
        <mesh
          ref={headRef}
          position={[trajectory.startPos.x, trajectory.startPos.y, trajectory.startPos.z]}
          geometry={sphereGeometry}
          material={resources.headMaterial}
          scale={1.18}
          visible={delay === 0}
        >
          <sprite material={resources.headGlowMaterial} scale={[3.1, 3.1, 1]} />
        </mesh>
      </Trail>

      {/* Sparkle particle wake */}
      <points
        ref={wakeRef}
        geometry={resources.wakeGeo}
        material={resources.wakeMat}
      />

      {/* Arrival radial sparkle pulse */}
      <sprite
        ref={pulseSpriteRef}
        position={[trajectory.endPos.x, trajectory.endPos.y, trajectory.endPos.z]}
        material={resources.pulseMaterial}
        scale={[0.1, 0.1, 1]}
      />
    </group>
  );
}
