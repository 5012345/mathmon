import { useRef, useState } from 'react';
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerState } from './Player';
import OtherPlayers from './OtherPlayers';
import ShareAnchors from './ShareAnchors';
import Island from './Island';
import Player from './Player';
import FpsMeter from './FpsMeter';
import type { IslandMap } from './map';

export interface Quality {
  lite: boolean; // 가벼운 모드: 해상도 1배, 그림자 끔
}

export default function World({
  map,
  quality,
  fpsRef,
  paused,
}: {
  map: IslandMap;
  quality: Quality;
  paused: boolean;
  fpsRef: React.RefObject<HTMLSpanElement | null>;
}) {
  const shadows = !quality.lite;
  // 자동 화질 조절 (drei PerformanceMonitor): 프레임이 떨어지면 해상도를 1배로 낮추고,
  // 여유가 생기면 다시 1.5배로 올린다. 오르내림이 3번 넘게 반복되면 1배로 고정한다.
  // 가벼운 모드에서는 처음부터 1배라 쓰지 않는다.
  const [dpr, setDpr] = useState(1.5);
  return (
    <Canvas
      key={quality.lite ? 'lite' : 'full'}
      orthographic
      frameloop={paused ? 'never' : 'always'}
      shadows={shadows}
      dpr={quality.lite ? 1 : Math.min(dpr, window.devicePixelRatio || 1)}
      camera={{ zoom: 46, position: [16.5, 16, 31.5], near: 0.1, far: 200 }}
      gl={{ antialias: !quality.lite, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0 }}
    >
      {!quality.lite && (
        <PerformanceMonitor
          bounds={() => [30, 50]}
          flipflops={3}
          onDecline={() => setDpr(1)}
          onIncline={() => setDpr(1.5)}
          onFallback={() => setDpr(1)}
        />
      )}
      <color attach="background" args={['#9fd8f5']} />
      <hemisphereLight args={['#ffffff', '#6b8f4e', 0.9]} />
      <Sun shadows={shadows} />
      <Island map={map} shadows={shadows} />
      <Player map={map} shadows={shadows} />
      <OtherPlayers />
      <ShareAnchors />
      <FpsMeter target={fpsRef} />
    </Canvas>
  );
}

/** 해: 캐릭터를 따라다녀서 넓은 지도에서도 그림자가 보이게 한다 */
function Sun({ shadows }: { shadows: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    l.position.set(playerState.x + 10, 18, playerState.z + 6);
    l.target.position.set(playerState.x, 0, playerState.z);
    l.target.updateMatrixWorld();
  });
  return (
    <directionalLight
      ref={light}
      intensity={1.6}
      castShadow={shadows}
      shadow-mapSize={[1024, 1024]}
      shadow-camera-left={-18}
      shadow-camera-right={18}
      shadow-camera-top={18}
      shadow-camera-bottom={-18}
    />
  );
}
