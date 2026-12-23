/** 디지털새싹 운영센터 · 운영 시트 읽기 (Apps Script, 운영 시트에 붙여서 웹 앱으로 배포)
 *  운영센터 config.js 의 ICAN_SHEET_API 에 이 웹 앱 주소(…/exec)를 넣으면 운영현황 「업데이트하기」가 여기서 읽음.
 *  ?action=spSheet → { ok:true, sheets:{ 시트 이름: [[머리…], [값…], …] } }
 *  ?action=spForm  → { ok:true, rows:[[머리…], …] } 사전 정보 신청 구글폼 응답
 *  ?action=spBudget → { ok:true, rows:[[…]], krows:[[…]] } 예산 시트 호서대 · 강원대 지출 현황 탭 (금액만, 개인 정보 없음)
 *  개인 연락처 칸(연락처 · 전화번호 · 이메일 · 주소 · 담당 교사 · 이름)은 보내지 않음. */
var SP_SSID = '1yPOgEJTiMeR0UsSz_VHVTumlcLwgq0a4GySkyfSXi7c';   // 운영 시트(2026 호서대학교X강원대학교 디지털새싹 운영) — 어느 파일에 붙여도 이 시트를 읽음
var SP_SHEETS = ['호서대학교_운영', '강원', '경상', '호남/제주'];
var SP_DROP = /연락처|전화번호|이메일|주소|담당\s*교사|담당교사|^이름$/;
function doGet(e) {
  var a = (e && e.parameter && e.parameter.action) || '';
  if (a === 'spSheet') return json_(spSheet_());
  if (a === 'spForm') return json_(spForm_());
  if (a === 'spBudget') return json_(spBudget_());
  return json_({ ok: false, error: 'unknown action' });
}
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
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
