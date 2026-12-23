/** 디지털새싹 운영센터 서버 (Apps Script 따로 선 프로젝트 · 웹 앱으로 배포)
 *  SERVER_VER 2026.12.23-2 · 따로 선 프로젝트(시트에 붙이지 않음): 시트 ID로 「디지털새싹(민규)」를 열어 씀
 *  (그 시트에 붙은 Apps Script는 운영 시트 읽기 서버라 그대로 둠)
 *
 *  하는 일
 *   - 로그인: 「운영진」 탭(이름 · 비밀번호 · 사용)에 적힌 사람만 들어옴. 5번 틀리면 10분 막힘.
 *   - 저장 · 불러오기: 운영센터 화면 자료 전체를 이 시트가 있는 드라이브 폴더의 「운영센터_데이터.json」 한 파일에 저장.
 *     여러 사람이 동시에 고치면 나중에 저장하려는 사람에게 「먼저 저장했어요」 안내(버전 번호로 확인).
 *   - 백업: 하루에 한 번 「운영센터_데이터_백업_yyyyMMdd.json」을 만들고 14개까지만 남김.
 *
 *  처음 한 번 (script.google.com 「새 프로젝트」에 이 코드를 붙여 넣고 저장한 뒤)
 *   1) 위 함수 고르기에서 setup 을 고르고 「실행」 → 권한 허용 → 「운영진」 탭이 생김.
 *   2) 「운영진」 탭에 이름 · 비밀번호를 적고 사용 칸에 Y.
 *   3) 배포 → 새 배포 → 유형 「웹 앱」, 실행 계정 「나」, 액세스 「모든 사용자」 → 나온 주소(…/exec)를 운영센터 config.js ICAN_API 에.
 *   코드를 고친 뒤에는 「배포 관리 → 연필 → 버전: 새 버전 → 배포」로 다시 배포(주소 그대로). */
var SERVER_VER = '2026.12.23-2';
var SS_ID = '1SLAXwIEI_Qqxz6J4ok4FAKMAco2w5xYizHdoHvsRVYY';   // 「디지털새싹(민규)」 — 운영진 탭 · 데이터 파일 폴더
function ss_() { return SpreadsheetApp.openById(SS_ID); }
var STAFF_TAB = '운영진';
var DATA_NAME = '운영센터_데이터.json';
var TOKEN_HOURS = 12;
var LOCK_TRIES = 5, LOCK_MIN = 10;

function doGet() { return json_({ ok: true, server: '디지털새싹 운영센터 서버', ver: SERVER_VER }); }

function doPost(e) {
  var q = {};
  try { q = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return json_({ ok: false, error: 'BAD_REQUEST' }); }
  var a = q.action || '';
  try {
    if (a === 'opsLogin') return json_(login_(q));
    var who = who_(q.token);
    if (!who) return json_({ ok: false, error: 'NO_LOGIN' });
    if (a === 'opsLoad') return json_(load_());
    if (a === 'opsSave') return json_(save_(q, who));
    if (a === 'opsVer') return json_(ver_());
    /* 소외지역형 · 강사 지원센터 연결 요청: 디지털새싹은 쓰지 않음 → 빈 목록 */
    if (a === 'classApps' || a === 'instApps') return json_({ ok: true, data: [] });
    if (a === 'instResult' || a === 'classResult' || a === 'syncPosts') return json_({ ok: true });
    return json_({ ok: false, error: '알 수 없는 요청' });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

/* ───── 처음 한 번: 「운영진」 탭 만들기 ───── */
function setup() {
  var ss = ss_(), sh = ss.getSheetByName(STAFF_TAB);
  if (!sh) {
    sh = ss.insertSheet(STAFF_TAB, 0);
    sh.getRange(1, 1, 1, 4).setValues([['이름', '비밀번호', '사용 (Y면 로그인 가능)', '마지막 로그인']])
      .setFontWeight('bold').setBackground('#E8F3EC');
    sh.setFrozenRows(1); sh.setColumnWidths(1, 4, 160);
    sh.getRange('C2:C200').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Y', 'N'], true).build());
    sh.getRange('A2').setNote('운영진 한 사람당 한 줄. 이름은 운영센터 로그인 칸에 적는 이름과 똑같이.');
  }
  var blank = ss.getSheetByName('시트1'); if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);
  prop_('SECRET') || prop_('SECRET', Utilities.getUuid() + Utilities.getUuid());
  dataFile_();
  Logger.log('준비가 끝났어요. 「운영진」 탭에 이름 · 비밀번호 · 사용 Y를 적고 웹 앱으로 배포하세요.');
}

/* ───── 로그인 ───── */
function login_(q) {
  var name = String(q.name || '').trim(), pw = String(q.pw || '');
  if (!name || !pw) return { ok: false, error: 'BAD_LOGIN' };
  var cache = CacheService.getScriptCache(), ck = 'fail:' + name, fail = +(cache.get(ck) || 0);
  if (fail >= LOCK_TRIES) return { ok: false, error: 'LOCKED' };
  var row = staff_().filter(function (s) { return s.name === name; })[0];
  if (!row || !row.on || String(row.pw) !== pw) { cache.put(ck, String(fail + 1), LOCK_MIN * 60); return { ok: false, error: 'BAD_LOGIN' }; }
  cache.remove(ck);
  try { ss_().getSheetByName(STAFF_TAB).getRange(row.r, 4).setValue(new Date()); } catch (x) { }
  var exp = Date.now() + TOKEN_HOURS * 3600 * 1000, body = Utilities.base64EncodeWebSafe(name + '|' + exp, Utilities.Charset.UTF_8);
  return { ok: true, name: name, token: body + '.' + sign_(body) };
}
function who_(token) {
  var t = String(token || '').split('.'); if (t.length !== 2 || sign_(t[0]) !== t[1]) return '';
  var p = Utilities.newBlob(Utilities.base64DecodeWebSafe(t[0])).getDataAsString('UTF-8').split('|');
  if (+p[1] < Date.now()) return '';
  var me = staff_().filter(function (s) { return s.name === p[0] && s.on; })[0];   /* 사용을 N으로 바꾸면 바로 막힘 */
  return me ? me.name : '';
}
function staff_() {
  var cache = CacheService.getScriptCache(), c = cache.get('staff'); if (c) return JSON.parse(c);
  var sh = ss_().getSheetByName(STAFF_TAB); if (!sh) return [];
  var V = sh.getDataRange().getDisplayValues(), out = [];
  for (var i = 1; i < V.length; i++) { var n = String(V[i][0] || '').trim(); if (n) out.push({ r: i + 1, name: n, pw: String(V[i][1] || ''), on: /^y/i.test(String(V[i][2] || '').trim()) }); }
  cache.put('staff', JSON.stringify(out), 60);
  return out;
}
function sign_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, prop_('SECRET') || prop_('SECRET', Utilities.getUuid() + Utilities.getUuid()))); }

/* ───── 저장 · 불러오기 ───── */
function load_() {
  var f = dataFile_(), txt = f.getBlob().getDataAsString('UTF-8'), v = ver_();
  return { ok: true, data: txt ? JSON.parse(txt) : null, ver: v.ver, by: v.by, at: v.at };
}
function save_(q, who) {
  if (!q.data || typeof q.data !== 'object') return { ok: false, error: 'NO_DATA' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var v = ver_();
    if (!q.force && +q.ver !== v.ver) return { ok: false, error: 'CONFLICT', by: v.by, at: v.at, ver: v.ver };
    var f = dataFile_(); backup_(f);
    f.setContent(JSON.stringify(q.data));
    var nv = v.ver + 1, at = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM.dd HH:mm');
    PropertiesService.getScriptProperties().setProperties({ VER: String(nv), BY: who, AT: at });
    return { ok: true, ver: nv };
  } finally { lock.releaseLock(); }
}
function ver_() { var P = PropertiesService.getScriptProperties(); return { ok: true, ver: +(P.getProperty('VER') || 0), by: P.getProperty('BY') || '', at: P.getProperty('AT') || '' }; }
function dataFile_() {
  var id = prop_('FILE'); if (id) { try { return DriveApp.getFileById(id); } catch (x) { } }
  var par = DriveApp.getFileById(SS_ID).getParents(), dir = par.hasNext() ? par.next() : DriveApp.getRootFolder();
  var it = dir.getFilesByName(DATA_NAME), f = it.hasNext() ? it.next() : dir.createFile(DATA_NAME, '', 'application/json');
  prop_('FILE', f.getId()); return f;
}
/* 하루 한 번 저장 직전 내용을 백업, 14개까지 */
function backup_(f) {
  var day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'); if (prop_('BACKUP') === day) return;
  var txt = f.getBlob().getDataAsString('UTF-8'); if (!txt) { prop_('BACKUP', day); return; }
  var par = f.getParents(), dir = par.hasNext() ? par.next() : DriveApp.getRootFolder();
  dir.createFile('운영센터_데이터_백업_' + day + '.json', txt, 'application/json'); prop_('BACKUP', day);
  var L = [], it = dir.searchFiles("title contains '운영센터_데이터_백업_'"); while (it.hasNext()) L.push(it.next());
  L.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; }).slice(14).forEach(function (x) { x.setTrashed(true); });
}

function prop_(k, v) { var P = PropertiesService.getScriptProperties(); if (v === undefined) return P.getProperty(k); P.setProperty(k, v); return v; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
