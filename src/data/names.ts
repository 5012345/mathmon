// 학생 이름 대신 쓰는 영어식 이름. 개인정보 없이 섬에서 부르는 이름이다.
export const PLAYER_NAMES = [
  '제임스', '수잔', '마틴', '올리비아', '노아', '엠마', '리암', '소피아', '루카스', '에밀리',
  '헨리', '클로이', '잭', '그레이스', '레오', '루시', '맥스', '한나', '샘', '엘라',
  '오스카', '릴리', '찰리', '미아', '토마스', '애나', '벤', '조이', '데니엘', '케이트',
  '에릭', '니나', '폴', '로라', '피터', '제인', '케빈', '앨리스', '루크', '메이',
  '테오', '아이비', '라이언', '스텔라', '네이선', '홀리', '이안', '페니', '조슈아', '에이미',
  '알렉스', '로즈', '케일럽', '바이올렛', '프랭크', '헤이즐', '휴고', '줄리아', '아론', '사라',
];

export function randomName(exclude: string[] = []): string {
  const pool = PLAYER_NAMES.filter((n) => !exclude.includes(n));
  const list = pool.length ? pool : PLAYER_NAMES;
  return list[Math.floor(Math.random() * list.length)];
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 0, O, 1, I 제외

export function randomCode(len: number): string {
  let out = '';
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  for (let i = 0; i < len; i++) out += CODE_CHARS[buf[i] % CODE_CHARS.length];
  return out;
}
