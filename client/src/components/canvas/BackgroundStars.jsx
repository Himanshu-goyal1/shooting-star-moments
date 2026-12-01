import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

function createPointStarTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const center = size / 2;
  const grad = ctx.createRadialGradient(center, center, 0, center, center, center);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.6, 'rgba(200, 225, 255, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const STAR_TINTS = [
  new THREE.Color('#FFFFFF'),
  new THREE.Color('#FFE9B8'),
  new THREE.Color('#BDE0FE'),
  new THREE.Color('#D8B4FE'),
];

export default function BackgroundStars() {
  const pointsRef = useRef(null);

  const starResources = useMemo(() => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const count = isMobile ? 1200 : 2500;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i += 1) {
      // Distribute stars on a deep celestial sphere shell (radius 65..150)
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const radius = 65 + Math.random() * 85;

      const idx = i * 3;
      positions[idx] = radius * Math.sin(phi) * Math.cos(theta);
      positions[idx + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[idx + 2] = radius * Math.cos(phi);

      const tint = STAR_TINTS[i % STAR_TINTS.length];
      const brightness = 0.55 + Math.random() * 0.45;
      colors[idx] = tint.r * brightness;
      colors[idx + 1] = tint.g * brightness;
      colors[idx + 2] = tint.b * brightness;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const texture = createPointStarTexture();
    const material = new THREE.PointsMaterial({
      size: 0.72,
      map: texture,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    return { geometry, material, texture };
  }, []);

  useEffect(() => {
    return () => {
      starResources.geometry.dispose();
      starResources.material.dispose();
      starResources.texture.dispose();
    };
  }, [starResources]);

  // Zero per-frame allocations: mutate rotation directly
  useFrame((_, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += 0.005 * delta;
    }
  });

  return (
    <points
      ref={pointsRef}
      geometry={starResources.geometry}
      material={starResources.material}
    />
  );
}
