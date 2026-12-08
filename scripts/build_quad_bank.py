"""사각형 문제은행 만들기: 동아출판 중학 수학2 연산학습지 6단원 (평행사변형 · 여러 가지 사각형 · 넓이)

학습지를 읽고 난이도를 셋으로 나눴다 (교사 요청: 어려운 문제일수록 높은 등급 몬스터).
  basic  (일반) = 성질을 바로 쓰는 문제: 변·각·대각선 한 번에 읽기, 기본 ○×, 넓이 반 나누기
  rare   (희귀) = 성질 두 가지를 이어 쓰기: 엇각 + 삼각형 내각, 방정식 세우기, 조건 판별, 넓이 관계
  legend (전설) = 보조선·합동·비율이 필요한 문제, 조건 두 개를 합쳐 사각형 판별, <보기> 모두 고르기
학습지 원본에 35~39번(6.2)은 없다. 판단이 애매한 6.2의 60·69번은 교사 요청으로 뺐다. 그림은 scripts/export_quad_figs.py 가 public/figs/quad/ 에 만든다.
정답에 분수는 없다.

사용: python3 scripts/build_quad_bank.py  →  src/data/quadBank.ts
"""
import json
import os
import random

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'src', 'data', 'quadBank.ts')
items = []


def add(id_, tier, q, a, w, e, fig=None, fixed=False):
    assert tier in ('basic', 'rare', 'legend'), id_
    assert len(w) == 3 and a not in w and len(set(w)) == 3, (id_, a, w)
    it = {'id': id_, 'tier': tier, 'q': q, 'a': a, 'w': w, 'e': e}
    if fig:
        assert os.path.exists(os.path.join(ROOT, 'public', 'figs', 'quad', fig + '.webp')), fig
        it['fig'] = {'type': 'img', 'src': f'figs/quad/{fig}.webp'}
    if fixed:
        it['fixed'] = True
    items.append(it)


def fmt(v, kind):
    return f'{v}°' if kind == 'deg' else f'{v} cm²' if kind == 'area' else str(v)


def one_wrongs(a, kind, extra, rnd):
    if kind == 'deg':
        base = [180 - a, 90 - a, 2 * a, a + 10, a - 10, a + 20]
        ok = lambda c: 0 < c < 180
    else:
        base = [2 * a, a + 1, a - 1, a + 2, a // 2 if a % 2 == 0 else None, a + 3]
        ok = lambda c: c > 0
    out = []
    for c in list(extra) + base:
        if c is not None and ok(c) and c != a and c not in out:
            out.append(c)
    head = out[:4]
    rnd.shuffle(head)
    return [fmt(c, kind) for c in (head + out[4:])[:3]]


def pair_fmt(x, y, kind):
    if kind == 'deg':
        return f'∠x = {x}°, ∠y = {y}°'
    return f'x = {x}, y = {y}'


def pair_wrongs(x, y, kind, extra, rnd):
    if kind == 'deg':
        cands = [(y, x), (x, 180 - y), (180 - x, y), (x + 10, y), (x, y + 10), (x - 10, y)]
        ok = lambda p: all(0 < v < 180 for v in p)
    else:
        cands = [(y, x), (x, 2 * y), (2 * x, y), (x + 1, y), (x, y + 1), (x + 2, y - 1)]
        ok = lambda p: all(v > 0 for v in p)
    out = []
    for p in list(extra) + cands:
        if ok(p) and p != (x, y) and p not in out:
            out.append(p)
    head = out[:4]
    rnd.shuffle(head)
    return [pair_fmt(*p, kind) for p in (head + out[4:])[:3]]


def single(id_, tier, q, a, kind, e, fig, extra=()):
    add(id_, tier, q, fmt(a, kind), one_wrongs(a, kind, extra, random.Random(id_)), e, fig)


def pair(id_, tier, q, x, y, kind, e, fig, extra=()):
    add(id_, tier, q, pair_fmt(x, y, kind), pair_wrongs(x, y, kind, extra, random.Random(id_)), e, fig)


def ox(prefix, tier, fig, ask_true, ask_false, trues, falses, why):
    """○× 묶음 → '옳은 것은?'(옳은 것 1 + 틀린 것 3) / '옳지 않은 것은?'(틀린 것 1 + 옳은 것 3)"""
    n = 0
    if len(falses) >= 3:
        for t in trues:
            n += 1
            add(f'{prefix}-{n}', tier, ask_true, t, random.Random(f'{prefix}{n}').sample(falses, 3), f'{why} 정답: {t}', fig)
    if len(trues) >= 3:
        for f in falses:
            n += 1
            add(f'{prefix}-{n}', tier, ask_false, f, random.Random(f'{prefix}{n}').sample(trues, 3), f'{why} 정답: {f}', fig)


# ================================================================ 6.1 · 6.2 평행사변형
PG = '평행사변형 ABCD에서'
PGO = '평행사변형 ABCD에서 (점 O는 두 대각선의 교점)'

ox('a-ox', 'basic', 'a-ox1', f'{PGO} 다음 중 옳은 것은?', f'{PGO} 다음 중 옳지 않은 것은?',
   ['AD ∥ BC', '∠BAC = ∠DCA', 'AB = DC', '∠BAD = ∠BCD', '∠BCD + ∠ADC = 180°', 'OA = OC', 'OB = OD'],
   ['AB = BC', '∠ABD = ∠ACD', 'AC = BD'],
   '평행사변형: 두 쌍의 대변이 평행하고 길이가 같으며, 대각의 크기가 같고, 두 대각선이 서로 다른 것을 이등분해요.')

Q_XY_ANG = f'{PG} ∠x, ∠y의 크기를 각각 구하면?'
pair('a11', 'basic', Q_XY_ANG, 60, 35, 'deg', 'AB ∥ DC이므로 엇각: ∠x = ∠BDC = 60°, ∠y = ∠BAC = 35°', 'a11', [(35, 60)])
pair('a12', 'basic', Q_XY_ANG, 35, 55, 'deg', 'AD ∥ BC, AB ∥ DC의 엇각: ∠x = ∠ADB = 35°, ∠y = ∠ABD = 55°', 'a12')
pair('a13', 'rare', Q_XY_ANG, 25, 40, 'deg', '엇각: ∠x = ∠ACB = 25°, ∠y = ∠ACD = 40°', 'a13')
pair('a14', 'rare', Q_XY_ANG, 50, 45, 'deg', '엇각: ∠x = ∠ACD = 50°, ∠y = ∠BDC = 45°', 'a14')
single('a15', 'rare', f'{PGO} ∠x의 크기는?', 100, 'deg', '∠OBC = ∠ADB = 50°(엇각), ∠x = 180° − 50° − 30° = 100°', 'a15', [80, 50])
single('a16', 'rare', f'{PGO} ∠x의 크기는?', 85, 'deg', '∠ABO = ∠BDC = 40°(엇각), ∠x = 180° − 55° − 40° = 85°', 'a16', [95, 40])

Q_XY = f'{PG} x, y의 값을 각각 구하면?'
pair('a17', 'basic', Q_XY, 5, 7, 'num', '두 쌍의 대변의 길이가 각각 같아요. x = DC = 5, y = AD = 7', 'a17')
pair('a18', 'basic', Q_XY, 11, 8, 'num', '두 쌍의 대변의 길이가 각각 같아요. x = BC = 11, y = AB = 8', 'a18')
pair('a19', 'rare', Q_XY, 9, 4, 'num', 'x + 1 = 10 → x = 9, 2y = 8 → y = 4', 'a19', [(10, 4), (9, 8)])
pair('a20', 'rare', Q_XY, 3, 5, 'num', '4x = 12 → x = 3, 3y − 2 = 13 → y = 5', 'a20', [(4, 5), (3, 6)])
pair('a21', 'basic', Q_XY_ANG, 100, 80, 'deg', '대각의 크기는 같아요. ∠x = ∠C = 100°, ∠y = ∠D = 80°', 'a21')
pair('a22', 'basic', Q_XY_ANG, 105, 75, 'deg', '∠x = ∠D = 105°, ∠y = 180° − 105° = 75°', 'a22')
pair('a23', 'rare', Q_XY_ANG, 50, 65, 'deg', '∠x = ∠ACB = 50°(엇각), ∠y = ∠B = 180° − 65° − 50° = 65°', 'a23')
pair('a24', 'rare', Q_XY_ANG, 20, 135, 'deg', '∠x = ∠ACB = 20°(엇각), ∠y = ∠B = 180° − 25° − 20° = 135°', 'a24')
pair('a25', 'basic', f'{PGO} x, y의 값을 각각 구하면?', 8, 5, 'num', '두 대각선은 서로 다른 것을 이등분해요. x = OC = 8, y = OB = 5', 'a25')
pair('a26', 'rare', f'{PGO} x, y의 값을 각각 구하면?', 10, 6, 'num', 'x = AC = 5 × 2 = 10, y = BD = 3 × 2 = 6', 'a26', [(5, 3)])
pair('a27', 'rare', f'{PGO} x, y의 값을 각각 구하면?', 7, 9, 'num', 'x = AC ÷ 2 = 14 ÷ 2 = 7, y = BD ÷ 2 = 18 ÷ 2 = 9', 'a27', [(14, 18)])
pair('a28', 'rare', f'{PGO} x, y의 값을 각각 구하면?', 5, 5, 'num', '3x = 15 → x = 5, 2y − 1 = 9 → y = 5', 'a28', [(15, 9), (5, 4)])

Q_X = f'{PG} x의 값은?'
single('a29', 'rare', Q_X, 5, 'num', '∠BAE = ∠DAE = ∠AEB(엇각)이므로 BE = AB = 5. x = 10 − 5 = 5', 'a29', [10, 3])
single('a30', 'rare', Q_X, 8, 'num', '∠ADE = ∠CDE = ∠DEC(엇각)이므로 CE = CD = x. x = 11 − 3 = 8', 'a30', [11, 3])
single('a31', 'legend', Q_X, 10, 'num', '△ABE ≡ △DFE (ASA)이므로 DF = AB = DC = 10. x = 10', 'a31', [12, 20])
single('a32', 'legend', Q_X, 30, 'num', '△ABE ≡ △FCE (ASA)이므로 CF = AB = 15. x = DC + CF = 15 + 15 = 30', 'a32', [15, 20, 35])
single('a33', 'rare', f'{PG} ∠A : ∠B = 2 : 1일 때, ∠x의 크기는?', 60, 'deg', '∠A + ∠B = 180°이므로 ∠B = 180° × 1/3 = 60°', 'a33', [120, 90])
single('a34', 'rare', f'{PG} ∠A : ∠B = 3 : 2일 때, ∠x의 크기는?', 108, 'deg', '∠A = 180° × 3/5 = 108°, ∠x = ∠C = ∠A = 108°', 'a34', [72, 120])

Q_MAKE = '□ABCD가 평행사변형이 되도록 하는 x, y의 값을 각각 구하면?'
pair('a40', 'rare', Q_MAKE, 36, 42, 'num', '엇각이 같아야 평행해요. x = ∠ACD = 36, y = ∠ADB = 42', 'a40')
pair('a41', 'rare', Q_MAKE, 34, 52, 'num', '엇각이 같아야 해요. x = ∠ADB = 34, y = ∠ABD = 52', 'a41')
pair('a42', 'rare', Q_MAKE, 45, 68, 'num', '엇각이 같아야 해요. x = ∠DBC = 45, y = ∠ABD = 68', 'a42')
pair('a43', 'basic', Q_MAKE, 16, 20, 'num', '두 쌍의 대변의 길이가 같아야 해요. x = 16, y = 20', 'a43')
pair('a44', 'rare', Q_MAKE, 6, 5, 'num', '2x = 12 → x = 6, 3y = 15 → y = 5', 'a44', [(12, 15), (6, 15)])
pair('a45', 'rare', Q_MAKE, 17, 15, 'num', 'x − 4 = 13 → x = 17, y + 3 = 18 → y = 15', 'a45', [(9, 21), (13, 18)])
pair('a46', 'basic', Q_MAKE, 55, 125, 'num', '대각의 크기가 같아야 해요. x = 55, y = 180 − 55 = 125', 'a46')
pair('a47', 'basic', Q_MAKE, 105, 75, 'num', 'x = 180 − 75 = 105, y = 75', 'a47')
pair('a48', 'basic', Q_MAKE, 95, 85, 'num', 'x = 180 − 85 = 95, y = 85', 'a48')
pair('a49', 'rare', Q_MAKE, 6, 9, 'num', '두 대각선이 서로 다른 것을 이등분해야 해요. x = OD = 6, y = OA = 9', 'a49')
pair('a50', 'rare', Q_MAKE, 10, 7, 'num', 'x = OC = 10, y = OB = 7', 'a50')
pair('a51', 'rare', Q_MAKE, 8, 6, 'num', 'x = BD ÷ 2 = 16 ÷ 2 = 8, y = OA = 6', 'a51', [(16, 6)])
pair('a52', 'rare', Q_MAKE, 40, 12, 'num', 'x = ∠BDC = 40(엇각), y = AB = 12', 'a52')
pair('a53', 'rare', Q_MAKE, 28, 9, 'num', 'x = ∠DAC = 28(엇각), y = BC = 9', 'a53')
pair('a54', 'legend', Q_MAKE, 30, 8, 'num', '2x = ∠ACD = 60 → x = 30, y + 5 = 13 → y = 8', 'a54', [(60, 8), (30, 13)])

COND = ['두 쌍의 대변이 각각 평행하다', '두 쌍의 대변의 길이가 각각 같다', '두 쌍의 대각의 크기가 각각 같다',
        '두 대각선이 서로 다른 것을 이등분한다', '한 쌍의 대변이 평행하고 그 길이가 같다', '평행사변형이 아니다']


def cond(id_, tier, q, ans, e, fig):
    others = [c for c in COND if c != ans]
    random.Random(id_).shuffle(others)
    if ans != COND[-1] and COND[-1] not in others[:3]:
        others = [COND[-1]] + others  # '아니다'를 늘 보기에 넣는다
    add(id_, tier, q, ans, others[:3], e, fig)


QC = '그림의 □ABCD는 평행사변형인가? 평행사변형이라면 그 조건은?'
cond('a55', 'basic', QC, COND[1], '네 변이 모두 6이므로 두 쌍의 대변의 길이가 각각 같아요.', 'a55')
cond('a56', 'basic', QC, COND[4], 'AB ∥ DC이고 AB = DC = 12예요.', 'a56')
cond('a57', 'basic', QC, COND[5], 'OA ≠ OC, OB ≠ OD이므로 대각선이 서로를 이등분하지 않아요.', 'a57')
cond('a58', 'rare', QC, COND[5], '∠C = 360° − 50° − 125° − 125° = 60°. ∠A ≠ ∠C이므로 평행사변형이 아니에요.', 'a58')
cond('a59', 'rare', QC, COND[0], '엇각 40°끼리 → AD ∥ BC, 엇각 70°끼리 → AB ∥ DC', 'a59')
# a60, a69: 판단이 애매해 교사 요청으로 뺐다
QC2 = '□ABCD가 다음을 만족할 때, 평행사변형인가? 평행사변형이라면 그 조건은? (점 O는 두 대각선의 교점)\n'
for n, tier, c, ans, e in [
    (61, 'basic', 'AB = 5, BC = 7, DC = 5, AD = 7', 1, '두 쌍의 대변의 길이가 각각 같아요.'),
    (62, 'basic', 'OA = 6, OB = 9, OC = 6, OD = 9', 3, '두 대각선이 서로 다른 것을 이등분해요.'),
    (63, 'basic', 'AB = BC = 9, CD = DA = 8', 5, '이웃한 변끼리 같을 뿐 대변의 길이가 달라요.'),
    (64, 'basic', 'OA = OB = 4, OC = OD = 3', 5, 'OA ≠ OC이므로 대각선이 서로를 이등분하지 않아요.'),
    (65, 'rare', '∠ABC = ∠CDA = 85°, ∠BCD = ∠DAB = 95°', 2, '두 쌍의 대각의 크기가 각각 같아요.'),
    (66, 'rare', '∠ABD = ∠CDB = 40°, ∠ADB = ∠CBD = 35°', 0, '엇각이 같으므로 AB ∥ DC, AD ∥ BC'),
    (67, 'rare', '∠ABC = 70°, ∠BCD = 110°, ∠CDA = 110°', 5, '∠DAB = 70°. ∠B ≠ ∠D이므로 대각이 같지 않아요.'),
    (68, 'rare', 'AB ∥ DC, AB = DC = 5', 4, '한 쌍의 대변이 평행하고 그 길이가 같아요.'),
    (70, 'rare', 'AB = DC = 8, ∠BAD = 120°, ∠ADC = 60°', 4, '∠A + ∠D = 180°이므로 AB ∥ DC, 그리고 AB = DC'),
]:
    cond(f'a{n}', tier, QC2 + c, COND[ans], e, 'a-ox2')

QA = '평행사변형 ABCD의 넓이가 60 cm²일 때, 색칠한 부분의 넓이는? (점 O는 두 대각선의 교점)'
for n, v, e in [(71, 30, '대각선 BD는 넓이를 이등분해요. 60 ÷ 2 = 30'), (72, 30, '대각선 AC는 넓이를 이등분해요. 60 ÷ 2 = 30'),
                (73, 15, '두 대각선은 넓이를 4등분해요. 60 ÷ 4 = 15'), (74, 15, '60 ÷ 4 = 15'),
                (75, 30, '네 조각 중 두 개: 15 × 2 = 30'), (76, 30, '네 조각 중 두 개: 15 × 2 = 30')]:
    single(f'a{n}', 'basic', QA, v, 'area', e, f'a{n}', [60, 20])
QB = '평행사변형 ABCD에서 (점 O는 두 대각선의 교점)\n'
single('a77', 'basic', QB + '□ABCD = 36 cm²일 때, △ABC의 넓이는?', 18, 'area', '36 ÷ 2 = 18', 'a-area', [9, 12])
single('a78', 'basic', QB + '□ABCD = 32 cm²일 때, △AOD의 넓이는?', 8, 'area', '32 ÷ 4 = 8', 'a-area', [16, 4])
single('a79', 'basic', QB + '△ABO = 7 cm²일 때, □ABCD의 넓이는?', 28, 'area', '7 × 4 = 28', 'a-area', [14, 21])
single('a80', 'rare', QB + '△ABD = 10 cm²일 때, △OBC의 넓이는?', 5, 'area', '△ABD는 전체의 1/2, △OBC는 1/4 → 10 ÷ 2 = 5', 'a-area', [10, 20])
single('a81', 'rare', QB + '△OCD = 4 cm²일 때, △ACD의 넓이는?', 8, 'area', '△ACD = △OCD × 2 = 8', 'a-area', [16, 4])

QP = '평행사변형 ABCD의 넓이가 40 cm²이고 내부에 점 P가 있을 때,\n'
single('a82', 'rare', QP + '△ABP와 △PCD의 넓이의 합은?', 20, 'area', '△ABP + △PCD = □ABCD ÷ 2 = 20', 'a82', [40, 10])
single('a83', 'rare', QP + '△PCD = 8 cm²일 때, △ABP의 넓이는?', 12, 'area', '△ABP = 20 − 8 = 12', 'a83', [8, 32])
single('a84', 'rare', QP + '△PBC = 9 cm²일 때, △APD의 넓이는?', 11, 'area', '△APD = 20 − 9 = 11', 'a84', [9, 31])
QP2 = '평행사변형 ABCD의 내부에 점 P가 있을 때 (△ABP + △PCD = △APD + △PBC)\n'
single('a85', 'rare', QP2 + '△ABP = 7 cm², △PCD = 10 cm²일 때, △APD와 △PBC의 넓이의 합은?', 17, 'area', '7 + 10 = 17', 'a-p', [34, 3])
single('a86', 'rare', QP2 + '△APD = 12 cm², △PBC = 15 cm²일 때, △ABP와 △PCD의 넓이의 합은?', 27, 'area', '12 + 15 = 27', 'a-p', [54, 3])
single('a87', 'rare', QP2 + '△ABP = 8 cm², △PBC = 11 cm², △PCD = 9 cm²일 때, △APD의 넓이는?', 6, 'area', '8 + 9 = △APD + 11 → △APD = 6', 'a-p', [10, 12])
single('a88', 'rare', QP2 + '△ABP = 13 cm², △PBC = 14 cm², △APD = 12 cm²일 때, △PCD의 넓이는?', 13, 'area', '13 + △PCD = 12 + 14 → △PCD = 13', 'a-p', [11, 15])

QT = 'AD ∥ BC인 사다리꼴 ABCD에서 (점 O는 두 대각선의 교점)\n'
add('a89', 'rare', QT + '△ABC와 넓이가 같은 삼각형은?', '△DBC', ['△ABD', '△ACD', '△OBC'], '밑변 BC가 같고 높이가 같아요(AD ∥ BC). △ABC = △DBC', 'a-trap')
add('a90', 'rare', QT + '△DOC와 넓이가 같은 삼각형은?', '△AOB', ['△AOD', '△BOC', '△ABD'], '△DBC − △OBC = △ABC − △OBC → △DOC = △AOB', 'a-trap')
single('a91', 'legend', QT + '△DBC = 20 cm², △OBC = 12 cm²일 때, 색칠한 △ABO의 넓이는?', 8, 'area', '△ABC = △DBC = 20이므로 △ABO = 20 − 12 = 8', 'a91', [12, 32])
single('a92', 'legend', QT + '△ABO = 5 cm², △ACD = 9 cm²일 때, 색칠한 △AOD의 넓이는?', 4, 'area', '△OCD = △ABO = 5이므로 △AOD = 9 − 5 = 4', 'a92', [5, 14])
QE = '그림에서 AC ∥ DE일 때,\n'
add('a93', 'rare', QE + '△ACD와 넓이가 같은 삼각형은?', '△ACE', ['△ABC', '△DCE', '△ABE'], '밑변 AC가 같고 AC ∥ DE이므로 높이가 같아요. △ACD = △ACE', 'a-ace')
add('a94', 'rare', QE + '□ABCD와 넓이가 같은 삼각형은?', '△ABE', ['△ACE', '△ABC', '△ACD'], '□ABCD = △ABC + △ACD = △ABC + △ACE = △ABE', 'a-ace')
single('a95', 'legend', QE + '△ABC = 11 cm², △ACE = 16 cm²일 때, 색칠한 □ABCD의 넓이는?', 27, 'area', '□ABCD = △ABC + △ACD = 11 + 16 = 27', 'a95', [16, 5])
single('a96', 'legend', QE + '□ABCD = 24 cm², △ACE = 9 cm²일 때, 색칠한 △ABC의 넓이는?', 15, 'area', '△ACD = △ACE = 9이므로 △ABC = 24 − 9 = 15', 'a96', [9, 33])
single('a97', 'legend', '△ABC의 넓이가 45 cm²이고 BD : DC = 2 : 1일 때, 색칠한 △ABD의 넓이는?', 30, 'area', '높이가 같으면 넓이는 밑변에 비례해요. 45 × 2/3 = 30', 'a97', [15, 22])
single('a98', 'legend', '△ABC의 넓이가 45 cm²이고 BD : DC = 2 : 3일 때, 색칠한 △ADC의 넓이는?', 27, 'area', '45 × 3/5 = 27', 'a98', [18, 15])
single('a99', 'legend', '평행사변형 ABCD의 넓이가 72 cm²이고 BE : EC = 1 : 3일 때, 색칠한 △ABE의 넓이는?', 9, 'area', '△ABC = 36, △ABE = 36 × 1/4 = 9', 'a99', [18, 12, 27])
single('a100', 'legend', '평행사변형 ABCD의 넓이가 72 cm²이고 AE : EC = 2 : 1일 때, 색칠한 △DEC의 넓이는?', 12, 'area', '△ACD = 36, △DEC = 36 × 1/3 = 12', 'a100', [24, 18, 6])

# ================================================================ 6.3 여러 가지 사각형
add('b01', 'basic', '직사각형 ABCD에 대하여 <보기>에서 옳은 것을 모두 고르면? (점 O는 두 대각선의 교점)', 'ㄱ, ㄷ, ㄹ',
    ['ㄱ, ㄴ, ㄷ', 'ㄴ, ㄷ, ㄹ', 'ㄱ, ㄴ, ㄹ'], '직사각형: 네 각이 90°, 두 대각선의 길이가 같고 서로를 이등분해요. AB = BC는 정사각형일 때만!', 'b01', fixed=True)
RE = '직사각형 ABCD에서 (점 O는 두 대각선의 교점)'
single('b02', 'basic', f'{RE} x의 값은?', 12, 'num', '직사각형의 대변의 길이는 같아요. x = BC = 12', 'b02', [15, 30])
single('b03', 'basic', f'{RE} x의 값은?', 7, 'num', '두 대각선의 길이가 같고 서로를 이등분해요. x = OB = 7', 'b03', [8, 14])
single('b04', 'basic', f'{RE} x의 값은?', 30, 'num', 'OB = OC이므로 x = ∠OCB = 30', 'b04', [60, 45])
single('b05', 'basic', f'{RE} x의 값은?', 35, 'num', '∠BAC = 55°이므로 ∠ACB = 90° − 55° = 35° (OB = OC)', 'b05', [55, 45])
pair('b06', 'basic', f'{RE} x, y의 값을 각각 구하면?', 11, 8, 'num', 'x = AD = 11, y = AB = 8', 'b06')
pair('b07', 'basic', f'{RE} x, y의 값을 각각 구하면?', 90, 25, 'num', '직사각형의 네 각은 90° → x = 90, y = ∠DBC = 25(엇각)', 'b07')
pair('b08', 'basic', f'{RE} x, y의 값을 각각 구하면?', 6, 12, 'num', 'OA = OB = OC = OD = 6 → x = 6, y = BD = 12', 'b08')
pair('b09', 'rare', f'{RE} x, y의 값을 각각 구하면?', 10, 40, 'num', 'x = AC ÷ 2 = 10, ∠ACB = 90 − 50 = 40 = ∠DBC → y = 40', 'b09', [(20, 40), (10, 50)])
pair('b10', 'rare', f'{RE} x, y의 값을 각각 구하면?', 50, 25, 'num', 'OC = OD → ∠ODC = 65, x = ∠COD = 180 − 130 = 50, y = 90 − 65 = 25', 'b10', [(65, 25), (50, 65)])
pair('b11', 'rare', f'{RE} x, y의 값을 각각 구하면?', 140, 20, 'num', '∠OCB = 90 − 70 = 20 = ∠OBC → x = 180 − 40 = 140, y = ∠DBC = 20', 'b11', [(40, 20), (140, 70)])

PR = '평행사변형 ABCD가 직사각형이 되는 조건으로 알맞은 것은? (점 O는 두 대각선의 교점)'
add('b12', 'rare', PR, '∠ABC = 90°', ['∠ABC = 60°', '∠AOB = 90°', 'AB = BC'], '한 내각이 직각이면 직사각형이에요.', 'b-rect')
add('b13', 'rare', PR, '∠BAD = ∠ABC', ['∠BAD = ∠BCD', '∠ABD = ∠CBD', 'AB = AD'], '이웃한 두 각의 크기가 같으면 (합이 180°이므로) 직각이 돼요.', 'b-rect')
add('b14', 'rare', PR, 'AC = BD', ['AC ⊥ BD', 'AB = BC', 'OA = OC'], '두 대각선의 길이가 같으면 직사각형이에요.', 'b-rect')
add('b15', 'rare', PR, 'OB = OA', ['OB = OD', 'AC ⊥ BD', 'AB = AD'], 'OA = OB이면 AC = BD가 되어 직사각형이에요.', 'b-rect')
ox('b-rect', 'rare', 'b-rect2', '평행사변형 ABCD가 직사각형이 되는 조건인 것은? (점 O는 두 대각선의 교점)',
   '평행사변형 ABCD가 직사각형이 되는 조건이 아닌 것은? (점 O는 두 대각선의 교점)',
   ['∠ADC = 90°', '∠BCD = ∠ADC', 'AC = BD', 'OA = OD'], ['∠AOB = 90°', '∠BAD = ∠BCD', 'OB = OD'],
   '직사각형 조건: 한 내각이 직각 / 이웃한 두 각이 같다 / 두 대각선의 길이가 같다.')
add('b23', 'rare', '마름모 ABCD에 대하여 <보기>에서 옳은 것을 모두 고르면? (점 O는 두 대각선의 교점)', 'ㄱ, ㄷ',
    ['ㄴ, ㄹ', 'ㄱ, ㄴ', 'ㄷ, ㄹ'], '마름모: 네 변의 길이가 같고 두 대각선이 서로를 수직이등분해요.', 'b23', fixed=True)
RH = '마름모 ABCD에서 (점 O는 두 대각선의 교점)'
single('b24', 'basic', f'{RH} x의 값은?', 5, 'num', '마름모의 네 변의 길이는 같아요. x = 5', 'b24', [10, 4])
single('b25', 'rare', f'{RH} x의 값은?', 30, 'num', 'AB = AD이므로 ∠ADB = ∠ABD = 30 → x = 30', 'b25', [60, 120])
single('b26', 'rare', f'{RH} x의 값은?', 70, 'num', 'DA = DC이므로 x = (180 − 40) ÷ 2 = 70', 'b26', [40, 50])
single('b27', 'rare', f'{RH} x의 값은?', 90, 'num', '마름모의 두 대각선은 서로 수직이에요. x = 90', 'b27', [45, 60])
pair('b28', 'basic', f'{RH} x, y의 값을 각각 구하면?', 9, 9, 'num', '네 변의 길이가 같아요. x = y = 9', 'b28', [(9, 18), (18, 9)])
pair('b29', 'rare', f'{RH} x, y의 값을 각각 구하면?', 65, 25, 'num', 'BA = BC → x = 65, AC ⊥ BD → y = 90 − 65 = 25', 'b29', [(65, 65), (25, 65)])
pair('b30', 'rare', f'{RH} x, y의 값을 각각 구하면?', 20, 20, 'num', 'CB = CD → x = (180 − 140) ÷ 2 = 20, y = ∠CDB = 20(AD ∥ BC 엇각)', 'b30', [(40, 20), (20, 40)])
pair('b31', 'rare', f'{RH} x, y의 값을 각각 구하면?', 7, 8, 'num', '대각선은 서로를 이등분해요. x = OB = 7, y = AC = 4 × 2 = 8', 'b31', [(7, 4), (14, 8)])
pair('b32', 'rare', f'{RH} x, y의 값을 각각 구하면?', 90, 70, 'num', '두 대각선은 수직 → x = 90, y = 90 − 20 = 70', 'b32', [(90, 20), (70, 90)])
pair('b33', 'rare', f'{RH} x, y의 값을 각각 구하면?', 55, 35, 'num', 'AC는 ∠A를 이등분 → x = 55, y = 90 − 55 = 35', 'b33', [(55, 55), (35, 55)])
PH = '평행사변형 ABCD가 마름모가 되는 조건으로 알맞은 것은? (점 O는 두 대각선의 교점)'
add('b34', 'rare', PH, 'AB = BC', ['AB = DC', 'AC = BD', '∠ABC = 90°'], '이웃한 두 변의 길이가 같으면 마름모예요.', 'b-rho')
add('b35', 'rare', '평행사변형 ABCD가 마름모가 되려면 △ABC에서 ∠BAC = ∠ ㅁ 이어야 한다. ㅁ에 알맞은 것은?', 'BCA',
    ['ABC', 'ACD', 'DAC'], '∠BAC = ∠BCA이면 BA = BC가 되어 마름모예요.', 'b-rho')
add('b36', 'rare', '평행사변형 ABCD가 마름모가 되려면 ∠COD = ㅁ° 이어야 한다. ㅁ에 알맞은 수는?', '90', ['45', '60', '180'], '두 대각선이 수직이면 마름모예요.', 'b-rho')
add('b37', 'rare', '평행사변형 ABCD가 마름모가 되려면 △AOD에서 ∠OAD + ∠ODA = ㅁ° 이어야 한다. ㅁ에 알맞은 수는?', '90', ['45', '180', '60'],
    '∠AOD = 90°가 되려면 나머지 두 각의 합이 90°', 'b-rho')
ox('b-rho', 'rare', 'b-rho2', '평행사변형 ABCD가 마름모가 되는 조건인 것은? (점 O는 두 대각선의 교점)',
   '평행사변형 ABCD가 마름모가 되는 조건이 아닌 것은? (점 O는 두 대각선의 교점)',
   ['∠AOB = 90°', '∠DBC = ∠BDC', '∠ABO = ∠CBO'], ['AD = BC', '∠ABC = ∠BCD', 'OC = OD', 'AC = BD'],
   '마름모 조건: 이웃한 두 변의 길이가 같다 / 두 대각선이 수직이다.')
SQ = '정사각형 ABCD에서 (점 O는 두 대각선의 교점) x, y의 값을 각각 구하면?'
pair('b45', 'basic', SQ, 8, 45, 'num', '네 변의 길이가 같아요 → x = 8. 대각선은 각을 이등분 → y = 45', 'b45', [(8, 90), (4, 45)])
pair('b46', 'basic', SQ, 6, 90, 'num', '두 대각선은 길이가 같고 수직이등분 → x = 6, y = 90', 'b46', [(12, 90), (6, 45)])
pair('b47', 'rare', SQ, 10, 45, 'num', 'x = BD = AC = 5 × 2 = 10, y = 45', 'b47', [(5, 45), (10, 90)])
pair('b48', 'rare', SQ, 7, 45, 'num', 'x = OB = 14 ÷ 2 = 7, y = 45', 'b48', [(14, 45), (7, 90)])
ox('b-sq1', 'rare', 'b-sq1', '직사각형 ABCD가 정사각형이 되는 조건인 것은? (점 O는 두 대각선의 교점)',
   '직사각형 ABCD가 정사각형이 되는 조건이 아닌 것은? (점 O는 두 대각선의 교점)',
   ['AD = DC', '∠BOC = 90°', '∠AOB = ∠BOC', '∠ABD = ∠ADB'], ['OC = OD', 'AC = BD', '∠ABC = 90°'],
   '직사각형 → 정사각형: 이웃한 두 변이 같거나 두 대각선이 수직이어야 해요.')
ox('b-sq2', 'rare', 'b-sq2', '마름모 ABCD가 정사각형이 되는 조건인 것은? (점 O는 두 대각선의 교점)',
   '마름모 ABCD가 정사각형이 되는 조건이 아닌 것은? (점 O는 두 대각선의 교점)',
   ['OA = OB', '∠BAD = 90°', '∠ABC = ∠BCD', '∠OAB = ∠OBA'], ['CD = DA', 'AC ⊥ BD', '∠AOB = ∠AOD'],
   '마름모 → 정사각형: 한 내각이 직각이거나 두 대각선의 길이가 같아야 해요.')
ox('b-sq3', 'legend', 'b-sq3', '평행사변형 ABCD가 정사각형이 되는 조건인 것은? (점 O는 두 대각선의 교점)',
   '평행사변형 ABCD가 정사각형이 되는 조건이 아닌 것은? (점 O는 두 대각선의 교점)',
   ['AC = BD, AC ⊥ BD', '∠ABC = ∠BCD, AC ⊥ BD', '∠BOC = 90°, ∠OBC = ∠OCB'],
   ['AB = BC, OA = OC', 'OB = OC, ∠ABC = 90°', 'BC = CD, ∠AOD = 90°'],
   '정사각형 = 직사각형 조건 하나 + 마름모 조건 하나가 함께 있어야 해요.')
TR = 'AD ∥ BC인 등변사다리꼴 ABCD에서 (점 O는 두 대각선의 교점)'
add('b69', 'rare', f'{TR} AB와 길이가 같은 것은?', 'DC', ['AD', 'BC', 'AC'], '등변사다리꼴은 평행하지 않은 두 변의 길이가 같아요.', 'b-trap')
add('b70', 'rare', f'{TR} ∠ABC와 크기가 같은 것은?', '∠DCB', ['∠BAD', '∠ADC', '∠ACB'], '아랫변의 양 끝 각의 크기가 같아요.', 'b-trap')
add('b71', 'rare', f'{TR} 대각선 AC와 길이가 같은 것은?', 'DB', ['AB', 'BC', 'OA'], '등변사다리꼴의 두 대각선의 길이는 같아요.', 'b-trap')
add('b72', 'rare', f'{TR} △ABC와 합동인 삼각형은?', '△DCB', ['△ABD', '△ACD', '△OBC'], 'AB = DC, ∠ABC = ∠DCB, BC는 공통 → SAS 합동', 'b-trap')
TQ = f'{TR} x, y의 값을 각각 구하면?'
pair('b73', 'rare', TQ, 12, 80, 'num', 'x = DC = 12, y = ∠B = 80', 'b73', [(10, 80), (12, 100)])
pair('b74', 'rare', TQ, 115, 115, 'num', '∠B = ∠C = 65 → x = y = 180 − 65 = 115', 'b74', [(65, 115), (115, 65)])
pair('b75', 'rare', TQ, 6, 9, 'num', 'AC = BD = 15, OD = OA, OC = OB → x = 15 − 9 = 6, y = 9', 'b75', [(9, 6), (6, 15)])
pair('b76', 'legend', TQ, 45, 105, 'num', '∠C = 75 → ∠ACB = 45 = x(엇각), y = 180 − 75 = 105', 'b76', [(30, 105), (45, 75)])
pair('b77', 'legend', TQ, 4, 70, 'num', 'AB = AD = 4 → ∠ADB = 35 = ∠DBC, ∠B = 70 = y. x = AB = 4', 'b77', [(4, 35), (8, 70)])
pair('b78', 'legend', TQ, 5, 2, 'num', 'x = AB = 5. 아랫변 10에서 윗변 6을 빼고 반 → y = (10 − 6) ÷ 2 = 2', 'b78', [(5, 4), (6, 2)])

KIND = ['직사각형', '마름모', '정사각형', '사다리꼴']
QK = '평행사변형 ABCD가 다음 조건을 만족하면 어떤 사각형이 되는가? (점 O는 두 대각선의 교점)\n'
for n, tier, c, ans, e in [
    (79, 'rare', '∠ABC = 90°', '직사각형', '한 내각이 직각 → 직사각형'),
    (80, 'rare', 'BC = CD', '마름모', '이웃한 두 변이 같다 → 마름모'),
    (81, 'rare', 'AC ⊥ BD', '마름모', '두 대각선이 수직 → 마름모'),
    (82, 'rare', 'AC = BD', '직사각형', '두 대각선의 길이가 같다 → 직사각형'),
    (83, 'rare', '∠COD = 90°', '마름모', '두 대각선이 수직 → 마름모'),
    (84, 'rare', 'OA = OB', '직사각형', 'OA = OB → AC = BD → 직사각형'),
    (85, 'legend', 'AB = AD, ∠ABC = ∠BCD', '정사각형', '마름모 조건 + 직사각형 조건 → 정사각형'),
    (86, 'legend', 'AC = BD, ∠OAB = ∠OBA', '직사각형', '두 조건 모두 대각선의 길이가 같다는 뜻 → 직사각형'),
    (87, 'legend', 'AC ⊥ BD, ∠ADC = 90°', '정사각형', '마름모 조건 + 직사각형 조건 → 정사각형'),
    (88, 'legend', 'AB = BC, ∠BCD = ∠CDA', '정사각형', '마름모 조건 + 직사각형 조건 → 정사각형'),
    (89, 'legend', '∠AOD = 90°, ∠ABD = ∠ADB', '마름모', '두 조건 모두 마름모 조건 → 마름모'),
    (90, 'legend', 'AC = BD, ∠BAC = ∠BCA', '정사각형', '직사각형 조건 + (BA = BC) 마름모 조건 → 정사각형'),
]:
    add(f'b{n}', tier, QK + c, ans, [k for k in KIND if k != ans][:3] if ans != '사다리꼴' else KIND[:3], e, 'b-quad')
ox('b-rel', 'basic', None, '다음 중 옳은 것은?', '다음 중 옳지 않은 것은?',
   ['직사각형은 평행사변형이다.', '정사각형은 직사각형이다.', '정사각형은 평행사변형이다.'],
   ['평행사변형은 마름모이다.', '마름모는 정사각형이다.', '등변사다리꼴은 평행사변형이다.'],
   '정사각형 ⊂ 직사각형·마름모 ⊂ 평행사변형 ⊂ 사다리꼴 (등변사다리꼴은 평행사변형이 아니에요)')
QV = '다음을 만족시키는 사각형을 <보기>에서 모두 고르면?\n'
add('b97', 'legend', QV + '두 대각선의 길이가 같다.', 'ㄴ, ㄹ, ㅂ', ['ㄱ, ㄴ, ㄹ', 'ㄷ, ㄹ', 'ㄴ, ㄹ'], '직사각형, 정사각형, 등변사다리꼴', 'b97', fixed=True)
add('b98', 'legend', QV + '두 대각선이 서로 수직이다.', 'ㄷ, ㄹ', ['ㄴ, ㄹ', 'ㄷ, ㄹ, ㅂ', 'ㄱ, ㄷ, ㄹ'], '마름모, 정사각형', 'b97', fixed=True)
add('b99', 'legend', QV + '두 대각선이 서로 다른 것을 이등분한다.', 'ㄱ, ㄴ, ㄷ, ㄹ', ['ㄴ, ㄷ, ㄹ', 'ㄱ, ㄴ, ㄹ, ㅂ', 'ㄷ, ㄹ'],
    '평행사변형, 직사각형, 마름모, 정사각형 (모두 평행사변형)', 'b97', fixed=True)
add('b100', 'legend', QV + '두 대각선이 서로 다른 것을 수직이등분한다.', 'ㄷ, ㄹ', ['ㄱ, ㄷ, ㄹ', 'ㄴ, ㄹ', 'ㄹ'], '마름모, 정사각형', 'b97', fixed=True)

# ---------------------------------------------------------------- 저장
ids = [it['id'] for it in items]
assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
for it in items:
    for s in [it['a'], *it['w']]:
        assert '/' not in s, it['id']  # 분수 정답·오답 없음
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// 자동 생성 파일: scripts/build_quad_bank.py 로 다시 만들 수 있다. 직접 고치지 말 것.\n')
    f.write('// 동아출판 중학 수학2 연산학습지 6단원 (평행사변형 · 여러 가지 사각형 · 넓이)\n')
    f.write('// tier: basic = 일반, rare = 희귀, legend = 전설 (문제 난이도로 나눔). 그림: public/figs/quad/\n\n')
    f.write("import type { BankItem } from './bankTypes';\n\n")
    f.write('export const QUAD_BANK: BankItem[] = ')
    f.write(json.dumps(items, ensure_ascii=False, indent=0))
    f.write(';\n')
from collections import Counter
print(len(items), dict(Counter(it['tier'] for it in items)))
