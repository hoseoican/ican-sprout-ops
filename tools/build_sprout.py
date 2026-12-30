"""디지털새싹 운영센터 다시 만들기: 소외지역형(ican-ops) index.html → 디지털새싹용.
쓰는 법(이 저장소 폴더에서): python3 tools/build_sprout.py ../ican-ops/index.html
new_biz.py 로 기본 변환을 한 뒤, 「초등학교 방과후 프로그램 공급사업」 문구를 디지털새싹 이름 · 결과보고 문구로 바꾼다."""
import json, subprocess, sys, os
src = sys.argv[1]
here = os.path.dirname(__file__)
subprocess.run([sys.executable, os.path.join(here, 'new_biz.py'), src, 'index.html', 'sprout', '디지털새싹', 'isprout', '#2E9E62',
                'ican-sprout-ops', os.path.join(here, 'catalog_sprout.json'), '0.78'], check=True)
s = open('index.html', encoding='utf-8').read()
R = [('<h2 class="lg-title">2027년 초등학교<br>방과후 프로그램 공급사업 <span>디지털새싹</span></h2>', '<h2 class="lg-title lg-solo"><small>2027년</small><img class="lg-logo" src="icons/sprout-logo.png" alt="디지털새싹" width="503" height="156"></h2>'),
     ('2027 초등학교 방과후 프로그램 공급사업(디지털새싹)', '2027 디지털새싹 사업'),
     ('2027년 초등학교 방과후 프로그램 공급사업(디지털새싹)', '2027년 디지털새싹 사업'),
     ('<small>초등방과후 운영센터</small>', '<small>SW·AI 교육 운영센터</small>'),
     ('2027년 초등학교 방과후 프로그램 공급 사업 강사 현황', '2027년 디지털새싹 사업 강사 현황'),
     ("['방학 기간 초등학생에게 검증된 양질의 집중형 방과후 프로그램 공급으로 돌봄·교육 공백 완화','AI·SW 융합 프로그램 운영을 통한 학생 맞춤형 미래역량 강화','대학-학교-지역 협력 기반의 지속가능한 방과후 공급 체계 구축']",
      "['초·중·고 학생에게 SW·AI 체험 교육 기회를 제공해 디지털 기초 역량 강화','학교 · 지역 여건에 맞춘 찾아가는 SW·AI 교육으로 디지털 교육 격차 완화','대학 전문 강사 · 교구 지원을 통한 지속가능한 SW·AI 교육 운영 체계 구축']"),
     ("['방학 중 초등학생의 방과후 프로그램 참여 기회 확대 및 돌봄 공백 완화','분야별 전문 강사 공급을 통한 프로그램 품질 향상과 학부모 만족도 제고','대학 전문성을 활용한 방학 집중 운영 모델 확산']",
      "['학생의 SW·AI 이해와 디지털 문제해결 역량 향상','교원 · 학교의 SW·AI 교육 운영 부담 완화 및 만족도 제고','대학 전문성을 활용한 지역 SW·AI 교육 거점 역할 확대']")]
T = os.path.join(here, 'sprout_login.')
R.append(('<title>운영센터 · I CAN 해요 · 디지털새싹</title>', '<title>운영센터 · I CAN 해요 · 디지털새싹</title>\n<meta name="claude:search" content="디지털새싹 사업 운영진이 쓰는 운영센터 화면입니다. 운영 학급 · 프로그램 · 강사 · 예산 · 결과보고를 한곳에서 관리합니다. 초록 사업 색의 옆 메뉴와 카드형 현황 요약, 지역 지도로 구성된 관리자 대시보드입니다.">', 1))
A = os.path.join(here, 'sprout_app.')
R.append(('</style>', open(T + 'css', encoding='utf-8').read() + open(A + 'css', encoding='utf-8').read() + open(os.path.join(here, 'sprout_anchor.css'), encoding='utf-8').read() + open(os.path.join(here, 'sprout_kn.css'), encoding='utf-8').read() + '</style>', 1))   # 앵커 톤(소외지역형 ican-ops 1562401과 같은 묶음)은 맨 뒤

for a, b, *n in R:
    assert a in s, a[:60]
    s = s.replace(a, b, *n)
# 로그인 칸을 디지털새싹 로그인 카드로 (id는 그대로 둬서 로그인 코드가 그대로 동작)
a = s.find('<form class="lg-card" id="lgForm"'); b = s.find('</form>', a) + len('</form>')
assert a > 0
s = s[:a] + open(T + 'html', encoding='utf-8').read().strip() + s[b:]
# 디지털새싹 화면(수업 목록 · 교구 관리 · 실적 · 현황 요약)과 메뉴: 로그인 이어 하기(let who) 바로 앞에 넣음(원래 현황 요약보다 뒤라 덮어쓰고, 첫 화면 그리기보다 앞)
e = s.find("let who=null; try{ who=sessionStorage.getItem("); assert e > 0 and s.count("let who=null; try{ who=sessionStorage.getItem(") == 1
J = open(A + 'js', encoding='utf-8').read().replace('/*@@GEO@@*/null', open(os.path.join(here, 'sprout_geo.json'), encoding='utf-8').read().strip())   # 지도 자료(tools/sprout_geo.json)
if not os.environ.get('SPROUT_PUBLIC'): J = J.replace('/*@@SHEET@@*/null', open(os.path.join(here, 'sprout_sheet_sample.json'), encoding='utf-8').read().strip())   # 미리보기용 운영 시트 예시(연락처 칸 없음, tools/make_sheet_sample.py)
if not os.environ.get('SPROUT_PUBLIC'): J = J.replace('/*@@FORM@@*/null', open(os.path.join(here, 'sprout_form_sample.json'), encoding='utf-8').read().strip())   # 미리보기용 사전 정보 신청 예시(연락처 칸 없음, tools/make_form_sample.py)
if not os.environ.get('SPROUT_PUBLIC'): J = J.replace('/*@@BUD@@*/null', open(os.path.join(here, 'sprout_budget_sample.json'), encoding='utf-8').read().strip())   # 미리보기용 예산 시트(호서대) 예시
if not os.environ.get('SPROUT_PUBLIC'): J = J.replace('/*@@BUDK@@*/null', open(os.path.join(here, 'sprout_budget_k_sample.json'), encoding='utf-8').read().strip())   # 미리보기용 예산 시트(강원대) 예시
s = s[:e] + J + '\n' + s[e:]
k = s.rfind('</body>'); s = s[:k] + '<script>\n' + open(T + 'js', encoding='utf-8').read() + '</script>\n' + s[k:]
# 매니저 이름 · 얼굴: 캔이(깡통) → 새싹 매니저(새싹 캐릭터, tools/sprout_mascot.svg) (사용자 요청 12-20)
m = s.find('const MG_AV=`'); m2 = s.find('`;', m + 13); assert m > 0 and m2 > m
s = s[:m] + 'const MG_AV=`' + open(os.path.join(here, 'sprout_mascot.svg'), encoding='utf-8').read().strip() + s[m2:]
for x, y in [('캔이 매니저', '새싹 매니저'), ('매니저 캔이', '새싹 매니저')]: s = s.replace(x, y)
s = s.replace('<div class="map-tip ctip" id="chartTip" role="tooltip"></div>', '<div class="map-tip ctip" id="chartTip" role="tooltip" aria-label="차트 값"></div>')   # 접근성: 빈 툴팁 이름
# 원본(소외지역형)에서 온 줄을 디지털새싹에서 따로 고친 것: 흰 바탕, 결과보고 주강사 · 보조강사 두 칸, 포춘쿠키 하루 한 번, 흰 단추의 엑셀 아이콘 (tools/sprout_fix.json = [고치기 전, 고친 뒤])
for a, b in json.load(open(os.path.join(here, 'sprout_fix.json'), encoding='utf-8')):
    assert s.count(a) == 1, '원본이 바뀌어 sprout_fix.json 을 다시 맞춰야 함: ' + a[:80]
    s = s.replace(a, b)
open('index.html', 'w', encoding='utf-8').write(s)
print('디지털새싹 이름 · 문구 바꿈')
