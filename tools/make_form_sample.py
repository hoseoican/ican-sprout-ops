#!/usr/bin/env python3
"""사전 정보 신청(구글폼 응답) 내보내기(CSV) → 미리보기용 예시(JSON, 연락처 · 이메일 칸 뺌)
   python3 tools/make_form_sample.py <응답 CSV> [tools/sprout_form_sample.json]
   서버(apps_script_sprout.gs ?action=spForm)도 같은 규칙으로 연락처 · 이메일 칸을 빼고 보냄"""
import csv, re, sys, json
src = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else 'tools/sprout_form_sample.json'
R = list(csv.reader(open(src, encoding='utf-8')))
DROP = re.compile(r'연락처|이메일|메일주소|전화')
keep = [j for j, h in enumerate(R[0]) if not DROP.search(h)]
rows = [[r[j] if j < len(r) else '' for j in keep] for r in R]
rows = [rows[0]] + [r for r in rows[1:] if any(x.strip() for x in r)]
json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(rows) - 1, '줄', len(keep), '칸 →', out)
