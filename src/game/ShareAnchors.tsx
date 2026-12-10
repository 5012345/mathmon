import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { others } from '../net/others';

/** 친구 머리 위 화면 좌표 (px, 캔버스 기준). 도감 공유 버튼이 매 프레임 읽는다 */
export const headScreen = new Map<string, { x: number; y: number }>();
const v = new THREE.Vector3();

export default function ShareAnchors() {
  const { camera, size } = useThree();
  useFrame(() => {
    for (const o of others.values()) {
      v.set(o.dx, 2.05, o.dz).project(camera);
      const p = headScreen.get(o.uid) ?? { x: 0, y: 0 };
      p.x = ((v.x + 1) / 2) * size.width;
      p.y = ((1 - v.y) / 2) * size.height;
      headScreen.set(o.uid, p);
    }
    for (const uid of headScreen.keys()) if (!others.has(uid)) headScreen.delete(uid);
  });
  return null;
}
