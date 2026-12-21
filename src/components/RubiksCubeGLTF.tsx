import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';

export type Axis = 'x' | 'y' | 'z';
export type PieceType = 'core' | 'center' | 'edge' | 'corner';

export interface Move {
  axis: Axis;
  layer: -1 | 0 | 1;
  dir: 1 | -1;
}

interface PieceSpec {
  id: string;
  type: PieceType;
  position: [number, number, number];
  rotation: [number, number, number];
}

const FACE_MATERIALS = {
  top: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }),    // +Y (white)
  bottom: new THREE.MeshStandardMaterial({ color: '#ffd500', roughness: 0.25 }), // -Y (yellow)
  front: new THREE.MeshStandardMaterial({ color: '#009b48', roughness: 0.25 }),  // +Z (green)
  back: new THREE.MeshStandardMaterial({ color: '#0045ad', roughness: 0.25 }),   // -Z (blue)
  right: new THREE.MeshStandardMaterial({ color: '#b90000', roughness: 0.25 }),  // +X (red)
  left: new THREE.MeshStandardMaterial({ color: '#ff5900', roughness: 0.25 }),   // -X (orange)
};

const CUBE_STATE_KEY = 'rubiks-cube-state-v1';
const MODEL_BASE_URL = `${import.meta.env.BASE_URL}assets/models/`;

interface SavedPieceTransform {
  id: string;
  position: [number, number, number];
  quaternion: [number, number, number, number];
}

// Preload models before Canvas mounts
useGLTF.preload(`${MODEL_BASE_URL}core.glb`);
useGLTF.preload(`${MODEL_BASE_URL}center.glb`);
useGLTF.preload(`${MODEL_BASE_URL}edge.glb`);
useGLTF.preload(`${MODEL_BASE_URL}corner.glb`);

function getPieceTransform(x: number, y: number, z: number): {
  type: PieceType;
  rotation: [number, number, number];
} {
  const nonZero = [x, y, z].filter((v) => v !== 0).length;

  // Core
  if (nonZero === 0) return { type: 'core', rotation: [0, 0, 0] };

  // Center pieces
  if (nonZero === 1) {
    if (y === 1) return { type: 'center', rotation: [0, 0, 0] };
    if (y === -1) return { type: 'center', rotation: [Math.PI, 0, 0] };
    if (x === 1) return { type: 'center', rotation: [0, 0, -Math.PI / 2] };
    if (x === -1) return { type: 'center', rotation: [0, 0, Math.PI / 2] };
    if (z === 1) return { type: 'center', rotation: [Math.PI / 2, 0, 0] };
    return { type: 'center', rotation: [-Math.PI / 2, 0, 0] };
  }

  // Edge pieces
  if (nonZero === 2) {
    // Top layer (y = 1)
    if (y === 1 && z === 1) return { type: 'edge', rotation: [0, 0, 0] };
    if (y === 1 && x === 1) return { type: 'edge', rotation: [0, Math.PI / 2, 0] };
    if (y === 1 && z === -1) return { type: 'edge', rotation: [0, Math.PI, 0] };
    if (y === 1 && x === -1) return { type: 'edge', rotation: [0, -Math.PI / 2, 0] };
    // Bottom layer (y = -1)
    if (y === -1 && z === 1) return { type: 'edge', rotation: [Math.PI, Math.PI, 0] };
    if (y === -1 && x === 1) return { type: 'edge', rotation: [Math.PI, Math.PI / 2, 0] };
    if (y === -1 && z === -1) return { type: 'edge', rotation: [Math.PI, 0, 0] };
    if (y === -1 && x === -1) return { type: 'edge', rotation: [Math.PI, -Math.PI / 2, 0] };
    // Equator (y = 0)
    if (z === 1 && x === 1) return { type: 'edge', rotation: [0, 0, -Math.PI / 2] };
    if (z === 1 && x === -1) return { type: 'edge', rotation: [0, 0, Math.PI / 2] };
    if (z === -1 && x === 1) return { type: 'edge', rotation: [0, Math.PI, Math.PI / 2] };
    if (z === -1 && x === -1) return { type: 'edge', rotation: [0, Math.PI, -Math.PI / 2] };
  }

  // Corner pieces: rotate around Y for top/bottom octants
  const topRotations: Record<string, [number, number, number]> = {
    '1,1,1': [0, 0, 0],
    '1,1,-1': [0, Math.PI / 2, 0],
    '-1,1,-1': [0, Math.PI, 0],
    '-1,1,1': [0, -Math.PI / 2, 0],
  };
  const bottomRotations: Record<string, [number, number, number]> = {
    '1,-1,1': [Math.PI, Math.PI / 2, 0],
    '1,-1,-1': [Math.PI, 0, 0],
    '-1,-1,-1': [Math.PI, -Math.PI / 2, 0],
    '-1,-1,1': [Math.PI, Math.PI, 0],
  };

  const key = `${x},${y},${z}`;
  return {
    type: 'corner',
    rotation: y === 1 ? topRotations[key] : bottomRotations[key],
  };
}

function getFaceMaterialFromNormal(normal: THREE.Vector3): THREE.Material {
  const ax = Math.abs(normal.x);
  const ay = Math.abs(normal.y);
  const az = Math.abs(normal.z);

  if (ay >= ax && ay >= az) {
    return normal.y > 0 ? FACE_MATERIALS.top : FACE_MATERIALS.bottom;
  }
  if (az >= ax && az >= ay) {
    return normal.z > 0 ? FACE_MATERIALS.front : FACE_MATERIALS.back;
  }
  return normal.x > 0 ? FACE_MATERIALS.right : FACE_MATERIALS.left;
}

function CubePiece({
  piece,
  baseScene,
  nudge = 0,
}: {
  piece: PieceSpec;
  baseScene: THREE.Object3D;
  nudge?: number;
}) {
  const coloredScene = useMemo(() => {
    const clone = baseScene.clone(true);
    if (piece.type === 'core') return clone;

    // Temporarily apply the piece's solved transform so we can read world-space directions
    clone.position.set(...piece.position);
    clone.rotation.set(...piece.rotation);
    clone.updateMatrixWorld(true);

    const meshCenter = new THREE.Vector3();
    const pieceCenter = new THREE.Vector3(...piece.position);

    clone.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      // Skip the dark plastic body
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const isDarkPlastic = mats.some(
        (m) =>
          m.name?.toLowerCase().includes('black') ||
          m.name?.toLowerCase().includes('body') ||
          (m.color && m.color.r < 0.15 && m.color.g < 0.15 && m.color.b < 0.15)
      );
      if (isDarkPlastic && mats.length === 1) return;

      // Case A: Stickers are separate child meshes
      if (mats.length === 1) {
        const box = new THREE.Box3().setFromObject(child);
        box.getCenter(meshCenter);
        // Direction from piece center to sticker center points straight out the face
        const outward = meshCenter.sub(pieceCenter).normalize();
        child.material = getFaceMaterialFromNormal(outward);
        return;
      }

      // Case B: Stickers are multi-material slots on a single mesh
      const geom = child.geometry;
      const normAttr = geom.attributes.normal;
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(child.matrixWorld);

      child.material = mats.map((mat, matIndex) => {
        const isBody =
          mat.name?.toLowerCase().includes('black') ||
          mat.name?.toLowerCase().includes('body') ||
          (mat.color && mat.color.r < 0.15 && mat.color.g < 0.15 && mat.color.b < 0.15);
        if (isBody) return mat;

        // Find the first triangle group using this material slot and read its world normal
        const group = geom.groups.find((g: THREE.GeometryGroup) => g.materialIndex === matIndex);
        if (!group || !normAttr) return mat;

        const idx = geom.index ? geom.index.getX(group.start) : group.start;
        const worldNormal = new THREE.Vector3()
          .fromBufferAttribute(normAttr, idx)
          .applyMatrix3(normalMatrix)
          .normalize();
        
        return getFaceMaterialFromNormal(worldNormal);
      });
    });

    // Reset local transform on the inner clone since the parent group holds position and rotation
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    return clone;
  }, [baseScene, piece]);

  return (
    <group
      name={piece.type}
      userData={{ pieceId: piece.id }}
      position={piece.position}
      rotation={piece.rotation}
    >
      <primitive
        object={coloredScene}
        position={[0, piece.type === 'center' ? nudge : 0, 0]}
      />
    </group>
  )
}

export function RubiksCubeGLTF({
  queueRef,
  resetSignal = 0,
}: {
  queueRef: React.RefObject<Move[]>;
  resetSignal?: number;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const pivotRef = useRef<THREE.Group>(null);
  const activeMove = useRef<{ axis: Axis; target: number } | null>(null);

  const coreGltf = useGLTF(`${MODEL_BASE_URL}core.glb`);
  const centerGltf = useGLTF(`${MODEL_BASE_URL}center.glb`);
  const edgeGltf = useGLTF(`${MODEL_BASE_URL}edge.glb`);
  const cornerGltf = useGLTF(`${MODEL_BASE_URL}corner.glb`);

  const spacing = useMemo(() => {
    const box = new THREE.Box3().setFromObject(centerGltf.scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    // Use the largest dimension + a very small gap to eliminate z-fighting
    return Math.max(size.x, size.y, size.z) + 0.002;
  }, [centerGltf.scene]);

  const pieces = useMemo<PieceSpec[]>(() => {
    const list: PieceSpec[] = [];
    for (const x of [-1, 0, 1]) {
      for (const y of [-1, 0, 1]) {
        for (const z of [-1, 0, 1]) {
          const { type, rotation } = getPieceTransform(x, y, z);
          list.push({
            id: `${x}_${y}_${z}`,
            type,
            position: [x * spacing, y * spacing, z * spacing],
            rotation,
          });
        }
      }
    }
    return list;
  }, [spacing]);

  const getSceneForType = (type: PieceType) => {
    switch (type) {
      case 'core': return coreGltf.scene;
      case 'center': return centerGltf.scene;
      case 'edge': return edgeGltf.scene;
      case 'corner': return cornerGltf.scene;
    }
  };

  // Helper to persist all 26 exterior piece transforms
  const saveCubeState = () => {
    const root = rootRef.current;
    if (!root) return;

    const saved: SavedPieceTransform[] = [];
    root.children.forEach((child) => {
      if (!child.userData?.pieceId) return;
      saved.push({
        id: child.userData.pieceId,
        position: [child.position.x, child.position.y, child.position.z],
        quaternion: [
          child.quaternion.x,
          child.quaternion.y,
          child.quaternion.z,
          child.quaternion.w,
        ],
      });
    });
    localStorage.setItem(CUBE_STATE_KEY, JSON.stringify(saved));
  };

  // Restore saved state on initial mount
  useEffect(() => {
    const raw = localStorage.getItem(CUBE_STATE_KEY);
    const root = rootRef.current;
    if (!raw || !root) return;

    try {
      const saved: SavedPieceTransform[] = JSON.parse(raw);
      const map = new Map(saved.map((item) => [item.id, item]));
      root.children.forEach((child) => {
        const match = map.get(child.userData?.pieceId);
        if (match) {
          child.position.set(...match.position);
          child.quaternion.set(...match.quaternion);
        }
      });
    } catch {
      localStorage.removeItem(CUBE_STATE_KEY);
    }
  }, []);

  // Reset to solved state when resetSignal increments
  useEffect(() => {
    if (resetSignal === 0) return;
    const root = rootRef.current;
    if (!root) return;

    queueRef.current = [];
    activeMove.current = null;
    localStorage.removeItem(CUBE_STATE_KEY);

    const specMap = new Map(pieces.map((p) => [p.id, p]));
    root.children.forEach((child) => {
      const spec = specMap.get(child.userData?.pieceId);
      if (spec) {
        child.position.set(...spec.position);
        child.rotation.set(...spec.rotation);
      }
    });
  }, [resetSignal, pieces, queueRef]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    const pivot = pivotRef.current;
    if (!root || !pivot) return;

    // Pop next queued move if idle
    if (!activeMove.current && queueRef.current.length > 0) {
      const next = queueRef.current.shift()!;
      pivot.rotation.set(0, 0, 0);

      root.children.slice().forEach((child) => {
        if (child === pivot || child.name === 'core') return;
        const gridPos = Math.round(child.position[next.axis] / spacing);
        if (gridPos === next.layer) pivot.attach(child);
      });

      activeMove.current = {
        axis: next.axis,
        target: next.dir * (Math.PI / 2),
      };
    }

    // Step active rotation
    const current = activeMove.current;
    if (current) {
      const diff = current.target - pivot.rotation[current.axis];
      const step = Math.sign(diff) * Math.min(Math.abs(diff), delta * 8);
      pivot.rotation[current.axis] += step;

      if (Math.abs(diff) < 1e-4) {
        pivot.rotation[current.axis] = current.target;
        pivot.updateMatrixWorld();

        pivot.children.slice().forEach((child) => {
          root.attach(child);
          // Prevent floating-point drift over hundreds of moves
          child.position.set(
            Math.round(child.position.x / spacing) * spacing,
            Math.round(child.position.y / spacing) * spacing,
            Math.round(child.position.z / spacing) * spacing
          );
        });

        activeMove.current = null;
        saveCubeState();
      }
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={pivotRef} />
      {pieces.map((piece) => (
        <CubePiece
          key={piece.id}
          piece={piece}
          baseScene={getSceneForType(piece.type)}
          nudge={0.033 * spacing}
        />
      ))}
    </group>
  );
}
