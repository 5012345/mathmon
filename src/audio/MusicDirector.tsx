import { useEffect } from 'react';
import { playerState } from '../game/Player';
import { islandAt, tileAt, type IslandMap } from '../game/map';
import { useGame } from '../game/store';
import { attachAudioUnlock, setMusic, setSoundOptions, type Theme } from './sound';

/** 장면과 위치에 맞춰 배경음을 고른다: 섬(초원·사막·화산·아레나), 바다 다리, 야생 전투, 학생 대전 */
export default function MusicDirector({ map }: { map: IslandMap }) {
  const mode = useGame((s) => s.mode);
  const music = useGame((s) => s.settings.music);
  const sfx = useGame((s) => s.settings.sfx);

  useEffect(() => attachAudioUnlock(), []);
  useEffect(() => setSoundOptions(music, sfx), [music, sfx]);

  useEffect(() => {
    if (mode === 'battle') return setMusic('battle');
    if (mode === 'pvp') return setMusic('pvp');
    if (mode === 'arena') return setMusic('arena');
    // 섬 위를 걸을 때: 0.5초마다 지금 있는 곳을 확인
    const where = (): Theme => {
      const t = tileAt(map, playerState.x, playerState.z);
      if (t === 'bridge') return 'sea';
      if (t === 'arena') return 'arena';
      const isl = islandAt(map, playerState.x, playerState.z);
      if (isl?.key === 'desert') return 'desert';
      if (isl?.key === 'volcano') return 'volcano';
      if (isl?.key === 'arena') return 'arena';
      return 'grass';
    };
    setMusic(where());
    const id = window.setInterval(() => setMusic(where()), 500);
    return () => window.clearInterval(id);
  }, [mode, map]);

  return null;
}
