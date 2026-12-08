"""8단원 학습지 쪽 그림(200dpi)에서 그림·표를 잘라 public/figs/prob/ 에 webp 로 저장한다.
사용: python3 scripts/export_prob_figs.py <쪽 그림 폴더(t-01.png …)>
상자 좌표는 화면 표시 크기(1415px 폭) 기준이라 원본(1653px)으로 바꿔 자른다."""
import os, sys
import numpy as np
from PIL import Image

pages = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'figs', 'prob')
os.makedirs(out, exist_ok=True)
K = 1653 / 1415
BOX = {
    'c41': (3, (212, 230, 562, 308)),
    'c73': (4, (790, 295, 972, 408)), 'c74': (4, (1075, 295, 1258, 478)), 'c75': (4, (790, 605, 972, 788)),
    'c76': (4, (1075, 605, 1222, 788)), 'c77': (4, (790, 1295, 972, 1478)), 'c78': (4, (1075, 1295, 1258, 1445)),
    'c79': (4, (790, 1605, 972, 1792)), 'c80': (4, (1075, 1608, 1258, 1792)),
    'p55': (8, (740, 500, 1318, 598)), 'p56': (8, (740, 855, 1318, 950)), 'p57': (8, (1038, 1038, 1318, 1252)),
    'p75': (9, (1052, 805, 1318, 968)),
}
for name, (p, b) in BOX.items():
    im = Image.open(f'{pages}/t-{p:02d}.png').convert('RGB').crop(tuple(int(v * K) for v in b))
    a = np.asarray(im).copy()
    a[(a > 240).all(axis=2)] = 255
    Image.fromarray(a).save(os.path.join(out, name + '.webp'), 'WEBP', quality=75, method=6)
print(len(BOX), 'figs')
