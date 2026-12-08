"""5단원_2 학습지 쪽 그림(200dpi)에서 잘라 둔 문제 그림을 public/figs/tri/ 에 webp 로 옮긴다.
사용: python3 scripts/export_tri_figs.py <잘라 둔 폴더> <쪽 그림 폴더>"""
import glob, os, sys
import numpy as np
from PIL import Image

src, pages = sys.argv[1], sys.argv[2]
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'figs', 'tri')
os.makedirs(out, exist_ok=True)
# 쪽 → 그림이 있는 문제 번호 (위→아래, 왼쪽 단 → 오른쪽 단 순서)
NUMS = {
    1: range(1, 11), 2: range(11, 21), 3: range(21, 31), 4: range(31, 41), 5: range(41, 51), 6: range(51, 61),
    7: range(8, 12), 8: ['bogi_raw', 12, 13, 14, 15, 16, 17, 18, 19, 20], 9: range(21, 33), 10: range(33, 41),
    11: range(109, 115), 12: range(115, 125), 13: range(125, 131), 14: range(139, 151), 15: range(151, 161),
}
SEC = {1: 'a', 2: 'a', 3: 'a', 4: 'a', 5: 'a', 6: 'a', 7: 'b', 8: 'b', 9: 'b', 10: 'b', 11: 'c', 12: 'c', 13: 'c', 14: 'c', 15: 'c'}


def clean(im):
    a = np.asarray(im.convert('RGB')).copy()
    a[(a > 232).all(axis=2)] = 255
    return Image.fromarray(a)


def save(im, name):
    clean(im).save(os.path.join(out, name + '.webp'), 'WEBP', quality=72, method=6)


for p, nums in NUMS.items():
    fs = sorted(glob.glob(f'{src}/p{p:02d}_*.png'))
    figs = [f for f in fs if (lambda s: s[0] / s[1] <= 3.5)(Image.open(f).size)]
    nums = list(nums)
    assert len(figs) == len(nums), (p, len(figs), len(nums))
    for f, n in zip(figs, nums):
        if n == 'bogi_raw':
            continue
        nn = n if isinstance(n, int) and n < 100 else n - 100
        save(Image.open(f), f'{SEC[p]}{nn:02d}')

# 여러 문제가 함께 쓰는 그림
def page(p):
    return Image.open(f'{pages}/t-{p:02d}.png')

save(page(7).crop((300, 455, 615, 645)), 'b-ox')          # 5.2 [01~07] 두 직각삼각형
save(page(11).crop((360, 395, 595, 610)), 'c-ox-o')       # 5.3 [01~08] 외심
save(page(13).crop((1085, 240, 1315, 450)), 'c-ox-i')     # 5.4 [31~38] 내심
# 5.2 [12~15]: <보기> 위에 주어진 삼각형을 붙인 그림
bogi = page(8).crop((117, 245, 790, 668))
for n in (12, 13, 14, 15):
    q = Image.open(os.path.join(out, f'b{n:02d}.webp')).convert('RGB')
    W = bogi.width
    canvas = Image.new('RGB', (W, q.height + 70 + bogi.height + 20), 'white')
    from PIL import ImageDraw, ImageFont
    d = ImageDraw.Draw(canvas)
    font = ImageFont.truetype(glob.glob('/usr/share/fonts/**/NotoSansCJK-Bold.ttc', recursive=True)[0], 30)
    d.text((10, 10), '주어진 직각삼각형', fill=(225, 29, 72), font=font)
    canvas.paste(q, ((W - q.width) // 2, 55))
    canvas.paste(bogi, (0, q.height + 75))
    save(canvas, f'b{n:02d}')
print(len(os.listdir(out)), 'files', sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024, 'KB')
