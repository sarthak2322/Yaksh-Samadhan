let ZONES=["Agra","Bareilly","Gorakhpur","Kanpur","Lucknow","Meerut","Prayagraj","Varanasi"];
let STAT=["Open","In Progress","On Hold","Need Info","Completed","Won't Fix"];
let SEV=["Low","Medium","High","Critical"],PRI=["—","Low","Medium","High","Urgent"];
let MODS=["Dashboard","Case Management","CCTNS Integration","Analytics/Reports","Login/Access","Maps","Other"];
const SC={Open:"#ef4444","In Progress":"#f59e0b","On Hold":"#8b5cf6","Need Info":"#0ea5e9",Completed:"#22c55e","Won't Fix":"#94a3b8"};
const VC={Low:"#22c55e",Medium:"#eab308",High:"#f97316",Critical:"#ef4444"};
const IC={home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',board:'<rect x="3" y="3" width="6" height="18" rx="1.5"/><rect x="11" y="3" width="6" height="11" rx="1.5"/><path d="M20 3v6"/>',plus:'<path d="M12 5v14M5 12h14"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',down:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',up:'<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',check:'<path d="m5 12 5 5L20 7"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',bug:'<rect x="8" y="6" width="8" height="14" rx="4"/><path d="M8 11H4M16 11h4M8 16H5M16 16h3M10 3l1.5 3M14 3l-1.5 3"/>',merge:'<circle cx="6" cy="5" r="2"/><circle cx="18" cy="12" r="2"/><path d="M6 7v12M6 8c0 4 4 4 10 4"/>',moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'};
const ic=(n,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;
let db,assets,dl,bugs={},sts={},me={admin:false,zone:null,id:null},tab="home",open=null,F={st:"",zn:"",q:"",mg:false,v:"list"},busy=false,files=[],ready=false,pend=null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const st=id=>(sts[id]||{}).status||"Open";
const opts=(a,v)=>a.map(x=>`<option${x===v?" selected":""}>${esc(x)}</option>`).join("");
const day=d=>(d||"").slice(0,10);
const ago=d=>{if(!d)return"";const s=(Date.now()-new Date(d))/1e3;return s<60?"just now":s<3600?(s/60|0)+"m ago":s<86400?(s/3600|0)+"h ago":s<604800?(s/86400|0)+"d ago":day(d)};
const sbadge=s=>`<span class="badge" style="--c:${SC[s]}">${esc(s)}</span>`;
function order(){return Object.keys(bugs).sort((a,b)=>(bugs[a].createdAt||"").localeCompare(bugs[b].createdAt||""))}
function num(id){return (bugs[id]&&bugs[id].no)||order().indexOf(id)+1}
function dups(id){return Object.keys(sts).filter(k=>sts[k].mergedInto===id&&bugs[k])}
function toast(m){const t=document.createElement("div");t.className="t0";t.textContent=m;$("#ts").appendChild(t);setTimeout(()=>t.remove(),2800)}
function shell(){
 $("#si").innerHTML=ic("search",16);$("#csv").innerHTML=ic("down");$("#lo").innerHTML=ic("out");$("#th").innerHTML=ic("sun");
 $("#nb").innerHTML=ic("plus")+"<span>Report bug</span>";
 const n=[["home","home","Overview"],["bugs","bug","Bugs"]];
 document.querySelectorAll(".nv").forEach((b,i)=>b.innerHTML=ic(n[i][1])+n[i][2]+(i?`<em id="cn">0</em>`:""));
 $("#bn").innerHTML=`<button data-t="home">${ic("home",20)}Overview</button><button class="pl" data-a="new">${ic("plus",22)}</button><button data-t="bugs">${ic("bug",20)}Bugs</button>`}
function head(){const nm=me.id||"…";$("#av").textContent=nm[0];$("#un").textContent=nm;$("#ur").textContent=me.admin?"Super Admin":me.zone?me.zone+" Zone":"No zone";
 $("#cn").textContent=Object.keys(bugs).length;
 document.querySelectorAll("[data-t]").forEach(b=>b.classList.toggle("on",b.dataset.t===tab));
 $("#ttl").textContent=tab==="home"?"Overview":"Bugs"}
function render(){head();
 if(!db){$("#v").innerHTML='<div class="card emp">Sign in (organization account) to use the tracker.</div>';return}
 if(!me.admin&&!me.zone){$("#v").innerHTML=`<div class="card zp"><h2>Select your zone</h2><p class="sub">One-time setup for this account.</p><label>Zone</label><select id="zs">${opts(ZONES,"")}</select><p style="margin-top:16px"><button class="btn p" data-a="setzone" style="width:100%;justify-content:center">Continue</button></p></div>`;return}
 (tab==="home"?home:bugsView)();
 if(open&&!($("#dr").contains(document.activeElement)&&document.activeElement.matches("input,select,textarea")))drawer()}
function filt(skip){return order().reverse().filter(id=>{const b=bugs[id],s=sts[id]||{};
 if(s.mergedInto&&!F.mg)return false;if(!skip&&F.st&&st(id)!==F.st)return false;if(F.zn&&b.zone!==F.zn)return false;
 return !F.q||(b.title+" "+b.desc+" #"+num(id)).toLowerCase().includes(F.q.toLowerCase())})}
function bugsView(){
 const base=filt(true),ids=filt(false),cn={};base.forEach(i=>cn[st(i)]=(cn[st(i)]||0)+1);
 let h=me.admin?"":`<div class="hint">${ic("info",16)}You can report bugs and follow every zone. Status changes are handled by Super Admin.</div>`;
 h+=`<div class="bar-t"><button class="chip${F.st?"":" on"}" data-a="fst" data-id="">All<b>${base.length}</b></button>${STAT.map(s=>`<button class="chip${F.st===s?" on":""}" data-a="fst" data-id="${esc(s)}">${esc(s)}<b>${cn[s]||0}</b></button>`).join("")}</div>
 <div class="bar-t"><select id="fz"><option value="">All zones</option>${opts(ZONES,F.zn)}</select><label style="margin:0;display:flex;gap:6px;align-items:center;font-weight:500"><input type="checkbox" id="fm" ${F.mg?"checked":""}> Show merged</label><span class="sp"></span><span class="sub">${ids.length} result${ids.length==1?"":"s"}</span>
 <div class="seg"><button class="${F.v==="list"?"on":""}" data-a="vw" data-id="list" title="List">${ic("list",16)}</button><button class="${F.v==="board"?"on":""}" data-a="vw" data-id="board" title="Board">${ic("board",16)}</button></div></div>`;
 if(!ids.length)h+=`<div class="card emp">${ic("bug",40)}<p><b>No bugs found</b></p><p class="sub">Try a different filter, or report a new bug.</p></div>`;
 else if(F.v==="list")h+=`<div class="card lst">${ids.map(row).join("")}</div>`;
 else h+=`<div class="bd2">${STAT.map(s=>{const c=ids.length?filt(true).filter(i=>st(i)===s):[];return`<div class="kcol" data-col="${esc(s)}"><h4><i class="badge n" style="--c:${SC[s]};padding:0"><b style="width:9px;height:9px;border-radius:50%;background:${SC[s]}"></b></i>${esc(s)}<span>${c.length}</span></h4>${c.map(kc).join("")}</div>`}).join("")}</div>`;
 $("#v").innerHTML=h;
 $("#fz").onchange=e=>{F.zn=e.target.value;render()};$("#fm").onchange=e=>{F.mg=e.target.checked;render()}}
function row(id){const b=bugs[id],s=sts[id]||{},d=dups(id);
 return`<div class="rb" data-a="open" data-id="${id}"><span class="sv" style="--c:${VC[b.severity]||"#94a3b8"}"></span><div class="bd"><div class="t"><s>#${num(id)}</s>${esc(b.title)}</div>
 <div class="mt"><span class="tag">${esc(b.zone)}</span><span>${esc(b.module)}</span>·<span style="color:${VC[b.severity]}">${esc(b.severity)}</span>${s.priority&&s.priority!=="—"?`·<span>P: ${esc(s.priority)}</span>`:""}·<span>${ago(b.createdAt)}</span>${b.media&&b.media.length?`·<span>📎 ${b.media.length}</span>`:""}${d.length?`·<span>+${d.length} merged</span>`:""}${s.mergedInto?`·<span>merged → #${num(s.mergedInto)}</span>`:""}</div></div>${sbadge(st(id))}</div>`}
function kc(id){const b=bugs[id];return`<div class="kc" data-a="open" data-id="${id}" ${me.admin?'draggable="true"':""}><b>${esc(b.title)}</b><div class="mt"><span class="tag">${esc(b.zone)}</span><span style="color:${VC[b.severity]}">● ${esc(b.severity)}</span><span style="margin-left:auto">#${num(id)}</span></div></div>`}
function drawer(){const id=open,b=bugs[id];if(!b){open=null;$("#dr").innerHTML="";return}
 const s=sts[id]||{},d=dups(id);
 $("#dr").innerHTML=`<div class="ov0" data-a="close"></div><aside class="drw"><div class="dh"><div><div class="mt" style="margin:0 0 8px"><span class="sub">#${num(id)}</span>${sbadge(st(id))}<span class="badge" style="--c:${VC[b.severity]}">${esc(b.severity)}</span></div><h2>${esc(b.title)}</h2></div><button class="btn g" data-a="close" style="padding:6px">${ic("x")}</button></div>
 <div class="db"><div class="card"><div class="mt" style="margin:0 0 12px"><span class="tag">${esc(b.zone)}</span><span class="tag">${esc(b.module)}</span><span class="sub">by ${esc(b.by||"—")} · ${esc(ago(b.createdAt))}</span></div>
 <p style="white-space:pre-wrap">${esc(b.desc)}</p>
 ${b.media&&b.media.length?'<div class="media">'+b.media.map(m=>m.type==="video"?`<video src="${esc(m.url)}" controls></video>`:`<a href="${esc(m.url)}" target="_blank"><img src="${esc(m.url)}" alt=""></a>`).join("")+"</div>":""}</div>
 ${s.note?`<div class="hint" style="align-items:flex-start">${ic("info",16)}<div><b>Admin remark</b><br>${esc(s.note)}</div></div>`:""}
 ${s.mergedInto?`<div class="sub" style="margin-bottom:10px">Merged into #${num(s.mergedInto)}</div>`:""}
 ${d.length?`<div class="sub" style="margin-bottom:10px"><b>Duplicates merged here:</b> ${d.map(x=>"#"+num(x)+" ("+esc(bugs[x].zone)+")").join(", ")}</div>`:""}
 ${me.admin?`<div class="card"><h3>Triage</h3><label style="margin-top:0">Status</label><div class="stc" id="stc">${STAT.map(x=>`<button class="chip${x===(pend||st(id))?" on":""}" style="--c:${SC[x]}" data-a="pickst" data-id="${esc(x)}">${esc(x)}</button>`).join("")}</div>
 <div class="r2"><div><label>Priority</label><select id="ap">${opts(PRI,s.priority||"—")}</select></div><div><label>Merge into (duplicate of)</label><select id="am"><option value="">— not merged —</option>${order().filter(x=>x!==id&&!(sts[x]||{}).mergedInto).map(x=>`<option value="${x}"${s.mergedInto===x?" selected":""}>#${num(x)} ${esc(bugs[x].title.slice(0,40))}</option>`).join("")}</select></div></div>
 <label>Remark for zones</label><input type="text" id="an" value="${esc(s.note||"")}"><div style="display:flex;gap:8px;margin-top:16px"><button class="btn p" data-a="save" data-id="${id}">Save changes</button><button class="btn d" data-a="del" data-id="${id}">Delete</button></div></div>`:""}
 <div class="sub">Reported ${esc(day(b.createdAt))}${s.resolvedAt?" · Resolved "+esc(day(s.resolvedAt)):""}</div></div></aside>`}
function home(){
 const all=Object.keys(bugs).filter(id=>!(sts[id]||{}).mergedInto),cnt=f=>{const m={};all.forEach(id=>{const k=f(id);m[k]=(m[k]||0)+1});return m};
 const done=all.filter(id=>(sts[id]||{}).resolvedAt),avg=done.length?(done.reduce((a,id)=>a+(new Date(sts[id].resolvedAt)-new Date(bugs[id].createdAt)),0)/done.length/864e5).toFixed(1):"–";
 const opn=all.filter(id=>!["Completed","Won't Fix"].includes(st(id))),mergedN=Object.keys(bugs).length-all.length;
 const dd=[];for(let i=13;i>=0;i--)dd.push(new Date(Date.now()-i*864e5).toISOString().slice(0,10));
 const cr={},rs={};all.forEach(id=>{const c=day(bugs[id].createdAt);cr[c]=(cr[c]||0)+1;const r=day((sts[id]||{}).resolvedAt);if(r)rs[r]=(rs[r]||0)+1});
 const mx=Math.max(1,...dd.map(d=>Math.max(cr[d]||0,rs[d]||0)));
 const bars=(m,keys,col)=>{const x=Math.max(1,...Object.values(m));return keys.map(k=>`<div class="bar"><span>${esc(k)}</span><u><i style="width:${(m[k]||0)/x*100}%;${col?"--c:"+col[k]:""}"></i></u><em>${m[k]||0}</em></div>`).join("")};
 const k=(i,a,b,c)=>`<div class="card k" style="--c:${c}"><div class="ki">${ic(i)}</div><b>${a}</b><span class="sub">${b}</span></div>`;
 const sc=cnt(st);let off=0;const tot=all.length||1;
 const donut=`<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="42" fill="none" stroke="var(--sf2)" stroke-width="14"/>${STAT.map(s=>{const p=(sc[s]||0)/tot*100,o=off;off+=p;return p?`<circle cx="60" cy="60" r="42" fill="none" stroke="${SC[s]}" stroke-width="14" pathLength="100" stroke-dasharray="${Math.max(p-1,.5)} ${100-Math.max(p-1,.5)}" stroke-dashoffset="${-o}"/>`:""}).join("")}</svg>`;
 const hot=opn.filter(id=>["Critical","High"].includes(bugs[id].severity)).sort((a,b)=>SEV.indexOf(bugs[b].severity)-SEV.indexOf(bugs[a].severity)).slice(0,5);
 const hr=new Date().getHours();
 $("#v").innerHTML=`<div class="hello"><h1>${hr<12?"Good morning":hr<17?"Good afternoon":"Good evening"}, <span style="text-transform:capitalize">${esc(me.id)}</span> 👋</h1><p class="sub">${opn.length?`${opn.length} bug${opn.length>1?"s":""} still need attention.`:"Everything is resolved. Nice work!"}</p></div>
 <div class="kpis">${k("bug",all.length,"Unique bugs","#5b5bf0")}${k("alert",opn.length,"Still open","#ef4444")}${k("check",done.length,"Completed","#22c55e")}${k("clock",avg,"Avg days to resolve","#f59e0b")}${k("merge",mergedN,"Duplicates merged","#8b5cf6")}</div>
 <div class="g a"><div class="card"><h3>Last 14 days<span class="lgd"><span style="--c:var(--ac)"><i></i>Reported</span><span style="--c:#22c55e"><i></i>Resolved</span></span></h3><div class="ch">${dd.map(d=>`<div class="col" title="${d}: ${cr[d]||0} reported, ${rs[d]||0} resolved"><div class="bs"><i class="${cr[d]?"":"z"}" style="height:${(cr[d]||0)/mx*100}%"></i><i class="b ${rs[d]?"":"z"}" style="height:${(rs[d]||0)/mx*100}%"></i></div>${d.slice(8)}</div>`).join("")}</div></div>
 <div class="card"><h3>By status</h3><div class="dn">${donut}<ul>${STAT.map(s=>`<li style="--c:${SC[s]}"><i></i>${esc(s)}<b>${sc[s]||0}</b></li>`).join("")}</ul></div></div></div>
 <div class="g b"><div class="card"><h3>By zone</h3>${bars(cnt(id=>bugs[id].zone),ZONES)}</div><div class="card"><h3>By severity</h3>${bars(cnt(id=>bugs[id].severity),SEV,VC)}</div><div class="card"><h3>By module</h3>${bars(cnt(id=>bugs[id].module),MODS)}</div></div>
 <div class="card lst"><h3 style="padding:12px 14px 0">Needs attention<button class="btn g" data-t="bugs" style="padding:2px 8px;font-size:12.5px;color:var(--ac)">View all →</button></h3>${hot.length?hot.map(row).join(""):'<div class="emp" style="padding:24px">No critical or high-severity bugs open 🎉</div>'}</div>`}
function newForm(){
 files=[];$("#m").innerHTML=`<div class="ov0" data-a="close"></div><div class="mod"><div class="dh"><div><h2>Report a bug</h2><p class="sub">Clear steps and a screenshot help us fix it faster.</p></div><button class="btn g" data-a="close" style="padding:6px">${ic("x")}</button></div>
 <div class="db"><div class="r2"><div><label style="margin-top:0">Zone</label>${me.admin?`<select id="nz">${opts(ZONES,"")}</select>`:`<input type="text" id="nz" value="${esc(me.zone)}" disabled>`}</div><div><label style="margin-top:0">Module</label><select id="nm">${opts(MODS,"")}</select></div></div>
 <label>Title</label><input type="text" id="nt" placeholder="e.g. Map does not load on case page" autocomplete="off">
 <label>Severity</label><div class="pills" id="nv">${SEV.map(s=>`<button class="chip${s==="Medium"?" on":""}" style="--c:${VC[s]}" data-a="sev" data-id="${s}">${s}</button>`).join("")}</div>
 <label>Description / steps to reproduce</label><textarea id="nd" placeholder="What happened? What did you expect?"></textarea>
 ${assets?`<label>Screenshots / videos</label><div class="dz" id="dz" data-a="pick">${ic("up",26)}<p><b>Click to upload</b> or drag &amp; drop</p><p class="sub">JPG/PNG/GIF/WebP or MP4/MOV/WebM · up to 50 MB each</p></div><input type="file" id="nf" multiple accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/webm" class="hide"><div class="fl" id="fl"></div>`:""}</div>
 <div class="mf"><span class="sub" id="msg"></span><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="submit" id="sb">Submit bug</button></div></div>`;
 setTimeout(()=>$("#nt")&&$("#nt").focus(),50);
 const nf=$("#nf");if(nf)nf.onchange=()=>{addFiles(nf.files);nf.value=""}}
function addFiles(l){const okT=["image/jpeg","image/png","image/gif","image/webp","video/mp4","video/quicktime","video/webm"],bad=[...l].filter(f=>!okT.includes(f.type));if(bad.length)toast("Skipped "+bad.length+" unsupported file(s)");files.push(...[...l].filter(f=>okT.includes(f.type)));drawFiles()}
function drawFiles(){const fl=$("#fl");if(!fl)return;fl.innerHTML=files.map((f,i)=>`<div>${f.type.startsWith("video")?"🎬 video":`<img src="${URL.createObjectURL(f)}" alt="">`}<button data-a="rmf" data-id="${i}">${ic("x",12)}</button></div>`).join("")}
async function submit(){if(busy)return;const t=$("#nt").value.trim(),d=$("#nd").value.trim();if(!t||!d){$("#msg").textContent="Title and description are required.";return}
 busy=true;$("#sb").disabled=true;$("#msg").textContent="Saving…";
 try{const media=[];for(const f of files){$("#msg").textContent="Uploading "+f.name+"…";const r=await assets.upload(f);media.push({id:r.id,url:r.url,type:f.type.startsWith("video")?"video":"image"})}
  const id="b"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const nb={title:t,desc:d,zone:$("#nz").value,module:$("#nm").value,severity:($("#nv .on")||{}).dataset.id||"Medium",media,by:me.id,createdAt:new Date().toISOString()};
  const res=await db.collection("bugs").doc(id).set(nb);if(res&&res.no)nb.no=res.no;bugs[id]=bugs[id]||nb;
  $("#m").innerHTML="";tab="bugs";F.st="";open=id;toast("Bug reported ✓")}catch(e){$("#msg").textContent="Failed: "+(e.message||e.code||e);busy=false;$("#sb").disabled=false;return}
 busy=false;render()}
async function put(id,o){sts[id]=o;render();try{await db.collection("status").doc(id).set(o);return true}catch(e){toast("Not saved: "+(e.message||"error"));return false}}
function mk(id,ns,extra){const s=sts[id]||{},now=new Date().toISOString();return{status:ns,priority:s.priority||"—",note:s.note||"",mergedInto:s.mergedInto||"",updatedAt:now,resolvedAt:ns==="Completed"?(s.resolvedAt||now):"",...extra}}
async function save(id){const ns=($("#stc .on")||{}).dataset.id||st(id);if(await put(id,mk(id,ns,{priority:$("#ap").value,note:$("#an").value.trim(),mergedInto:$("#am").value}))){pend=null;toast("Saved ✓")}}
const closeAll=()=>{open=null;pend=null;$("#dr").innerHTML="";$("#m").innerHTML="";files=[]};
document.addEventListener("click",async e=>{
 const t=e.target.closest("[data-t]");if(t){tab=t.dataset.t;closeAll();render();scrollTo(0,0);return}
 const a=e.target.closest("[data-a]");if(!a)return;const id=a.dataset.id,act=a.dataset.a;
 if(act==="open"){open=id;pend=null;drawer()}else if(act==="close")closeAll();
 else if(act==="new"){if(!me.admin&&!me.zone)return;open=null;$("#dr").innerHTML="";newForm()}
 else if(act==="fst"){F.st=id;render()}else if(act==="vw"){F.v=id;render()}
 else if(act==="pickst"){pend=id;document.querySelectorAll("#stc .chip").forEach(c=>c.classList.toggle("on",c===a))}
 else if(act==="sev"){document.querySelectorAll("#nv .chip").forEach(c=>c.classList.toggle("on",c===a))}
 else if(act==="pick")$("#nf").click();else if(act==="rmf"){files.splice(+id,1);drawFiles()}
 else if(act==="save")save(id);
 else if(act==="del"){if(confirm("Delete this bug permanently?")){try{await db.collection("bugs").doc(id).delete();await db.collection("status").doc(id).delete();closeAll();toast("Bug deleted")}catch(x){toast("Not allowed.")}}}
 else if(act==="submit")submit();
 else if(act==="setzone"){me.zone=$("#zs").value;db.collection("data/users/"+me.id).doc("profile").set({zone:me.zone});render()}});
document.addEventListener("dragstart",e=>{const c=e.target.closest(".kc");if(c)e.dataTransfer.setData("text/plain",c.dataset.id)});
document.addEventListener("dragover",e=>{const c=e.target.closest(".kcol,#dz");if(c){e.preventDefault();c.classList.add("ov")}});
document.addEventListener("dragleave",e=>{const c=e.target.closest(".kcol,#dz");if(c)c.classList.remove("ov")});
document.addEventListener("drop",e=>{const c=e.target.closest(".kcol,#dz");if(!c)return;e.preventDefault();c.classList.remove("ov");
 if(c.id==="dz")addFiles(e.dataTransfer.files);else{const id=e.dataTransfer.getData("text/plain"),ns=c.dataset.col;if(id&&bugs[id]&&st(id)!==ns)put(id,mk(id,ns)).then(o=>o&&toast("Moved to "+ns))}});
$("#fq").oninput=e=>{F.q=e.target.value;if(tab!=="bugs"){tab="bugs";closeAll()}render()};
addEventListener("keydown",e=>{if(e.key==="Escape")closeAll();if(e.key==="/"&&!e.target.matches("input,textarea,select")){e.preventDefault();$("#fq").focus()}});
function theme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem("yt",t)}catch(e){}$("#th").innerHTML=ic(t==="dark"?"sun":"moon")}
$("#th").onclick=()=>theme(document.documentElement.dataset.theme==="dark"?"light":"dark");
$("#csv").onclick=async()=>{if(!dl)return toast("Download not available here.");
 const q=v=>{let x=String(v??"");if(/^[=+\-@\t\r]/.test(x))x="'"+x;return'"'+x.replace(/"/g,'""')+'"'},rows=[["#","Title","Zone","Module","Severity","Status","Priority","Merged into","Reported","Resolved","Remark"]];
 rows[0].splice(2,0,"Description","Reported by");order().forEach(id=>{const b=bugs[id],s=sts[id]||{};rows.push([num(id),b.title,b.desc,b.by||"",b.zone,b.module,b.severity,st(id),s.priority||"",s.mergedInto?num(s.mergedInto):"",day(b.createdAt),day(s.resolvedAt),s.note||""])});
 try{await dl.save({filename:"yaksh-bugs.csv",data:new Blob(["\uFEFF"+rows.map(r=>r.map(q).join(",")).join("\n")],{type:"text/csv"})});toast("CSV exported")}catch(e){}};
$("#lo").onclick=async()=>{await fetch("/api/logout",{method:"POST"});location.reload()};
shell();let t0="light";try{t0=localStorage.getItem("yt")||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light")}catch(e){}theme(t0);
(async()=>{
 try{const c=await (await fetch("/api/config")).json();ZONES=c.zones;STAT=c.statuses;SEV=c.severities;PRI=c.priorities;MODS=c.modules}catch(e){}
 try{const u=await claude.use("user");db=await claude.use("db");assets=await claude.use("assets");dl=await claude.use("downloads");
  if(u){const v=await u.me();me.id=v.id;me.admin=await u.canEdit()}
  if(db&&me.id&&!me.admin){try{const p=await db.collection("data/users/"+me.id).doc("profile").get();me.zone=(p.data()||{}).zone||null}catch(e){}}
  if(db){db.collection("bugs").onSnapshot(s=>{bugs={};s.docs.forEach(d=>bugs[d.id]=d.data());render()});
   db.collection("status").onSnapshot(s=>{sts={};s.docs.forEach(d=>sts[d.id]=d.data());render()})}
 }catch(e){}
 render()})();
