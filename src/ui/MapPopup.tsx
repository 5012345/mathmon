import { useEffect, useMemo, useRef } from 'react';
import { ATTR_COLOR, MONSTERS } from '../data/monsters';
import { ARENA, H, ISLANDS, MIN_X, MIN_Z, W, idx, type IslandMap, type Tile } from '../game/map';
import { playerState } from '../game/Player';
import { SEA_MONSTER_IDS, activeAttrs, useGame } from '../game/store';
import { others } from '../net/others';

const K = 4; // 한 칸 = 4px
const SIZE = 620; // 지도 캔버스 크기
const ROT = Math.PI / 4; // 게임 화면과 같은 방향 (화면 위 = 회색섬, 오른쪽 = 노랑섬)

const COLOR: Record<Tile, string> = {
  water: '#5bb8f0',
  sand: '#f3dfa6',
  grass: '#8fd16a',
  tallgrass: '#4f9e40',
  desert: '#f0c977',
  brush: '#c39143',
  ash: '#8a8d94',
  ashfield: '#5d6068',
  lava: '#ff6a1f',
  path: '#e9cf95',
  bridge: '#8c5f34',
  arena: '#c9ced6',
};

/** 월드 좌표 → 지도 캔버스 좌표 */
function toMap(x: number, z: number): [number, number] {
  const px = (x - MIN_X) * K - (W * K) / 2;
  const pz = (z - MIN_Z) * K - (H * K) / 2;
  return [SIZE / 2 + px * Math.cos(ROT) - pz * Math.sin(ROT), SIZE / 2 + px * Math.sin(ROT) + pz * Math.cos(ROT)];
}

export default function MapPopup({ map, onClose }: { map: IslandMap; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const enabled = useGame((s) => activeAttrs(s));
  const myName = useGame((s) => s.playerName);

  // 지형 그림은 한 번만 만든다
  const base = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext('2d')!;
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        const i = idx(x + MIN_X, z + MIN_Z);
        g.fillStyle = map.blocked.has(i) && map.tiles[i] !== 'lava' ? '#2f6b2a' : COLOR[map.tiles[i]];
        g.fillRect(x * K, z * K, K, K);
      }
    }
    return c;
  }, [map]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 180) return;
      last = t;
      const cv = canvas.current;
      if (!cv) return;
      const g = cv.getContext('2d')!;
      g.fillStyle = '#5bb8f0';
      g.fillRect(0, 0, SIZE, SIZE);
      g.save();
      g.translate(SIZE / 2, SIZE / 2);
      g.rotate(ROT);
      g.drawImage(base, -base.width / 2, -base.height / 2);
      g.restore();

      // 섬 이름
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const isl of ISLANDS) {
        const [mx, my] = toMap(isl.cx, isl.cz);
        const ly = isl.key === 'arena' ? my : my - 6;
        g.font = 'bold 20px Jua, "Noto Sans KR", sans-serif';
        g.lineWidth = 5;
        g.strokeStyle = 'rgba(255,255,255,0.9)';
        g.strokeText(isl.name, mx, ly);
        g.fillStyle = '#1d2430';
        g.fillText(isl.name, mx, ly);
      }
      const [ax, ay] = toMap(ARENA.cx, ARENA.cz);
      g.fillStyle = '#e5484d';
      g.beginPath();
      g.arc(ax, ay + 18, 4, 0, Math.PI * 2);
      g.fill();

      // 다른 참가자
      g.font = 'bold 12px "Noto Sans KR", sans-serif';
      for (const o of others.values()) {
        const [ox, oy] = toMap(o.x, o.z);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(ox, oy, 5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#64748b';
        g.beginPath();
        g.arc(ox, oy, 3.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#1d2430';
        g.fillText(o.name, ox, oy - 11);
      }

      // 나
      const [px, py] = toMap(playerState.x, playerState.z);
      const pulse = 9 + Math.sin(t / 250) * 2;
      g.fillStyle = 'rgba(249,115,22,0.3)';
      g.beginPath();
      g.arc(px, py, pulse + 6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(px, py, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(px, py, 6, 0, Math.PI * 2);
      g.fill();
      g.font = 'bold 14px "Noto Sans KR", sans-serif';
      g.lineWidth = 4;
      g.strokeStyle = '#ffffff';
      g.strokeText(`나 (${myName})`, px, py - 16);
      g.fillStyle = '#c2410c';
      g.fillText(`나 (${myName})`, px, py - 16);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [base, myName]);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/55 p-3" onClick={onClose}>
      <div
        className="anim-pop flex max-h-full max-w-full flex-col overflow-hidden rounded-3xl border-4 border-slate-800 bg-white shadow-[0_8px_0_#1d2430] lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 지도는 화면 크기에 맞춰 정사각형으로 줄이고, 설명은 남은 공간에서 스크롤한다 (겹침 방지) */}
        <div className="flex flex-none items-center justify-center bg-sky-400 p-2">
          <canvas
            ref={canvas}
            width={SIZE}
            height={SIZE}
            className="block size-[min(620px,calc(100vw_-_48px),calc(100dvh_-_300px))] lg:size-[min(620px,calc(100dvh_-_56px),calc(100vw_-_360px))]"
            aria-label="전체 지도"
          />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-3 lg:w-64 lg:flex-none">
          <div className="flex flex-none items-center justify-between gap-2">
            <h2 className="font-game text-2xl sm:text-3xl">전체 지도</h2>
            <button onClick={onClose} className="min-h-11 rounded-2xl bg-slate-800 px-4 font-bold text-white">
              닫기
            </button>
          </div>
          <div className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto sm:grid-cols-3 lg:grid-cols-1">
          {ISLANDS.filter((i) => i.key !== 'arena').map((isl) => (
            <div key={isl.key} className="rounded-2xl border-2 border-slate-100 p-2">
              <div className="font-game text-xl">{isl.name}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {isl.attrs.map((a) => (
                  <span
                    key={a}
                    className={`rounded-full px-2 py-0.5 text-xs font-bold text-white ${enabled.includes(a) ? '' : 'opacity-30 line-through'}`}
                    style={{ background: ATTR_COLOR[a] }}
                  >
                    {a}
                  </span>
                ))}
              </div>
            </div>
          ))}
          <div className="rounded-2xl border-2 border-sky-100 p-2">
            <div className="font-game text-xl text-sky-700">바다 다리</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {MONSTERS.filter((m) => SEA_MONSTER_IDS.includes(m.id)).map((m) => (
                <span
                  key={m.id}
                  className={`rounded-full px-2 py-0.5 text-xs font-bold text-white ${enabled.includes(m.attr) ? '' : 'opacity-30 line-through'}`}
                  style={{ background: ATTR_COLOR[m.attr] }}
                >
                  {m.name}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border-2 border-red-100 p-2">
            <div className="font-game text-xl text-red-600">아레나 섬</div>
            <div className="text-xs text-slate-500">누구나 들어갈 수 있고, 도감 5종류 이상이면 친구와 PvP 대전</div>
          </div>
          </div>
          <div className="flex-none text-xs text-slate-500">주황 점: 나 · 회색 점: 같은 반 친구</div>
        </div>
      </div>
    </div>
  );
}
