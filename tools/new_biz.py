"""새 사업 운영센터 만들기: 소외지역형 운영센터(ican-ops)의 index.html 을 받아 다른 사업용으로 바꾼다.
쓰는 법:
  python3 tools/new_biz.py <ican-ops의 index.html> <만들 index.html> <key> <짧은 이름> <저장 이름 앞글자> <사업 색> <저장소 이름> [프로그램 목록 json] [중간 톤 밝기 배율]
  예) python3 tools/new_biz.py ../ican-ops/index.html index.html vac 방학집중형 ivac "#1f6fb2" ican-vac-ops tools/catalog_vac.json
  프로그램 목록 json: 계획서에서 뽑은 프로그램(개요 · 공급비용). 주면 소외지역형 42종 대신 넣고, cap1(1번 시기) · cap2(2번 시기) 학급이 있는 프로그램을 그 시기 목록에 미리 넣음
바꾸는 것
  - 사업명(로그인 제목 · 상단 · 지출결의서 · 엑셀 · 결과보고) → 「2027년 초등학교 방과후 프로그램 공급사업(짧은 이름)」
  - 브라우저 저장 이름 'ican-…' → '<앞글자>-…' (같은 주소의 다른 사업과 섞이지 않게)
  - 결과보고 목적 · 효과 기본 문구, 예산 강사여비 설명(소외지역 문구 뺌)
  - 화면 색: tools/recolor.py 로 사업 색
사업 key · 이름 · 시기는 config.js 의 ICAN_BIZ 로 정한다(화면 코드는 그 값을 읽음).
"""
import os, re, subprocess, sys

src, dst, key, short, pre, color, repo = sys.argv[1:8]
catalog = sys.argv[8] if len(sys.argv) > 8 else ''
dark = sys.argv[9] if len(sys.argv) > 9 else '1'
s = open(src, encoding='utf-8').read()

def rep(a, b, need=True):
    global s
    if need: assert a in s, a[:80]
    s = s.replace(a, b)

s = s.replace("'ican-", "'" + pre + "-")
rep('<title>운영센터 · I CAN 해요</title>', f'<title>운영센터 · I CAN 해요 · {short}</title>')
rep('방과후 프로그램 공급사업 <span>소외지역형</span></h2>', f'방과후 프로그램 공급사업 <span>{short}</span></h2>')
rep('공급사업(소외지역형)', f'공급사업({short})')
rep('hoseoican.github.io/ican-ops', f'hoseoican.github.io/{repo}')
rep("wb.creator='I CAN 해요 운영센터'", f"wb.creator='I CAN 해요 운영센터({short})'")
rep('I CAN 해요 소외지역형 운영', f'I CAN 해요 {short} 운영')
rep('<span id="bzSide">소외지역형<small>', f'<span id="bzSide">{short}<small>')
rep('id="bzKick">소외지역형 운영센터</p>', f'id="bzKick">{short} 운영센터</p>')
rep('소외지역 원거리·섬 출강', '원거리 출강')
# 소외지역형에만 맞는 결과보고 문구 · 성과 목표
i = s.find("purpose:['소외지역 초등학생에게"); j = s.find("effect:[", i); k = s.find("]", j)
assert i > 0 and j > 0
pur, eff = s[i:j], s[j:k + 1]
s = s[:i] + ("purpose:RURAL?" + pur[len('purpose:'):].rstrip().rstrip(',') +
             ":['방학 기간 초등학생에게 검증된 양질의 집중형 방과후 프로그램 공급으로 돌봄·교육 공백 완화','AI·SW 융합 프로그램 운영을 통한 학생 맞춤형 미래역량 강화','대학-학교-지역 협력 기반의 지속가능한 방과후 공급 체계 구축'],\n "
             + "effect:RURAL?" + eff[len('effect:'):] +
             ":['방학 중 초등학생의 방과후 프로그램 참여 기회 확대 및 돌봄 공백 완화','분야별 전문 강사 공급을 통한 프로그램 품질 향상과 학부모 만족도 제고','대학 전문성을 활용한 방학 집중 운영 모델 확산']") + s[k + 1:]
rep("cum:cum.filter(r=>r.opt==='선택형').length}\n ].", "cum:cum.filter(r=>r.opt==='선택형').length}\n ].filter(x=>RURAL||x.k!=='rural').")
rep("['rural','소외지역 학급 비율','%'],['opt'", "...(RURAL?[['rural','소외지역 학급 비율','%']]:[]),['opt'")
if catalog:
    import json
    C = json.load(open(catalog, encoding='utf-8'))
    i = s.find('const CATALOG=['); j = s.find('];', i); assert i > 0 and j > 0
    s = s[:i] + 'const CATALOG=' + json.dumps(C, ensure_ascii=False, separators=(',', ':')) + s[j + 1:]
    m = re.search(r"DB\.terms=DB\.terms\|\|\{'2027-1':\[[^\]]*\],'2027-2':\[[^\]]*\]\};", s); assert m
    t1 = [p['no'] for p in C if p.get('cap1')]; t2 = [p['no'] for p in C if p.get('cap2')]
    s = s[:m.start()] + "DB.terms=DB.terms||{'2027-1':%s,'2027-2':%s};" % (json.dumps(t1), json.dumps(t2)) + s[m.end():]
    s = s.replace('/* ───────── 프로그램 (42종 · 연도·학기별) ───────── */', '/* ───────── 프로그램 (%d종 · 계획서 · 연도·시기별) ───────── */' % len(C))
open(dst, 'w', encoding='utf-8').write(s)
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'recolor.py'), dst, color, dark], check=True)
print('만듦:', dst)
