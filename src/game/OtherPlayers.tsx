import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { others, useOthersVersion } from '../net/others';

const CAPS = ['#f59e0b', '#8b5cf6', '#10b981', '#ec4899', '#0ea5e9', '#84cc16', '#f97316', '#14b8a6'];

function colorOf(uid: string) {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  return CAPS[h % CAPS.length];
}

/** 이름표: 글자를 그림으로 만들어 머리 위에 띄운다 */
function nameTexture(name: string) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.font = 'bold 34px "Noto Sans KR", sans-serif';
  const w = Math.min(240, g.measureText(name).width + 28);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.beginPath();
  g.roundRect((256 - w) / 2, 8, w, 48, 24);
  g.fill();
  g.fillStyle = '#1d2430';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 128, 33);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Avatar({ uid }: { uid: string }) {
  const group = useRef<THREE.Group>(null);
  const o = others.get(uid);
  const mats = useMemo(() => {
    const M = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    return { shirt: M('#475569'), skin: M('#ffd7b0'), cap: M(colorOf(uid)) };
  }, [uid]);
  const label = useMemo(() => nameTexture(o?.name ?? ''), [o?.name]);
  useFrame((_, dt) => {
    const cur = others.get(uid);
    const g = group.current;
    if (!cur || !g) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 6);
    const px = cur.dx;
    const pz = cur.dz;
    cur.dx += (cur.x - cur.dx) * k;
    cur.dz += (cur.z - cur.dz) * k;
    const vx = cur.dx - px;
    const vz = cur.dz - pz;
    if (Math.hypot(vx, vz) > 0.002) g.rotation.y = Math.atan2(vx, vz);
    g.position.set(cur.dx, 0, cur.dz);
  });
  if (!o) return null;
  return (
    <group ref={group} position={[o.dx, 0, o.dz]}>
      <mesh position={[0, 0.33, 0]} material={mats.shirt}>
        <cylinderGeometry args={[0.2, 0.24, 0.5, 8]} />
      </mesh>
      <mesh position={[0, 0.78, 0]} material={mats.skin}>
        <sphereGeometry args={[0.21, 10, 8]} />
      </mesh>
      <mesh position={[0, 0.83, 0]} material={mats.cap}>
        <sphereGeometry args={[0.225, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <sprite position={[0, 1.55, 0]} scale={[2.6, 0.65, 1]}>
        <spriteMaterial map={label} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

/** 같은 수업 방의 다른 참가자들 */
export default function OtherPlayers() {
  useOthersVersion();
  return (
    <>
      {[...others.keys()].map((uid) => (
        <Avatar key={uid} uid={uid} />
      ))}
    </>
  );
}
