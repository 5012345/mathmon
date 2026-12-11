"""수준별 문제은행 만들기: 동아출판 중등 수준별 문제집 2-1 · 2-2 (교실에서 바로 쓰는 수준별 문제집)

교사 요청 (12/11)
  일반 몬스터 = '기초' 쪽 문제 → tier basic
  희귀 몬스터 = '기본' 쪽 문제 → tier adv (희귀·전설 모두 냄)
  전설 몬스터 = '기본' + '발전' 쪽 문제 → 발전은 tier legend
  뺄 것: 보통 학생이 1분 안에 풀기 어려운 여러 단계 문제, 전투 화면에 담기에 정보가 너무 많은 문제
  (긴 표·여러 그림·서술형·<보기> 모두 고르기 중 복잡한 것, 정답이 둘 이상인 문제 등)

속성 (영역) 판단
  1단원 유리수와 순환소수 → 수 · 2단원 식의 계산 → 일차식 · 3.1~3.3 부등식 → 부등식
  3.4~3.6 연립방정식 → 방정식 · 4단원 일차함수 → 함수 · 5단원 삼각형의 성질 → 삼각형
  6단원 사각형의 성질 → 사각형 · 7단원 닮음 → 도형 모양에 따라 삼각형/사각형 (루트가 필요한 피타고라스 문제는 뺌)
  8단원 경우의 수와 확률 → 확률
문제집은 5지선다 → 오답 하나를 빼서 4지선다로. 주관식은 흔한 실수로 오답 3개를 만든다.
그림은 scripts/export_level_figs.py 가 public/figs/lv/ 에 만든다.

사용: python3 scripts/build_level_bank.py  →  src/data/levelBank.ts
"""
import json
import os
import re
from fractions import Fraction as F

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'src', 'data', 'levelBank.ts')
items = []
DOT = '̇'
TIER = {'기초': 'basic', '기본': 'adv', '발전': 'legend'}


def R(s):
    """순환소수: '0.{27}' → 0.2̇7̇ (순환마디 양 끝 숫자 위에 점)"""
    def rep(m):
        r = m.group(1)
        return r + DOT if len(r) == 1 else r[0] + DOT + r[1:-1] + r[-1] + DOT
    return re.sub(r'\{(\d+)\}', rep, s)


def fr(x):
    """Fraction → 문자열 ([a/b], 음수는 -[a/b])"""
    x = F(x)
    if x.denominator == 1:
        return str(x.numerator)
    return ('-' if x < 0 else '') + f'[{abs(x.numerator)}/{x.denominator}]'


def add(id_, lv, attr, q, a, w, e, fig=None, fixed=False):
    assert lv in TIER, id_
    assert attr in ('수', '일차식', '방정식', '부등식', '함수', '삼각형', '사각형', '확률'), id_
    a = str(a)
    w = [str(x) for x in w]
    assert len(w) == 3 and a not in w and len(set(w)) == 3, (id_, a, w)
    id_ = 'lv-' + id_  # 다른 문제은행 id 와 겹치지 않게
    assert not any(it['id'] == id_ for it in items), id_
    it = {'id': id_, 'attr': attr, 'tier': TIER[lv], 'q': q, 'a': a, 'w': w, 'e': e}
    if fig:
        assert os.path.exists(os.path.join(ROOT, 'public', 'figs', 'lv', fig + '.webp')), fig
        it['fig'] = {'type': 'img', 'src': f'figs/lv/{fig}.webp'}
    if fixed:
        it['fixed'] = True
    items.append(it)



# ============================================================================
# 문제는 scripts/level_data/*.py (이름 순서대로 읽는다). id = 책(a=2-1, b=2-2) + 쪽 + '-' + 번호
# ============================================================================
DATA = os.path.join(os.path.dirname(__file__), 'level_data')
for name in sorted(os.listdir(DATA)):
    if name.endswith('.py'):
        exec(open(os.path.join(DATA, name), encoding='utf-8').read())

from collections import Counter
cnt = Counter((it['attr'], it['tier']) for it in items)
for k in sorted(cnt):
    print(k, cnt[k])
print('합계', len(items))

with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// 자동 생성: scripts/build_level_bank.py (동아출판 중등 수준별 문제집 2-1 · 2-2)\n')
    f.write('// tier: basic = 기초(일반), adv = 기본(희귀·전설), legend = 발전(전설)\n')
    f.write("import type { BankItem } from './bankTypes';\nimport type { Attr } from './monsters';\n\n")
    f.write('export const LEVEL_BANK: (BankItem & { attr: Attr })[] = ')
    f.write(json.dumps(items, ensure_ascii=False, indent=1))
    f.write(';\n')
