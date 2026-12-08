import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { readMove } from '../input/input';
import { ENCOUNTER_TILES, SPAWN, islandAt, tileAt, walkable, type IslandMap } from './map';
import { getState, notify, rollSea, rollWild, startEncounter, setState, STARTER_ID, wildLevel } from './store';

const ENCOUNTER_STEP = 1; // 이만큼 걸을 때마다 조우 판정
const ENCOUNTER_CHANCE = 0.12; // 한 번 판정할 때 나올 확률
const SAFE_DISTANCE = 3; // 전투 직후 이만큼은 안전
let sinceBattle = SAFE_DISTANCE;
let stepAcc = 0;
let lastGateNotice = 0;
let arenaWelcomed = false;

/** 걸은 뒤 풀숲 조우 판정 (튜토리얼 포함) */
function checkEncounter(map: IslandMap, walked: number) {
  const s = getState();
  if (s.mode !== 'field' || walked <= 0) return;
  const tile = tileAt(map, playerState.x, playerState.z);
  const atSea = tile === 'bridge';
  if (!atSea && !ENCOUNTER_TILES.includes(tile)) return;
  if (atSea && s.tutorialStep < 6) return;
  if (s.tutorialStep === 2) {
    // 튜토리얼: 처음 풀숲에 들어가면 연습용 몬스터가 바로 나온다
    setState({ tutorialStep: 3 });
    sinceBattle = 0;
    startEncounter(STARTER_ID, true);
    return;
  }
  if (s.tutorialStep < 6) return;
  sinceBattle += walked;
  stepAcc += walked;
  if (sinceBattle < SAFE_DISTANCE) return;
  while (stepAcc >= ENCOUNTER_STEP) {
    stepAcc -= ENCOUNTER_STEP;
    // 바다 다리 위에서는 풀숲보다 3배 드물게 나온다
    if (Math.random() < (atSea ? ENCOUNTER_CHANCE / 3 : ENCOUNTER_CHANCE)) {
      const isl = atSea ? undefined : islandAt(map, playerState.x, playerState.z);
      const wild = atSea ? rollSea() : isl ? rollWild(isl.attrs) : null;
      if (!wild) {
        // 선생님이 이곳의 속성을 모두 껐다
        if (performance.now() - lastGateNotice > 6000) {
          lastGateNotice = performance.now();
          notify(`지금은 ${atSea ? '바다' : isl?.name ?? '이 섬'}에 야생 몬스터가 나오지 않아요`, 'warn');
        }
        return;
      }
      sinceBattle = 0;
      stepAcc = 0;
      startEncounter(wild.id, false, wildLevel());
      return;
    }
  }
}


export const SPEED = 4.2; // 초당 칸 수
const CAM_OFFSET = new THREE.Vector3(14, 16, 14); // iso 카메라 위치 (캐릭터 기준)
const R = 1 / Math.SQRT2;

// 확인용 빌드(vite build --mode check)에서만 ?spawn=x,z 로 시작 위치를 바꿀 수 있다
const CHECK_SPAWN = (() => {
  if (import.meta.env.MODE !== 'check') return null;
  const v = new URLSearchParams(window.location.search).get('spawn')?.split(',').map(Number);
  return v && v.length === 2 && v.every(Number.isFinite) ? { x: v[0], z: v[1] } : null;
})();

/** 다른 곳(HUD, 조우 판정)에서 읽는 캐릭터 상태 */
export const playerState = {
  x: CHECK_SPAWN?.x ?? SPAWN.x,
  z: CHECK_SPAWN?.z ?? SPAWN.z,
  moving: false,
  distance: 0, // 지금까지 걸은 거리 (조우 판정용)
};


export default function Player({ map, shadows }: { map: IslandMap; shadows: boolean }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const look = useRef(new THREE.Vector3(playerState.x, 0, playerState.z));
  const target = useMemo(() => new THREE.Vector3(), []);
  // 확인용 빌드(--mode check)에서만: ?enemy=몬스터id 로 바로 전투 시작
  useEffect(() => {
    if (import.meta.env.MODE !== 'check') return;
    const id = new URLSearchParams(window.location.search).get('enemy');
    if (id && getState().mode === 'field') startEncounter(id, false, 3);
  }, []);
  const mats = useMemo(() => {
    const M = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    return { shirt: M('#2b6cb0'), skin: M('#ffd7b0'), cap: M('#e5484d'), bag: M('#f2a93b'), eye: M('#13212e') };
  }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = group.current;
    if (!g) return;
    const frozen = getState().mode !== 'field' || getState().tutorialStep < 2;
    const { x: sx, up } = frozen ? { x: 0, up: 0 } : readMove();
    // 화면 기준 입력을 iso 월드 방향으로 바꾼다 (화면 오른쪽 = (1,0,-1), 화면 위 = (-1,0,-1))
    const dx = (sx - up) * R;
    const dz = (-sx - up) * R;
    const mag = Math.hypot(dx, dz);
    playerState.moving = mag > 0.05;
    if (playerState.moving) {
      const step = SPEED * dt;
      const nx = playerState.x + dx * step;
      const nz = playerState.z + dz * step;
      // 부딪히면 막힌 축만 멈추고 옆으로 미끄러진다
      const pad = 0.25;
      const can = (x: number, z: number) => walkable(map, x, z);
      const okX = can(nx + Math.sign(dx) * pad, playerState.z);
      const okZ = can(playerState.x, nz + Math.sign(dz) * pad);
      const ox = playerState.x;
      const oz = playerState.z;
      if (okX) playerState.x = nx;
      if (okZ) playerState.z = nz;
      const walked = Math.hypot(playerState.x - ox, playerState.z - oz);
      playerState.distance += walked;
      const inArena = tileAt(map, playerState.x, playerState.z) === 'arena';
      if (inArena && !arenaWelcomed) {
        arenaWelcomed = true;
        notify('아레나 섬에 들어왔어요! 아래 "대전 상대 찾기"를 눌러요');
      } else if (!inArena) arenaWelcomed = false;
      checkEncounter(map, walked);
      g.rotation.y = Math.atan2(dx, dz);
    }
    g.position.set(playerState.x, 0, playerState.z);
    if (body.current) {
      const t = performance.now() / 1000;
      body.current.position.y = playerState.moving ? Math.abs(Math.sin(t * 12)) * 0.08 : 0;
    }
    // 카메라는 부드럽게 따라온다
    look.current.lerp(target.set(playerState.x, 0, playerState.z), 1 - Math.exp(-dt * 8));
    camera.position.copy(look.current).add(CAM_OFFSET);
    camera.lookAt(look.current);
  });

  return (
    <group ref={group} position={[playerState.x, 0, playerState.z]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.32, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.2} />
      </mesh>
      <group ref={body}>
        <mesh position={[0, 0.33, 0]} castShadow={shadows} material={mats.shirt}>
          <cylinderGeometry args={[0.2, 0.24, 0.5, 8]} />
        </mesh>
        <mesh position={[0, 0.78, 0]} castShadow={shadows} material={mats.skin}>
          <sphereGeometry args={[0.21, 12, 10]} />
        </mesh>
        <mesh position={[0, 0.83, 0]} castShadow={shadows} material={mats.cap}>
          <sphereGeometry args={[0.225, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh position={[0, 0.82, 0.17]} rotation-x={0.25} material={mats.cap}>
          <boxGeometry args={[0.3, 0.04, 0.18]} />
        </mesh>
        <mesh position={[0, 0.42, -0.24]} material={mats.bag}>
          <boxGeometry args={[0.28, 0.3, 0.12]} />
        </mesh>
        <mesh position={[-0.07, 0.8, 0.19]} material={mats.eye}>
          <sphereGeometry args={[0.03, 6, 6]} />
        </mesh>
        <mesh position={[0.07, 0.8, 0.19]} material={mats.eye}>
          <sphereGeometry args={[0.03, 6, 6]} />
        </mesh>
      </group>
    </group>
  );
}
