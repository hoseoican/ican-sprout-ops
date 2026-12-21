/* 디지털새싹 로그인: 비밀번호 보기 단추 */
{ const eye=document.getElementById('lgEye'), pw=document.getElementById('lgPw');
  if(eye&&pw) eye.onclick=()=>{ const on=pw.type==='password'; pw.type=on?'text':'password'; eye.setAttribute('aria-pressed',on); eye.setAttribute('aria-label',on?'비밀번호 숨기기':'비밀번호 보기'); pw.focus(); };
  const f=document.getElementById('lgForm'); if(f&&pw) f.addEventListener('submit',()=>{ if(pw.type!=='password'){ pw.type='password'; eye.setAttribute('aria-pressed','false'); eye.setAttribute('aria-label','비밀번호 보기'); } }, true); }
