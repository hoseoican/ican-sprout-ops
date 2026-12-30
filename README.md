# 디지털새싹 운영센터 (ican-sprout-ops)

호서대학교 AI·SW교육센터 디지털새싹 사업의 운영센터입니다. 소외지역형 운영센터(ican-ops)를 바탕으로 디지털새싹에 맞게 고쳤습니다.

## 만드는 법
`python3 tools/build_sprout.py ../ican-ops/index.html` (ican-ops 저장소를 옆에 두고 실행)
- 공개용(이 저장소에 올리는 판): `SPROUT_PUBLIC=1` 을 붙여 실행 → 미리보기용 시트 예시를 넣지 않음
- 바탕이 되는 ican-ops 판: 커밋 c995c7a. 원본에서 온 줄을 디지털새싹에서 따로 고친 것은 `tools/sprout_fix.json` 에 [고치기 전, 고친 뒤]로 모아 두고 만들 때 자동으로 반영함

## 운영 시트 연결
1. 운영 시트(호서대학교X강원대학교 디지털새싹 운영)에서 확장 프로그램 > Apps Script 를 열고 `tools/apps_script_sprout.gs` 를 붙여 넣음
2. 배포 > 새 배포 > 웹 앱(실행: 나, 액세스: 모든 사용자) → 나온 주소(…/exec)
3. `config.js` 의 `ICAN_SHEET_API` 에 그 주소를 넣음(운영센터 서버 ICAN_API 와는 따로) → 운영현황 「업데이트하기」가 실제 시트를 읽음

시트에서 연락처 · 전화번호 · 이메일 · 주소 · 담당 교사 칸은 보내지 않습니다.
