"""함수 몬스터 문제은행 만들기
원자료: 동아출판 중학 수학2 연산학습지 4단원 (4.2~4.5 일차함수)
  - 일반(basic): 1~2쪽
  - 희귀·전설(adv): 3~9쪽
정답은 직접 계산한다(분수는 fractions 로 정확하게). 좌표평면·직사각형 그림은 SVG 문자열로 만든다.

실행: python3 scripts/build_func_bank.py
"""

import json
import random
from fractions import Fraction as F
from pathlib import Path

rnd = random.Random(20261207)


# ---------------- 표기 ----------------

def num(v):
    v = F(v)
    if v.denominator == 1:
        return str(v.numerator)
    return f'-[{-v.numerator}/{v.denominator}]' if v < 0 else f'[{v.numerator}/{v.denominator}]'


def coef_x(m):
    m = F(m)
    if m == 1:
        return 'x'
    if m == -1:
        return '-x'
    return num(m) + 'x'


def line(m, b):
    """y = mx + b"""
    m, b = F(m), F(b)
    s = 'y = ' + (coef_x(m) if m != 0 else '')
    if b != 0:
        if m == 0:
            s += num(b)
        else:
            s += (' - ' + num(-b)) if b < 0 else (' + ' + num(b))
    return s


def line_wrongs(m, b):
    m, b = F(m), F(b)
    cands = [line(m, -b), line(-m, b), line(b, m) if b not in (0, m) else None, line(-m, -b),
             line(1 / m, b) if m not in (0, 1, -1) else line(m + 1, b), line(m, b + 1)]
    a = line(m, b)
    return [c for c in dict.fromkeys(c for c in cands if c) if c != a][:3]


def num_wrongs(v, unit=''):
    v = F(v)
    cands = [-v, v + 1, v - 1, 1 / v if v not in (0, 1, -1) else v + 2, v * 2]
    a = num(v)
    return [num(c) + unit for c in dict.fromkeys(cands) if num(c) != a][:3]


# ---------------- 그림 (SVG) ----------------

def svg_graph(pts, guides=True, xlab='x', ylab='y', size=260):
    """두 점을 지나는 직선과 좌표축. pts 의 좌표값을 축에 표시하고 점선으로 잇는다"""
    xs = [p[0] for p in pts] + [0]
    ys = [p[1] for p in pts] + [0]
    x0, x1 = min(xs) - 1.5, max(xs) + 1.5
    y0, y1 = min(ys) - 1.5, max(ys) + 1.5
    pad = 22
    W = H = size

    def X(x):
        return pad + (x - x0) / (x1 - x0) * (W - 2 * pad)

    def Y(y):
        return H - pad - (y - y0) / (y1 - y0) * (H - 2 * pad)

    (ax, ay), (bx, by) = pts
    m = (by - ay) / (bx - ax)

    def fy(x):
        return ay + m * (x - ax)

    # 직선을 창 안으로 자르기
    seg = []
    for x in (x0, x1):
        seg.append((x, fy(x)))
    clipped = []
    for (px, py), (qx, qy) in [(seg[0], seg[1])]:
        t0, t1 = 0.0, 1.0
        dx, dy = qx - px, qy - py
        for p_, q_ in ((-dx, px - x0), (dx, x1 - px), (-dy, py - y0), (dy, y1 - py)):
            if p_ == 0:
                continue
            t = q_ / p_
            if p_ < 0:
                t0 = max(t0, t)
            else:
                t1 = min(t1, t)
        clipped = [(px + t0 * dx, py + t0 * dy), (px + t1 * dx, py + t1 * dy)]
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="serif" font-size="15">']
    out.append(f'<line x1="{X(x0)}" y1="{Y(0)}" x2="{X(x1)}" y2="{Y(0)}" stroke="#334155" stroke-width="1.5" marker-end="url(#ar)"/>')
    out.append(f'<line x1="{X(0)}" y1="{Y(y0)}" x2="{X(0)}" y2="{Y(y1)}" stroke="#334155" stroke-width="1.5" marker-end="url(#ar)"/>')
    out.insert(1, '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#334155"/></marker></defs>')
    out.append(f'<text x="{X(x1) - 4}" y="{Y(0) + 18}" font-style="italic">{xlab}</text>')
    out.append(f'<text x="{X(0) + 6}" y="{Y(y1) + 12}" font-style="italic">{ylab}</text>')
    out.append(f'<text x="{X(0) - 16}" y="{Y(0) + 16}">O</text>')
    for px, py in pts:
        if guides and px != 0 and py != 0:
            out.append(f'<polyline points="{X(px)},{Y(0)} {X(px)},{Y(py)} {X(0)},{Y(py)}" fill="none" stroke="#94a3b8" stroke-dasharray="4 3"/>')
        if px != 0:
            out.append(f'<text x="{X(px)}" y="{Y(0) + (18 if py >= 0 else -8)}" text-anchor="middle">{fmt_n(px)}</text>')
        if py != 0:
            out.append(f'<text x="{X(0) + (-6 if px >= 0 else 6)}" y="{Y(py) + 5}" text-anchor="{"end" if px >= 0 else "start"}">{fmt_n(py)}</text>')
    (cx0, cy0), (cx1, cy1) = clipped
    out.append(f'<line x1="{X(cx0)}" y1="{Y(cy0)}" x2="{X(cx1)}" y2="{Y(cy1)}" stroke="#e11d48" stroke-width="3"/>')
    out.append('</svg>')
    return ''.join(out)


def svg_segment_graph(p_start, p_end, xlab, ylab, extra=None, size=260):
    """실생활 그래프: 1사분면, 두 점을 잇는 선분 (59, 60번)"""
    xmax = max(p_start[0], p_end[0]) * 1.35 + 1
    ymax = max(p_start[1], p_end[1]) * 1.2 + 1
    pad_l, pad_b, pad = 44, 30, 16
    W = H = size

    def X(x):
        return pad_l + x / xmax * (W - pad_l - pad)

    def Y(y):
        return H - pad_b - y / ymax * (H - pad_b - pad)

    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="serif" font-size="14">',
           '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#334155"/></marker></defs>',
           f'<line x1="{X(0) - 6}" y1="{Y(0)}" x2="{W - 4}" y2="{Y(0)}" stroke="#334155" stroke-width="1.5" marker-end="url(#ar)"/>',
           f'<line x1="{X(0)}" y1="{Y(0) + 6}" x2="{X(0)}" y2="4" stroke="#334155" stroke-width="1.5" marker-end="url(#ar)"/>',
           f'<text x="{W - 40}" y="{Y(0) + 22}">{xlab}</text>', f'<text x="{X(0) + 6}" y="16">{ylab}</text>',
           f'<text x="{X(0) - 14}" y="{Y(0) + 18}">O</text>']
    for (px, py) in [p_start, p_end] + (extra or []):
        if px and py:
            out.append(f'<polyline points="{X(px)},{Y(0)} {X(px)},{Y(py)} {X(0)},{Y(py)}" fill="none" stroke="#94a3b8" stroke-dasharray="4 3"/>')
        if px:
            out.append(f'<text x="{X(px)}" y="{Y(0) + 18}" text-anchor="middle">{px}</text>')
        if py:
            out.append(f'<text x="{X(0) - 6}" y="{Y(py) + 5}" text-anchor="end">{py}</text>')
    out.append(f'<line x1="{X(p_start[0])}" y1="{Y(p_start[1])}" x2="{X(p_end[0])}" y2="{Y(p_end[1])}" stroke="#e11d48" stroke-width="3"/>')
    out.append('</svg>')
    return ''.join(out)


def svg_rect(w_label, h_label, shade, size=300):
    """직사각형 ABCD, 점 P 는 변 BC 위. shade: 'tri'(△ABP) 또는 'trap'(사다리꼴 APCD)"""
    W, H = size, int(size * 0.62)
    L, T, R, B = 40, 30, W - 40, H - 34
    P = L + (R - L) * 0.38
    A, Bp, C, D = (L, T), (L, B), (R, B), (R, T)
    poly = f'{A[0]},{A[1]} {Bp[0]},{Bp[1]} {P},{B}' if shade == 'tri' else f'{A[0]},{A[1]} {P},{B} {C[0]},{C[1]} {D[0]},{D[1]}'
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="serif" font-size="15">',
           f'<polygon points="{poly}" fill="#fde68a"/>',
           f'<rect x="{L}" y="{T}" width="{R - L}" height="{B - T}" fill="none" stroke="#334155" stroke-width="2"/>',
           f'<line x1="{A[0]}" y1="{A[1]}" x2="{P}" y2="{B}" stroke="#334155" stroke-width="2"/>',
           f'<circle cx="{P}" cy="{B}" r="4" fill="#e11d48"/>',
           f'<text x="{L - 18}" y="{T + 4}">A</text><text x="{L - 18}" y="{B + 6}">B</text>',
           f'<text x="{R + 6}" y="{B + 6}">C</text><text x="{R + 6}" y="{T + 4}">D</text>',
           f'<text x="{P - 5}" y="{B + 22}">P →</text>',
           f'<text x="{(L + R) / 2}" y="{T - 8}" text-anchor="middle">{w_label}</text>']
    if h_label[0] == 'right':
        out.append(f'<text x="{R + 6}" y="{(T + B) / 2 + 5}">{h_label[1]}</text>')
    else:
        out.append(f'<text x="{L - 6}" y="{(T + B) / 2 + 5}" text-anchor="end">{h_label[1]}</text>')
    out.append('</svg>')
    return ''.join(out)


def fmt_n(v):
    v = F(v)
    return str(v.numerator) if v.denominator == 1 else f'{float(v):g}'


# ---------------- 문제 ----------------

OUT = []


def add(id_, tier, q, a, w, e, fig=None, fixed=False):
    w = [x for x in dict.fromkeys(w) if x != a][:3]
    assert len(w) == 3, (id_, a, w)
    d = {'id': id_, 'tier': tier, 'q': q, 'a': a, 'w': w, 'e': f'{e} 정답: {a}'}
    if fig:
        d['fig'] = {'type': 'svg', 'svg': fig}
    if fixed:
        d['fixed'] = True
    OUT.append(d)


B, A = 'basic', 'adv'

# ===== 1쪽 =====
for no, text, expr, is_lin in [
    ('06', '한 개에 500원인 사탕 x개의 가격 y원', 'y = 500x', True),
    ('07', '곱이 12인 두 정수 x, y', 'y = [12/x]', False),
    ('08', '한 변의 길이가 x cm인 정삼각형의 둘레의 길이 y cm', 'y = 3x', True),
    ('09', '길이가 90 cm인 끈을 x조각으로 똑같이 자를 때, 한 조각 길이 y cm', 'y = [90/x]', False),
    ('10', '시속 50 km로 x시간 동안 달린 거리 y km', 'y = 50x', True),
]:
    yes, no_ = f'{expr}, 일차함수이다', f'{expr}, 일차함수가 아니다'
    a = yes if is_lin else no_
    alt = {'y = 500x': 'y = x + 500', 'y = [12/x]': 'y = 12x', 'y = 3x': 'y = x + 3', 'y = [90/x]': 'y = 90x', 'y = 50x': 'y = x + 50'}[expr]
    add(f'1-{no}', B, '다음 문장에서 y를 x에 대한 식으로 나타내고, y가 x에 대한 일차함수인지 고르면?\n' + text, a,
        [no_ if is_lin else yes, f'{alt}, 일차함수이다', f'{alt}, 일차함수가 아니다'],
        'y = ax + b (a ≠ 0) 꼴이면 일차함수예요. x가 분모에 있으면 일차함수가 아니에요.')

for no, base, eq, shift in [('11', 'y = 4x', 'y = 4x + 3', 3), ('12', 'y = 4x', 'y = 4x - 7', -7), ('13', 'y = 4x', 'y = 4x - [2/3]', F(-2, 3)),
                            ('14', 'y = -3x', 'y = -3x + 5', 5), ('15', 'y = -3x', 'y = -3x - 1', -1), ('16', 'y = -3x', 'y = -3(x + 2)', -6)]:
    add(f'1-{no}', B, f'다음 일차함수의 그래프는 일차함수 {base}의 그래프를 y축의 방향으로 얼마만큼 평행이동한 것인가?\n{eq}', num(shift), num_wrongs(shift),
        'y = ax + b 의 그래프는 y = ax 의 그래프를 y축의 방향으로 b만큼 평행이동한 것이에요. 괄호가 있으면 먼저 풀어요.')

for no, base, m, b, k in [('17', 'y = 2x', 2, 0, -4), ('18', 'y = -5x', -5, 0, 8), ('19', 'y = -x + 3', -1, 3, 2), ('20', 'y = 6x - 2', 6, -2, -3)]:
    add(f'1-{no}', B, f'다음 일차함수의 그래프를 y축의 방향으로 {num(k)}만큼 평행이동한 그래프의 식은?\n{base}', line(m, b + k),
        [line(m, b - k), line(m + k, b), line(-m, b + k)], 'y축의 방향으로 k만큼 평행이동하면 y절편에 k를 더해요. 기울기는 그대로예요.')

# ===== 2쪽 =====
# 21~26: PDF 에 보기(점)가 빠져 있어 보기를 새로 만들었다
add('2-21', B, '다음 중 일차함수 y = 2x - 3의 그래프 위에 있는 점은?', '(2, 1)', ['(1, 1)', '(0, 3)', '(-1, -1)'],
    'x 좌표를 식에 넣었을 때 y 좌표가 나오는 점이 그래프 위의 점이에요. 2 × 2 − 3 = 1')
add('2-24', B, '다음 중 일차함수 y = -4x + 2의 그래프 위에 있는 점은?', '(1, -2)', ['(-1, -2)', '(0, -2)', '(2, 6)'],
    'x 좌표를 식에 넣었을 때 y 좌표가 나오는 점이 그래프 위의 점이에요. −4 × 1 + 2 = −2')
for no, eq, pt, a in [('27', 'y = x - 7', '(3, a)', -4), ('28', 'y = -3x - 1', '(a, 2)', -1), ('29', 'y = -2x + a', '(-1, 0)', -2), ('30', 'y = ax + 9', '(-3, -6)', 5)]:
    add(f'2-{no}', B, f'다음 일차함수의 그래프가 주어진 점을 지날 때, 상수 a의 값은?\n{eq}  /  {pt}', num(a), num_wrongs(a),
        '점의 좌표를 식의 x, y에 넣고 a에 대한 방정식을 풀어요.')
for no, m, b in [('31', 1, 3), ('32', -2, 4), ('33', 3, -12), ('34', -5, -15), ('35', F(1, 2), -1), ('36', F(-1, 3), 3),
                 ('37', 1, -4), ('38', -3, 3), ('39', F(-1, 4), -1), ('40', F(2, 3), 2)]:
    xi, yi = -F(b) / F(m), F(b)
    fmt = lambda p, q: f'x절편: {num(p)}, y절편: {num(q)}'  # noqa: E731
    add(f'2-{no}', B, '다음 일차함수의 그래프의 x절편과 y절편은?\n' + line(m, b), fmt(xi, yi), [fmt(yi, xi), fmt(-xi, yi), fmt(xi, -yi)],
        'x절편은 y = 0 일 때의 x의 값, y절편은 x = 0 일 때의 y의 값이에요.')
for no, m, b in [('57', -1, 2), ('58', 2, -1), ('59', F(1, 3), -2), ('60', F(-5, 2), 3)]:
    fmt = lambda p, q: f'기울기: {num(p)}, y절편: {num(q)}'  # noqa: E731
    add(f'2-{no}', B, '다음 일차함수의 그래프의 기울기와 y절편은?\n' + line(m, b), fmt(m, b), [fmt(b, m), fmt(-F(m), b), fmt(m, -F(b))],
        'y = ax + b 에서 기울기는 a, y절편은 b예요.')
for no, m, b in [('41', 2, -1), ('42', -1, 2), ('43', -3, 1), ('44', 7, -10), ('45', F(-3, 4), -9), ('46', F(2, 5), 8)]:
    add(f'2-{no}', B, '다음 일차함수의 그래프의 기울기는?\n' + line(m, b), num(m), [num(b), num(-F(m)), num(1 / F(m)) if abs(F(m)) != 1 else num(F(m) + 2), num(F(m) - 2)],
        'y = ax + b 에서 x의 계수 a가 기울기예요.')

# ===== 3쪽 =====
for no, p, q in [('47', (1, 1), (3, 5)), ('48', (4, 0), (7, 9)), ('49', (-2, 1), (0, -1)), ('50', (2, -3), (-1, 12)),
                 ('51', (6, 4), (-2, -2)), ('52', (-5, -2), (1, 2)), ('53', (-10, 1), (-1, -5))]:
    m = F(q[1] - p[1], q[0] - p[0])
    add(f'3-{no}', A, f'다음 두 점을 지나는 일차함수의 그래프의 기울기는?\n({p[0]}, {p[1]}), ({q[0]}, {q[1]})', num(m),
        [num(1 / m) if abs(m) != 1 else num(m * 2), num(-m), num(F(q[0] - p[0], q[1] - p[1])) if q[1] != p[1] else num(m + 1), num(m + 1), num(m - 1)],
        '기울기 = (y의 값의 증가량) ÷ (x의 값의 증가량) = (y₂ − y₁) ÷ (x₂ − x₁)')
BOGI = ['ㄱ. y = 2x + 5', 'ㄴ. y = -2x + 1', 'ㄷ. y = [1/2]x - 3', 'ㄹ. y = -[1/2]x - 8']
for no, text, k in [('54', 'x의 값이 3만큼 증가할 때, y의 값은 6만큼 증가한다.', 0),
                    ('55', 'x의 값이 8만큼 증가할 때, y의 값은 4만큼 감소한다.', 3),
                    ('56', 'x의 값이 -1만큼 증가할 때, y의 값은 2만큼 증가한다.', 1)]:
    add(f'3-{no}', A, f'그래프가 다음을 만족시키는 일차함수를 <보기>에서 고르면?\n{text}', BOGI[k], [b for i, b in enumerate(BOGI) if i != k],
        '기울기 = (y의 값의 증가량) ÷ (x의 값의 증가량)을 구해 x의 계수가 같은 식을 찾아요.', fixed=True)

# ===== 4~5쪽: 일차함수의 식 구하기 =====
EQ = '다음 직선을 그래프로 하는 일차함수의 식은?\n'
RULE_EQ = '기울기 a와 y절편 b를 구해 y = ax + b 로 나타내요. 한 점을 알면 그 좌표를 넣어 b를 구해요.'


def eq_item(id_, text, m, b, fig=None):
    add(id_, A, EQ + text if not fig else '다음 그림과 같은 직선을 그래프로 하는 일차함수의 식은?', line(m, b), line_wrongs(m, b), RULE_EQ, fig=fig)


def through(m, x, y):
    return m, F(y) - F(m) * x


for no, text, m, b in [
    ('01', '기울기가 1이고 y절편이 5인 직선', 1, 5), ('02', '기울기가 5이고 y절편이 -2인 직선', 5, -2),
    ('03', '기울기가 -2이고 y절편이 -3인 직선', -2, -3), ('04', '기울기가 [1/4]이고 y절편이 7인 직선', F(1, 4), 7),
    ('05', '기울기가 -[2/5]이고 y절편이 -[3/5]인 직선', F(-2, 5), F(-3, 5)), ('06', '기울기가 2이고 점 (0, -4)를 지나는 직선', 2, -4),
    ('07', '기울기가 -[1/3]이고 점 (0, [5/6])를 지나는 직선', F(-1, 3), F(5, 6)),
    ('08', '일차함수 y = -2x + 1의 그래프와 평행하고, y절편이 -6인 직선', -2, -6),
    ('09', '일차함수 y = [4/5]x - 4의 그래프와 평행하고, y절편이 2인 직선', F(4, 5), 2),
    ('10', 'x의 값이 2만큼 증가할 때 y의 값은 8만큼 증가하고, y절편이 -3인 직선', F(8, 2), -3),
    ('11', 'x의 값이 3만큼 증가할 때 y의 값은 4만큼 감소하고, y절편이 2인 직선', F(-4, 3), 2),
]:
    eq_item(f'4-{no}', text, m, b)
for no, text, (m, b) in [
    ('12', '기울기가 1이고 점 (2, 3)을 지나는 직선', through(1, 2, 3)),
    ('13', '기울기가 -3이고 점 (1, 1)을 지나는 직선', through(-3, 1, 1)),
    ('14', '기울기가 2이고 점 (-3, 3)을 지나는 직선', through(2, -3, 3)),
    ('15', '기울기가 [1/2]이고 점 (8, 0)을 지나는 직선', through(F(1, 2), 8, 0)),
    ('16', '기울기가 -[4/5]이고 점 (-5, 2)를 지나는 직선', through(F(-4, 5), -5, 2)),
    ('17', '기울기가 -1이고 x절편이 8인 직선', through(-1, 8, 0)),
    ('18', '기울기가 [4/3]이고 x절편이 -3인 직선', through(F(4, 3), -3, 0)),
    ('19', '일차함수 y = -7x - 5의 그래프와 평행하고, 점 (-1, 9)를 지나는 직선', through(-7, -1, 9)),
    ('20', '일차함수 y = [2/3]x + 1의 그래프와 평행하고, 점 (9, -1)을 지나는 직선', through(F(2, 3), 9, -1)),
    ('21', 'x의 값이 5만큼 감소할 때 y의 값은 10만큼 증가하고, 점 (-2, -3)을 지나는 직선', through(F(10, -5), -2, -3)),
    ('22', 'x의 값이 4만큼 감소할 때 y의 값은 3만큼 감소하고, 점 (12, 7)을 지나는 직선', through(F(-3, -4), 12, 7)),
]:
    eq_item(f'4-{no}', text, m, b)


def two_pts(p, q):
    m = F(q[1] - p[1], q[0] - p[0])
    return through(m, *p)


for no, p, q in [('23', (3, 1), (4, 3)), ('24', (1, 5), (3, -3)), ('25', (2, 0), (-2, 8)), ('26', (-1, -2), (2, 7)),
                 ('27', (4, 2), (-1, -8)), ('28', (-4, 3), (4, -1)), ('29', (-2, -6), (-1, -10))]:
    m, b = two_pts(p, q)
    add(f'5-{no}', A, f'다음 두 점을 지나는 직선을 그래프로 하는 일차함수의 식은?\n({p[0]}, {p[1]}), ({q[0]}, {q[1]})', line(m, b), line_wrongs(m, b),
        '먼저 두 점으로 기울기를 구하고, 한 점의 좌표를 넣어 y절편을 구해요.')
for no, text, p, q in [('34', 'x절편이 4, y절편이 2인 직선', (4, 0), (0, 2)), ('35', 'x절편이 3, y절편이 -3인 직선', (3, 0), (0, -3)),
                       ('36', 'x절편이 -2, y절편이 6인 직선', (-2, 0), (0, 6)), ('37', 'x절편이 -6, y절편이 -4인 직선', (-6, 0), (0, -4)),
                       ('38', '두 점 (2, 0), (0, -2)를 지나는 직선', (2, 0), (0, -2)), ('39', '두 점 (-1, 0), (0, 5)를 지나는 직선', (-1, 0), (0, 5)),
                       ('40', '두 점 (2, 0), (0, 10)을 지나는 직선', (2, 0), (0, 10))]:
    m, b = two_pts(p, q)
    eq_item(f'5-{no}', text, m, b)

# ===== 6쪽: 그림 =====
for no, p, q in [('30', (-4, -2), (3, 5)), ('31', (-4, 2), (0, -6)), ('32', (-1, -2), (5, 1)), ('33', (-3, 3), (6, -3)),
                 ('41', (-3, 0), (0, 3)), ('42', (-1, 0), (0, -4)), ('43', (5, 0), (0, -2)), ('44', (6, 0), (0, 4))]:
    m, b = two_pts(p, q)
    eq_item(f'6-{no}', '', m, b, fig=svg_graph([p, q]))

# ===== 7~9쪽: 활용 =====
RULE_USE = '처음 양을 b, 1(분·개·g …)마다 변하는 양을 a로 놓고 y = ax + b 로 세운 뒤, 주어진 값을 넣어요.'


def use(id_, ctx, sub, a, w, fig=None):
    add(id_, A, f'{ctx}\n{sub}', a, w, RULE_USE, fig=fig)


C46 = '온도가 50 ℃인 어떤 액체를 가열하면 액체의 온도가 매분 4 ℃씩 일정하게 올라간다.'
use('7-46-1', C46, '가열한 지 x분 후 온도를 y ℃라 할 때, y를 x에 대한 식으로 나타내면?', line(4, 50), [line(50, 4), line(-4, 50), line(4, -50)])
use('7-46-2', C46, '가열한 지 7분 후의 온도는?', '78 ℃', ['28 ℃', '82 ℃', '22 ℃'])
C47 = '온도가 40 ℃인 어떤 액체를 가열하면 액체의 온도가 2분마다 6 ℃씩 일정하게 올라간다.'
use('7-47-1', C47, '가열한 지 x분 후 온도를 y ℃라 할 때, y를 x에 대한 식으로 나타내면?', line(3, 40), [line(6, 40), line(2, 40), line(40, 3)])
use('7-47-2', C47, '이 액체가 100 ℃에서 끓을 때, 가열한 지 몇 분 후에 끓는가?', '20분 후', ['10분 후', '60분 후', '30분 후'])
use('7-48-2', '길이가 12 cm인 어떤 용수철에 무게가 일정한 추를 하나씩 매달 때마다 용수철의 길이가 3 cm씩 늘어난다.',
    '추를 6개 매달 때 이 용수철의 길이는?', '30 cm', ['18 cm', '33 cm', '27 cm'])
C49 = '길이가 25 cm인 어떤 양초에 불을 붙이면 양초의 길이가 매분 0.5 cm씩 짧아진다.'
use('7-49-1', C49, '불을 붙인 지 x분 후 양초의 길이를 y cm라 할 때, y를 x에 대한 식으로 나타내면?', line(F(-1, 2), 25),
    [line(F(1, 2), 25), line(-2, 25), line(25, F(-1, 2))])
use('7-49-2', C49, '불을 붙인 지 20분 후 양초의 길이는?', '15 cm', ['10 cm', '35 cm', '5 cm'])
C50 = '길이가 20 cm인 어떤 용수철에 5 g인 추를 매달 때마다 용수철의 길이가 2 cm씩 일정하게 늘어난다.'
use('7-50-1', C50, 'x g인 추를 매달 때 용수철의 길이를 y cm라 할 때, y를 x에 대한 식으로 나타내면?', line(F(2, 5), 20),
    [line(2, 20), line(F(5, 2), 20), line(F(2, 5), -20)])
use('7-50-2', C50, '용수철의 길이가 36 cm가 되는 것은 몇 g의 추를 매달 때인가?', '40 g', ['8 g', '90 g', '16 g'])
use('8-51-2', '100 L의 물을 담을 수 있는 물탱크에 10 L의 물이 들어 있다. 매분 3 L씩 물을 넣는다.',
    '물을 넣기 시작한 지 15분 후 물탱크에 들어 있는 물의 양은?', '55 L', ['45 L', '65 L', '25 L'])
C52 = '32 L의 물이 들어 있는 물통에서 매분 2 L씩 물이 흘러나온다.'
use('8-52-1', C52, 'x분 후 남아 있는 물의 양을 y L라 할 때, y를 x에 대한 식으로 나타내면?', line(-2, 32), [line(2, 32), line(-32, 2), line(-2, -32)])
use('8-52-2', C52, '4분 후 물통에 남아 있는 물의 양은?', '24 L', ['40 L', '28 L', '8 L'])
C53 = '1 L의 연료로 15 km를 달릴 수 있는 자동차에 20 L의 연료가 들어 있다.'
use('8-53-1', C53, 'x km를 달린 후 남아 있는 연료의 양을 y L라 할 때, y를 x에 대한 식으로 나타내면?', line(F(-1, 15), 20),
    [line(-15, 20), line(F(1, 15), 20), line(F(-1, 20), 15)])
use('8-53-2', C53, '연료를 모두 사용할 때까지 자동차가 달릴 수 있는 거리는?', '300 km', ['35 km', '15 km', '200 km'])
use('8-54-2', '집에서 280 km 떨어진 할머니 댁을 향해 자동차를 타고 시속 70 km로 간다.', '출발한 지 3시간 후 할머니 댁까지 남은 거리는?',
    '70 km', ['210 km', '140 km', '490 km'])
C55 = '집에서 3 km 떨어진 도서관에 분속 120 m로 가고 있다.'
use('8-55-1', C55, '출발한 지 x분 후 도서관까지 남은 거리를 y m라 할 때, y를 x에 대한 식으로 나타내면?', line(-120, 3000),
    [line(-120, 3), line(120, 3000), line(-3000, 120)])
use('8-55-2', C55, '출발한 지 10분 후 도서관까지 남은 거리는?', '1800 m', ['1200 m', '4200 m', '2880 m'])
C56 = '초속 2 m로 내려오는 엘리베이터가 지상 52 m의 높이에서 출발하여 중간에 서지 않고 내려온다.'
use('8-56-1', C56, '출발한 지 x초 후 엘리베이터의 높이를 y m라 할 때, y를 x에 대한 식으로 나타내면?', line(-2, 52), [line(2, 52), line(-52, 2), line(-2, -52)])
use('8-56-2', C56, '엘리베이터가 지상에 도착하는 것은 출발한 지 몇 초 후인가?', '26초 후', ['104초 후', '52초 후', '50초 후'])
R57 = svg_rect('8 cm', ('right', '5 cm'), 'tri')
C57 = '직사각형 ABCD(AD = 8 cm, DC = 5 cm)에서 점 P가 점 B에서 출발하여 변 BC를 따라 점 C까지 매초 2 cm씩 움직인다.'
use('9-57-1', C57, 'x초 후 BP의 길이와 △ABP의 넓이 y cm^{2}를 x에 대한 식으로 나타내면?', 'BP = 2x cm, y = 5x',
    ['BP = 2x cm, y = 10x', 'BP = x cm, y = 5x', 'BP = 2x cm, y = 8x'], fig=R57)
use('9-57-2', C57, '출발한 지 3초 후 △ABP의 넓이는?', '15 cm^{2}', ['30 cm^{2}', '24 cm^{2}', '6 cm^{2}'], fig=R57)
R58 = svg_rect('20 cm', ('left', '8 cm'), 'trap')
C58 = '직사각형 ABCD(AD = 20 cm, AB = 8 cm)에서 점 P가 점 B에서 출발하여 변 BC를 따라 점 C까지 매초 4 cm씩 움직인다.'
use('9-58-1', C58, 'x초 후 사다리꼴 APCD의 넓이를 y cm^{2}라 할 때, y를 x에 대한 식으로 나타내면?', line(-16, 160),
    [line(-32, 160), line(16, 160), line(-16, 80)], fig=R58)
use('9-58-2', C58, '출발한 지 2초 후 사다리꼴 APCD의 넓이는?', '128 cm^{2}', ['32 cm^{2}', '96 cm^{2}', '144 cm^{2}'], fig=R58)
use('9-58-3', C58, '사다리꼴 APCD의 넓이가 96 cm^{2}가 되는 것은 몇 초 후인가?', '4초 후', ['6초 후', '2초 후', '8초 후'], fig=R58)
use('9-59-2', '그래프는 온도가 45 ℃인 물을 냉동실에 넣은 지 x분 후 물의 온도를 y ℃라 할 때의 관계이다.',
    '냉동실에 물을 넣은 지 9분 후 물의 온도는?', '18 ℃', ['27 ℃', '36 ℃', '15 ℃'], fig=svg_segment_graph((0, 45), (15, 0), 'x(분)', 'y(℃)'))
G60 = svg_segment_graph((0, 8), (12, 56), 'x(일)', 'y(cm)')
C60 = '길이가 8 cm인 나무가 있다. 그래프는 처음 측정한 지 x일 후 나무의 높이를 y cm라 할 때의 관계이다.'
use('9-60-1', C60, 'y를 x에 대한 식으로 나타내면?', line(4, 8), [line(8, 4), line(F(14, 3), 8), line(4, 56)], fig=G60)
use('9-60-2', C60, '처음 측정한 지 일주일 후 나무의 높이는?', '36 cm', ['28 cm', '40 cm', '32 cm'], fig=G60)
use('9-60-3', C60, '나무의 높이가 48 cm가 되는 것은 며칠 후인가?', '10일 후', ['12일 후', '8일 후', '14일 후'], fig=G60)

if __name__ == '__main__':
    root = Path(__file__).resolve().parent.parent
    ts = (
        '// 자동 생성 파일: scripts/build_func_bank.py 로 다시 만들 수 있다. 직접 고치지 말 것.\n'
        '// 동아출판 중학 수학2 연산학습지 4단원 (일차함수)\n'
        '// tier: basic = 1~2쪽 (일반 몬스터), adv = 3~9쪽 (희귀·전설 몬스터)\n\n'
        "import type { BankItem } from './bankTypes';\n\n"
        f'export const FUNC_BANK: BankItem[] = {json.dumps(OUT, ensure_ascii=False, indent=0)};\n'
    )
    (root / 'src/data/functionBank.ts').write_text(ts, encoding='utf-8')
    print(len(OUT), 'problems,', sum(b['tier'] == 'basic' for b in OUT), 'basic')
