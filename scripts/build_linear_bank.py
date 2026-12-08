"""일차식 몬스터 문제은행 만들기
원자료: 동아출판 중학 수학2 연산학습지 2단원 (2.1~2.5 지수법칙, 단항식의 곱셈과 나눗셈, 다항식의 덧셈·뺄셈·곱셈·나눗셈)

- 문제는 학습지에 적힌 식을 그대로 옮긴 작은 표기(DSL)로 적는다.
    × ÷ 는 그대로, 거듭제곱은 ^, 분수는 [분자/분모], 빈칸은 □
- 정답은 sympy 로 계산하고, 오답 보기 3개는 흔한 실수(부호, 지수 ±1, 계수 ±1)로 만든다.
- 결과는 src/data/linearBank.ts 로 쓴다.

실행: python3 scripts/build_linear_bank.py   (sympy 필요: pip install sympy)
"""

import json
import random
import re
from pathlib import Path

import sympy as sp
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication,
    parse_expr,
    split_symbols,
    standard_transformations,
)

TR = standard_transformations + (split_symbols, implicit_multiplication, convert_xor)
LETTERS = 'abcxyzAB'
SYM = {c: sp.Symbol(c) for c in LETTERS + 'kpqrsu'}
K = SYM['k']
# 숫자 밑(2^3 × 2^4 처럼 밑이 숫자인 지수법칙 문제)은 계산되지 않게 문자로 바꿔 둔다
NB = {'2': 'p', '3': 'q', '5': 'r', '7': 's'}
NB_BACK = {v: k for k, v in NB.items()}

# ---------------- 원자료 ----------------
# (쪽, 번호, 종류, 식)   종류: simp(간단히/계산) · nbox(□ 안의 수) · tuple(□ 여러 개) · ebox(□ 안의 식) · subs(값) · AB(x,y로)

P = []


def add(page, items, kind='simp'):
    for no, e in items:
        P.append((page, no, kind, e))


add(1, [(1, '2^2×2^4'), (2, '5^3×5^4'), (3, 'a^3×a^5'), (4, 'x^2×x^6'), (5, '3^3×3×3^6'), (6, 'a×a^2×a^5'), (7, 'b^2×b^3×b'),
        (8, 'x^3×x^2×x^6'), (9, '7^2×7^3×7^5×7'), (10, 'x^4×x^2×x^2×x^5'), (11, '2^5×2×3^4'), (12, '3^2×3^4×5^4×5^3'),
        (13, '2^3×7^2×7^5×2^4'), (14, 'x^4×x^5×y^5'), (15, 'a^3×a^6×a^2×b^4'), (16, 'a^2×b^7×a^4×b^5'), (17, 'x×y^7×x^2×y^3'),
        (18, 'a^2×b×b^4×b^5×a^6'), (19, 'x^4×x^2×y^3×x^4×y^6'), (20, 'x^2×y×x×y^3×x^5×y^3')])
add(2, [(21, '(2^2)^4'), (22, '(7^6)^3'), (23, '(a^4)^5'), (24, '(x^8)^2'), (25, '(y^4)^6'), (26, '(3^4)^3×3^2'), (27, '(a^5)^2×(a^2)^6'),
        (28, '(b^3)^6×(b^2)^2'), (29, '(x^4)^3×(x^7)^2'), (30, '(y^6)^2×y×(y^2)^4'), (31, 'a^9×(b^4)^3'), (32, '(a^3)^3×(b^2)^5'),
        (33, 'a^11×(b^2)^5×a^4'), (34, '(a^2)^6×(b^6)^3×b^2'), (35, '(a^2)^4×(a^2)^5×(b^3)^7'), (36, '(x^4)^2×(x^3)^6×(y^8)^3'),
        (37, '(x^5)^3×(y^4)^4×(y^5)^2'), (38, '(a^3)^4×a^7×b^4×(b^2)^3'), (39, '(a^2)^9×b×(b^5)^3×(a^2)^4'), (40, '(x^2)^8×(x^3)^2×(y^4)^3×(y^2)^7')])
add(3, [(41, '2^4÷2^2'), (42, '3^5÷3^3'), (43, '5^8÷5^2'), (44, '7^4÷7^6'), (45, 'a^8÷a^5'), (46, 'a^6÷a^6'), (47, 'x^12÷x^8'),
        (48, 'x^7÷x^10'), (49, 'y^9÷y^11'), (50, 'y^15÷y^6'), (51, '(5^2)^5÷(5^6)^3'), (52, '(a^4)^2÷a^8'), (53, 'b^15÷(b^4)^4'),
        (54, '(a^4)^2÷(a^2)^3'), (55, '(b^8)^3÷(b^5)^2'), (56, '3^9÷3^2÷3^4'), (57, 'a^5÷a^3÷a^2'), (58, 'b^7÷b^9÷b'),
        (59, 'x^14÷(x^6)^2÷x'), (60, '(y^5)^7÷(y^3)^8÷(y^3)^2')])
add(4, [(61, '(3a^2)^4'), (62, '(-ab^5)^3'), (63, '(a^4b)^2'), (64, '(a^4b^3)^5'), (65, '(x^8y^2)^3'), (66, '(-x^9y^4)^2'), (67, '(2xy^6)^3'),
        (68, '(-5x^6y^3)^2'), (69, '(-a^5bc^3)^6'), (70, '(-x^2y^3z^4)^3'), (71, '([2/x])^5'), (72, '([a^2/b])^2'), (73, '([a^8/b^2])^3'),
        (74, '([x^3/y])^6'), (75, '([x^3/y^4])^4'), (76, '(-[a/b^5])^4'), (77, '(-[x^2/y^7])^3'), (78, '([2x^2/y^5])^6'),
        (79, '(-[3a^4/b])^3'), (80, '([2x^2/5y^6])^4')])
# 5쪽: □ 안에 알맞은 수 (정답을 직접 적고, 계산으로 다시 확인한다)
P += [
    (5, 81, 'tuple', ('4^3 = (2^□)^3 = A^3', [2])),
    (5, 82, 'tuple', ('8^2 = (2^□)^2 = 2^□ = (2^2)^□ = A^□', [3, 6, 3, 3])),
    (5, 83, 'tuple', ('16^3 = (2^□)^3 = 2^□ = (2^2)^□ = A^□', [4, 12, 6, 6])),
    (5, 84, 'tuple', ('64 = 2^□ = (2^2)^□ = A^□', [6, 3, 3])),
    (5, 85, 'tuple', ('256 = 2^□ = (2^2)^□ = A^□', [8, 4, 4])),
    (5, 86, 'tuple', ('9^3 = (3^□)^3 = 3^□ = (3^3)^□ = A^□', [2, 6, 2, 2])),
    (5, 87, 'tuple', ('9^2 = (3^□)^2 = 3^□ = 3×3^□ = □A', [2, 4, 3, 3])),
    (5, 88, 'tuple', ('27 = 3^□ = A', [3])),
    (5, 89, 'tuple', ('27^2 = (3^3)^□ = A^□', [2, 2])),
    (5, 90, 'tuple', ('243 = 3^□ = 3^□×3^3 = □A', [5, 2, 9])),
]
add(5, [(91, '7^□×7^2 = 7^6'), (92, 'a^3×a^□ = a^9'), (93, 'b^3×b^□×b = b^7'), (94, 'a^8÷a^□ = a^2'), (95, 'x^□÷x^5 = x^3'),
        (96, '(3^□)^4 = 3^12'), (97, '(b^2)^□ = b^14'), (98, '(ab^5)^□ = a^3b^15'), (99, '([x^5/y^2])^□ = [x^10/y^4]'),
        (100, '([x^4/y^□])^3 = [x^12/y^18]')], 'nbox')
add(6, [(1, '3a×2b'), (2, '2x×7y'), (3, '4x×(-2y)'), (4, '(-5a)×(-3b)'), (5, '(-7a)×9b'), (6, '[1/2]a×8b'), (7, '(-4x)×[1/8]y'),
        (8, '[6/5]x×[5/9]y'), (9, '2x×(-8xy)'), (10, '[5/6]xy×(-3y)'), (11, '2a^2×3a^3'), (12, '3a^2×(-a)'), (13, '5x×6x^3'),
        (14, '(-15x^3)×[7/5]x^2'), (15, '(-2x^2)×(-11y^3)'), (16, '8y^2×(-3xy)'), (17, '[1/3]x^2×21xy'), (18, '(-ab^2)×5a^3b'),
        (19, '[10/9]xy×[3/5]x^2y'), (20, '(-[3/4]x^3y^2)×(-12xy)')])
add(7, [(21, '2ab^2×a×b^2'), (22, '(-4a^2)×6ab×3b'), (23, '[5/3]ab^2×12ab×b^2'), (24, '3x^2y×6xy×x'), (25, '20x^5y×y×(-xy^2)'),
        (26, '9x×[1/6]xy×8y^2'), (27, '(-5y^2)×3x×4x^2y'), (28, '(-7y^2)×6xy^2×(-x^2)'), (29, '2x^2y^2×(-[3/10]x^2)×(-15y^3)'),
        (30, 'x^3×8x^2×(-4xy^4)'), (31, '(-2a)^3×(-3ab)'), (32, '5xy×(-2xy)^2'), (33, '(9x^3y^2)^2×[4/3]xy^3'), (34, '(-2x)^3×5x^3y^2'),
        (35, '(-2a^2b^4)^3×(-a^4b)^2'), (36, '(-a^2)^5×6ab^2'), (37, '(-a)^3×6ab×(3ab^2)^2'), (38, '4x^5×(-2x^2y)^2×3xy^3'),
        (39, '(x^5y^2)^3×24xy^3×(-[3/8]y^2)'), (40, '(-3ab)^4×([1/9]a^2b)^3×(a^2b^3)^2')])
add(8, [(41, '12a^2÷6a'), (42, '20a^3÷(-5a)'), (43, '(-18a^4)÷(-6a^3)'), (44, '3x^2÷5x^3'), (45, '(-9x^2)÷3x^4'), (46, '6a^2÷8ab'),
        (47, '3xy÷15x^2'), (48, '16x^2y÷12x'), (49, '21xy÷(-7x^2)'), (50, '(-4xy)÷(-12x^2y^3)'), (51, '9a^2÷[3/5]a'),
        (52, '10a^4÷[5/3]a^2'), (53, 'x÷(-[1/3]x^2)'), (54, '(-8x^3)÷[2/3]x'), (55, '[9/2]xy÷3x'), (56, '[16/3]xy^3÷(-8y^2)'),
        (57, '(-14x^2)÷[7/2]xy'), (58, '(-2x^2y^3)÷[1/7]xy'), (59, '(-[3/8]x^2y)÷[9/2]xy'), (60, '(-[12/5]x^2y)÷(-[6/5]xy^3)')])
add(9, [(61, '(2a^2)^3÷4a^3'), (62, '(-6a)^2÷9a^4'), (63, '[4/3]y^3÷(-2y)^3'), (64, '(3x^2y)^3÷9x^3'), (65, '(xy)^4÷(-2x^2)'),
        (66, '(6xy^2)^2÷(-[1/4]xy^2)'), (67, '(-2x^2y)^5÷(x^3y)^3'), (68, '(-[1/7]x^2y)^2÷[1/21]x^3y^3'),
        (69, '(-[2a^3/b])^2÷(-[a^6/5b^5])'), (70, '(2ab)^3÷(-[1/2]a^3b^2)^2'), (71, '21a^4÷a^2÷3a'), (72, '16a^3÷(-8a)÷a'),
        (73, '15x^5÷(-3x^2)÷(-2x^2)'), (74, '(-12x^3)÷[1/3]x÷9x^2'), (75, '30x^2÷(-6x^2)÷[5/4]x'), (76, '9ab^3÷(-ab^2)÷3b^4'),
        (77, '(-24a^5b^4)÷8ab^2÷ab'), (78, '4xy^4÷[1/5]xy^2÷(-[x/2y])'), (79, '(-xy^2)^3÷2x^3y^2÷4xy'),
        (80, '(5x^3y)^2÷[5/2]y^2÷(-[4/3]xy)^2')])
add(10, [(81, '2ab^3×9a^4÷6ab^2'), (82, 'ab^2×10a÷2b^2'), (83, '2x^2×7xy÷(-y)'), (84, '8x÷3xy×2y^2'), (85, '16xy÷4x^2×6x^2y'),
         (86, '2ab^3×7a^2÷[4/3]a^2b'), (87, '(3b^2)^3×4ab^2÷(-6a^4b)'), (88, '6a^3÷(-2b)^2×5ab^2'),
         (89, '(x^2y)^2×[8/7]x^2y^3÷[2/21]xy'), (90, '(-y)^3÷(-[10/3]x^2y)×(2xy^2)^2')])
add(10, [(91, '5a^3×□ = 30a^3b^3'), (92, '2xy×□ = 14x^3y^2'), (93, '□×2y^3 = 16x^2y^4'), (94, '□×(-3xy) = 24x^2y'),
         (95, '(3x^2y)^2×□ = [15/2]x'), (96, '9a^2b^3÷(□) = -ab'), (97, '12x^3y÷□ = 4x^3'), (98, '□÷3x^6y = 7y^2'),
         (99, '□÷9xy^2 = [4/3]x^2y^2'), (100, '□÷(-xy^2)^2 = 10x^2')], 'ebox')
add(11, [(1, '(3a+4b)+(2a+5b)'), (2, '(-a-5b)+(3a+2b)'), (3, '(4a+b)+(7a-3b)'), (4, '2(2x+3y)+(6x-y)'), (5, '(7x-2y)+3(3x+4y)'),
         (6, '[x-3y/3]+[5x-4y/2]'), (7, '[3x-y/2]+[3x-7y/4]'), (8, '(a-2b+3)+(2a+3b+1)'), (9, '(-a+4b+2)+2(3a-b+2)'),
         (10, '[4/3](6a-9b+3)+(-5a+10b-8)'), (11, '(4a+2b)-(5a+b)'), (12, '(a-8b)-(3a+2b)'), (13, '(2x+4y)-2(5x+3y)'),
         (14, '5(2x+y)-(9x-4y)'), (15, '4(x-2y)-3(4x+2y)'), (16, '[3a-b/2]-[a+11b/6]'), (17, '[2x-8y/5]-[3x+y/2]'),
         (18, '(8a+b+5)-(3a+6b-7)'), (19, '(10a+9b+15)-4(a+b+6)'), (20, '3(a+2b-4)-(7a+5b-3)')])
add(12, [(31, '(2a^2-3a)+(a^2+9a)'), (32, '(a^2+a)+(3a^2+2a-1)'), (33, '(2x^2+[1/3]x)+(4x^2-x)'), (34, '(x^2-x+1)+(2x^2+5x+3)'),
         (35, '(8x^2-7x+1)+(-5x^2+8x-3)'), (36, '([5/2]x^2+[1/2]x+1)+([3/2]x^2+x)'), (37, '(x^2+3x-4)+2(2x^2-5x-1)'),
         (38, '[1/2](12x^2+4x-6)+(3x^2-9x+4)'), (39, '3(2x^2-x-2)+(9x^2+2x+8)'), (40, '5(x^2-3x+2)+2(-6x^2+7x+3)'),
         (41, '(7a^2-6a)-(3a^2+9a)'), (42, '(4a^2+a+3)-(a^2+3a)'), (43, '(3a^2+a)-(5a^2+4a)'), (44, '(8x^2-[3/2]x)-(7x^2+[5/4]x)'),
         (45, '(6x^2-4x+2)-(10x^2+x-4)'), (46, '(4a^2+5a-1)-(-a^2+2a+6)'), (47, '([7/6]x^2-[3/2]x)-([2/3]x^2+[1/2]x-2)'),
         (48, '(10x^2+5x-7)-4(2x^2+3x-2)'), (49, '[2/3](9x^2+6x-3)-(2x^2+4x-3)'), (50, '5(2x^2-3x+2)-(3x^2+4x-3)')])
add(13, [(51, '4a-{6a+3(a+b)}'), (52, '8a+4{-2+5(-a+1)}'), (53, '6a^2+{3a-(a^2+4)+5a^2}'), (54, '3x^2+2{2x-(x^2+8x-4)}'),
         (55, 'x^2+⟦3x^2+1-{7x-(5x^2-x+2)}⟧')])
add(13, [(56, '3a+2b+□ = 9a-b'), (57, '□+12x-4 = -x+1'), (58, 'x-7y-(□) = -3x-5y'), (59, '5x^2-x+2+(□) = 2x^2+x-1'),
         (60, '□-(x^2+x+1) = 3x^2-x+1')], 'ebox')
add(14, [(1, '4a(2a+b)'), (2, '-a(8a+5)'), (3, '8x([5/2]x+y)'), (4, '3x([1/6]x-[4/9]y)'), (5, '-2b(3a+[3/8]b)'), (6, '[2/3]x(9x-6y)'),
         (7, '2x(x-3y+1)'), (8, '-3x(-2x+y+6)'), (9, '[1/5]a(10a-5b+15)'), (10, '-[7/2]y(-8x+2y+4)'), (11, '(6a+7)×b'),
         (12, '(3x+1)×2x'), (13, '(2a-b)×5a'), (14, '(-3x-4y)×(-3x)'), (15, '(7x+[2/5])×10y'), (16, '(2x-[5/6]y)×9x'),
         (17, '(4x-3y)×(-[1/12]x)'), (18, '(2a+5b-2)×3b'), (19, '(x-[2/7]y+[5/14])×14y'), (20, '(10x+y-15)×(-[3/5]x)')])
add(15, [(21, '[4ab+14b/2b]'), (22, '[3a^2-9a^2b/6a^2]'), (23, '[4a^2b-ab^2/ab]'), (24, '(12a^2+20a)÷4a'), (25, '(18ab-6b)÷6a'),
         (26, '(-4x+24xy)÷4x'), (27, '(4a^2+6a)÷(-2a)'), (28, '(9a^2b-6a^2b^2)÷(-6b^2)'), (29, '(-6x^4+9x^3y)÷3x^3'),
         (30, '(-15x^2y^2+25xy^3)÷5xy^2'), (31, '(3a-ab)÷[1/2]a'), (32, '(4a^3+a^2)÷[1/3]a^3'), (33, '([2/5]ab+b)÷[4/5]b'),
         (34, '(xy-12y^2)÷(-[1/3]y)'), (35, '(3x^2-9xy^2)÷(-[3/2]x^2)'), (36, '(-10x^2y-4xy^2)÷(-[2/3]xy)'),
         (37, '(-a^2b^2+3a^3b^3)÷[1/4]ab^2'), (38, '(3a^3+2a^2-a)÷[1/5]a'), (39, '([5/4]a^2b+5ab^2+[5/6]ab^3)÷5ab'),
         (40, '(12x^3y-18x^2y+6xy^2)÷(-6x^2y)')])
add(16, [(41, '(□)×2a = 6a^2+8a'), (42, '(□)×3ab = a^2b-9ab'), (43, '(□)×(-5x^2) = 10x^3-2x^2y'), (44, '5y×(□) = 10xy+15y^2'),
         (45, '9x^3×(□) = 3x^3y-9x^4y^2'), (46, '[1/2]xy×(□) = x^2y^2+3xy'), (47, '(□)×8a^2b^2 = 4a^3b^3+2a^3b^2-a^2b^2'),
         (48, '(□)×(-3b) = -6a^2b+3ab-3b'), (49, '3a^3×(□) = 9a^4b+3a^4-3a^3b^2'), (50, '[1/3]xy^2×(□) = -x^3y^2+2xy^3-4xy^2'),
         (51, '(□)÷(-a) = 7a^2+2a'), (52, '(□)÷3b = 3b^2-b'), (53, '(□)÷6a^2 = -6a-1'), (54, '(□)÷[1/2]xy = 2x+3y'),
         (55, '(□)÷[2/3]x = 6x+3y-9'), (56, '(□)÷(-[a/4]) = 4a^2-12a+8'),
         # 57~60: PDF 변환 과정에서 등호 오른쪽 둘째 항 이후가 빠져 있어, 첫 항과 맞는 식으로 채웠다
         (57, '(3ab+12b^2)÷(□) = -a-4b'), (58, '(15x^3-9x^2)÷(□) = 5x^2-3x'), (59, '(-6a^2b^3+12a^3b^2)÷(□) = 2ab^2-4a^2b'),
         (60, '(4a^2-6ab+6a)÷(□) = 2a-3b+3')], 'ebox')
add(17, [(61, '3x(x+2y)+2x(3x-4y)'), (62, '-5a(a-b)+4a(3a+2b)'), (63, '4x(x+7)-x(2x+5)'), (64, 'x(5x-2y)+3x(x+3)'),
         (65, '6x([3/2]y+1)-2y(x-[5/2])'), (66, '2x(2x-5y+3)-x(5x+4y)'), (67, '7a(a-b+2)-a(-a+2b)'), (68, '4x(2x-3)+5(x^2-2x+1)'),
         (69, 'x(-2x+3y-4)+2x(3x-2y+2)'), (70, '3x(x-5y+3)-x(4x+y+5)'), (71, '[6a^2+4ab/3a]+[10b^2-8ab/2b]'),
         (72, '[14x^2-7xy/7x]-[21xy-18y^2/3y]'), (73, '(12x-9x^2)÷3x+(12x^2+8x)÷(-2x)'), (74, '(8x^2+x)÷(-x)-(9x^2-3x)÷[1/3]x'),
         (75, '(3x^2-xy)÷[1/2]x-(35y^2-10xy)÷5y'), (76, '(6x^2-8x)÷(-2x)+3x(5x-6)'), (77, '-2a(7a+1)+(9a^2-15ab)÷3a'),
         (78, '[10ab-6a^2b/2b]-(6a-18)×[5/6]a'), (79, '(-2x+9)×xy+(16y^2-24xy^3)÷(-2y)^2'),
         (80, '(9a^4b^3+27a^5b^2)÷(-3ab)^2+[1/5]a(20ab-15a^2)')])
add(18, [(81, '2a+3b'), (82, '-a-4b'), (83, '(2a+3b)+(3a-6b)'), (84, '3(a-b)+[1/5](10a+5b)'), (85, '2(a+b)-5(-a+b)'),
         (86, '-[3/2]a(4a-2b)'), (87, '(a-2b)×(-2a)'), (88, '(14a^2-7ab)÷(-7a)'), (89, '([3/2]a^2b-6ab)÷[3/5]ab'), (90, '[a^2b-ab^2/ab]')], 'subs')
add(18, [(91, 'A+B'), (92, 'A-B'), (93, '2A+B'), (94, 'A-2B'), (95, '-A+3B'), (96, '2(A+B)+A'), (97, '4A-(3A-2B)'), (98, '5A-3(A+B)'),
         (99, '(3A+4B)+(-4A-3B)'), (100, '[1/2](4A+6B)-(A+3B)')], 'AB')

BASIC_PAGES = {1, 3, 6}  # 일반 몬스터용

# ---------------- 식 읽기 ----------------


def split_top(s, seps):
    """괄호 밖에서 seps 문자로 나눈다. (구분자, 조각) 목록"""
    out, cur, depth, op = [], '', 0, None
    for i, ch in enumerate(s):
        if ch in '([{⟦':
            depth += 1
        elif ch in ')]}⟧':
            depth -= 1
        if depth == 0 and ch in seps and cur.strip() != '' and not (ch == '-' and cur.rstrip()[-1:] in '×÷^='):
            out.append((op, cur))
            cur, op = '', ch
            continue
        cur += ch
    out.append((op, cur))
    return out


def conv_frac(s):
    """[분자/분모] → ((분자)/(분모)) (안쪽부터)"""
    while True:
        m = re.search(r'\[([^\[\]]*)\]', s)
        if not m:
            return s
        inner = m.group(1)
        num, den = inner.rsplit('/', 1)
        s = s[:m.start()] + f'(({expr_src(num)})/({expr_src(den)}))' + s[m.end():]


def expr_src(s):
    """한 덩어리(× ÷ 없는) 식을 sympy 가 읽을 문자열로"""
    s = s.replace('{', '(').replace('}', ')').replace('⟦', '(').replace('⟧', ')').replace('□', 'k')
    return s


def parse_factor(s, nb):
    s = s.strip()
    s = conv_frac(s)
    s = expr_src(s)
    if nb:
        s = re.sub(r'(?<![\^\d])(\d+)', lambda m: NB[m.group(1)] if m.group(1) in NB else m.group(1), s)
    return parse_expr(s.replace('^', '**'), local_dict=SYM, transformations=TR)


def parse_term(s, nb):
    """× ÷ 로 이어진 한 항: 왼쪽부터 차례로 곱하고 나눈다"""
    parts = split_top(s, '×÷')
    val = None
    for op, part in parts:
        f = parse_factor(part, nb)
        val = f if val is None else (val * f if op == '×' else val / f)
    return val


def parse(s, nb=False):
    """+ − 로 나눈 항들을 더한다 (×÷ 가 +− 보다 먼저)"""
    total = 0
    for op, part in split_top(s, '+-'):
        part = part.strip()
        if not part:
            continue
        v = parse_term(part, nb)
        total += -v if op == '-' else v
    return total


def is_nb(e):
    return not re.search(r'[a-zA-Z]', e)


# ---------------- 식 쓰기 ----------------

VAR_ORDER = 'pqrsabcxyzAB'


def sup(n):
    return '' if n == 1 else f'^{{{n}}}'


def mono_str(powers, nb):
    """{기호: 지수} → a^{2}b (숫자 밑은 2^{3}×3^{4})"""
    items = sorted(powers.items(), key=lambda kv: VAR_ORDER.index(str(kv[0])))
    if nb:
        return '×'.join(f'{NB_BACK[str(v)]}{sup(e)}' for v, e in items)
    return ''.join(f'{v}{sup(e)}' for v, e in items)


def coef_mono(c, body):
    """계수와 문자 부분 합치기. 분수 계수는 [p/q]"""
    c = sp.Rational(c)
    sign = '-' if c < 0 else ''
    c = abs(c)
    if body == '':
        cs = f'{c.p}' if c.q == 1 else f'[{c.p}/{c.q}]'
        return sign + cs
    if c == 1:
        return sign + body
    cs = f'{c.p}' if c.q == 1 else f'[{c.p}/{c.q}]'
    return sign + cs + body


def term_str(t, nb):
    c, rest = t.as_coeff_Mul()
    pw = rest.as_powers_dict() if rest != 1 else {}
    pos = {v: e for v, e in pw.items() if e > 0}
    neg = {v: -e for v, e in pw.items() if e < 0}
    c = sp.Rational(c)
    if not neg:
        if nb and pos and abs(c) != 1:
            return coef_mono(c, '') + '×' + mono_str(pos, nb)
        return coef_mono(c, mono_str(pos, nb))
    sign = '-' if c < 0 else ''
    c = abs(c)
    num_body = mono_str(pos, nb)
    num = (f'{c.p}' if c.p != 1 or not num_body else '') + ('×' if nb and c.p != 1 and num_body else '') + num_body
    den_body = mono_str(neg, nb)
    den = (f'{c.q}' if c.q != 1 else '') + ('×' if nb and c.q != 1 else '') + den_body
    return f'{sign}[{num or "1"}/{den}]'


def degree_key(t):
    _, rest = t.as_coeff_Mul()
    pw = rest.as_powers_dict() if rest != 1 else {}
    deg = sum(int(e) for e in pw.values())
    lex = tuple(-int(pw.get(SYM[v], 0)) if v in SYM else 0 for v in 'abcxyzAB')
    return (-deg, lex)


def fmt(e, nb=False):
    e = sp.expand(e)
    if e == 0:
        return '0'
    terms = sorted(sp.Add.make_args(e), key=degree_key)
    out = ''
    for i, t in enumerate(terms):
        s = term_str(t, nb)
        if i == 0:
            out = s
        elif s.startswith('-'):
            out += ' - ' + s[1:]
        else:
            out += ' + ' + s
    return out


# ---------------- 오답 만들기 ----------------


def has_den(e):
    return any(ex < 0 for t in sp.Add.make_args(sp.expand(e)) for ex in t.as_powers_dict().values() if not t.is_number)


def bump(c, d):
    """계수 실수: 정수는 ±1, 분수는 분자만 ±1"""
    c = sp.Rational(c)
    return c + d if c.q == 1 else sp.Rational(c.p + d, c.q)


def variants(ans, nb):
    """흔한 실수로 만든 오답 후보 (식)"""
    e = sp.expand(ans)
    syms = sorted(e.free_symbols, key=lambda s: VAR_ORDER.index(str(s)))
    terms = list(sp.Add.make_args(e))
    out = [-e]
    if len(terms) == 1:
        for v in syms:  # 지수 ±1
            out += [e * v, e / v]
        c, _ = e.as_coeff_Mul()
        if c not in (1, -1, 0):
            out += [e / c * bump(c, 1), e / c * bump(c, -1), e * 2]
        elif e.is_number:
            out += [e + 1, e - 1, 2]
    else:
        for t in terms:
            out.append(e - 2 * t)  # 한 항의 부호 실수
            c, rest = t.as_coeff_Mul()
            out += [e - t + rest * bump(c, 1), e - t + rest * bump(c, -1)]  # 한 항의 계수 실수
            for v in t.free_symbols:  # 한 항의 지수 실수 (예: a + a = a^2)
                out.append(e - t + t * v)
    allow_den = has_den(e)
    seen, res = set(), []
    a = fmt(e, nb)
    for o in out:
        o = sp.expand(o)
        if (o == 0 and e != 0) or (not allow_den and has_den(o)):
            continue
        s = fmt(o, nb)
        if s != a and s not in seen:
            seen.add(s)
            res.append(s)
    return res


def pick3(cands, rnd):
    rnd.shuffle(cands)
    return cands[:3]


# ---------------- 문제 만들기 ----------------

RULE = {
    'exp': '지수법칙: 곱하면 지수끼리 더하고, 거듭제곱의 거듭제곱은 지수끼리 곱하고, 나누면 지수끼리 빼요.',
    'mono': '계수는 계수끼리, 문자는 문자끼리 계산해요. 나눗셈은 나누는 식의 역수를 곱해요.',
    'add': '괄호를 풀고 동류항끼리 모아요. 빼는 식의 괄호 앞 − 는 모든 항의 부호를 바꿔요.',
    'mul': '분배법칙으로 괄호를 풀어요. 다항식 ÷ 단항식은 각 항을 나눠요.',
    'subs': '먼저 식을 간단히 한 뒤 a = 2, b = −1 을 넣어요.',
    'AB': 'A, B 자리에 괄호를 씌워 x + y, 2x − y 를 넣고 동류항끼리 모아요.',
}


def section(page):
    if page <= 5:
        return 'exp'
    if page <= 10:
        return 'mono'
    if page <= 13:
        return 'add'
    if page <= 17:
        return 'mul'
    return 'subs'


def disp(e):
    """원자료 표기 → 화면 표기 (^n → ^{n}, ⟦⟧ → [ ])"""
    s = re.sub(r'\^(\d+|□)', lambda m: '^{' + m.group(1) + '}', e)
    s = s.replace('⟦', '［').replace('⟧', '］')
    s = s.replace('+', ' + ').replace('=', ' = ')
    s = re.sub(r'(?<=[\w)\]}］□])-', ' - ', s)
    return re.sub(r'\s+', ' ', s).strip()


def build():
    rnd = random.Random(20261207)
    out = []
    for page, no, kind, data in P:
        tier = 'basic' if page in BASIC_PAGES else 'adv'
        sec = section(page)
        if kind == 'simp':
            nb = is_nb(data)
            ans = parse(data, nb)
            a = fmt(ans, nb)
            wrong = variants(ans, nb)
            if ans.is_number:  # 답이 1 같은 상수일 때: 문제의 문자로 오답을 만든다
                for v in dict.fromkeys(re.findall(r'[a-z]', data)):
                    wrong += [fmt(SYM[v]), fmt(SYM[v] ** 2), '0']
            q = ('다음 식을 간단히 하면?' if page <= 5 else '다음 식을 계산하면?') + '\n' + disp(data)
        elif kind == 'nbox':
            lhs, rhs = data.split('=')
            nb = is_nb(data.replace('□', ''))
            # 지수 자리의 □: 1~20 중 등식을 만족하는 수를 찾는다
            sols = [n for n in range(1, 21) if sp.simplify(parse(lhs.replace('□', str(n)), nb) - parse(rhs, nb)) == 0]
            assert len(sols) == 1, (page, no, sols)
            a = str(sols[0])
            wrong = [str(sols[0] + d) for d in (1, -1, 2, sols[0]) if sols[0] + d > 0]
            q = '다음 □ 안에 알맞은 수는?\n' + disp(data)
            sec = 'exp'
        elif kind == 'tuple':
            text, nums = data
            check_tuple(text, nums)
            a = ', '.join(map(str, nums))
            wrong = []
            for _ in range(20):
                alt = nums[:]
                i = rnd.randrange(len(alt))
                alt[i] = max(1, alt[i] + rnd.choice([-1, 1, 2]))
                s = ', '.join(map(str, alt))
                if s != a and s not in wrong:
                    wrong.append(s)
            base = '2^{2} = A' if no <= 85 else '3^{3} = A'
            q = f'{base}라 할 때, □ 안에 알맞은 수를 차례로 쓰면?\n' + disp(text)
            sec = 'exp'
        elif kind == 'ebox':
            lhs, rhs = data.split('=')
            sol = sp.solve(sp.Eq(parse(lhs), parse(rhs)), K)
            assert len(sol) == 1, (page, no, sol)
            ans = sp.cancel(sol[0])
            a = fmt(ans)
            wrong = variants(ans, False)
            q = '다음 □ 안에 알맞은 식은?\n' + disp(data)
        elif kind == 'subs':
            val = parse(data).subs({SYM['a']: 2, SYM['b']: -1})
            a = fmt(val)
            v = sp.Rational(val)
            wrong = [fmt(v + 1), fmt(v - 1), fmt(-v), fmt(v + 2), fmt(v * 2)]
            q = 'a = 2, b = -1일 때, 다음 식의 값은?\n' + disp(data)
            sec = 'subs'
        elif kind == 'AB':
            x, y = SYM['x'], SYM['y']
            ans = sp.expand(parse(data).subs({SYM['A']: x + y, SYM['B']: 2 * x - y}))
            a = fmt(ans)
            wrong = variants(ans, False)
            q = 'A = x + y, B = 2x - y일 때, 다음 식을 x, y로 나타내면?\n' + disp(data)
            sec = 'AB'
        wrong = [w for w in dict.fromkeys(wrong) if w != a]
        assert len(wrong) >= 3, (page, no, a, wrong)
        out.append({'id': f'{page}-{no}', 'tier': tier, 'q': q, 'a': a, 'w': pick3(wrong, rnd), 'e': f'{RULE[sec]} 정답: {a}'})
    return out


def check_tuple(text, nums):
    """□ 를 차례로 채웠을 때 모든 변이 같은지 확인 (A = 2^2 또는 3^3)"""
    filled = text
    for n in nums:
        filled = filled.replace('□', str(n), 1)
    sides = [s.strip() for s in filled.split('=')]
    A = 4 if text.startswith(('4^', '8^', '16^', '64', '256')) else 27
    vals = []
    for s in sides:
        s = re.sub(r'(\d+)A', r'\1*A', s).replace('×', '*').replace('^', '**')
        vals.append(sp.sympify(s, locals={'A': sp.Integer(A)}))
    assert len(set(vals)) == 1, (text, nums, vals)


if __name__ == '__main__':
    bank = build()
    root = Path(__file__).resolve().parent.parent
    ts = (
        '// 자동 생성 파일: scripts/build_linear_bank.py 로 다시 만들 수 있다. 직접 고치지 말 것.\n'
        '// 동아출판 중학 수학2 연산학습지 2단원 (지수법칙 · 단항식의 곱셈과 나눗셈 · 다항식의 계산)\n'
        '// tier: basic = 학습지 1·3·6쪽 (일반 몬스터), adv = 나머지 쪽 (희귀·전설 몬스터)\n\n'
        'export interface BankItem {\n  id: string;\n  tier: \'basic\' | \'adv\';\n  q: string;\n  a: string;\n  w: string[];\n  e: string;\n}\n\n'
        f'export const LINEAR_BANK: BankItem[] = {json.dumps(bank, ensure_ascii=False, indent=0)};\n'
    )
    (root / 'src/data/linearBank.ts').write_text(ts, encoding='utf-8')
    print(len(bank), 'problems,', sum(b['tier'] == 'basic' for b in bank), 'basic')
