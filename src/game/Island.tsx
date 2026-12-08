import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ARENA, MAX_X, MAX_Z, MIN_X, MIN_Z, VOLCANO, idx, type Deco, type IslandMap, type Tile } from './map';

const TILE_COLOR: Record<Exclude<Tile, 'water'>, [string, string]> = {
  grass: ['#8fd16a', '#84c860'],
  tallgrass: ['#5fae4a', '#56a343'],
  path: ['#e9cf95', '#e2c588'],
  sand: ['#f3dfa6', '#eed79a'],
  desert: ['#f0c977', '#e8bf6a'],
  brush: ['#cfa35a', '#c69a52'],
  ash: ['#8a8d94', '#82858c'],
  ashfield: ['#5d6068', '#565961'],
  lava: ['#ff6a1f', '#f55a12'],
  bridge: ['#9a6a3c', '#8c5f34'],
  arena: ['#c9ced6', '#bcc2cb'],
};
const TILE_TOP: Record<Exclude<Tile, 'water'>, number> = {
  grass: 0,
  tallgrass: 0,
  path: -0.02,
  sand: -0.12,
  desert: 0,
  brush: 0,
  ash: 0,
  ashfield: 0,
  lava: -0.15,
  bridge: -0.08,
  arena: 0.06,
};
const W_CX = (MIN_X + MAX_X) / 2;
const W_CZ = (MIN_Z + MAX_Z) / 2;

const box = new THREE.BoxGeometry(1, 1, 1);
const mat = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

/** 같은 모양을 한 번에 여러 개 그리는 메시 (태블릿 성능을 위해) */
function Instances({
  geometry,
  material,
  items,
  shadows,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: THREE.Matrix4[];
  shadows: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach((mx, i) => m.setMatrixAt(i, mx));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={shadows}
      receiveShadow={shadows}
      frustumCulled={false}
    />
  );
}

const m4 = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(sx, sy, sz),
  );

function Water() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = -0.38 + Math.sin(clock.elapsedTime * 0.8) * 0.03;
  });
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} position={[W_CX, -0.38, W_CZ]}>
      <planeGeometry args={[(MAX_X - MIN_X) * 2.5, (MAX_Z - MIN_Z) * 2.5]} />
      <meshLambertMaterial color="#5bb8f0" />
    </mesh>
  );
}

type DecoPart = 'trunk' | 'low' | 'high' | 'rock' | 'cactus' | 'arm' | 'dead' | 'branch' | 'dark';

function Decos({ decos, shadows }: { decos: Deco[]; shadows: boolean }) {
  const parts = useMemo(() => {
    const p: Record<DecoPart, THREE.Matrix4[]> = {
      trunk: [], low: [], high: [], rock: [], cactus: [], arm: [], dead: [], branch: [], dark: [],
    };
    for (const d of decos) {
      const ry = (d.x * 7 + d.z * 3) % 6;
      const s = d.s;
      if (d.kind === 'tree') {
        p.trunk.push(m4(d.x, 0.3 * s, d.z, s, s, s, ry));
        p.low.push(m4(d.x, 0.95 * s + 0.1, d.z, s, s, s, ry));
        p.high.push(m4(d.x, 1.45 * s + 0.1, d.z, s, s, s, ry));
      } else if (d.kind === 'rock') {
        p.rock.push(m4(d.x, s * 0.3, d.z, s, s * 0.75, s, d.x));
      } else if (d.kind === 'cactus') {
        p.cactus.push(m4(d.x, 0.55 * s, d.z, s, s, s, ry));
        p.arm.push(m4(d.x + 0.22 * s, 0.65 * s, d.z, s * 0.7, s * 0.55, s * 0.7, ry));
      } else if (d.kind === 'deadtree') {
        p.dead.push(m4(d.x, 0.55 * s, d.z, s, s, s, ry));
        p.branch.push(m4(d.x + 0.18 * s, 0.85 * s, d.z, s, s * 0.6, s, ry + 0.8));
      } else {
        p.dark.push(m4(d.x, s * 0.32, d.z, s, s * 0.8, s, d.z));
      }
    }
    return p;
  }, [decos]);
  const g = useMemo(
    () => ({
      trunk: new THREE.CylinderGeometry(0.11, 0.15, 0.6, 6),
      low: new THREE.ConeGeometry(0.55, 1.0, 7),
      high: new THREE.ConeGeometry(0.4, 0.75, 7),
      rock: new THREE.DodecahedronGeometry(0.5, 0),
      cactus: new THREE.CylinderGeometry(0.16, 0.2, 1.1, 7),
      arm: new THREE.CylinderGeometry(0.1, 0.1, 0.6, 6),
      dead: new THREE.CylinderGeometry(0.06, 0.14, 1.1, 5),
      branch: new THREE.CylinderGeometry(0.03, 0.06, 0.6, 4),
      dark: new THREE.DodecahedronGeometry(0.5, 0),
    }),
    [],
  );
  const mats = useMemo(
    () => ({
      trunk: mat('#8a5a2b'), low: mat('#3f9d3a'), high: mat('#57b84c'), rock: mat('#b9a98e'),
      cactus: mat('#4f9a45'), arm: mat('#5aa84f'), dead: mat('#3b3430'), branch: mat('#3b3430'), dark: mat('#2f3138'),
    }),
    [],
  );
  return (
    <>
      {(Object.keys(parts) as DecoPart[]).map((k) => (
        <Instances key={k} geometry={g[k]} material={mats[k]} items={parts[k]} shadows={shadows} />
      ))}
    </>
  );
}

/** 회색섬 가운데 화산 */
function Volcano({ shadows }: { shadows: boolean }) {
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.color.setHSL(0.05, 1, 0.5 + Math.sin(clock.elapsedTime * 2) * 0.08);
  });
  return (
    <group position={[VOLCANO.cx, 0, VOLCANO.cz]}>
      <mesh position={[0, 1.6, 0]} castShadow={shadows} receiveShadow={shadows}>
        <cylinderGeometry args={[1.3, 3.6, 3.4, 9, 1, true]} />
        <meshLambertMaterial color="#4a4c52" flatShading side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 3.2, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.25, 9]} />
        <meshBasicMaterial ref={glow} color="#ff6a1f" />
      </mesh>
    </group>
  );
}

/** 조우 구역 칸 위의 풀잎 (풀숲 · 모래 덤불 · 잿빛 들판) */
function Blades({ map, tile, color }: { map: IslandMap; tile: Tile; color: string }) {
  const items = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    for (let z = MIN_Z; z < MAX_Z; z++) {
      for (let x = MIN_X; x < MAX_X; x++) {
        if (map.tiles[idx(x, z)] !== tile) continue;
        for (const [ox, oz] of [
          [0.25, 0.3],
          [0.7, 0.2],
          [0.5, 0.7],
          [0.15, 0.8],
        ]) {
          const h = 0.35 + ((((x * 13 + z * 7 + ox * 10) % 5) + 5) % 5) * 0.04;
          out.push(m4(x + ox, h / 2, z + oz, 1, h / 0.4, 1, x + z));
        }
      }
    }
    return out;
  }, [map, tile]);
  const geo = useMemo(() => new THREE.ConeGeometry(0.09, 0.4, 4), []);
  const material = useMemo(() => mat(color), [color]);
  return <Instances geometry={geo} material={material} items={items} shadows={false} />;
}

/** 아레나 표시: 바깥 고리와 기둥 네 개 */
function ArenaMarks({ shadows }: { shadows: boolean }) {
  const pillars = useMemo(
    () => [0, 1, 2, 3].map((i) => m4(ARENA.cx + Math.cos(i * (Math.PI / 2) + Math.PI / 4) * 3.4, 0.6, ARENA.cz + Math.sin(i * (Math.PI / 2) + Math.PI / 4) * 3.4)),
    [],
  );
  const geo = useMemo(() => new THREE.CylinderGeometry(0.22, 0.28, 1.2, 6), []);
  const material = useMemo(() => mat('#7f8794'), []);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[ARENA.cx, 0.071, ARENA.cz]}>
        <ringGeometry args={[2.3, 2.6, 32]} />
        <meshLambertMaterial color="#e5484d" />
      </mesh>
      <Instances geometry={geo} material={material} items={pillars} shadows={shadows} />
    </>
  );
}

export default function Island({ map, shadows }: { map: IslandMap; shadows: boolean }) {
  const groups = useMemo(() => {
    const out = new Map<string, THREE.Matrix4[]>();
    for (let z = MIN_Z; z < MAX_Z; z++) {
      for (let x = MIN_X; x < MAX_X; x++) {
        const t = map.tiles[idx(x, z)];
        if (t === 'water') continue;
        const top = TILE_TOP[t];
        const key = `${t}-${(x + z) & 1}`;
        if (!out.has(key)) out.set(key, []);
        // 높이 1.2짜리 상자를 윗면이 top에 오도록 놓는다
        out.get(key)!.push(m4(x + 0.5, top - 0.6, z + 0.5, 1, 1.2, 1));
      }
    }
    return out;
  }, [map]);
  const materials = useMemo(() => {
    const out: Record<string, THREE.Material> = {};
    for (const [t, [a, b]] of Object.entries(TILE_COLOR)) {
      out[`${t}-0`] = mat(a);
      out[`${t}-1`] = mat(b);
    }
    return out;
  }, []);

  return (
    <group>
      <Water />
      {[...groups.entries()].map(([key, items]) => (
        <Instances key={key} geometry={box} material={materials[key]} items={items} shadows={shadows} />
      ))}
      <Blades map={map} tile="tallgrass" color="#3e8f33" />
      <Blades map={map} tile="brush" color="#9b7432" />
      <Blades map={map} tile="ashfield" color="#3a3c44" />
      <Decos decos={map.decos} shadows={shadows} />
      <Volcano shadows={shadows} />
      <ArenaMarks shadows={shadows} />
    </group>
  );
}
