/** 디지털새싹 운영센터 서버 — 하나로 합친 판 (「디지털새싹(민규)」 시트 → 확장 프로그램 → Apps Script 에 붙여서 웹 앱으로 배포)
 *  SERVER_VER 2026.12.23-3
 *
 *  ① 운영 시트 읽기 (GET ?action=…) — 운영센터 config.js ICAN_SHEET_API
 *     spSheet  운영 시트(호서대 · 강원 · 경상 · 호남/제주) 수업. 연락처 · 전화번호 · 이메일 · 주소 · 담당 교사 칸은 보내지 않음
 *     spForm   사전 정보 신청(구글폼 응답). 연락처 · 이메일 칸은 보내지 않음
 *     spBudget 예산 시트 호서대 · 강원대 지출 현황(금액만)
 *  ② 운영센터 로그인 · 저장 (POST) — 운영센터 config.js ICAN_API (①과 같은 주소)
 *     「운영진」 탭(이름 · 비밀번호 · 사용 Y)에 적힌 사람만 로그인, 5번 틀리면 10분 막힘
 *     화면 자료 전체를 이 시트와 같은 드라이브 폴더의 「운영센터_데이터.json」에 저장, 동시에 고치면 「먼저 저장했어요」 안내
 *     하루 한 번 「운영센터_데이터_백업_yyyyMMdd.json」 (14개까지)
 *
 *  처음 한 번: 함수 고르기에서 setup → 실행 → 권한 허용(드라이브 권한이 새로 필요) → 「운영진」 탭 확인
 *  고친 뒤: 배포 → 배포 관리 → 연필 → 버전: 새 버전 → 배포 (주소 그대로) */

function doGet(e) {
  var a = (e && e.parameter && e.parameter.action) || '';
  if (a === 'spSheet') return json_(spSheet_());
  if (a === 'spForm') return json_(spForm_());
  if (a === 'spBudget') return json_(spBudget_());
  return json_({ ok: true, server: '디지털새싹 운영센터 서버', ver: SERVER_VER });
}

/* ═════════ ① 운영 시트 읽기 ═════════ */
var SP_SSID = '1yPOgEJTiMeR0UsSz_VHVTumlcLwgq0a4GySkyfSXi7c';   // 운영 시트(2026 호서대학교X강원대학교 디지털새싹 운영) — 어느 파일에 붙여도 이 시트를 읽음
var SP_SHEETS = ['호서대학교_운영', '강원', '경상', '호남/제주'];
var SP_DROP = /연락처|전화번호|이메일|주소|담당\s*교사|담당교사|^이름$/;
function spSheet_() {
  var ss = SpreadsheetApp.openById(SP_SSID), out = {}, miss = [];
  SP_SHEETS.forEach(function (nm) {
    var sh = ss.getSheetByName(nm); if (!sh) { miss.push(nm); return; }
    var V = sh.getDataRange().getDisplayValues(), hi = -1;
    for (var i = 0; i < Math.min(8, V.length); i++) { var r = V[i].join('|'); if (r.indexOf('분반') >= 0 && r.indexOf('학교') >= 0) { hi = i; break; } }
    if (hi < 0) { miss.push(nm + '(머리 줄 없음)'); return; }
    var keep = []; V[hi].forEach(function (h, j) { if (!SP_DROP.test(String(h).replace(/\s+/g, ' ').trim())) keep.push(j); });
    out[nm] = V.slice(hi).map(function (r) { return keep.map(function (j) { return r[j]; }); }).filter(function (r, i) { return i === 0 || r.join('').trim(); });
  });
  return { ok: true, file: ss.getName(), sheets: out, miss: miss, at: new Date().toISOString() };
}
/* 사전 정보 신청(구글폼 응답) — 연락처 · 이메일 칸은 보내지 않음 */
var SP_FORM_SSID = '1DGfBHVIjHoi7FFhnecy2cFYOPcNg4Evd7H6Mk89XeNU', SP_FORM_GID = 1917628611;
var SP_FORM_DROP = /연락처|이메일|메일주소|전화/;
function spForm_() {
  var ss = SpreadsheetApp.openById(SP_FORM_SSID), sh = ss.getSheets().filter(function (x) { return x.getSheetId() === SP_FORM_GID; })[0] || ss.getSheets()[0];
  var V = sh.getDataRange().getDisplayValues(), keep = [];
  V[0].forEach(function (h, j) { if (!SP_FORM_DROP.test(h)) keep.push(j); });
  var rows = V.map(function (r) { return keep.map(function (j) { return r[j]; }); }).filter(function (r, i) { return i === 0 || r.join('').trim(); });
  return { ok: true, sheet: sh.getName(), rows: rows, at: new Date().toISOString() };
}
/* 예산 현황 — 2026 디지털새싹 예산 · 호서대 · 강원대 지출 현황 */
var SP_BUD_SSID = '16bmKBkB1OsfVAtPST8BjEHXP0NPXLLbvO3P1F8X-tTI', SP_BUD_TAB = '지출 현황(사업계획서)_호서대', SP_BUD_KTAB = '지출 현황(사업계획서)_강원대';
function spBudget_() {
  var ss = SpreadsheetApp.openById(SP_BUD_SSID), sh = ss.getSheetByName(SP_BUD_TAB);
  if (!sh) return { ok: false, error: '예산 시트에 「' + SP_BUD_TAB + '」 탭이 없어요' };
  var keep = function (x) { return x ? x.getDataRange().getDisplayValues().filter(function (r) { return r.join('').trim(); }) : null; };
  return { ok: true, sheet: SP_BUD_TAB, rows: keep(sh), krows: keep(ss.getSheetByName(SP_BUD_KTAB)), at: new Date().toISOString() };
}

/* ═════════ ② 운영센터 로그인 · 저장 ═════════ */
var SERVER_VER = '2026.12.23-3';
var SS_ID = '1SLAXwIEI_Qqxz6J4ok4FAKMAco2w5xYizHdoHvsRVYY';   // 「디지털새싹(민규)」 — 운영진 탭 · 데이터 파일 폴더
function ss_() { return SpreadsheetApp.openById(SS_ID); }
var STAFF_TAB = '운영진';
var DATA_NAME = '운영센터_데이터.json';
var TOKEN_HOURS = 12;
var LOCK_TRIES = 5, LOCK_MIN = 10;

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
