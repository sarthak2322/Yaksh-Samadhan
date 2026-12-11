// Backs the page's data layer with this server's REST API (polls every 5s).
(()=>{let me=null;
const api=async(m,u,b)=>{const r=await fetch(u,{method:m,credentials:'same-origin',headers:b?{'Content-Type':'application/json'}:{},body:b?JSON.stringify(b):undefined});
 if(r.status===401)location.reload();if(!r.ok){let t='';try{t=(await r.json()).error}catch(e){}throw new Error(t||r.status)}return r.json()};
function loginUI(){return new Promise(res=>{const o=document.createElement('div');o.className='lg';
 o.innerHTML='<div class="lg-art"><div class="lg-logo">Y</div><h1>Every bug, tracked.<br>Every zone, in sync.</h1><p>One place for all zones to report issues, and for Super Admin to triage, prioritise and close them.</p><ul><li>Live updates across zones</li><li>Screenshots &amp; video evidence</li><li>Full audit trail on status changes</li></ul></div><form class="lg-f"><h2>Welcome back</h2><p class="sub">Sign in to YAKSH Bug Tracker</p><label>Username</label><input type="text" name="u" autocomplete="username" autofocus><label>Password</label><input type="password" name="p" autocomplete="current-password"><p class="lg-e" id="e"></p><button class="btn p" style="width:100%;justify-content:center;height:42px">Sign in</button></form>';
 document.body.appendChild(o);o.querySelector('form').onsubmit=async e=>{e.preventDefault();
  const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:e.target.u.value,password:e.target.p.value})});
  if(r.ok){o.remove();res()}else o.querySelector('#e').textContent=(await r.json().catch(()=>({}))).error||'Login failed'}})}
const ready=(async()=>{for(;;){const r=await fetch('/api/me',{credentials:'same-origin'});if(r.ok){me=await r.json();return}
 if(document.readyState==='loading')await new Promise(x=>addEventListener('DOMContentLoaded',x));await loginUI()}})();
const caps={
 user:()=>({me:async()=>({id:me.id,admin:me.admin,canEdit:me.admin,name:me.id}),canEdit:async()=>me.admin,isOwner:async()=>me.admin}),
 assets:()=>({upload:async f=>{const fd=new FormData();fd.append('file',f);const r=await fetch('/api/upload',{method:'POST',body:fd,credentials:'same-origin'});
  if(!r.ok)throw new Error('Upload failed (image/video, max 50 MB)');return r.json()}}),
 downloads:()=>({save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click()}}),
 db:()=>({collection:p=>{
  if(p.startsWith('data/users/'))return{doc:()=>({get:async()=>({data:()=>({zone:me.zone})}),set:async()=>{}})};
  return{doc:id=>({set:d=>api('PUT',`/api/db/${p}/${id}`,d),delete:()=>api('DELETE',`/api/db/${p}/${id}`)}),
   onSnapshot(cb){let last='';const pull=async()=>{try{const rows=await api('GET','/api/db/'+p),s=JSON.stringify(rows);if(s===last)return;last=s;
    cb({docs:rows.map(({id,...d})=>({id,data:()=>d}))})}catch(e){}};pull();const t=setInterval(pull,5000);return()=>clearInterval(t)}}}})};
window.claude={use:async n=>{await ready;return caps[n]?caps[n]():null}};
})();
