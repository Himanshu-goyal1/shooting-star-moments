import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useSkyStore } from '../../store/useSkyStore.js';
import { truncateMessage } from '../../utils/dateUtils.js';

export default function MomentStar({ moment, sphereGeometry, glowTexture }) {
  const groupRef = useRef(null);
  const spriteRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  const selectMoment = useSkyStore((s) => s.selectMoment);
  const setHoveredMomentId = useSkyStore((s) => s.setHoveredMomentId);
  const selectedMomentId = useSkyStore((s) => s.selectedMomentId);

  const isSelected = selectedMomentId === moment.moment_id;

  const materials = useMemo(() => {
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(moment.star_color || '#FFFFFF'),
      toneMapped: false,
    });

    const spriteMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: new THREE.Color(moment.star_color || '#FFFFFF'),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    return { coreMat, spriteMat };
  }, [moment.star_color, glowTexture]);

  useEffect(() => {
    return () => {
      materials.coreMat.dispose();
      materials.spriteMat.dispose();
    };
  }, [materials]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = 'pointer';
      setHoveredMomentId(moment.moment_id);
    }
    return () => {
      if (hovered) {
        document.body.style.cursor = 'auto';
        if (useSkyStore.getState().hoveredMomentId === moment.moment_id) {
          setHoveredMomentId(null);
        }
      }
    };
  }, [hovered, moment.moment_id, setHoveredMomentId]);

  useFrame((state) => {
    const breathe = 1 + Math.sin(state.clock.elapsedTime * 2 + moment.moment_id) * 0.12;
    const hoverMult = hovered || isSelected ? 1.4 : 1;
    const scale = breathe * hoverMult;

    if (groupRef.current) {
      groupRef.current.scale.setScalar(scale);
    }
    if (spriteRef.current) {
      spriteRef.current.scale.setScalar(2.4 * (hovered || isSelected ? 1.2 : 1));
    }
  });

  const handlePointerOver = (e) => {
    e.stopPropagation();
    setHovered(true);
  };

  const handlePointerOut = (e) => {
    e.stopPropagation();
    setHovered(false);
  };

  const handleClick = (e) => {
    e.stopPropagation();
    if (typeof e.delta === 'number' && e.delta > 6) {
      return;
    }
    selectMoment(moment.moment_id);
  };

  return (
    <group
      ref={groupRef}
      position={[moment.star_x, moment.star_y, moment.star_z]}
    >
      {/* Core interactive star sphere */}
      <mesh
        geometry={sphereGeometry}
        material={materials.coreMat}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      {/* Additive radial glow sprite */}
      <sprite
        ref={spriteRef}
        material={materials.spriteMat}
        scale={[2.4, 2.4, 1]}
      />

      {/* Lightweight hover preview tooltip */}
      {hovered && !isSelected && (
        <Html distanceFactor={15} center style={{ pointerEvents: 'none' }}>
          <div className="star-tooltip">
            <div>&ldquo;{truncateMessage(moment.message, 46)}&rdquo;</div>
            <span className="star-tooltip-hint">Click to read</span>
          </div>
        </Html>
      )}
    </group>
  );
}
