#!/usr/bin/env python3
"""운영 시트 내보내기(텍스트, '## Sheet name: …' + CSV) → 미리보기용 시트 예시(JSON)
   python3 tools/make_sheet_sample.py <내보낸 파일> [tools/sprout_sheet_sample.json]
   운영센터가 쓰는 시트(호서대학교_운영 · 강원 · 경상 · 호남/제주)만, 개인 연락처 칸(연락처 · 전화번호 · 이메일 · 주소 · 담당 교사)은 지움.
   실제 서버(Apps Script)도 같은 규칙으로 칸을 지우고 보냄(tools/apps_script_sprout.gs)."""
import csv, io, re, sys, json
src = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else 'tools/sprout_sheet_sample.json'
t = open(src, encoding='utf-8').read()
parts = re.split(r'^## Sheet name: (.*)$', t, flags=re.M)
S = {parts[i].strip(): list(csv.reader(io.StringIO(parts[i + 1].strip('\n')))) for i in range(1, len(parts), 2)}
WANT = ['호서대학교_운영', '강원', '경상', '호남/제주']
DROP = re.compile(r'연락처|전화번호|이메일|주소|담당\s*교사|담당교사|^이름$')
res = {}
for nm in WANT:
    R = S[nm]
    hi = next(i for i, r in enumerate(R[:8]) if any('분반' in x for x in r) and any('학교' in x for x in r))
    keep = [j for j, h in enumerate(R[hi]) if not DROP.search(h.replace('\n', ' ').strip())]
    rows = [[r[j] if j < len(r) else '' for j in keep] for r in R[hi:]]
    rows = [rows[0]] + [r for r in rows[1:] if any(x.strip() for x in r)]
    res[nm] = rows
    print(nm, len(rows) - 1, '줄', len(keep), '칸')
json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('→', out)
