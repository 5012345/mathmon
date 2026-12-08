// 섬 지도: 초록섬(시작) · 노랑섬(사막, 화면 오른쪽) · 회색섬(화산, 화면 위쪽) · 아레나 섬(두 섬 사이 바다)
// 게임 화면은 비스듬한 시점이라 화면 오른쪽 = 월드 (+x, −z) 방향, 화면 위쪽 = 월드 (−x, −z) 방향이다.
// 정사각형 칸으로 나눈 지형을 정해진 규칙으로 만든다 (매번 같은 지도)

import type { Attr } from '../data/monsters';

export type Tile =
  | 'water'
  | 'sand' // 해변
  | 'grass' // 초록섬 땅
  | 'tallgrass' // 초록섬 풀숲 (조우)
  | 'desert' // 노랑섬 땅
  | 'brush' // 노랑섬 모래 덤불 (조우)
  | 'ash' // 회색섬 땅
  | 'ashfield' // 회색섬 잿빛 들판 (조우)
  | 'lava' // 용암 (못 지나감)
  | 'path' // 길
  | 'bridge' // 다리
  | 'arena'; // 아레나 섬 돌바닥

export const ENCOUNTER_TILES: Tile[] = ['tallgrass', 'brush', 'ashfield'];

// 지도 범위 (월드 좌표)
export const MIN_X = -62;
export const MAX_X = 62;
export const MIN_Z = -64;
export const MAX_Z = 24;
export const W = MAX_X - MIN_X;
export const H = MAX_Z - MIN_Z;

export type Theme = 'green' | 'desert' | 'volcano' | 'arena';

export interface Island {
  key: Theme;
  name: string;
  cx: number;
  cz: number;
  r: number; // 기본 반지름
  attrs: Attr[]; // 이 섬에서 나오는 속성
}

export const ISLANDS: Island[] = [
  { key: 'green', name: '초록섬', cx: 0, cz: 0, r: 19, attrs: ['수', '일차식'] },
  { key: 'desert', name: '노랑섬', cx: 40, cz: -40, r: 17, attrs: ['방정식', '부등식', '함수'] },
  { key: 'volcano', name: '회색섬', cx: -40, cz: -40, r: 17, attrs: ['삼각형', '사각형', '확률'] },
  { key: 'arena', name: '아레나 섬', cx: 0, cz: -42, r: 6.5, attrs: [] },
];

export interface Zone {
  name: string;
  island: Theme;
  cx: number;
  cz: number;
  r: number;
}

/** 조우 구역: 여기서 걸으면 그 섬의 속성 몬스터가 나타난다 */
export const ZONES: Zone[] = [
  { name: '남쪽 풀숲', island: 'green', cx: 6, cz: 12, r: 4.5 },
  { name: '동쪽 풀숲', island: 'green', cx: 11, cz: -6, r: 4.5 },
  { name: '서쪽 풀숲', island: 'green', cx: -12, cz: 5, r: 5.5 },
  { name: '북쪽 풀숲', island: 'green', cx: -5, cz: -12, r: 4.5 },
  { name: '오아시스 덤불', island: 'desert', cx: 35, cz: -47, r: 4.5 },
  { name: '모래 언덕 덤불', island: 'desert', cx: 47, cz: -35, r: 4.5 },
  { name: '먼 사막 덤불', island: 'desert', cx: 48, cz: -49, r: 3.8 },
  { name: '서쪽 잿빛 들판', island: 'volcano', cx: -47, cz: -35, r: 4.5 },
  { name: '남쪽 잿빛 들판', island: 'volcano', cx: -35, cz: -47, r: 4.5 },
  { name: '깊은 잿빛 들판', island: 'volcano', cx: -48, cz: -49, r: 3.8 },
];

export const VOLCANO = { cx: -40, cz: -40, r: 3.6 };
export const ARENA = { cx: 0, cz: -42, r: 3.6 };
export const SPAWN = { x: 2.5, z: 13.5 }; // 초록섬 남쪽 길 위

/** 다리: 두 점을 잇는 선에서 half 칸 안쪽의 바다 칸. 화면에서는 곧은 가로·세로 다리로 보인다 */
interface Span {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  half: number;
}
const BRIDGES: Span[] = [
  { ax: 0, az: 0, bx: 40, bz: -40, half: 1.3 }, // 초록섬 → 노랑섬 (화면 오른쪽)
  { ax: 0, az: 0, bx: -40, bz: -40, half: 1.3 }, // 초록섬 → 회색섬 (화면 위쪽)
  { ax: -40, az: -41.5, bx: 40, bz: -41.5, half: 1.1 }, // 회색섬 ↔ 아레나 섬 ↔ 노랑섬
];

function onBridge(cx: number, cz: number): boolean {
  return BRIDGES.some((b) => {
    const dx = b.bx - b.ax;
    const dz = b.bz - b.az;
    const len2 = dx * dx + dz * dz;
    const t = ((cx - b.ax) * dx + (cz - b.az) * dz) / len2;
    if (t < 0 || t > 1) return false;
    const px = b.ax + t * dx - cx;
    const pz = b.az + t * dz - cz;
    return Math.hypot(px, pz) <= b.half;
  });
}

export interface Deco {
  x: number;
  z: number;
  s: number; // 크기
  kind: 'tree' | 'rock' | 'cactus' | 'deadtree' | 'darkrock';
}

export interface IslandMap {
  tiles: Tile[];
  island: (Theme | null)[]; // 칸마다 어느 섬인지
  decos: Deco[];
  blocked: Set<number>;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const idx = (x: number, z: number) => (z - MIN_Z) * W + (x - MIN_X);
const inBounds = (x: number, z: number) => x >= MIN_X && x < MAX_X && z >= MIN_Z && z < MAX_Z;

/** 섬 해안선 반지름: 각도에 따라 들쭉날쭉 */
function coast(isl: Island, angle: number) {
  if (isl.key === 'arena') return isl.r + 0.6 * Math.sin(angle * 4);
  const k = isl.r / 19;
  const ph = isl.cx * 0.13 + isl.cz * 0.07;
  return isl.r + k * (2.2 * Math.sin(angle * 3 + 0.6 + ph) + 1.4 * Math.sin(angle * 5 + 2.1) + 0.8 * Math.sin(angle * 9 + ph));
}

function onGreenPath(x: number, z: number) {
  const near = (v: number, c: number, w = 0.9) => Math.abs(v - c) <= w;
  if (near(x, 2) && z >= -1 && z <= 18) return true; // 시작 위치 → 섬 가운데 광장
  if (z >= -1 && z <= 0 && x >= -10 && x <= 10) return true; // 광장 동서 길
  if (Math.hypot(x + 0.5, z + 0.5) < 2.6) return true; // 광장
  // 광장에서 두 다리로 가는 길
  const cx = x + 0.5;
  const cz = z + 0.5;
  if (cz < 0 && Math.abs(cx + cz) / Math.SQRT2 <= 1 && cx > 0) return true;
  if (cz < 0 && Math.abs(cx - cz) / Math.SQRT2 <= 1 && cx < 0) return true;
  return false;
}

export function buildIsland(): IslandMap {
  const tiles: Tile[] = new Array(W * H).fill('water');
  const island: (Theme | null)[] = new Array(W * H).fill(null);

  for (let z = MIN_Z; z < MAX_Z; z++) {
    for (let x = MIN_X; x < MAX_X; x++) {
      const cx = x + 0.5;
      const cz = z + 0.5;
      for (const isl of ISLANDS) {
        const dx = cx - isl.cx;
        const dz = cz - isl.cz;
        const d = Math.hypot(dx, dz);
        const R = coast(isl, Math.atan2(dz, dx));
        if (d >= R) continue;
        const i = idx(x, z);
        island[i] = isl.key;
        const beach = isl.key !== 'arena' && d > R - 2.2;
        let t: Tile;
        if (isl.key === 'arena') t = 'arena';
        else if (beach) t = isl.key === 'volcano' ? 'ash' : 'sand';
        else if (isl.key === 'green') t = onGreenPath(x, z) ? 'path' : 'grass';
        else if (isl.key === 'desert') t = 'desert';
        else t = Math.hypot(cx - VOLCANO.cx, cz - VOLCANO.cz) < VOLCANO.r ? 'lava' : 'ash';
        if (!beach && t !== 'path' && t !== 'lava' && t !== 'arena') {
          const zone = ZONES.find((zn) => zn.island === isl.key && Math.hypot(cx - zn.cx, cz - zn.cz) < zn.r);
          if (zone) t = isl.key === 'green' ? 'tallgrass' : isl.key === 'desert' ? 'brush' : 'ashfield';
        }
        tiles[i] = t;
        break;
      }
    }
  }

  // 다리
  for (let z = MIN_Z; z < MAX_Z; z++) {
    for (let x = MIN_X; x < MAX_X; x++) {
      const i = idx(x, z);
      if (tiles[i] === 'water' && onBridge(x + 0.5, z + 0.5)) tiles[i] = 'bridge';
    }
  }

  // 장식 (나무, 선인장, 바위 …)
  const rand = rng(20261207);
  const decos: Deco[] = [];
  const blocked = new Set<number>();
  const nearSpawn = (x: number, z: number) => Math.hypot(x + 0.5 - SPAWN.x, z + 0.5 - SPAWN.z) < 3;
  const nearBridgeEnd = (x: number, z: number) => {
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (inBounds(x + dx, z + dz) && tiles[idx(x + dx, z + dz)] === 'bridge') return true;
    return false;
  };
  for (let z = MIN_Z; z < MAX_Z; z++) {
    for (let x = MIN_X; x < MAX_X; x++) {
      const i = idx(x, z);
      const t = tiles[i];
      if (t === 'lava') blocked.add(i);
      if ((t !== 'grass' && t !== 'desert' && t !== 'ash') || nearSpawn(x, z) || nearBridgeEnd(x, z)) continue;
      if (t === 'ash' && island[i] === 'volcano' && Math.hypot(x + 0.5 - VOLCANO.cx, z + 0.5 - VOLCANO.cz) < VOLCANO.r + 1.2) continue;
      const r = rand();
      const s = 0.7 + rand() * 0.5;
      let kind: Deco['kind'] | null = null;
      if (t === 'grass') kind = r < 0.085 ? 'tree' : r < 0.1 ? 'rock' : null;
      else if (t === 'desert') kind = r < 0.045 ? 'cactus' : r < 0.07 ? 'rock' : null;
      else if (t === 'ash') kind = r < 0.045 ? 'deadtree' : r < 0.08 ? 'darkrock' : null;
      if (!kind) continue;
      decos.push({ x: x + 0.5, z: z + 0.5, s, kind });
      blocked.add(i);
    }
  }
  const map = { tiles, island, decos, blocked };
  if (!walkable(map, SPAWN.x, SPAWN.z)) console.warn('시작 위치가 걸을 수 없는 칸이에요', SPAWN);
  return map;
}

export function tileAt(map: IslandMap, wx: number, wz: number): Tile {
  const x = Math.floor(wx);
  const z = Math.floor(wz);
  if (!inBounds(x, z)) return 'water';
  return map.tiles[idx(x, z)];
}

export function islandAt(map: IslandMap, wx: number, wz: number): Island | undefined {
  const x = Math.floor(wx);
  const z = Math.floor(wz);
  if (!inBounds(x, z)) return undefined;
  const key = map.island[idx(x, z)];
  return ISLANDS.find((i) => i.key === key);
}

export function walkable(map: IslandMap, wx: number, wz: number): boolean {
  const t = tileAt(map, wx, wz);
  if (t === 'water' || t === 'lava') return false;
  return !map.blocked.has(idx(Math.floor(wx), Math.floor(wz)));
}

export function zoneAt(map: IslandMap, wx: number, wz: number): Zone | undefined {
  if (!ENCOUNTER_TILES.includes(tileAt(map, wx, wz))) return undefined;
  return ZONES.find((z) => Math.hypot(wx - z.cx, wz - z.cz) < z.r);
}

/** 화면에 보여 줄 현재 위치 이름: "초록섬 · 남쪽 풀숲" */
export function placeName(map: IslandMap, wx: number, wz: number): string {
  const t = tileAt(map, wx, wz);
  if (t === 'bridge') return '바다 다리';
  const isl = islandAt(map, wx, wz);
  if (!isl) return '바다';
  const zone = zoneAt(map, wx, wz);
  if (zone) return `${isl.name} · ${zone.name}`;
  if (t === 'sand') return `${isl.name} · 해변`;
  if (t === 'path') return `${isl.name} · 섬 길`;
  return isl.name;
}
