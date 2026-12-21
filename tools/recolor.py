"""사업 색 바꾸기: 화면의 기본 청록색 계열(색상 162~200도)을 사업 색 계열로 옮긴다.
밝기·채도는 그대로 두고 색상만 사업 색으로 맞춘다. 분야 색(FIELD_*)과 초록(좋음) 색은 건드리지 않는다.
쓰는 법: python3 tools/recolor.py index.html "#1f6fb2" [중간 톤 밝기 배율]   (방학집중형 = 운영 관리의 사업 색)
초록처럼 밝아 보이는 색은 배율(예: 0.8)을 주면 중간 톤(밝기 0.25~0.6)만 어둡게 해 흰 글씨 명도 대비 4.5:1을 맞춘다.
"""
import colorsys, re, sys

path, target = sys.argv[1], sys.argv[2]
DARK = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
tr, tg, tb = (int(target[i:i + 2], 16) / 255 for i in (1, 3, 5))
TH = colorsys.rgb_to_hls(tr, tg, tb)[0]
s = open(path, encoding='utf-8').read()
keep = set(h.lower() for h in re.findall(r'#[0-9a-fA-F]{6}', ''.join(re.findall(r'const FIELD_[A-Z]+=\{[^}]*\}', s))))

def shift(r, g, b):
    h, l, sat = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if not (162 <= h * 360 <= 200 and sat > 0.2):
        return None
    if 0.25 <= l <= 0.6: l *= DARK
    return tuple(round(x * 255) for x in colorsys.hls_to_rgb(TH, l, sat))

def hx(m):
    v = m.group(0)
    if v.lower() in keep:
        return v
    n = shift(*(int(v[i:i + 2], 16) for i in (1, 3, 5)))
    return v if n is None else '#%02X%02X%02X' % n

def rgba(m):
    n = shift(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    return m.group(0) if n is None else 'rgba(%d,%d,%d' % n

s2 = re.sub(r'#[0-9a-fA-F]{6}\b', hx, s)
s2 = re.sub(r'rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)', rgba, s2)
open(path, 'w', encoding='utf-8').write(s2)
print('바꾼 곳', sum(1 for a, b in zip(re.findall(r'#[0-9a-fA-F]{6}\b|rgba\(\d+,\d+,\d+', s), re.findall(r'#[0-9a-fA-F]{6}\b|rgba\(\d+,\d+,\d+', s2)) if a != b))
