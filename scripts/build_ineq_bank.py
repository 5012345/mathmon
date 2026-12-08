"""부등식 몬스터 문제은행 만들기
원자료: 동아출판 중학 수학2 연산학습지 3단원
  - 일반(basic): '3단원부-초' 파일 (3.1 부등식의 해와 성질: 부등호 넣기, 문장을 부등식으로)
  - 희귀·전설(adv): '3단원부' 파일의 2~9쪽 (수직선, 일차부등식 풀이, a의 값 구하기)
정답은 sympy 로 계산한다. 수직선 그림은 fig 데이터로 넘기고 화면에서 SVG 로 그린다.

실행: python3 scripts/build_ineq_bank.py   (sympy 필요)
"""

import json
import random
import re
import sys
from pathlib import Path

import sympy as sp

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_linear_bank import SYM, parse  # noqa: E402  (식 읽기 규칙을 같이 쓴다)

x, a_ = SYM['x'], SYM['a']
OPS = ['<', '>', '≤', '≥']
FLIP = {'<': '>', '>': '<', '≤': '≥', '≥': '≤'}
STRICT = {'<': '≤', '≤': '<', '>': '≥', '≥': '>'}

# ---------------- 원자료 ----------------

# 일반: 부등호 넣기 (정답 부등호)
BASIC_OP = [
    ('11', 'x는 7보다 작다. → x ○ 7', '<'),
    ('12', 'x는 8보다 작지 않다. → x ○ 8', '≥'),
    ('13', 'x는 -1 이상이다. → x ○ -1', '≥'),
    ('14', 'x는 9 미만이다. → x ○ 9', '<'),
    ('15', 'x는 2보다 작거나 같다. → x ○ 2', '≤'),
    ('16', 'x는 -12보다 크지 않다. → x ○ -12', '≤'),
    ('17', 'x는 5 초과이다. → x ○ 5', '>'),
    ('18', 'x는 -10 이하이다. → x ○ -10', '≤'),
    ('19', 'x는 0보다 크다. → x ○ 0', '>'),
    ('20', 'x는 -3보다 크거나 같다. → x ○ -3', '≥'),
]
BASIC_SENT = [
    ('21', 'x에서 2를 뺀 값은 -4 이하이다.', 'x-2', '≤', '-4'),
    ('22', 'x의 5배에 7을 더한 값은 x의 3배보다 크다.', '5x+7', '>', '3x'),
    ('23', 'x에 9를 더한 값은 13보다 작지 않다.', 'x+9', '≥', '13'),
    ('24', 'x와 6의 곱은 x 초과이다.', '6x', '>', 'x'),
    ('25', 'x원짜리 볼펜 3자루의 가격은 6000원 이상이다.', '3x', '≥', '6000'),
    ('26', '길이가 x m인 끈에서 4 m를 잘라 내고 남은 길이는 9 m 이하이다.', 'x-4', '≤', '9'),
    ('27', '가로의 길이가 x cm, 세로의 길이가 8 cm인 직사각형의 넓이는 32 cm^{2}보다 넓지 않다.', '8x', '≤', '32'),
    ('28', '한 변의 길이가 x cm인 정사각형의 둘레의 길이는 50 cm보다 길다.', '4x', '>', '50'),
    ('29', 'x km의 거리를 시속 6 km로 가면 2시간 이상 걸린다.', '[x/6]', '≥', '2'),
    ('30', '무게가 100 g인 상자에 한 개에 200 g인 구슬 x개를 담으면 전체 무게는 2400 g 초과이다.', '100+200x', '>', '2400'),
]
BASIC_PROP = [
    # (번호, 조건, 식, 정답)
    ('41', 'a < b', 'a+3 ○ b+3', '<'), ('42', 'a < b', 'a-6 ○ b-6', '<'), ('43', 'a < b', 'a-(-7) ○ b-(-7)', '<'),
    ('44', 'a < b', '-4a ○ -4b', '>'), ('45', 'a < b', '[a/9] ○ [b/9]', '<'),
    ('46', 'a ≥ b', 'a+(-1) ○ b+(-1)', '≥'), ('47', 'a ≥ b', '-2a ○ -2b', '≤'), ('48', 'a ≥ b', '[a/8] ○ [b/8]', '≥'),
    ('49', 'a ≥ b', '2a-2 ○ 2b-2', '≥'), ('50', 'a ≥ b', '-[a/3]+4 ○ -[b/3]+4', '≤'),
]
BASIC_IF = [
    ('51', 'a-4 > b-4', '>'), ('52', 'a+7 ≤ b+7', '≤'), ('53', 'a-[1/2] < b-[1/2]', '<'), ('54', '5a-1 ≥ 5b-1', '≥'),
    ('55', '-2a+1 ≤ -2b+1', '≥'), ('56', '[3a/5] < [3b/5]', '<'), ('57', '[a-3/8] > [b-3/8]', '>'), ('58', '2+a > 2+b', '>'),
    ('59', '6-3a < 6-3b', '>'), ('60', '[8/7]a+1 ≥ [8/7]b+1', '≥'),
]

# 희귀·전설
LINE_READ = [  # [26~30] 수직선 → 부등식: (번호, 경계값 표시, 값, 닫힘, 방향)
    ('2-26', '5', 5, True, 'left'), ('2-27', '8', 8, True, 'right'), ('2-28', '1', 1, False, 'left'),
    ('2-29', '-4', -4, False, 'right'), ('2-30', '-[2/3]', sp.Rational(-2, 3), False, 'left'),
]
LINE_DRAW = [  # [31~40] 풀고 수직선에: (번호, 부등식, 눈금 표시 3개)
    ('2-31', '-[x/2] ≥ 2', ['-5', '-4', '-3']), ('2-32', '2+x > -1', ['-3', '-2', '-1']), ('2-33', '[x/6] < [1/3]', ['1', '2', '3']),
    ('2-34', '3x ≥ 5', ['1', '[4/3]', '[5/3]']), ('2-35', '-8x ≤ 24', ['-3', '-2', '-1']), ('2-36', 'x-1 < -3', ['-2', '-1', '0']),
    ('2-37', '4x+12 > 0', ['-5', '-4', '-3']), ('2-38', '-5x+10 < 0', ['2', '3', '4']), ('2-39', '3x-4 < 2x', ['2', '3', '4']),
    ('2-40', '7x-4 ≤ 6x+5', ['8', '9', '10']),
]
SOLVE = []


def solve_items(prefix, items):
    for no, s in items:
        SOLVE.append((f'{prefix}-{no}', s))


solve_items('3', [(41, 'x-5 < 1'), (42, '2x+3 > -1'), (43, '-3x+10 > 2x'), (44, 'x < 5x-16'), (45, '-4x-3 ≥ 9'), (46, '6x-10 < x'),
                  (47, '4-x ≤ 3x'), (48, '7x-10 < 11'), (49, '8+6x < -2x'), (50, '3x+2 ≥ -7'), (51, '4x+1 > -x+16'), (52, '3x+7 ≥ 4x+3'),
                  (53, '3-x < x+7'), (54, '5x+2 ≥ x-8'), (55, 'x-6 > 9-2x'), (56, '10x-3 < 7x-3'), (57, '1-3x ≤ 2x-4'), (58, '9-3x > 17+x'),
                  (59, '11-4x < 5-x'), (60, '5x-7 > -x+1')])
solve_items('5', [(81, '2x > 3(x-1)'), (82, '8 > -2(x+2)'), (83, '-(x+5) ≥ 1'), (84, '9-3(x-4) > 0'), (85, '2(x+4) ≤ 5+x'),
                  (86, '3x ≤ -(x+2)'), (87, '2-5(x+2) < 3x'), (88, '2(x-1) < x+3'), (89, '4(x+1) < 3x-5'), (90, '7 < 3+4(2x+5)'),
                  (91, '8(x-2) > 1'), (92, '6+(3-2x) > x'), (93, '9x-4(x-3) ≥ 7'), (94, '-2(3x-4) ≤ x+1'), (95, '2(x+3) > 4(x-1)'),
                  (96, '-(x-1) ≤ 3(x-5)'), (97, '2(1+x) < 5(x+2)'), (98, '4(2x+1) > -(x+6)+1'), (99, '3-(4x+3) < 5(x-1)'),
                  (100, '2(x+7)+5 > -3(x+3)-2')])
solve_items('6', [(1, '0.3x+0.1 < 0.7'), (2, '1.5-0.4x > 0.3'), (3, '0.5x+0.4 ≤ 1.4'), (4, '0.3x-0.1 > -1.3'), (5, '-0.2x+0.6 ≥ -0.4'),
                  (6, '1.2-0.1x < 0.2x'), (7, '1.2x > 0.1x-2.2'), (8, '0.04x-0.09 < 0.03'), (9, '0.21+0.03x < 0.1x'), (10, '0.08x-0.3 > 0.28x'),
                  (11, '4.5-1.5x > x-0.5'), (12, '0.03x-0.02 > 0.07'), (13, '0.02x+0.1 < 0.04x'), (14, '0.6x-1.8 ≥ 2.4x+1.8'),
                  (15, '0.02x+0.03 > 0.01x+0.1'), (16, '-0.1(x+2) > 0.5x+0.1'), (17, '0.4(x-3) < 2.8'), (18, '0.02(x+2) ≥ 0.03(x-4)'),
                  (19, '0.2(x+5)-0.9 > -0.1'), (20, '0.32(x-2) < 0.3x-0.16')])
solve_items('7', [(21, '[1/2]x > [1/3]x-1'), (22, '[3/2]x-[1/2] ≤ x'), (23, '[1/2]-[x/3] < -[1/2]'), (24, '[x/7] ≥ 2+[x/3]'),
                  (25, '[4/5]x-[1/2] > [2/5]-x'), (26, '-[9/10]x+7 > [11/10]x+1'), (27, '[1/2]x-[3/4] > [1/3]x-[7/6]'),
                  (28, '[1/6]x-[1/2] ≥ [1/4]x+[1/6]'), (29, '[4/9]x+[1/3] < [1/9]x+[1/2]'), (30, '[2/3](3x-7) > 6'),
                  (31, '[2x/3] > [2x+1/4]'), (32, '[x+1/2] < [x-1/3]'), (33, '[2x+1/3] < [x-2/4]'), (34, '[x-2/5] > [2-x/3]-2'),
                  (35, '[1/2]x+3 ≤ [2x-2/3]'), (36, '[2(x-3)/7] < 2'), (37, '[x/2]-x > [x-1/4]'), (38, '[3(x-1)/2] ≤ [2x+3/3]'),
                  (39, 'x+[3/4] > [2(x-1)/4]'), (40, '[2(7-x)/5] < 1-[3/5]x')])
solve_items('8', [(41, '[1/3]x < 1.5+[1/4]x'), (42, '[2-4x/5] > 0.2x-0.6'), (43, '[1/5]x+1.5 ≥ -0.3x'), (44, '0.5x < [1/3]x+2'),
                  (45, '[1/2]x ≤ 0.4x-3'), (46, '0.25x > [1/6]x-[1/2]'), (47, '[x+4/3] < 0.8'), (48, '0.5x < [2/5]x+[3/5]'),
                  (49, '[x-8/5] > -0.1x-0.1'), (50, '0.32x-[6/25] ≤ [1/5]x-0.3'), (51, '[2/5]x-0.7 ≥ [x-3/2]'),
                  (52, '0.3x+[1/2] < 2x+[11/5]'), (53, '0.75x ≤ [3/2]x-3'), (54, '[5/4]x-0.1 > 0.9x'), (55, '0.3x-1.5 < -[x/5]'),
                  (56, '0.4x-2 ≥ -[4/5]x+0.4'), (57, '0.5x-[3/2] < 0.8x+[3/5]'), (58, '0.9x-5 > [3/10]x-[7/5]'),
                  (59, '[3/8]-0.5x ≤ 0.25-[7/8]x'), (60, '[x-2/10]-0.4x > [3x+8/5]')])
solve_items('9', [(61, '0.3(x+5) < [3/5]x'), (62, '0.1x < 0.6-[1/5](x-3)'), (63, '[5/6](x-4) ≥ 0.5x'), (64, '[1/2](x-3) > [4/5]x+0.6'),
                  (65, '0.2(x-1) ≥ [4/15](1-x)'), (66, '0.11x+[1/5] > -0.1(x-8)'), (67, '2.5x+2 < [1/2](4x+8)'),
                  (68, '0.3(x+5) < [3/5]x+0.9'), (69, '[1/3](x-[1/4]) ≥ [1/2]+0.25x'), (70, '[2/9](3x+2) > [4/5]x+[1/3]'),
                  (71, '[1/5](x-3) ≤ 0.3(x-1)'), (72, '0.1(x-15) > [1/4](x+6)'), (73, '1.2(x-3) > [2/5](1-2x)'),
                  (74, '[2/5](x-3) < 0.35(x-2)'), (75, '[1/3](2-x)-1 ≤ 0.2(x-2)'), (76, '0.2(x-12)-6 ≤ [1/3](-2x+6)'),
                  (77, '[1/3](6x-4) > 0.4(10x+[5/3])'), (78, '[1/6](x-3)-0.25(3x+1) > [5/12]'),
                  (79, '0.02(4x+5) ≥ [13/100](3-x)-[1/2]'), (80, '0.25(x-3)+[5/3] < [1/6](4x+13)')])
FIND_A = [  # [71~80] a의 값: (번호, 부등식, 해의 부등호, 해의 경계값 표시)
    ('4-71', '2x ≤ a', '≤', '-1'), ('4-72', '3x-1 > a', '>', '3'), ('4-73', '-x+a < 5', '>', '2'), ('4-74', '3-3x ≥ 2a', '≤', '-1'),
    ('4-75', '5x-a > 8', '>', '-2'), ('4-76', 'ax-5 < 1', '<', '2'), ('4-77', 'ax > 3', '>', '1'), ('4-78', 'ax ≤ -1', '≤', '-[1/3]'),
    ('4-79', 'ax+8 > 0', '<', '4'), ('4-80', '-ax ≥ 6', '≥', '[2/3]'),
]

# ---------------- 계산 ----------------


def dec2frac(s):
    """0.35 → (35/100)  (부동소수 오차 없이)"""
    return re.sub(r'(\d+)\.(\d+)', lambda m: f'({int(m.group(1) + m.group(2))}/{10 ** len(m.group(2))})', s)


def P(s):
    return parse(dec2frac(s.replace(' ', '')))


def split_ineq(s):
    m = re.search(r'[<>≤≥]', s)
    return s[:m.start()], m.group(0), s[m.end():]


def solve_lin(s):
    """일차부등식 → (부등호, 경계값)"""
    l, op, r = split_ineq(s)
    e = sp.expand(P(l) - P(r))  # e op 0,  e = c*x + d
    c, d = e.coeff(x, 1), e.coeff(x, 0)
    assert c != 0 and sp.expand(e - c * x - d) == 0, s
    val = -d / c
    return (op if c > 0 else FLIP[op]), sp.Rational(val)


def num_str(v):
    v = sp.Rational(v)
    if v.q == 1:
        return str(v.p)
    return f'-[{-v.p}/{v.q}]' if v < 0 else f'[{v.p}/{v.q}]'


def ineq_str(op, v, var='x'):
    return f'{var} {op} {num_str(v)}'


def solve_wrongs(op, v):
    """흔한 실수: 부등호 방향을 안 바꿈, 등호 포함 여부, 부호 실수"""
    cands = [ineq_str(FLIP[op], v), ineq_str(STRICT[op], v), ineq_str(op, -v) if v != 0 else ineq_str(FLIP[STRICT[op]], v),
             ineq_str(FLIP[STRICT[op]], v), ineq_str(FLIP[op], -v)]
    a = ineq_str(op, v)
    return [c for c in dict.fromkeys(cands) if c != a]


def disp(s):
    s = re.sub(r'\s*([<>≤≥=+]|(?<=[\w)\]])-)\s*', r' \1 ', s)
    return re.sub(r'\s+', ' ', s).strip()


def ray(value_label, closed, direction, ticks=None):
    return {'p': value_label, 'closed': closed, 'dir': direction, 'ticks': ticks}


RULE_SOLVE = '이항해서 ax > b 꼴로 정리한 뒤 양변을 x의 계수로 나눠요. 음수로 나누면 부등호 방향이 바뀌어요. 계수가 분수·소수이면 먼저 양변에 분모의 최소공배수나 10의 거듭제곱을 곱해요.'


def build():
    rnd = random.Random(20261207)
    out = []
    # 일반
    for no, text, ans in BASIC_OP:
        out.append(item(f'b1-{no}', 'basic', '다음 문장을 부등식으로 나타낼 때, ○ 안에 알맞은 부등호는?\n' + text, ans,
                        [o for o in OPS if o != ans], '이상·이하는 등호가 들어간 ≥, ≤ / 초과·미만은 >, < 를 써요. 작지 않다 = 크거나 같다, 크지 않다 = 작거나 같다.'))
    for no, text, l, op, r in BASIC_SENT:
        ans = f'{disp(l)} {op} {disp(r)}'
        wr = [f'{disp(l)} {o} {disp(r)}' for o in (STRICT[op], FLIP[op], FLIP[STRICT[op]])]
        out.append(item(f'b1-{no}', 'basic', '다음 문장을 부등식으로 나타내면?\n' + text, ans, wr,
                        '문장의 순서대로 식을 세우고, 이상(≥)·이하(≤)·초과(>)·미만(<)·작지 않다(≥)·크지 않다(≤)를 부등호로 바꿔요.'))
    for no, cond, expr, ans in BASIC_PROP:
        out.append(item(f'b2-{no}', 'basic', f'{cond}일 때, 다음 ○ 안에 알맞은 부등호는?\n' + disp(expr).replace(' ○ ', ' ○ '), ans,
                        [o for o in OPS if o != ans], '양변에 같은 수를 더하거나 빼도, 양수로 곱하거나 나눠도 부등호 방향은 그대로예요. 음수를 곱하거나 음수로 나누면 방향이 바뀌어요.'))
    for no, cond, ans in BASIC_IF:
        out.append(item(f'b2-{no}', 'basic', f'다음 ○ 안에 알맞은 부등호는?\n{disp(cond)}이면 a ○ b', ans,
                        [o for o in OPS if o != ans], '부등식의 성질을 거꾸로 써요. 음수를 곱했던 경우(예: −2a, −3a)는 부등호 방향이 바뀌어요.'))
    # 희귀·전설: 수직선 읽기
    for no, lab, val, closed, d in LINE_READ:
        op = ('≤' if closed else '<') if d == 'left' else ('≥' if closed else '>')
        ans = ineq_str(op, val)
        out.append(item(f'a{no}', 'adv', '다음 수직선 위에 나타낸 x의 값의 범위를 부등식으로 나타내면?', ans, solve_wrongs(op, val),
                        '●(색칠한 점)은 그 수를 포함(≤, ≥), ○(빈 점)은 포함하지 않음(<, >). 왼쪽은 작은 쪽, 오른쪽은 큰 쪽이에요.',
                        fig={'type': 'numberline', 'lines': [ray(lab, closed, d)]}))
    # 수직선에 나타내기: 보기 4개를 그림으로
    for no, s, ticks in LINE_DRAW:
        op, v = solve_lin(s)
        lab = num_str(v)
        assert lab in ticks, (no, lab, ticks)
        closed = op in '≤≥'
        d = 'left' if op in '<≤' else 'right'
        options = [(closed, d), (not closed, d), (closed, 'right' if d == 'left' else 'left'), (not closed, 'right' if d == 'left' else 'left')]
        rnd.shuffle(options)
        idx = options.index((closed, d))
        marks = ['①', '②', '③', '④']
        out.append(item(f'a{no}', 'adv', '다음 일차부등식의 해를 수직선 위에 바르게 나타낸 것은?\n' + disp(s), marks[idx],
                        [m for m in marks if m != marks[idx]],
                        f'{RULE_SOLVE} 해: {ineq_str(op, v)}',
                        fig={'type': 'numberline', 'lines': [dict(ray(lab, c, dd, ticks), label=marks[i]) for i, (c, dd) in enumerate(options)]},
                        fixed=True))
    # 풀기
    for no, s in SOLVE:
        op, v = solve_lin(s)
        out.append(item(f'a{no}', 'adv', '다음 일차부등식을 풀면?\n' + disp(s), ineq_str(op, v), solve_wrongs(op, v), RULE_SOLVE))
    # a의 값
    for no, s, sop, slab in FIND_A:
        target = P(slab)
        l, op, r = split_ineq(s)
        e = sp.expand(P(l) - P(r))
        c, d = e.coeff(x, 1), e.coeff(x, 0)
        sols = sp.solve(sp.Eq(-d / c, target), a_)
        good = []
        for av in sols:
            cv = c.subs(a_, av)
            got = op if cv > 0 else FLIP[op]
            if got == sop:
                good.append(av)
        assert len(good) == 1, (no, sols)
        av = sp.Rational(good[0])
        ans = num_str(av)
        wr = [num_str(w) for w in dict.fromkeys([-av, av + 1, av - 1, av * 2, -av + 1]) if w != av]
        out.append(item(f'a{no}', 'adv', '다음을 만족시키는 수 a의 값은?\n' + f'{disp(s)}의 해가 {disp(sop.join(["x ", " " + slab]))}이다.', ans, wr,
                        '부등식을 a가 들어간 채로 풀어 해의 경계값을 a로 나타낸 뒤, 주어진 해와 비교해요. x의 계수가 음수이면 부등호 방향이 바뀌어요.'))
    for it in out:
        it['w'] = it['w'][:3]
        assert len(it['w']) == 3 and it['a'] not in it['w'], it
    return out


def item(id_, tier, q, a, w, e, fig=None, fixed=False):
    d = {'id': id_, 'tier': tier, 'q': q, 'a': a, 'w': list(w), 'e': f'{e} 정답: {a}'}
    if fig:
        d['fig'] = fig
    if fixed:
        d['fixed'] = True
    return d


if __name__ == '__main__':
    bank = build()
    root = Path(__file__).resolve().parent.parent
    ts = (
        '// 자동 생성 파일: scripts/build_ineq_bank.py 로 다시 만들 수 있다. 직접 고치지 말 것.\n'
        '// 동아출판 중학 수학2 연산학습지 3단원 (부등식의 해와 성질, 일차부등식의 풀이)\n'
        '// tier: basic = 3단원부-초 (일반 몬스터), adv = 3단원부 2~9쪽 (희귀·전설 몬스터)\n\n'
        "import type { Figure } from '../ui/Figure';\n\n"
        "export interface IneqItem {\n  id: string;\n  tier: 'basic' | 'adv';\n  q: string;\n  a: string;\n  w: string[];\n  e: string;\n  fig?: Figure;\n  fixed?: boolean;\n}\n\n"
        f'export const INEQ_BANK: IneqItem[] = {json.dumps(bank, ensure_ascii=False, indent=0, default=str)};\n'
    )
    (root / 'src/data/inequalityBank.ts').write_text(ts, encoding='utf-8')
    print(len(bank), 'problems,', sum(b['tier'] == 'basic' for b in bank), 'basic')
