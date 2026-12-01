import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

function createNebulaCloudTexture(innerHex, outerHex) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const center = size / 2;
  const grad = ctx.createRadialGradient(center, center, 4, center, center, center);
  grad.addColorStop(0, `${innerHex}55`);
  grad.addColorStop(0.42, `${outerHex}2E`);
  grad.addColorStop(0.75, `${outerHex}0D`);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const NEBULA_CLOUDS = [
  { position: [-28, 16, -92], scale: [64, 42, 1], rotation: 0.25, inner: '#311042', outer: '#1E1B4B' },
  { position: [34, -8, -98], scale: [72, 46, 1], rotation: -0.35, inner: '#1E1B4B', outer: '#311042' },
  { position: [2, 22, -108], scale: [82, 48, 1], rotation: 0.1, inner: '#1E1B4B', outer: '#0F172A' },
  { position: [-18, -18, -86], scale: [56, 36, 1], rotation: 0.55, inner: '#311042', outer: '#1E1B4B' },
];

export default function NebulaBackdrop() {
  const skyResources = useMemo(() => {
    const geometry = new THREE.SphereGeometry(180, 32, 32);
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color('#040714') },
        uHorizon: { value: new THREE.Color('#0B132B') },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          float t = clamp(h * 0.65 + 0.35, 0.0, 1.0);
          vec3 color = mix(uHorizon, uZenith, pow(t, 0.85));
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });

    const planeGeometry = new THREE.PlaneGeometry(1, 1);
    const clouds = NEBULA_CLOUDS.map((cfg) => {
      const texture = createNebulaCloudTexture(cfg.inner, cfg.outer);
      const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      return { cfg, texture, mat };
    });

    return { geometry, material, planeGeometry, clouds };
  }, []);

  useEffect(() => {
    return () => {
      skyResources.geometry.dispose();
      skyResources.material.dispose();
      skyResources.planeGeometry.dispose();
      for (const cloud of skyResources.clouds) {
        cloud.mat.dispose();
        cloud.texture.dispose();
      }
    };
  }, [skyResources]);

  return (
    <group>
      <mesh geometry={skyResources.geometry} material={skyResources.material} />
      {skyResources.clouds.map(({ cfg, mat }, index) => (
        <mesh
          key={index}
          geometry={skyResources.planeGeometry}
          material={mat}
          position={cfg.position}
          scale={cfg.scale}
          rotation={[0, 0, cfg.rotation]}
        />
      ))}
    </group>
  );
}
