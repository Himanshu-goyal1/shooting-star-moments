import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useSkyStore } from '../../store/useSkyStore.js';

function createPlanetSurfaceTexture(primaryHex, secondaryHex, highlightHex) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Base gradient from north pole -> equator -> south pole
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, highlightHex);
  baseGrad.addColorStop(0.18, primaryHex);
  baseGrad.addColorStop(0.5, secondaryHex);
  baseGrad.addColorStop(0.82, primaryHex);
  baseGrad.addColorStop(1, highlightHex);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Swirling atmospheric bands & cosmic storms
  for (let i = 0; i < 24; i += 1) {
    const y = (i / 24) * height + Math.sin(i * 1.7) * 6;
    const bandHeight = 4 + (i % 5) * 3;
    ctx.fillStyle =
      i % 3 === 0
        ? `${highlightHex}2B`
        : i % 2 === 0
        ? `${primaryHex}3A`
        : `${secondaryHex}44`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= width; x += 32) {
      const wave = Math.sin((x / width) * Math.PI * 4 + i * 0.9) * 5;
      ctx.lineTo(x, y + wave);
    }
    ctx.lineTo(width, y + bandHeight);
    ctx.lineTo(0, y + bandHeight);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle luminous storm ovals
  for (let s = 0; s < 10; s += 1) {
    const cx = ((s * 97) % (width - 60)) + 30;
    const cy = 40 + ((s * 53) % (height - 80));
    const rx = 18 + (s % 4) * 10;
    const ry = 7 + (s % 3) * 4;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    grad.addColorStop(0, `${highlightHex}66`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.restore();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function createRingTexture(ringHex) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.18, `${ringHex}55`);
  grad.addColorStop(0.36, `${ringHex}1A`);
  grad.addColorStop(0.55, `${ringHex}88`);
  grad.addColorStop(0.72, `${ringHex}25`);
  grad.addColorStop(0.88, `${ringHex}66`);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export default function UserPlanet({ planet, memoryCount }) {
  const planetMeshRef = useRef(null);
  const ringMeshRef = useRef(null);
  const moonRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  const focusPlanet = useSkyStore((s) => s.focusPlanet);
  const focusedPlanetKey = useSkyStore((s) => s.focusedPlanetKey);
  const activeUserKey = useSkyStore((s) => s.activeUserKey);
  const setHoveredPlanetKey = useSkyStore((s) => s.setHoveredPlanetKey);

  const isFocused = focusedPlanetKey === planet.key;
  const isActiveUser = activeUserKey === planet.key;

  const assets = useMemo(() => {
    const sphereGeo = new THREE.SphereGeometry(planet.radius, 48, 48);
    const surfaceTex = createPlanetSurfaceTexture(
      planet.surfacePrimary,
      planet.surfaceSecondary,
      planet.surfaceHighlight
    );
    const surfaceMat = new THREE.MeshStandardMaterial({
      map: surfaceTex,
      roughness: 0.65,
      metalness: 0.08,
      emissive: new THREE.Color(planet.surfacePrimary),
      emissiveIntensity: 0.22,
    });

    // Atmospheric Fresnel Rim Glow
    const atmoGeo = new THREE.SphereGeometry(planet.radius * 1.18, 40, 40);
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(planet.atmosphereColor) },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPosition.xyz);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(clamp(0.72 - dot(vNormal, vViewDir), 0.0, 1.0), 2.4);
          gl_FragColor = vec4(uColor, rim * 0.85);
        }
      `,
    });

    // Planetary Ring with UV mapped radially
    const innerR = planet.radius * 1.38;
    const outerR = planet.radius * 2.08;
    const ringGeo = new THREE.RingGeometry(innerR, outerR, 72);
    const pos = ringGeo.attributes.position;
    const uv = ringGeo.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const r = Math.sqrt(vx * vx + vy * vy);
      const u = (r - innerR) / (outerR - innerR);
      uv.setXY(i, u, 0.5);
    }
    const ringTex = createRingTexture(planet.ringColor);
    const ringMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Faint outer comet-orbit guide ring
    const orbitRadius = planet.radius + 2.3;
    const orbitPts = [];
    for (let i = 0; i <= 72; i += 1) {
      const a = (i / 72) * Math.PI * 2;
      orbitPts.push(new THREE.Vector3(Math.cos(a) * orbitRadius, 0, Math.sin(a) * orbitRadius));
    }
    const orbitGuideGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
    const orbitGuideMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(planet.atmosphereColor),
      transparent: true,
      opacity: 0.22,
    });

    // Moonlet
    const moonGeo = new THREE.SphereGeometry(0.24, 16, 16);
    const moonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(planet.moonColor),
      emissive: new THREE.Color(planet.moonColor),
      emissiveIntensity: 0.45,
      roughness: 0.5,
    });

    return {
      sphereGeo,
      surfaceTex,
      surfaceMat,
      atmoGeo,
      atmoMat,
      ringGeo,
      ringTex,
      ringMat,
      orbitGuideGeo,
      orbitGuideMat,
      moonGeo,
      moonMat,
    };
  }, [planet]);

  useEffect(() => {
    return () => {
      assets.sphereGeo.dispose();
      assets.surfaceTex.dispose();
      assets.surfaceMat.dispose();
      assets.atmoGeo.dispose();
      assets.atmoMat.dispose();
      assets.ringGeo.dispose();
      assets.ringTex.dispose();
      assets.ringMat.dispose();
      assets.orbitGuideGeo.dispose();
      assets.orbitGuideMat.dispose();
      assets.moonGeo.dispose();
      assets.moonMat.dispose();
    };
  }, [assets]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = 'pointer';
      setHoveredPlanetKey(planet.key);
    }
    return () => {
      if (hovered) {
        document.body.style.cursor = 'auto';
        if (useSkyStore.getState().hoveredPlanetKey === planet.key) {
          setHoveredPlanetKey(null);
        }
      }
    };
  }, [hovered, planet.key, setHoveredPlanetKey]);

  useFrame((state, delta) => {
    if (planetMeshRef.current) {
      planetMeshRef.current.rotation.y += 0.16 * delta;
    }
    if (ringMeshRef.current) {
      ringMeshRef.current.rotation.z += 0.04 * delta;
    }
    if (moonRef.current) {
      const t = state.clock.elapsedTime * 0.65 + (planet.key === 'lyra' ? 0 : Math.PI);
      const r = planet.radius * 2.45;
      moonRef.current.position.set(
        Math.cos(t) * r,
        Math.sin(t * 0.7) * 0.65,
        Math.sin(t) * r
      );
    }
  });

  return (
    <group position={planet.position}>
      {/* Core planet body */}
      <mesh
        ref={planetMeshRef}
        geometry={assets.sphereGeo}
        material={assets.surfaceMat}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (typeof e.delta === 'number' && e.delta > 6) return;
          focusPlanet(planet.key);
        }}
      />

      {/* Atmospheric Fresnel Halo */}
      <mesh geometry={assets.atmoGeo} material={assets.atmoMat} />

      {/* Planetary Ring */}
      <mesh
        ref={ringMeshRef}
        geometry={assets.ringGeo}
        material={assets.ringMat}
        rotation={[Math.PI * 0.42 + planet.ringTilt[0], planet.ringTilt[1], planet.ringTilt[2]]}
      />

      {/* Memory Orbit Path Guide */}
      <lineLoop
        geometry={assets.orbitGuideGeo}
        material={assets.orbitGuideMat}
        rotation={[planet.ringTilt[0] * 0.6, 0, planet.ringTilt[2] * 0.6]}
      />

      {/* Orbiting Moonlet */}
      <mesh ref={moonRef} geometry={assets.moonGeo} material={assets.moonMat} />

      {/* Floating Planet Nameplate */}
      <Html
        position={[0, planet.radius + 1.35, 0]}
        center
        distanceFactor={24}
        style={{ pointerEvents: 'none' }}
      >
        <div
          style={{
            padding: '0.32rem 0.7rem',
            borderRadius: '9999px',
            background: isFocused || isActiveUser
              ? 'rgba(12, 20, 44, 0.88)'
              : 'rgba(10, 16, 36, 0.68)',
            backdropFilter: 'blur(10px)',
            border: `1px solid ${
              isFocused || hovered ? planet.atmosphereColor : 'rgba(255,255,255,0.16)'
            }`,
            color: '#F8FAFC',
            fontSize: '0.74rem',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            boxShadow: hovered || isFocused ? `0 0 18px ${planet.atmosphereColor}44` : 'none',
            textAlign: 'center',
          }}
        >
          <span style={{ color: planet.surfaceHighlight }}>{planet.name}</span>
          <span style={{ opacity: 0.6, margin: '0 0.35rem' }}>&bull;</span>
          <span style={{ opacity: 0.88, fontWeight: 500 }}>{planet.planetName}</span>
          <span style={{ opacity: 0.6, margin: '0 0.35rem' }}>&bull;</span>
          <span style={{ color: '#FFE9B8', fontWeight: 500 }}>{memoryCount} stars</span>
        </div>
      </Html>
    </group>
  );
}
