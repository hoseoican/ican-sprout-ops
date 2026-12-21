/* 운영센터 설정 (디지털새싹)
   ICAN_BIZ    : 사업 정보. key = 운영 관리(hoseo_ops)의 사업 구분(sprout 디지털새싹), short = 화면에 크게 쓰는 이름,
                 season = 운영 관리에서 읽을 시기 이름(비우면 가장 최근 시기), terms = 프로그램 운영 시기 이름
   ICAN_API    : 이 사업 구글 시트의 Apps Script 웹 앱 주소(…/exec). 비어 있으면 '미리보기'(예시 자료, 이 컴퓨터에만 저장)로 동작합니다.
   ICAN_HUB_API: 사업 현황 센터 웹 앱 주소(예산 화면 「현황 센터로 보내기」가 여기로 보냄)
   ICAN_SHEET_API: 운영 시트(호서대학교X강원대학교 디지털새싹 운영)의 Apps Script 웹 앱 주소(…/exec, tools/apps_script_sprout.gs). 운영현황 「업데이트하기」가 여기서 읽음
   ICAN_DOC_SITE: 왼쪽 아래 「강사 서류 센터」 단추 주소(디지털새싹 강사 지원센터, 깃허브에 올리면 그 주소로 바꿈. 비우면 미리보기 주소)
   ICAN_CENTER : 왼쪽 아래 「운영 관리」 단추 주소(강사 배치 · 서류 · 학교)
   사업 색은 tools/recolor.py 로 바꿉니다(디지털새싹 #2E9E62 = 사업 현황 센터의 사업 색). */
window.ICAN_BIZ = { key:'sprout', name:'디지털새싹', short:'디지털새싹', season:'' };
window.ICAN_API = '';
window.ICAN_CENTER = 'https://hoseoican.github.io/hoseo_ops/app.html?admin';
window.ICAN_HUB_API = 'https://script.google.com/macros/s/AKfycbx8JKt9tVXUyAtNeT8haptvMV6iM5eKfYoWlVtywtpAGZQDAIqbUHEzfMJ1LRCKHPsl/exec';
window.ICAN_DOC_SITE = '';
window.ICAN_SHEET_API = 'https://script.google.com/macros/s/AKfycbynXUbyuCiPK890SO8NXm7O5iOy_7j2jv2oLBo3RLnIlEmObzS0C9zmz6tfsJiMTwVTog/exec';
