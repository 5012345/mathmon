// 배경음과 효과음: 소리 파일 없이 Web Audio 로 그때그때 만든다 (다운로드 0KB, 저작권 걱정 없음).
// - 배경음: 장면마다 음계·빠르기·악기가 다른 짧은 곡을 반복 연주 (초원·사막·화산·바다 다리·아레나·전투·대전)
// - 효과음: 공격(정답/오답), 반격, 수리 큐브 던지기·잡기·빠져나옴
// 태블릿 브라우저는 첫 터치 전에는 소리를 못 내므로, 첫 터치 때 소리 장치를 깨운다.

export type Theme = 'none' | 'grass' | 'desert' | 'volcano' | 'sea' | 'arena' | 'battle' | 'pvp';
export type Sfx = 'hit' | 'weakHit' | 'counter' | 'throw' | 'capture' | 'escape' | 'pick';

type Wave = OscillatorType;

interface Song {
  bpm: number;
  /** 한 마디 = 16칸(16분음표). 칸마다 연주할 음(반음 수, 기준음 root 에서), null = 쉼 */
  lead: (number | null)[];
  bass: (number | null)[];
  /** 마디마다 바뀌는 화음(근음 반음 수) — 패드가 깔린다 */
  chords: number[][];
  root: number; // MIDI 번호
  leadWave: Wave;
  bassWave: Wave;
  padWave: Wave;
  leadGain: number;
  padGain: number;
  /** 북: k = 큰북, s = 작은북/손북, h = 하이햇, t = 팀파니, '.' = 쉼 (16칸) */
  drums: string;
  /** 바다 다리: 파도 소리 */
  waves?: boolean;
  /** 사막: 줄을 튕기는 듯한 짧은 소리 */
  pluck?: boolean;
}

const _ = null;
const SONGS: Record<Exclude<Theme, 'none'>, Song> = {
  // 초원섬: 밝은 장조 5음계, 가벼운 피리와 셰이커
  grass: {
    bpm: 104,
    root: 72,
    lead: [0, _, 4, _, 7, _, 9, 7, 4, _, 2, _, 0, _, _, _, 2, _, 4, _, 7, _, 4, 2, 0, _, 2, _, 4, _, _, _],
    bass: [0, _, _, _, 7, _, _, _, 5, _, _, _, 7, _, _, _],
    chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]],
    leadWave: 'triangle',
    bassWave: 'triangle',
    padWave: 'sine',
    leadGain: 0.11,
    padGain: 0.035,
    drums: 'h.h.h.h.h.h.h.hh',
  },
  // 사막섬: 반음이 섞인 이국적인 음계, 줄 튕기는 소리와 손북
  desert: {
    bpm: 92,
    root: 62,
    lead: [0, _, 1, _, 4, _, 5, 4, 1, _, 0, _, _, _, _, _, 7, _, 8, 7, 5, _, 4, _, 5, 4, 1, _, 0, _, _, _],
    bass: [0, _, _, 0, _, _, 7, _, 0, _, _, 0, _, _, 5, _],
    chords: [[0, 4, 7], [1, 5, 8], [0, 4, 7], [-2, 1, 5]],
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    padWave: 'triangle',
    leadGain: 0.07,
    padGain: 0.025,
    drums: 'k..s..k.s.k.s...',
    pluck: true,
  },
  // 화산섬: 낮고 무거운 단조, 둥둥 울리는 북
  volcano: {
    bpm: 84,
    root: 57,
    lead: [_, _, _, _, 12, _, _, 11, 12, _, 15, _, 14, _, _, _, _, _, _, _, 12, _, 10, _, 8, _, 7, _, _, _, _, _],
    bass: [0, _, 0, _, 0, _, 3, _, 0, _, 0, _, -2, _, -4, _],
    chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]],
    leadWave: 'square',
    bassWave: 'sawtooth',
    padWave: 'sawtooth',
    leadGain: 0.05,
    padGain: 0.022,
    drums: 'k...k..tk...k.t.',
  },
  // 바다 다리: 느리고 잔잔한 음, 파도 소리
  sea: {
    bpm: 66,
    root: 65,
    lead: [7, _, _, _, 11, _, _, _, 12, _, _, _, 9, _, _, _, 7, _, _, _, 4, _, _, _, 2, _, 4, _, _, _, _, _],
    bass: [0, _, _, _, _, _, _, _, 2, _, _, _, _, _, _, _],
    chords: [[0, 4, 7, 11], [2, 6, 9, 14], [-1, 4, 7, 11], [2, 6, 9, 12]],
    leadWave: 'sine',
    bassWave: 'sine',
    padWave: 'sine',
    leadGain: 0.1,
    padGain: 0.04,
    drums: '................',
    waves: true,
  },
  // 아레나 섬: 씩씩한 행진곡
  arena: {
    bpm: 112,
    root: 67,
    lead: [0, _, 0, 4, 7, _, 7, _, 9, _, 7, _, 4, _, _, _, 5, _, 5, 9, 12, _, 11, _, 9, _, 7, _, 7, _, _, _],
    bass: [0, _, 7, _, 0, _, 7, _, 5, _, 0, _, 7, _, 2, _],
    chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]],
    leadWave: 'square',
    bassWave: 'triangle',
    padWave: 'sawtooth',
    leadGain: 0.05,
    padGain: 0.025,
    drums: 'k.s.k.s.k.s.ksss',
  },
  // 야생 전투: 빠르고 긴장감 있는 단조
  battle: {
    bpm: 150,
    root: 64,
    lead: [0, _, 3, _, 7, _, 3, _, 10, _, 7, _, 3, 5, 7, _, 8, _, 7, _, 5, _, 3, _, 2, _, 3, _, 5, _, 7, _],
    bass: [0, 0, 12, 0, 0, 0, 12, 0, -4, -4, 8, -4, -2, -2, 10, -2],
    chords: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5]],
    leadWave: 'square',
    bassWave: 'sawtooth',
    padWave: 'sawtooth',
    leadGain: 0.045,
    padGain: 0.018,
    drums: 'k.h.s.h.k.k.s.hh',
  },
  // 학생 대전: 웅장하게 — 금관 같은 화음, 팀파니, 낮은 현
  pvp: {
    bpm: 100,
    root: 62,
    lead: [0, _, _, 0, 3, _, 7, _, 10, _, _, _, 8, _, 7, _, 5, _, _, 5, 8, _, 12, _, 15, _, _, _, 14, _, 12, _],
    bass: [0, _, _, _, 0, _, _, _, -4, _, _, _, -2, _, _, _],
    chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [-7, -3, 0, 5], [-2, 2, 5, 10]],
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    padWave: 'sawtooth',
    leadGain: 0.055,
    padGain: 0.03,
    drums: 't..t..t.k...t.tt',
  },
};

const MUSIC_VOL = 0.55;
const SFX_VOL = 0.8;

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let noiseBuf: AudioBuffer;
let musicOn = true;
let sfxOn = true;
let wanted: Theme = 'none';
let playing: Theme = 'none';
let songGain: GainNode | null = null;
let timer: number | null = null;
let step = 0;
let nextTime = 0;
let waveNode: AudioBufferSourceNode | null = null;

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  // 갑자기 큰 소리가 나지 않게 압축기를 거친다
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.gain.value = musicOn ? MUSIC_VOL : 0;
  musicBus.connect(master);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = sfxOn ? SFX_VOL : 0;
  sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** 첫 터치·클릭 때 소리 장치를 깨운다 (태블릿 자동 재생 제한) */
export function attachAudioUnlock(): () => void {
  const unlock = () => {
    const c = ensure();
    if (!c) return;
    if (c.state === 'suspended') void c.resume();
    startSong(wanted);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  const vis = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  };
  document.addEventListener('visibilitychange', vis);
  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    document.removeEventListener('visibilitychange', vis);
  };
}

export function setSoundOptions(music: boolean, sfx: boolean) {
  musicOn = music;
  sfxOn = sfx;
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(music ? MUSIC_VOL : 0, ctx.currentTime, 0.1);
  sfxBus.gain.setTargetAtTime(sfx ? SFX_VOL : 0, ctx.currentTime, 0.05);
  // 배경음을 끄면 연주 자체를 멈춰 태블릿 계산을 아낀다
  if (!music) stopSong();
  else if (ctx.state === 'running') startSong(wanted);
}

/** 지금 장면의 배경음으로 바꾼다 (같은 곡이면 그대로) */
export function setMusic(theme: Theme) {
  wanted = theme;
  if (!ctx || ctx.state !== 'running') return;
  if (theme !== playing) startSong(theme);
}

function stopSong() {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  if (songGain && ctx) {
    const g = songGain;
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    window.setTimeout(() => g.disconnect(), 1500);
  }
  if (waveNode) {
    try {
      waveNode.stop(ctx!.currentTime + 1);
    } catch {
      /* 이미 멈춤 */
    }
    waveNode = null;
  }
  songGain = null;
  playing = 'none';
}

function startSong(theme: Theme) {
  if (!ctx) return;
  if (theme === playing && timer !== null) return;
  stopSong();
  if (theme === 'none' || !musicOn) return;
  const song = SONGS[theme];
  playing = theme;
  songGain = ctx.createGain();
  songGain.gain.value = 0;
  songGain.gain.setTargetAtTime(1, ctx.currentTime, 0.4);
  songGain.connect(musicBus);
  if (song.waves) startWaves(songGain);
  step = 0;
  nextTime = ctx.currentTime + 0.1;
  const tick = () => {
    if (!ctx || !songGain) return;
    const sixteenth = 60 / song.bpm / 4;
    while (nextTime < ctx.currentTime + 0.25) {
      playStep(song, step, nextTime, sixteenth, songGain);
      nextTime += sixteenth;
      step++;
    }
  };
  tick();
  timer = window.setInterval(tick, 60);
}

function startWaves(out: GainNode) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 500;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  // 파도가 밀려왔다 빠지는 느낌: 느리게 출렁이는 음량
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.12;
  const depth = ctx.createGain();
  depth.gain.value = 0.04;
  lfo.connect(depth).connect(g.gain);
  src.connect(lp).connect(g).connect(out);
  src.start();
  lfo.start();
  waveNode = src;
  src.onended = () => lfo.stop();
}

function tone(midi: number, t: number, dur: number, wave: Wave, gain: number, out: AudioNode, opts: { attack?: number; cutoff?: number } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = wave;
  o.frequency.value = freq(midi);
  const g = ctx.createGain();
  const a = opts.attack ?? 0.01;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = o;
  if (opts.cutoff) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = opts.cutoff;
    o.connect(f);
    node = f;
  }
  node.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noiseHit(t: number, dur: number, gain: number, out: AudioNode, type: BiquadFilterType, f: number) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.value = f;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt).connect(g).connect(out);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
}

function drum(kind: string, t: number, out: AudioNode) {
  if (!ctx) return;
  if (kind === 'k' || kind === 't') {
    // 큰북·팀파니: 낮은 음이 빠르게 내려간다
    const o = ctx.createOscillator();
    o.type = 'sine';
    const big = kind === 't';
    o.frequency.setValueAtTime(big ? 110 : 140, t);
    o.frequency.exponentialRampToValueAtTime(big ? 55 : 45, t + (big ? 0.45 : 0.15));
    const g = ctx.createGain();
    g.gain.setValueAtTime(big ? 0.45 : 0.4, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.7 : 0.25));
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.8);
    if (big) noiseHit(t, 0.3, 0.06, out, 'lowpass', 400);
  } else if (kind === 's') noiseHit(t, 0.12, 0.12, out, 'bandpass', 1800);
  else if (kind === 'h') noiseHit(t, 0.04, 0.05, out, 'highpass', 7000);
}

function playStep(song: Song, i: number, t: number, len: number, out: GainNode) {
  const s16 = i % 16;
  const bar = Math.floor(i / 16);
  const lead = song.lead[i % song.lead.length];
  if (lead !== null && lead !== undefined) {
    if (song.pluck) tone(song.root + lead, t, len * 3, song.leadWave, song.leadGain, out, { cutoff: 1800, attack: 0.004 });
    else tone(song.root + lead, t, len * 2.2, song.leadWave, song.leadGain, out, { cutoff: song.leadWave === 'sine' ? undefined : 3200 });
  }
  const b = song.bass[s16];
  if (b !== null && b !== undefined) tone(song.root - 24 + b, t, len * 1.8, song.bassWave, 0.12, out, { cutoff: 600 });
  if (s16 === 0) {
    const chord = song.chords[bar % song.chords.length];
    for (const n of chord) tone(song.root - 12 + n, t, len * 16, song.padWave, song.padGain, out, { attack: 0.3, cutoff: 1400 });
  }
  const d = song.drums[s16];
  if (d && d !== '.') drum(d, t, out);
}

/** 효과음 */
export function playSfx(kind: Sfx) {
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime + 0.01;
  const out = sfxBus;
  switch (kind) {
    case 'hit': {
      // 정답 공격: 휙 + 쾅 + 반짝
      noiseHit(t, 0.18, 0.35, out, 'bandpass', 2500);
      const o = c.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(880, t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.18);
      const g = c.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.25);
      drum('k', t + 0.12, out);
      tone(84, t + 0.2, 0.25, 'triangle', 0.12, out);
      tone(91, t + 0.28, 0.3, 'triangle', 0.1, out);
      break;
    }
    case 'weakHit': {
      // 오답 공격: 힘없는 톡
      noiseHit(t, 0.1, 0.18, out, 'bandpass', 1200);
      tone(60, t + 0.05, 0.2, 'triangle', 0.12, out);
      tone(55, t + 0.15, 0.25, 'triangle', 0.1, out);
      break;
    }
    case 'counter': {
      // 상대 반격: 낮고 둔탁한 쿵
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(220, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.3);
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const g = c.createGain();
      g.gain.setValueAtTime(0.3, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(f).connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.4);
      drum('k', t, out);
      noiseHit(t + 0.02, 0.2, 0.2, out, 'lowpass', 900);
      break;
    }
    case 'throw': {
      // 수리 큐브 던지기: 위로 휘익
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(300, t);
      o.frequency.exponentialRampToValueAtTime(1200, t + 0.45);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.55);
      noiseHit(t, 0.45, 0.08, out, 'highpass', 3000);
      break;
    }
    case 'capture': {
      // 수리 큐브에 쏙 들어감 + 철컥 잠김 + 성공 화음
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(1400, t);
      o.frequency.exponentialRampToValueAtTime(180, t + 0.35);
      const g = c.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.4);
      noiseHit(t + 0.38, 0.05, 0.3, out, 'bandpass', 3500);
      noiseHit(t + 0.46, 0.05, 0.25, out, 'bandpass', 2500);
      [72, 76, 79, 84].forEach((n, k) => tone(n, t + 0.6 + k * 0.09, 0.5, 'triangle', 0.13, out));
      break;
    }
    case 'escape': {
      // 큐브에서 빠져나옴: 뽁 + 내려가는 소리
      tone(84, t, 0.08, 'square', 0.12, out);
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(700, t + 0.06);
      o.frequency.exponentialRampToValueAtTime(200, t + 0.4);
      const g = c.createGain();
      g.gain.setValueAtTime(0.18, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(g).connect(out);
      o.start(t + 0.06);
      o.stop(t + 0.45);
      break;
    }
    case 'pick':
      tone(79, t, 0.08, 'triangle', 0.08, out);
      break;
  }
}

// 확인용 빌드에서만: 지금 어떤 배경음이 나오는지 밖에서 볼 수 있게 한다
if (import.meta.env.MODE === 'check') {
  (window as unknown as { __sound: () => object }).__sound = () => ({ wanted, playing, state: ctx?.state ?? 'none', musicOn, sfxOn });
}
