import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import './index.css';
import App from './App';

// motion: 가벼운 DOM 애니메이션 기능만 불러온다(m.* 컴포넌트 전용).
// 기기에서 '동작 줄이기'를 켜면 위치·크기 움직임은 끄고 투명도 변화만 남긴다.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </LazyMotion>
  </StrictMode>,
);
