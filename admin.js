const configured=window.POWER_SUPABASE_URL?.startsWith('https://')&&!window.POWER_SUPABASE_URL.includes('PEGA_AQUI')&&window.POWER_SUPABASE_ANON_KEY&&!window.POWER_SUPABASE_ANON_KEY.includes('PEGA_AQUI');
const sb=configured?window.supabase.createClient(window.POWER_SUPABASE_URL,window.POWER_SUPABASE_ANON_KEY):null;
const status=document.getElementById('status');
let powerNoticeTimer=null;
function powerNotice(message,type='success'){
 let box=document.getElementById('powerNotice');
 if(!box){
  box=document.createElement('div');box.id='powerNotice';
  Object.assign(box.style,{position:'fixed',top:'18px',right:'18px',zIndex:'99999',maxWidth:'min(440px,calc(100vw - 36px))',padding:'16px 20px',borderRadius:'12px',fontWeight:'700',fontSize:'15px',lineHeight:'1.45',boxShadow:'0 10px 35px rgba(0,0,0,.4)',border:'1px solid rgba(255,255,255,.18)',transition:'opacity .2s'});
  document.body.appendChild(box);
 }
 box.textContent=message;
 box.style.background=type==='error'?'#4a1717':'#123b2b';
 box.style.color='#fff';
 box.style.opacity='1';
 clearTimeout(powerNoticeTimer);
 powerNoticeTimer=setTimeout(()=>{box.style.opacity='0';setTimeout(()=>box.remove(),250);},5000);
}
// Confirmaciones globales: cualquier operación administrativa que actualice #status
// muestra una notificación visible, no solamente los resultados de los partidos.
let powerLastStatus='';
const powerStatusObserver=new MutationObserver(()=>{
 const message=(status?.textContent||'').trim();
 if(!message||message===powerLastStatus)return;
 powerLastStatus=message;
 const lower=message.toLowerCase();
 const isError=/no se pudo|error|fall[oó]|denegad|inv[aá]lid|ya est[aá] inscrito|faltan/.test(lower);
 const isSuccess=/correctamente|guardad[oa]s?|actualizad[oa]s?|eliminad[oa]s?|registrad[oa]s?|agregad[oa]s?|cread[oa]s?|inscripci[oó]n actualizada|sesi[oó]n administrativa iniciada/.test(lower);
 if(isError)powerNotice('✕ '+message,'error');
 else if(isSuccess)powerNotice('✓ '+message,'success');
});
if(status)powerStatusObserver.observe(status,{childList:true,subtree:true,characterData:true});

// Evita dobles envíos en formularios de cualquier sección mientras se procesa.
document.addEventListener('submit',event=>{
 const form=event.target;
 if(!(form instanceof HTMLFormElement)||form.id==='loginForm')return;
 const button=event.submitter||form.querySelector('button[type="submit"],button:not([type])');
 if(!button||button.disabled)return;
 button.dataset.powerOriginalText=button.textContent;
 button.disabled=true;
 button.textContent='Guardando…';
 const restore=()=>{
  if(button.isConnected){
   button.disabled=false;
   button.textContent=button.dataset.powerOriginalText||'Guardar';
  }
 };
 const observer=new MutationObserver(()=>{
  const message=(status?.textContent||'').toLowerCase();
  if(/correctamente|no se pudo|error|guardad[oa]s?|actualizad[oa]s?|eliminad[oa]s?|registrad[oa]s?|agregad[oa]s?/.test(message)){
   observer.disconnect();restore();
  }
 });
 if(status)observer.observe(status,{childList:true,subtree:true,characterData:true});
 setTimeout(()=>{observer.disconnect();restore();},30000);
},true);


let pane='tournaments',playerFilters={tournament:'',category:'',team:'',search:''},cache={tournaments:[],teams:[],team_identities:[],players:[],matches:[],player_team_memberships:[],match_round_counters:[],seasons:[],season_editions:[],tournament_identities:[]};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const POWER_CATEGORIES=['FEMENIL','VARONIL','MIXTO','35+','40+'];
const normalizeCategory=value=>String(value??'').trim().toLocaleUpperCase('es-MX');
const canonicalCategory=value=>POWER_CATEGORIES.find(c=>normalizeCategory(c)===normalizeCategory(value))||String(value??'').trim().toLocaleUpperCase('es-MX');
const tournamentCategories=tournamentId=>POWER_CATEGORIES;
function installUppercaseAdminFields(){if(document.getElementById('powerAdminUppercaseStyle'))return;const style=document.createElement('style');style.id='powerAdminUppercaseStyle';style.textContent=`#adminArea input:not([type=\"email\"]):not([type=\"password\"]):not([type=\"file\"]):not([type=\"date\"]):not([type=\"number\"]):not([type=\"url\"]),#adminArea select,#adminArea textarea{text-transform:uppercase;}#adminArea input[type=\"email\"],#adminArea input[type=\"password\"]{text-transform:none;}`;document.head.appendChild(style);}
function normalizeAdminForm(form){form.querySelectorAll('input,textarea').forEach(field=>{const type=(field.type||'text').toLowerCase();if(['email','password','file','date','number','url','time','hidden'].includes(type))return;field.value=field.value.toLocaleUpperCase('es-MX');});form.querySelectorAll('select[name=\"category\"]').forEach(field=>{field.value=canonicalCategory(field.value);});}
document.addEventListener('submit',event=>{if(event.target instanceof HTMLFormElement&&event.target.closest('#adminArea'))normalizeAdminForm(event.target);},true);
function wireTournamentCategoryForms(root){root.querySelectorAll('form[data-category-by-tournament]').forEach(form=>{const tournament=form.elements.tournament_id,category=form.elements.category;if(!tournament||!category)return;const update=()=>{const allowed=tournamentCategories(tournament.value);const current=normalizeCategory(category.value);category.innerHTML=(category.required?'<option value="">SELECCIONA CATEGORÍA</option>':'')+allowed.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');category.value=allowed.includes(current)?current:(category.required?'':allowed[0]||'');};tournament.addEventListener('change',update);update();});}
function powerTournamentLogo(tournament){
 const name=String(tournament?.name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(name.includes('monday')||name.includes('lunes'))return 'assets/tournaments/monday-night.png';
 if(name.includes('respect')||name.includes('jueves'))return 'assets/tournaments/respect-thursday.png';
 if(name.includes('thunder'))return 'assets/tournaments/thunder-thursday.png';
 if(name.includes('showtime')||name.includes('saturday')||name.includes('sabado'))return 'assets/tournaments/saturday-showtime.png';
 if(name.includes('acapulco'))return 'assets/tournaments/acapulco-pie-de-la-cuesta-2027.png';
 return '';
}

if(!sb){status.textContent='Primero configura supabase-config.js con la URL y la clave pública del proyecto.';document.querySelector('#loginForm button').disabled=true;}
document.getElementById('loginForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);status.textContent='Verificando acceso…';const {error}=await sb.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error){status.textContent='No se pudo iniciar sesión. Verifica tus datos y permisos.';return;}await loadAdmin();};
document.getElementById('logout').onclick=async()=>{await sb.auth.signOut();document.getElementById('adminArea').hidden=true;document.getElementById('loginForm').hidden=false;status.textContent='Sesión cerrada.'};
document.querySelectorAll('[data-pane]').forEach(b=>b.onclick=()=>{pane=b.dataset.pane;renderPane();requestAnimationFrame(()=>{const target=document.querySelector('.power-admin-content-head')||document.getElementById('adminContent');if(target){const top=target.getBoundingClientRect().top+window.scrollY-18;window.scrollTo({top:Math.max(0,top),behavior:'smooth'});}})});
async function loadAdmin(){installUppercaseAdminFields();const {data:{user}}=await sb.auth.getUser();if(!user){status.textContent='Sesión no válida.';return;}const {data:allowed,error}=await sb.from('admin_users').select('user_id').eq('user_id',user.id).maybeSingle();if(error||!allowed){await sb.auth.signOut();status.textContent='Esta cuenta no tiene permisos de administración.';return;}status.textContent='Sesión administrativa iniciada.';document.getElementById('loginForm').hidden=true;document.getElementById('adminArea').hidden=false;await fetchLists();}
async function fetchLists(){const readErrors=[];for(const t of ['tournaments','team_identities','teams','players','matches','player_team_memberships','match_round_counters','player_match_attendance','playmaker_awards','player_match_stats','seasons','season_editions','tournament_identities']){const query=sb.from(t).select('*');const ordered=query.order(t==='tournaments'?'name':t==='teams'?'name':t==='players'?'full_name':t==='matches'?'game_date':t==='match_round_counters'?'updated_at':t==='seasons'?'season_year':t==='season_editions'?'season_year':'created_at');const {data,error}=await ordered;if(error){cache[t]=[];readErrors.push(t+': '+error.message);continue;}cache[t]=data||[];}renderPane();if(readErrors.length){status.textContent='Aviso de lectura en Supabase: '+readErrors.join(' | ')+'. Las demás secciones se cargaron; revisa los permisos de las tablas indicadas.';}}
function select(name,rows){return `<label>${name}<select name="${name}" required>${rows.map(x=>`<option value="${x.id}">${esc(x.name||x.full_name)}</option>`).join('')}</select></label>`}
function formField(label,name,type='text',required=true){return `<label>${label}<input name="${name}" type="${type}" ${required?'required':''}></label>`}
async function uploadPlayerPhoto(file,playerId){
 if(!file) return null;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Usa una imagen JPG, PNG o WEBP.');
 if(file.size>5*1024*1024) throw new Error('La imagen debe pesar máximo 5 MB.');
 const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const path=`players/${playerId}/${Date.now()}.${ext}`;
 const {error}=await sb.storage.from('power-assets').upload(path,file,{upsert:true,contentType:file.type});
 if(error) throw error;
 const {data}=sb.storage.from('power-assets').getPublicUrl(path);
 return data.publicUrl;
}
async function uploadTeamLogo(file,teamId){
 if(!file) return null;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Usa una imagen JPG, PNG o WEBP.');
 if(file.size>5*1024*1024) throw new Error('La imagen debe pesar máximo 5 MB.');
 const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const path=`teams/${teamId}/${Date.now()}.${ext}`;
 const {error}=await sb.storage.from('power-assets').upload(path,file,{upsert:true,contentType:file.type});
 if(error) throw error;
 const {data}=sb.storage.from('power-assets').getPublicUrl(path);
 return data.publicUrl;
}
function printTeamRoster(teamId){
 const team=cache.teams.find(t=>String(t.id)===String(teamId));
 if(!team){status.textContent='No se encontró la inscripción del equipo.';return;}
 const identity=cache.team_identities.find(x=>String(x.id)===String(team.identity_id));
 const tournament=cache.tournaments.find(x=>String(x.id)===String(team.tournament_id));
 const roster=cache.player_team_memberships
  .filter(m=>String(m.team_id)===String(team.id)&&!m.end_date)
  .map(m=>({membership:m,player:cache.players.find(p=>String(p.id)===String(m.player_id))}))
  .filter(x=>x.player&&(x.player.player_status||'ACTIVO')==='ACTIVO')
  .sort((a,b)=>String(a.player.full_name||'').localeCompare(String(b.player.full_name||''),'es'));
 const teamLabel=team.name||identity?.name||'Equipo';
 const rows=Array.from({length:15},(_,i)=>{
  const item=roster[i];
  const p=item?.player;
  const photo=p?.photo_url?`<img src="${esc(p.photo_url)}" alt="">`:'';
  const membership=item?.membership;
  return `<tr><td class="num">${i+1}</td><td class="photo">${photo}</td><td class="name">${p?esc(p.full_name):''}</td><td class="jersey">${p&&p.jersey_number!==null&&p.jersey_number!==undefined?esc(p.jersey_number):''}</td><td class="pos">${p?esc(membership.position||''):''}</td>${Array.from({length:10},()=>'<td class="attendance"></td>').join('')}</tr>`;
 }).join('');
 const w=window.open('','_blank','width=1200,height=850');
 if(!w){status.textContent='El navegador bloqueó la ventana de impresión. Permite ventanas emergentes para este sitio.';return;}
 const title=identity?.name||team.name||'Equipo';
 const watermarkUrl=new URL('pfl-logo-watermark.png',window.location.href).href;
 w.document.open();
 w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Roster ${esc(title)}</title><style>
 @page{size:letter landscape;margin:0.28in}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.toolbar{display:flex;justify-content:flex-end;gap:8px;margin:0 0 10px}.toolbar button{padding:9px 16px;border:0;border-radius:6px;background:#171717;color:#fff;font-weight:700;cursor:pointer}.sheet{width:100%;position:relative;isolation:isolate}.sheet::before{content:'';position:absolute;z-index:0;pointer-events:none;left:50%;top:54%;transform:translate(-50%,-50%);width:min(66%,5.7in);height:5.7in;background:url('${watermarkUrl}') center/contain no-repeat;opacity:.25}.sheet>*{position:relative;z-index:1}.heading{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #111;padding-bottom:7px;margin-bottom:8px}.brand{font-size:10px;font-weight:800;letter-spacing:2px}.brand span{color:#9b741e}.title{font-size:20px;font-weight:900;margin-top:3px}.meta{font-size:10px;text-align:right;line-height:1.6}.meta strong{font-size:11px}.instructions{font-size:9px;margin:0 0 6px;color:#333}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #555;text-align:center;padding:2px;overflow:hidden}thead th{background:#e9e9e9;font-size:7px;height:25px;font-weight:800}.num{width:18px;font-size:8px}.photo{width:39px;height:31px}.photo img{width:27px;height:27px;object-fit:cover;border-radius:2px;display:block;margin:auto}.name{width:135px;text-align:left;padding-left:5px;font-size:8px;font-weight:700}.jersey{width:34px;font-size:8px}.pos{width:38px;font-size:8px}.attendance{height:31px;width:auto}.footer{display:flex;justify-content:space-between;margin-top:6px;font-size:8px;color:#555}.empty{color:#888;font-weight:400}@media screen{body{background:#eee;padding:18px}.sheet{background:#fff;padding:16px;max-width:1200px;margin:auto;box-shadow:0 2px 12px #0002}}@media print{.toolbar{display:none}.sheet{width:100%}}
 </style></head><body><div class="toolbar"><button onclick="window.print()">Imprimir / Guardar PDF</button><button onclick="window.close()">Cerrar</button></div><main class="sheet"><header class="heading"><div><div class="brand">POWER<span>+</span> · POWER FLAG LEAGUE</div><div class="title">CONTROL DE ASISTENCIAS</div></div><div class="meta"><strong>${esc(title)}</strong><br>${esc(tournament?.name||'Torneo')} · ${esc(canonicalCategory(team.category||''))}<br>Temporada ${esc(tournament?.season||'')}</div></header><p class="instructions">Marca una casilla por jugador en cada jornada o sesión. Plantilla: ${roster.length} jugador(es) activo(s). Se incluyen foto, nombre, número y posición. Formato de 15 jugadores y 10 controles de asistencia.</p><table><thead><tr><th class="num">#</th><th class="photo">FOTO</th><th class="name">NOMBRE DEL JUGADOR</th><th class="jersey">NÚM.</th><th class="pos">POS.</th>${Array.from({length:10},(_,i)=>`<th>ASIST. ${i+1}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><footer class="footer"><span>POWER+ · Registro interno del equipo</span><span>Responsable: ______________________________</span></footer></main></body></html>`);
 w.document.close();
 status.textContent=`Formato imprimible generado para ${title}.`;
}

async function powerCreateMatchImage(match){
 const home=cache.teams.find(t=>String(t.id)===String(match.home_team_id))||{};
 const away=cache.teams.find(t=>String(t.id)===String(match.away_team_id))||{};
 const tournament=cache.tournaments.find(t=>String(t.id)===String(match.tournament_id))||{};
 const W=1080,H=1440,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d');
 // Fondo aperlado oficial de POWER INFORMA. Se conserva intacta la composición de la ficha.
 const template=await new Promise((resolve,reject)=>{
  const im=new Image();
  im.onload=()=>resolve(im);
  im.onerror=()=>reject(new Error('No se pudo cargar assets/templates/power-informa-template.png'));
  im.src=new URL('/assets/templates/power-informa-template.png?v=20270101-clean-template',window.location.origin).href;
 });
 ctx.drawImage(template,0,0,W,H);
 // La marca de agua corresponde al TORNEO elegido al programar el partido.
 // No se usa el nombre de la edición ni la identidad/día del calendario.
 const tournamentLogoPath=powerTournamentLogo(tournament);
 if(tournamentLogoPath){
  const watermark=await new Promise(resolve=>{
   const im=new Image();
   // Logo local del proyecto: misma procedencia que POWER+, sin URL externa.
   im.onload=()=>resolve(im);
   im.onerror=()=>resolve(null);
   im.src=new URL('/'+tournamentLogoPath.replace(/^\/+/,''),window.location.origin).href;
  });
  if(watermark){
   ctx.save();
   ctx.globalAlpha=.20;
   const maxW=960,maxH=900;
   const scale=Math.min(maxW/watermark.width,maxH/watermark.height);
   const ww=watermark.width*scale,wh=watermark.height*scale;
   ctx.drawImage(watermark,(W-ww)/2,665-wh/2,ww,wh);
   ctx.restore();
  }
 }
 const gold='#9b6b16',goldLight='#6f4a0b',white='#171717',silver='#4b4b4b',muted='#4b4b4b';
 function goldFill(y1,y2){const g=ctx.createLinearGradient(0,y1,0,y2);g.addColorStop(0,'#9b6b16');g.addColorStop(.42,'#80540d');g.addColorStop(.72,'#5f3e08');g.addColorStop(1,'#9b6b16');return g;}
 function fit(text,maxWidth,size,weight='800'){let s=size;do{ctx.font=`${weight} ${s}px Impact,Arial,sans-serif`;if(ctx.measureText(text).width<=maxWidth||s<=22)break;s-=2;}while(s>20);}
 ctx.textAlign='center';ctx.textBaseline='alphabetic';
 // Cabecera editorial POWER+.
 ctx.fillStyle=goldFill(94,150);ctx.font='900 48px Impact,Arial,sans-serif';ctx.fillText('POWER+',540,145);
 ctx.fillStyle='#80570f';ctx.font='800 17px Arial,sans-serif';ctx.fillText('POWER FLAG LEAGUE  /  MATCH DAY',540,184);
 ctx.strokeStyle='rgba(215,173,78,.65)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(170,213);ctx.lineTo(910,213);ctx.stroke();
 const tournamentName=String(tournament.name||'POWER FLAG LEAGUE').toUpperCase();fit(tournamentName,900,58,'900');ctx.fillStyle=white;ctx.fillText(tournamentName,540,292);
 const category=String(match.category||'').toUpperCase();ctx.fillStyle=goldFill(315,360);ctx.font='800 36px Impact,Arial,sans-serif';ctx.fillText(category,540,350);
 // Línea de categoría y pequeño acento lateral.
 ctx.fillStyle='rgba(215,173,78,.75)';ctx.fillRect(470,380,140,3);
 async function loadLogo(url){if(!url)return null;return new Promise(resolve=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=url;});}
 const [homeLogo,awayLogo]=await Promise.all([loadLogo(home.logo_url),loadLogo(away.logo_url)]);
 // Placas discretas para equipos, manteniendo el contenido en primer plano.
 function teamPlate(x){const g=ctx.createLinearGradient(x-190,0,x+190,0);g.addColorStop(0,'rgba(255,255,255,.015)');g.addColorStop(.5,'rgba(215,173,78,.055)');g.addColorStop(1,'rgba(255,255,255,.015)');ctx.fillStyle=g;ctx.fillRect(x-190,455,380,430);ctx.strokeStyle='rgba(215,173,78,.24)';ctx.lineWidth=1;ctx.strokeRect(x-190,455,380,430);}
 teamPlate(285);teamPlate(795);
 function logo(im,x,y){if(im){const max=245,scale=Math.min(max/im.width,max/im.height);const w=im.width*scale,h=im.height*scale;ctx.save();ctx.shadowColor='rgba(0,0,0,.65)';ctx.shadowBlur=22;ctx.drawImage(im,x-w/2,y-h/2,w,h);ctx.restore();}else{ctx.fillStyle='#202222';ctx.beginPath();ctx.arc(x,y,112,0,Math.PI*2);ctx.fill();ctx.strokeStyle=gold;ctx.lineWidth=3;ctx.stroke();ctx.fillStyle=gold;ctx.font='900 70px Impact,Arial,sans-serif';ctx.fillText('PFL',x,y+24);}}
 logo(homeLogo,285,630);logo(awayLogo,795,630);
 ctx.fillStyle=goldFill(560,700);ctx.font='italic 900 102px Impact,Arial,sans-serif';ctx.fillText('VS',540,665);
 ctx.fillStyle=white;const hn=String(home.name||'LOCAL').toUpperCase(),an=String(away.name||'VISITANTE').toUpperCase();fit(hn,350,45,'900');ctx.fillText(hn,285,820);fit(an,350,45,'900');ctx.fillText(an,795,820);
 // Separador metálico y bloque de programación.
 ctx.strokeStyle='rgba(215,173,78,.72)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(130,930);ctx.lineTo(950,930);ctx.stroke();
 const matchLabel=match.match_type==='makeup'?'JUEGO DE REPOSICIÓN':match.match_type==='final'?'FINAL':match.match_type==='semifinal'?'SEMIFINAL':match.match_type==='playoffs'?'PLAYOFFS':`JORNADA ${match.round_number||1}`;
 ctx.fillStyle=goldFill(970,1020);ctx.font='900 42px Impact,Arial,sans-serif';ctx.fillText(matchLabel,540,1005);
 const date=match.game_date?new Date(`${match.game_date}T12:00:00`).toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Fecha por confirmar';
 fit(date.toUpperCase(),900,40,'900');ctx.fillStyle=white;ctx.fillText(date.toUpperCase(),540,1090);
 ctx.fillStyle=silver;ctx.font='800 38px Impact,Arial,sans-serif';ctx.fillText(match.game_time?`HORA ${match.game_time}`:'HORA POR CONFIRMAR',540,1165);
 ctx.fillStyle=white;ctx.font='800 36px Impact,Arial,sans-serif';ctx.fillText(match.field_name?`CAMPO ${String(match.field_name).toUpperCase()}`:'CAMPO POR CONFIRMAR',540,1235);
 ctx.strokeStyle='rgba(215,173,78,.3)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(300,1285);ctx.lineTo(780,1285);ctx.stroke();
 ctx.fillStyle=goldFill(1310,1355);ctx.font='900 30px Impact,Arial,sans-serif';ctx.fillText('POWER FLAG LEAGUE',540,1340);
 ctx.fillStyle='#80570f';ctx.font='700 13px Arial,sans-serif';ctx.fillText('PLAY WITH POWER',540,1372);
 const link=document.createElement('a');link.download=`POWER-MATCH-${hn.replace(/[^A-Z0-9]+/g,'-')}-VS-${an.replace(/[^A-Z0-9]+/g,'-')}.png`;link.href=canvas.toDataURL('image/png');link.click();
}
function powerShowMatchImageAction(match){
 const form=document.getElementById('f');if(!form)return;
 document.getElementById('powerMatchImageAction')?.remove();
 const box=document.createElement('div');box.id='powerMatchImageAction';box.style.cssText='grid-column:1/-1;margin-top:12px;padding:16px;border:1px solid #c8a84e;border-radius:12px;background:#11151b';
 box.innerHTML='<strong style="display:block;margin-bottom:8px;color:#e3c36a">PARTIDO GUARDADO</strong><p class="admin-note">Puedes crear la ficha vertical 3:4 para compartir con los equipos.</p><button type="button" class="action-button full" data-create-match-image>CREAR IMAGEN DEL PARTIDO</button><div class="admin-note" data-match-image-feedback aria-live="polite"></div>';
 form.insertAdjacentElement('afterend',box);
 box.querySelector('[data-create-match-image]').addEventListener('click',async e=>{const b=e.currentTarget,feedback=box.querySelector('[data-match-image-feedback]');b.disabled=true;b.textContent='GENERANDO IMAGEN…';try{await powerCreateMatchImage(match);feedback.textContent='Imagen generada. Si no comenzó la descarga, permite las descargas del navegador.';}catch(err){feedback.textContent='No se pudo generar la imagen: '+err.message;}finally{b.disabled=false;b.textContent='CREAR IMAGEN DEL PARTIDO';}});
}

function renderPane(){
 const el=document.getElementById('adminContent');
 document.querySelectorAll('[data-pane]').forEach(b=>b.classList.toggle('active',b.dataset.pane===pane));
 if(pane==='competition'){pane='__legacy_competition__';return renderPane();}
 if(pane==='tournaments'){pane='__legacy_competition__';return renderPane();}
 if(pane==='seasons'){pane='__legacy_competition__';return renderPane();}
 if(pane==='__legacy_competition__'){
  const editions=[...(cache.season_editions||[])].sort((a,b)=>Number(b.season_year)-Number(a.season_year)||Number(b.edition_number)-Number(a.edition_number));
  const openEditions=editions.filter(x=>x.status!=='CERRADA'&&String(x.edition_name||'').trim());
  const editionLabel=x=>`${String(x.edition_name||'').trim().toUpperCase()} — ${x.season_year}`;
  const stateLabel=x=>x==='ACTIVA'?'ACTIVA':x==='CERRADA'?'CERRADA':'EN PREPARACIÓN';
  const stateColor=x=>x==='ACTIVA'?'#83e0a7':x==='CERRADA'?'#e8c547':'#b9c2d0';
  const editionNames=['GENESIS','ASCENSION','DOMINION','LEGACY','UNBREAKABLE','GLORY','PRIMAVERA','OTOÑO'];
  const tournamentNames=['MONDAY NIGHT','RESPECT THURSDAY','THUNDER THURSDAY','SATURDAY SHOWTIME','ACAPULCO'];
  const tournamentSlogans=['THE GAME BEGINS HERE','EARN THE RESPECT','UNLEASH THE THUNDER','OWN THE SPOTLIGHT','PIE DE LA CUESTA'];
  const powerCategories=['FEMENIL','VARONIL','MIXTO','35+','40+'];
  const years=[...new Set([...cache.seasons.map(x=>Number(x.season_year)),...editions.map(x=>Number(x.season_year))])].sort((a,b)=>b-a);
  const yearGroups=years.map(year=>{
   const group=editions.filter(x=>Number(x.season_year)===year);
   if(!group.length)return '';
   return `<section class="data-row" style="display:block;margin:14px 0"><h3 style="margin:0 0 12px">TEMPORADA ${year}</h3>${group.map(x=>{
    const linked=cache.tournaments.filter(t=>String(t.season_edition_id)===String(x.id));
    const state=x.status||'BORRADOR';
    const list=linked.length?linked.map(t=>`<div style="padding:10px 0;border-top:1px solid #343434"><strong>${esc(t.name)}</strong>${t.slogan?`<small style="display:block;color:#b9c2d0">${esc(t.slogan)}</small>`:''}<small style="display:block;margin-top:5px;color:#d8b85b">Categorías: ${esc((Array.isArray(t.categories)&&t.categories.length?t.categories:POWER_CATEGORIES).join(' · '))}</small>${state!=='CERRADA'?`<button type="button" class="action-button danger" style="margin-top:8px" data-delete-tournament="${t.id}">Eliminar torneo</button>`:''}</div>`).join(''):'<small style="display:block;margin-top:10px;color:#b9c2d0">Todavía no hay torneos en esta edición.</small>';
    const controls=state==='CERRADA'?'<p class="admin-note" style="margin:12px 0 0;color:#e8c547;font-weight:700">Edición cerrada · historial protegido.</p>':`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" class="action-button" data-edit-edition-name="${x.id}">Editar nombre</button><button type="button" class="action-button" data-edition-status="${x.id}" data-next-status="ACTIVA" ${state==='ACTIVA'?'disabled':''}>Activar edición</button><button type="button" class="action-button danger" data-edition-status="${x.id}" data-next-status="CERRADA">Cerrar edición</button>${state!=='CERRADA'?`<button type="button" class="action-button danger" data-delete-edition="${x.id}">Eliminar edición de prueba</button>`:''}</div><form class="admin-form" data-edition-name-form="${x.id}" hidden style="margin-top:12px"><label>Nombre temático<input name="edition_name" list="powerEditionNames" value="${esc(x.edition_name||'')}" placeholder="Ej. GENESIS" required></label><button class="action-button full">Guardar nombre</button><button type="button" class="action-button" data-cancel-edition-name="${x.id}">Cancelar</button></form>`;
    return `<article class="data-row" style="display:block;margin:10px 0"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><strong style="font-size:1.05rem">${esc(editionLabel(x))}</strong><span class="admin-note" style="font-weight:800;color:${stateColor(state)}">${esc(stateLabel(state))}</span></div><small>${linked.length} torneo(s) · Inicio: ${esc(x.start_date||'Sin definir')} · Cierre: ${esc(x.end_date||'Sin definir')}</small><div style="margin-top:12px"><strong>TORNEOS DE ESTA EDICIÓN</strong>${list}</div>${controls}</article>`;
   }).join('')}</section>`;
  }).join('');
  el.innerHTML=`<p class="admin-note"><strong>ORGANIZACIÓN DE COMPETENCIAS.</strong> Completa un solo formulario para registrar la temporada, la edición y el primer torneo. Si la edición ya existe, se reutiliza y no se duplica. Cada torneo conserva su nombre y lema. Las categorías FEMENIL, VARONIL, MIXTO, 35+ y 40+ estarán disponibles al inscribir equipos.</p>
   <section class="data-row" style="display:block;margin:14px 0"><h3 style="margin:0 0 12px">CREAR Y ACTIVAR COMPETENCIA</h3><form id="createCompetitionForm" class="admin-form"><label>Año de temporada<input name="season_year" type="number" min="2000" max="2200" placeholder="Ej. 2027" required></label><label>Nombre de la edición<input name="edition_name" type="text" list="powerEditionNames" placeholder="Ej. GENESIS" required></label><datalist id="powerEditionNames">${editionNames.map(n=>`<option value="${n}">`).join('')}</datalist><label>Fecha de inicio<input name="start_date" type="date"></label><label>Fecha de cierre (opcional)<input name="end_date" type="date"></label><label>Nombre del torneo<input name="tournament_name" type="text" list="powerTournamentNames" placeholder="Ej. MONDAY NIGHT" required></label><datalist id="powerTournamentNames">${tournamentNames.map(n=>`<option value="${n}">`).join('')}</datalist><label>Lema del torneo<input name="slogan" type="text" list="powerTournamentSlogans" placeholder="Ej. THE GAME BEGINS HERE"></label><datalist id="powerTournamentSlogans">${tournamentSlogans.map(n=>`<option value="${n}">`).join('')}</datalist><label>Copiar configuración de torneo anterior<select name="copy_from"><option value="">No copiar · configurar manualmente</option>${cache.tournaments.map(t=>`<option value="${t.id}">${esc(t.name)} · ${esc(t.season||'')}</option>`).join('')}</select></label><fieldset class="admin-note" style="border:1px solid #555;border-radius:8px;padding:12px;margin:0;min-width:0"><legend style="font-weight:900;padding:0 5px">CATEGORÍAS QUE JUGARÁN ESTE TORNEO</legend><div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px">${powerCategories.map(c=>`<label style="display:flex;align-items:center;gap:7px"><input type="checkbox" name="categories" value="${c}" style="width:auto"> ${c}</label>`).join('')}</div><small style="display:block;margin-top:8px">Selecciona únicamente las categorías que participarán en esta competencia. Puedes elegir una o varias.</small></fieldset><label style="display:flex;align-items:center;gap:10px"><input name="activate" type="checkbox" checked style="width:auto"> Activar esta edición al guardar</label><button class="action-button full" type="submit">GUARDAR Y ACTIVAR COMPETENCIA</button><p id="competitionFormStatus" class="admin-note" aria-live="polite" style="margin:0"></p></form></section>
   <div class="admin-list"><h3>COMPETENCIAS REGISTRADAS</h3>${yearGroups||'<p class="admin-note">Todavía no hay ediciones registradas. Crea la primera arriba.</p>'}</div>`;
  const competitionForm=el.querySelector('#createCompetitionForm');
  competitionForm.elements.copy_from.addEventListener('change',()=>{const source=cache.tournaments.find(t=>String(t.id)===String(competitionForm.elements.copy_from.value));if(!source)return;competitionForm.elements.tournament_name.value=source.name||'';competitionForm.elements.slogan.value=source.slogan||'';competitionForm.querySelectorAll('input[name=categories]').forEach(box=>box.checked=(Array.isArray(source.categories)&&source.categories.length?source.categories:POWER_CATEGORIES).includes(box.value));});
  competitionForm.addEventListener('submit',async e=>{
   e.preventDefault();
   const button=competitionForm.querySelector('button[type="submit"]');
   const formStatus=competitionForm.querySelector('#competitionFormStatus');
   const originalLabel=button.textContent;
   const showError=(message)=>{formStatus.textContent=message;powerNotice(message,'error');};
   const resetButton=()=>{button.disabled=false;button.textContent=originalLabel;};
   try{
    const year=Number(competitionForm.elements.season_year.value);
    const editionName=String(competitionForm.elements.edition_name.value||'').trim().toUpperCase();
    const start=competitionForm.elements.start_date.value||null;
    const end=competitionForm.elements.end_date.value||null;
    const tournamentName=String(competitionForm.elements.tournament_name.value||'').trim();
    const slogan=String(competitionForm.elements.slogan.value||'').trim();
    const activate=competitionForm.elements.activate.checked;
    const selectedCategories=[...competitionForm.querySelectorAll('input[name=categories]:checked')].map(x=>x.value);
    if(!Number.isInteger(year)||year<2000||year>2200){showError('Captura un año válido entre 2000 y 2200.');return;}
    if(!editionName||!tournamentName){showError('Completa el nombre de la edición y del torneo.');return;}
    if(!selectedCategories.length){showError('Selecciona al menos una categoría para este torneo.');return;}
    if(start&&end&&end<start){showError('La fecha de cierre no puede ser anterior al inicio.');return;}
    const normName=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
    let tournamentIdentity=(cache.tournament_identities||[]).find(x=>normName(x.name)===normName(tournamentName));
    if(!tournamentIdentity){
     const createdIdentity=await sb.from('tournament_identities').insert({name:tournamentName,slogan:slogan||null}).select('*').single();
     if(createdIdentity.error){
      const refreshed=await sb.from('tournament_identities').select('*');
      if(refreshed.error)throw new Error(`No se pudo verificar la identidad existente: ${refreshed.error.message}`);
      tournamentIdentity=(refreshed.data||[]).find(x=>normName(x.name)===normName(tournamentName));
      if(!tournamentIdentity)throw new Error(`No se pudo registrar ni recuperar la identidad del torneo: ${createdIdentity.error.message}`);
      cache.tournament_identities=refreshed.data||[];
     }else{
      tournamentIdentity=createdIdentity.data;cache.tournament_identities.push(tournamentIdentity);
     }
    }
    if(slogan&&tournamentIdentity.slogan!==slogan){
     const updatedIdentity=await sb.from('tournament_identities').update({slogan}).eq('id',tournamentIdentity.id).select('*').single();
     if(updatedIdentity.error)throw new Error(`No se pudo actualizar el lema: ${updatedIdentity.error.message}`);
     tournamentIdentity=updatedIdentity.data;
    }
    let edition=editions.find(x=>String(x.tournament_identity_id)===String(tournamentIdentity.id)&&Number(x.season_year)===year&&normName(x.edition_name)===editionName);
    if(edition&&edition.status==='CERRADA'){showError('Esta edición está CERRADA y protegida. No se puede agregar un torneo.');return;}
    const existing=cache.tournaments.find(t=>String(t.season_edition_id)===String(edition?.id)&&String(t.name||'').trim().toLowerCase()===tournamentName.toLowerCase());
    if(existing){showError(`El torneo ${tournamentName} ya está registrado en ${editionName}. No se creó un duplicado.`);return;}
    if(activate&&editions.some(x=>String(x.tournament_identity_id)===String(tournamentIdentity.id)&&x.status==='ACTIVA'&&(!edition||String(x.id)!==String(edition.id)))){showError('Ya existe otra edición ACTIVA. Primero debes cerrarla antes de activar esta.');return;}
    button.disabled=true;button.textContent='GUARDANDO…';formStatus.textContent='Paso 1 de 3: verificando temporada…';
    formStatus.textContent='Paso 2 de 3: verificando edición…';
    if(!edition){
     const nextNumber=Math.max(0,...editions.filter(x=>Number(x.season_year)===year).map(x=>Number(x.edition_number)||0))+1;
     const result=await sb.from('season_editions').insert({season_year:year,edition_number:nextNumber,edition_name:editionName,start_date:start,end_date:end,status:'BORRADOR',tournament_identity_id:tournamentIdentity.id}).select('*').single();
     if(result.error)throw new Error(`La temporada existe, pero no se pudo crear la edición (${result.error.code||'sin código'}): ${result.error.message}`);
     edition=result.data;
    }
    if(activate&&edition.status!=='ACTIVA'){
     const result=await sb.from('season_editions').update({status:'ACTIVA',closed_at:null}).eq('id',edition.id).select('id,status').maybeSingle();
     if(result.error)throw new Error(`La edición existe, pero no se pudo activar (${result.error.code||'sin código'}): ${result.error.message}`);
     if(!result.data||result.data.status!=='ACTIVA')throw new Error('Supabase no confirmó la activación de la edición. Revisa los permisos RLS de administrador.');
     edition={...edition,status:'ACTIVA'};
    }
    formStatus.textContent='Paso 3 de 3: registrando torneo…';
    const payload={name:tournamentName,slogan:slogan||null,season:Number(edition.season_year),season_edition_id:edition.id,is_active:true,categories:selectedCategories};
    const inserted=await sb.from('tournaments').insert(payload).select('id,name,season,season_edition_id,is_active').single();
    if(inserted.error)throw new Error(`La edición ${editionName} está guardada${activate?' y activa':''}, pero el torneo NO se pudo registrar (${inserted.error.code||'sin código'}): ${inserted.error.message}`);
    if(!inserted.data||String(inserted.data.season_edition_id)!==String(edition.id)||inserted.data.is_active!==true)throw new Error('Supabase no confirmó que el torneo quedara activo y vinculado a la edición seleccionada.');
    formStatus.textContent=`✓ TORNEO REGISTRADO: ${tournamentName} · ${editionName} ${year}. Ya está guardado y activo.`;
    powerNotice(`✓ ${tournamentName} quedó registrado en ${editionName} ${year}.`);
    competitionForm.reset();
    competitionForm.elements.activate.checked=true;
    await fetchLists();
    const saved=cache.tournaments.some(t=>String(t.id)===String(inserted.data.id));
    if(!saved)formStatus.textContent=`El torneo fue insertado en Supabase, pero no se pudo volver a leer desde el panel. Revisa permisos de lectura. ID: ${inserted.data.id}`;
   }catch(error){
    showError(`No se completó el alta del torneo. ${error?.message||String(error)}`);
   }finally{resetButton();}
  });
  el.querySelectorAll('[data-edit-edition-name]').forEach(button=>button.addEventListener('click',()=>{const form=el.querySelector(`[data-edition-name-form="${button.dataset.editEditionName}"]`);if(form)form.hidden=!form.hidden;}));
  el.querySelectorAll('[data-cancel-edition-name]').forEach(button=>button.addEventListener('click',()=>{const form=el.querySelector(`[data-edition-name-form="${button.dataset.cancelEditionName}"]`);if(form)form.hidden=true;}));
  el.querySelectorAll('[data-edition-name-form]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const id=form.dataset.editionNameForm;const edition=editions.find(x=>String(x.id)===String(id));const name=form.elements.edition_name.value.trim().toUpperCase();if(!edition||!name)return;if(edition.status==='CERRADA'){status.textContent='La edición está cerrada y su identidad está protegida.';return;}if(editions.some(x=>String(x.id)!==String(id)&&Number(x.season_year)===Number(edition.season_year)&&String(x.edition_name||'').trim().toUpperCase()===name)){status.textContent='Ya existe una edición con ese nombre en esta temporada.';return;}const button=form.querySelector('button[type="submit"]');button.disabled=true;status.textContent='Actualizando nombre de edición…';const {error}=await sb.from('season_editions').update({edition_name:name}).eq('id',id);if(error){button.disabled=false;status.textContent=`No se pudo actualizar el nombre (${error.code||'sin código'}): ${error.message}`;return;}status.textContent=`Edición actualizada: ${name}.`;await fetchLists();}));
  el.querySelectorAll('[data-delete-tournament]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.deleteTournament;const tournament=cache.tournaments.find(t=>String(t.id)===String(id));if(!tournament)return;
   const edition=editions.find(x=>String(x.id)===String(tournament.season_edition_id));
   if(!edition||edition.status==='CERRADA'){status.textContent='No se puede eliminar un torneo de una edición cerrada. El historial está protegido.';return;}
   const teams=cache.teams.filter(x=>String(x.tournament_id)===String(id));const matches=cache.matches.filter(x=>String(x.tournament_id)===String(id));
   if(teams.length||matches.length){status.textContent=`No se puede eliminar ${tournament.name}: tiene ${teams.length} equipo(s) y ${matches.length} partido(s). Para conservar resultados e historial, cierra la edición en lugar de borrar el torneo.`;powerNotice(status.textContent,'error');return;}
   if(!confirm(`¿Eliminar el torneo ${tournament.name} de ${editionLabel(edition)}?

Esta acción solo está disponible porque no tiene equipos ni partidos registrados. No se borrará la edición.`))return;
   button.disabled=true;button.textContent='Eliminando…';status.textContent='Eliminando torneo…';
   try{
    const result=await sb.from('tournaments').delete().eq('id',id).select('id');
    if(result.error)throw result.error;
    if(!result.data||result.data.length!==1)throw new Error('Supabase no confirmó el borrado. Verifica los permisos RLS de administrador.');
    status.textContent=`Torneo ${tournament.name} eliminado. La edición se conservó.`;powerNotice(`✓ Torneo ${tournament.name} eliminado.`);await fetchLists();
   }catch(error){button.disabled=false;button.textContent='Eliminar torneo';status.textContent=`No se pudo eliminar el torneo: ${error.message||error}`;powerNotice(status.textContent,'error');}
  }));
  el.querySelectorAll('[data-delete-edition]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.deleteEdition;const edition=editions.find(x=>String(x.id)===String(id));if(!edition)return;
   if(edition.status==='CERRADA'){status.textContent='Esta edición está CERRADA y su historial está protegido. No se puede eliminar.';powerNotice(status.textContent,'error');return;}
   const linked=cache.tournaments.filter(t=>String(t.season_edition_id)===String(id));
   const teamCount=cache.teams.filter(team=>linked.some(t=>String(t.id)===String(team.tournament_id))).length;
   const matchCount=cache.matches.filter(match=>linked.some(t=>String(t.id)===String(match.tournament_id))).length;
   if(teamCount||matchCount){status.textContent=`No se puede eliminar ${editionLabel(edition)}: contiene ${linked.length} torneo(s), ${teamCount} equipo(s) y ${matchCount} partido(s). El historial debe conservarse.`;powerNotice(status.textContent,'error');return;}
   if(!confirm(`¿Eliminar la edición ${editionLabel(edition)}?

Se eliminarán únicamente la edición y sus torneos vacíos (${linked.length}). No hay equipos ni partidos asociados. Esta acción no se puede deshacer.

La edición está ${edition.status==='ACTIVA'?'ACTIVA':'EN PREPARACIÓN'}; confirma solo si es una edición de prueba que no debe pasar al histórico.`))return;
   button.disabled=true;button.textContent='Eliminando…';status.textContent='Eliminando torneos vacíos y edición…';
   for(const tournament of linked){const {error}=await sb.rpc('delete_tournament_complete',{p_tournament_id:tournament.id});if(error){status.textContent=`No se pudo eliminar ${tournament.name}: ${error.message}. La edición permanece para revisión.`;await fetchLists();return;}}
   const {error}=await sb.from('season_editions').delete().eq('id',id);
   if(error){status.textContent=`No se pudo eliminar la edición: ${error.message}`;await fetchLists();return;}
   status.textContent=`Edición ${editionLabel(edition)} eliminada.`;powerNotice('✓ Edición eliminada.');await fetchLists();
  }));
  el.querySelectorAll('[data-edition-status]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.editionStatus,next=button.dataset.nextStatus,edition=editions.find(x=>String(x.id)===String(id));
   if(!edition||edition.status==='CERRADA')return;
   if(next==='ACTIVA'&&editions.some(x=>String(x.tournament_identity_id)===String(edition.tournament_identity_id)&&x.status==='ACTIVA'&&String(x.id)!==String(id))){const message='Este torneo ya tiene otra edición ACTIVA. Pásala a BORRADOR o CERRADA antes de activar esta.';status.textContent=message;powerNotice(message,'error');return;}
   if(!confirm(`${next==='CERRADA'?'¿Cerrar':'¿Activar'} ${editionLabel(edition)}? Los datos históricos se conservarán.`))return;
   button.disabled=true;const originalText=button.textContent;button.textContent=next==='ACTIVA'?'Activando…':'Cerrando…';status.textContent=next==='ACTIVA'?'Activando edición…':'Cerrando edición…';
   try{
    const {data,error}=await sb.from('season_editions').update({status:next,closed_at:next==='CERRADA'?new Date().toISOString():null}).eq('id',id).select('id,status').single();
    if(error)throw error;
    if(!data||String(data.id)!==String(id)||data.status!==next)throw new Error('Supabase no confirmó el nuevo estado de la edición.');
    const successMessage=next==='ACTIVA'?`¡${editionLabel(edition)} se activó correctamente!`:`¡${editionLabel(edition)} se cerró correctamente!`;
    status.textContent=successMessage;powerNotice('✓ '+successMessage,'success');
    await fetchLists();
   }catch(error){
    const message=`No se pudo ${next==='ACTIVA'?'activar':'cerrar'} la edición (${error.code||'sin código'}): ${error.message||error}`;
    status.textContent=message;powerNotice('✕ '+message,'error');
   }finally{button.disabled=false;button.textContent=originalText;}
  }));
  return;
 }
 if(pane==='seasons'){
  const editions=[...(cache.season_editions||[])].sort((a,b)=>Number(b.season_year)-Number(a.season_year)||Number(b.edition_number)-Number(a.edition_number));
  const years=[...new Set([...cache.seasons.map(x=>Number(x.season_year)),...editions.map(x=>Number(x.season_year))])].sort((a,b)=>b-a);
  const editionNames=['GENESIS','ASCENSION','DOMINION','LEGACY','UNBREAKABLE','GLORY','PRIMAVERA','OTOÑO'];
  const editionLabel=x=>`${x.edition_name?x.edition_name+' · ':''}${x.season_year}`;
  const yearGroups=years.map(year=>{
   const yearEditions=editions.filter(x=>Number(x.season_year)===year);
   if(!yearEditions.length)return '';
   return `<section class="data-row" style="display:block;margin-top:14px"><h3 style="margin:0 0 12px">TEMPORADA ${year}</h3>${yearEditions.map(x=>{
    const linked=cache.tournaments.filter(t=>String(t.season_edition_id)===String(x.id));
    const state=x.status||'BORRADOR';
    const stateColor=state==='ACTIVA'?'#83e0a7':state==='CERRADA'?'#e8c547':'#b9c2d0';
    const tournamentList=linked.length?linked.map(t=>`<div style="padding:10px 0;border-top:1px solid #343434"><strong>${esc(t.name)}</strong>${t.slogan?`<small style="display:block;color:#b9c2d0">${esc(t.slogan)}</small>`:''}<small style="display:block;margin-top:5px;color:#d8b85b">Categorías: ${esc((Array.isArray(t.categories)&&t.categories.length?t.categories:POWER_CATEGORIES).join(' · '))}</small></div>`).join(''):'<small style="display:block;margin-top:10px;color:#b9c2d0">Todavía no hay torneos en esta edición.</small>';
    const controls=state==='CERRADA'
     ? `<p class="admin-note" style="margin:12px 0 0;color:#e8c547;font-weight:700">Edición cerrada · historial protegido · no se puede reabrir ni eliminar.</p>`
     : `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" class="action-button" data-edit-edition-name="${x.id}">Editar nombre</button><button type="button" class="action-button" data-edition-status="${x.id}" data-next-status="ACTIVA" ${state==='ACTIVA'?'disabled':''}>Activar</button><button type="button" class="action-button" data-edition-status="${x.id}" data-next-status="BORRADOR" ${state==='BORRADOR'?'disabled':''}>Pasar a borrador</button><button type="button" class="action-button danger" data-edition-status="${x.id}" data-next-status="CERRADA">Cerrar edición</button>${state==='BORRADOR'?`<button type="button" class="action-button danger" data-delete-edition="${x.id}">Eliminar edición de prueba</button>`:''}</div><form class="admin-form" data-edition-name-form="${x.id}" hidden style="margin-top:12px"><label>Nombre temático de la edición<input name="edition_name" list="powerEditionNames" value="${esc(x.edition_name||'')}" placeholder="Ej. GENESIS" required></label><button class="action-button full">Guardar nombre de edición</button><button type="button" class="action-button" data-cancel-edition-name="${x.id}">Cancelar</button></form>`;
    return `<article class="data-row" style="display:block;margin:10px 0"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><strong style="font-size:1.05rem">${esc(editionLabel(x))}</strong><span class="admin-note" style="font-weight:800;color:${stateColor}">${esc(state)}</span></div><small>${linked.length} torneo(s) · Inicio: ${esc(x.start_date||'Sin definir')} · Cierre: ${esc(x.end_date||'Sin definir')}</small><div style="margin-top:12px"><strong>TORNEOS DE ESTA EDICIÓN</strong>${tournamentList}</div>${controls}</article>`;
   }).join('')}</section>`;
  }).join('');
  el.innerHTML=`<p class="admin-note"><strong>Este apartado administra el calendario de temporadas y sus ediciones.</strong> Aquí defines el año (por ejemplo, 2027) y creas cada edición temática (GENESIS, ASCENSION, GLORY, etc.), además de asignarle fechas. El estado BORRADOR/ACTIVA/CERRADA solo controla el flujo administrativo; NO es el nombre de la edición ni debe aparecer como tal en el selector de Torneos. Aquí NO se crean torneos. Los torneos se crean en la pestaña Torneos y se vinculan a una de estas ediciones. Cerrar una edición protege su historial, no lo elimina.</p>
   <form id="f" class="admin-form">
    ${formField('Año de temporada','season_year','number')}
    <label>Nombre temático de la edición<input name="edition_name" list="powerEditionNames" placeholder="Ej. GENESIS" required></label>
    <datalist id="powerEditionNames">${editionNames.map(name=>`<option value="${name}">`).join('')}</datalist>
    <label>Fecha de inicio<input name="start_date" type="date"></label>
    <label>Fecha de cierre (opcional)<input name="end_date" type="date"></label>
    <button class="action-button full">Crear edición</button>
   </form>
   <div class="admin-list"><h3>ESTRUCTURA DE TEMPORADAS Y EDICIONES</h3>${yearGroups||'<p class="admin-note">Todavía no hay ediciones registradas. Crea la primera edición de una temporada.</p>'}</div>`;
  el.querySelectorAll('[data-edit-edition-name]').forEach(button=>button.addEventListener('click',()=>{const form=el.querySelector(`[data-edition-name-form="${button.dataset.editEditionName}"]`);if(form)form.hidden=!form.hidden;}));
  el.querySelectorAll('[data-cancel-edition-name]').forEach(button=>button.addEventListener('click',()=>{const form=el.querySelector(`[data-edition-name-form="${button.dataset.cancelEditionName}"]`);if(form)form.hidden=true;}));
  el.querySelectorAll('[data-edition-name-form]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const id=form.dataset.editionNameForm;const edition=editions.find(x=>String(x.id)===String(id));const name=form.elements.edition_name.value.trim().toUpperCase();if(!edition||!name)return;if(edition.status==='CERRADA'){status.textContent='La edición está cerrada y su identidad está protegida.';return;}status.textContent='Actualizando nombre de edición…';const {error}=await sb.from('season_editions').update({edition_name:name}).eq('id',id);if(error){status.textContent='No se pudo actualizar el nombre: '+error.message;return;}status.textContent=`Edición actualizada: ${name}.`;await fetchLists();}));
  el.querySelectorAll('[data-delete-edition]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.deleteEdition;const edition=editions.find(x=>String(x.id)===String(id));if(!edition)return;
   if(edition.status!=='BORRADOR'){status.textContent='Solo se pueden eliminar ediciones en estado BORRADOR. Las ediciones activas o cerradas están protegidas.';return;}
   const linked=cache.tournaments.filter(t=>String(t.season_edition_id)===String(id));
   const title=editionLabel(edition);const tournamentNames=linked.length?linked.map(t=>`• ${t.name}`).join('\n'):'(No tiene torneos vinculados)';
   if(!confirm(`ELIMINACIÓN DE EDICIÓN DE PRUEBA\n\n${title}\n\n${linked.length} torneo(s) vinculado(s):\n${tournamentNames}\n\nSe eliminarán esos torneos y sus datos asociados. Esta acción no se puede deshacer.\n\n¿Deseas continuar?`))return;
   const typed=prompt(`Para confirmar, escribe exactamente:\n${edition.edition_name||edition.season_year}`);if(typed===null)return;
   if(typed.trim()!==(edition.edition_name||String(edition.season_year))){status.textContent='La confirmación no coincide. No se eliminó nada.';return;}
   button.disabled=true;button.textContent='Eliminando edición…';status.textContent='Eliminando torneos de prueba vinculados…';
   for(const tournament of linked){const {error}=await sb.rpc('delete_tournament_complete',{p_tournament_id:tournament.id});if(error){status.textContent=`No se pudo eliminar ${tournament.name}: ${error.message}. La edición se conserva para revisar el problema.`;await fetchLists();return;}}
   const {error:editionError}=await sb.from('season_editions').delete().eq('id',id);if(editionError){status.textContent='Los torneos fueron procesados, pero no se pudo eliminar la edición: '+editionError.message;await fetchLists();return;}
   status.textContent=`Edición de prueba ${title} eliminada. Se conservaron los perfiles de jugadores y las demás ediciones.`;await fetchLists();
  }));
  el.querySelectorAll('[data-edition-status]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.editionStatus,next=button.dataset.nextStatus,edition=editions.find(x=>String(x.id)===String(id));if(!edition)return;
   if(edition.status==='CERRADA'){status.textContent='Esta edición está CERRADA y protegida. No se puede reabrir ni modificar.';return;}
   if(next==='ACTIVA'&&editions.some(x=>String(x.tournament_identity_id)===String(edition.tournament_identity_id)&&x.status==='ACTIVA'&&String(x.id)!==String(id))){status.textContent='Primero pasa la edición activa actual a BORRADOR o CERRADA.';return;}
   const title=editionLabel(edition);if(!confirm(`${next==='CERRADA'?'¿Cerrar':next==='ACTIVA'?'¿Activar':'¿Pasar a borrador'} ${title}? Los datos históricos no se eliminarán.`))return;
   button.disabled=true;status.textContent='Actualizando edición…';const payload={status:next,closed_at:next==='CERRADA'?new Date().toISOString():null};
   const {error}=await sb.from('season_editions').update(payload).eq('id',id);if(error){button.disabled=false;status.textContent='No se pudo actualizar la edición: '+error.message;return;}
   status.textContent=`${title} actualizada a ${next}.`;await fetchLists();
  }));
  return;
 }

 if(pane==='tournaments'){
  const allOpenEditions=(cache.season_editions||[])
   .filter(x=>x.status!=='CERRADA')
   .sort((a,b)=>Number(b.season_year)-Number(a.season_year)||Number(b.edition_number)-Number(a.edition_number));
  // A thematic edition must have its own name (GENESIS, GLORY, etc.).
  // Never disguise a missing name as a valid edition or show its workflow status here.
  const availableEditions=allOpenEditions.filter(x=>String(x.edition_name||'').trim());
  const unnamedEditions=allOpenEditions.filter(x=>!String(x.edition_name||'').trim());
  const editionLabel=x=>`${String(x.edition_name||'EDICIÓN SIN NOMBRE').trim().toUpperCase()} — ${x.season_year}`;
  const tournamentNames=['MONDAY NIGHT','RESPECT THURSDAY','THUNDER THURSDAY','SATURDAY SHOWTIME','ACAPULCO'];
  const tournamentSlogans=['THE GAME BEGINS HERE','EARN THE RESPECT','UNLEASH THE THUNDER','OWN THE SPOTLIGHT','PIE DE LA CUESTA'];
  const powerCategories=['FEMENIL','VARONIL','MIXTO','35+','40+'];
  const noEditions=!availableEditions.length;
  const editionNamesInline=['GENESIS','ASCENSION','DOMINION','LEGACY','UNBREAKABLE','GLORY','PRIMAVERA','OTOÑO'];
  const editionCards=allOpenEditions.map(x=>{const linked=cache.tournaments.filter(t=>String(t.season_edition_id)===String(x.id));const state=x.status||'BORRADOR';return `<article class="data-row" style="display:block;margin:10px 0"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><strong>${esc(editionLabel(x))}</strong><span style="font-weight:800;color:${state==='ACTIVA'?'#83e0a7':'#b9c2d0'}">${esc(state==='ACTIVA'?'ACTIVA':'EN PREPARACIÓN')}</span></div><small>${linked.length} torneo(s) vinculados</small><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${state!=='ACTIVA'?`<button type="button" class="action-button" data-activate-edition="${x.id}">Activar edición</button>`:''}<button type="button" class="action-button danger" data-delete-edition-inline="${x.id}">Eliminar edición</button></div></article>`}).join('');
  el.innerHTML=`<p class="admin-note"><strong>ADMINISTRACIÓN UNIFICADA.</strong> En esta pantalla puedes crear ediciones y registrar los torneos que pertenecen a ellas. La app pública muestra torneos activos vinculados a ediciones ACTIVAS o CERRADAS.</p>
   <section class="data-row" style="display:block;margin:14px 0"><h3>1. CREAR EDICIÓN</h3><form id="createEditionInline" class="admin-form"><label>Año<input name="season_year" type="number" min="2000" max="2200" placeholder="Ej. 2027" required></label><label>Nombre temático<input name="edition_name" type="text" list="powerEditionNamesInline" placeholder="Ej. GENESIS" required></label><datalist id="powerEditionNamesInline">${editionNamesInline.map(n=>`<option value="${n}">`).join('')}</datalist><label>Fecha de inicio<input name="start_date" type="date"></label><label>Fecha de cierre (opcional)<input name="end_date" type="date"></label><button class="action-button full" type="submit">CREAR EDICIÓN</button><p id="editionInlineStatus" class="admin-note"></p></form></section>
   <section class="data-row" style="display:block;margin:14px 0"><h3>EDICIONES DISPONIBLES</h3>${editionCards||'<p class="admin-note">No hay ediciones abiertas. Crea una arriba.</p>'}</section>
   <section class="data-row" style="display:block;margin:14px 0"><h3>2. REGISTRAR TORNEO</h3>   <form id="f" class="admin-form">
    <label>Nombre del torneo<input name="name" type="text" list="powerTournamentNames" placeholder="Ej. MONDAY NIGHT" required></label>
    <datalist id="powerTournamentNames">${tournamentNames.map(name=>`<option value="${name}">`).join('')}</datalist>
    <label>Lema<input name="slogan" type="text" list="powerTournamentSlogans" placeholder="Ej. THE GAME BEGINS HERE"></label>
    <datalist id="powerTournamentSlogans">${tournamentSlogans.map(name=>`<option value="${name}">`).join('')}</datalist>
    <label>Edición (GENESIS, GLORY, etc.)<select name="season_edition_id" required ${noEditions?'disabled':''}>
     <option value="">${noEditions?'Crea primero una edición arriba':'Selecciona la edición'}</option>
     ${availableEditions.map(x=>`<option value="${x.id}">${esc(editionLabel(x))}</option>`).join('')}
    </select></label>
    <div class="admin-note" style="margin:0"><strong>Categorías disponibles:</strong> FEMENIL · VARONIL · MIXTO · 35+ · 40+. Se asignan al inscribir cada equipo; no se crea un torneo separado por categoría.</div>
    <button class="action-button full" ${noEditions?'disabled':''}>Crear torneo</button>
   </form></section>
   ${noEditions?'<p class="admin-note" style="margin-top:12px">No se encontraron ediciones abiertas en Supabase. Crea una edición en el formulario superior y vuelve a seleccionar. No se creará ninguna edición automáticamente para evitar duplicados.</p>':''}
   <div class="admin-list"><h3>TORNEOS REGISTRADOS POR EDICIÓN</h3>${cache.tournaments.length?cache.tournaments.map(x=>{const edition=(cache.season_editions||[]).find(e=>String(e.id)===String(x.season_edition_id));const logo=powerTournamentLogo(x);const protectedEdition=edition?.status==='CERRADA';return `<article class="data-row" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><div style="width:112px;min-width:88px;flex:0 0 112px">${logo?`<img src="${logo}" alt="Logo ${esc(x.name)}" loading="lazy" style="width:100%;height:100px;object-fit:contain;background:#080a0e;border-radius:10px">`:'<div class="admin-note">POWER+</div>'}</div><div style="flex:1;min-width:180px"><strong>${esc(x.name)}</strong>${x.slogan?`<small style="display:block;color:#b9c2d0">${esc(x.slogan)}</small>`:''}<small style="display:block;margin-top:5px">${edition?esc(editionLabel(edition)):'Edición no vinculada'} · ${esc(x.season||'')}</small><small style="display:block;margin-top:4px;color:#d8b85b">FEMENIL · VARONIL · MIXTO · 35+ · 40+</small></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="action-button danger" data-delete-tournament-main="${x.id}" ${protectedEdition?'disabled':''}>Eliminar torneo</button></div></article>`}).join(''):'<p class="admin-note">Todavía no hay torneos registrados.</p>'}</div>`;
  const editionForm=el.querySelector('#createEditionInline');
  editionForm?.addEventListener('submit',async event=>{event.preventDefault();const f=editionForm,b=f.querySelector('button[type=submit]'),msg=f.querySelector('#editionInlineStatus');const year=Number(f.elements.season_year.value),name=String(f.elements.edition_name.value||'').trim().toUpperCase(),start=f.elements.start_date.value||null,end=f.elements.end_date.value||null;if(!Number.isInteger(year)||year<2000||year>2200){msg.textContent='Captura un año válido.';return;}if(!name){msg.textContent='Escribe el nombre de la edición.';return;}if(start&&end&&end<start){msg.textContent='La fecha de cierre no puede ser anterior al inicio.';return;}if(cache.season_editions.some(x=>Number(x.season_year)===year&&String(x.edition_name||'').trim().toUpperCase()===name)){msg.textContent='Esa edición ya existe en ese año. Selecciónala en el formulario de torneo.';return;}b.disabled=true;b.textContent='Creando…';try{if(!cache.seasons.some(x=>Number(x.season_year)===year)){const base=await sb.from('seasons').insert({season_year:year,status:'BORRADOR',start_date:start}).select('*').single();if(base.error)throw base.error;}const number=Math.max(0,...cache.season_editions.filter(x=>Number(x.season_year)===year).map(x=>Number(x.edition_number)||0))+1;const created=await sb.from('season_editions').insert({season_year:year,edition_number:number,edition_name:name,start_date:start,end_date:end,status:'BORRADOR'}).select('id').single();if(created.error)throw created.error;msg.textContent=`Edición ${name} ${year} creada correctamente.`;powerNotice(msg.textContent);await fetchLists();}catch(err){msg.textContent=`No se pudo crear la edición: ${err.message||err}`;powerNotice(msg.textContent,'error');}finally{b.disabled=false;b.textContent='CREAR EDICIÓN';}});
  el.querySelectorAll('[data-delete-edition-inline]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.deleteEditionInline;
   const edition=cache.season_editions.find(x=>String(x.id)===String(id));
   if(!edition)return;
   if(edition.status==='CERRADA'){
    const message='Esta edición está CERRADA y forma parte del histórico protegido. No se puede eliminar.';
    status.textContent=message;powerNotice(message,'error');return;
   }
   button.disabled=true;button.textContent='Verificando…';
   try{
    // Recheck in Supabase so a stale browser cache can never authorize deletion.
    const linkedResult=await sb.from('tournaments').select('id,name').eq('season_edition_id',id);
    if(linkedResult.error)throw linkedResult.error;
    const linked=linkedResult.data||[];
    if(linked.length){
     const message=`No se puede eliminar ${edition.edition_name} ${edition.season_year}: todavía tiene ${linked.length} torneo(s) vinculado(s). Elimina únicamente torneos de prueba sin actividad o conserva la edición para proteger el histórico.`;
     status.textContent=message;powerNotice(message,'error');button.disabled=false;button.textContent='Eliminar edición';return;
    }
    const title=`${edition.edition_name||'EDICIÓN'} — ${edition.season_year} · ${edition.edition_number}.ª EDICIÓN`;
    if(!confirm(`¿Eliminar la edición ${title}?

La edición no tiene torneos vinculados. Se eliminará únicamente este registro; la temporada/año y las demás ediciones permanecerán intactas.

Esta acción es para ediciones de prueba sin actividad histórica.`)){
     button.disabled=false;button.textContent='Eliminar edición';return;
    }
    button.textContent='Eliminando…';
    const deleted=await sb.from('season_editions').delete().eq('id',id).select('id');
    if(deleted.error)throw deleted.error;
    if(!deleted.data||deleted.data.length!==1)throw new Error('Supabase no confirmó la eliminación. Revisa los permisos de administrador.');
    const message=`Edición ${title} eliminada. La temporada y las demás ediciones se conservaron.`;
    status.textContent=message;powerNotice(message);await fetchLists();
   }catch(error){
    const message=`No se pudo eliminar la edición: ${error.message||error}`;
    status.textContent=message;powerNotice(message,'error');button.disabled=false;button.textContent='Eliminar edición';
   }
  }));
  el.querySelectorAll('[data-activate-edition]').forEach(button=>button.addEventListener('click',async()=>{const id=button.dataset.activateEdition,edition=cache.season_editions.find(x=>String(x.id)===String(id));if(!edition)return;if(cache.season_editions.some(x=>String(x.tournament_identity_id)===String(edition.tournament_identity_id)&&x.status==='ACTIVA'&&String(x.id)!==String(id))){const m='Este torneo ya tiene otra edición ACTIVA. Cierra o pasa a BORRADOR esa edición antes de activar esta.';status.textContent=m;powerNotice(m,'error');return;}if(!confirm(`¿Activar ${edition.edition_name} ${edition.season_year}?`))return;button.disabled=true;const result=await sb.from('season_editions').update({status:'ACTIVA',closed_at:null}).eq('id',id).select('id,status').single();if(result.error||result.data?.status!=='ACTIVA'){const m=`No se pudo activar la edición: ${result.error?.message||'Supabase no confirmó el cambio.'}`;status.textContent=m;powerNotice(m,'error');button.disabled=false;return;}status.textContent=`Edición ${edition.edition_name} activada correctamente.`;powerNotice(status.textContent);await fetchLists();}));
  el.querySelectorAll('[data-delete-tournament-main]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.deleteTournamentMain;
   const tournament=cache.tournaments.find(x=>String(x.id)===String(id));
   if(!tournament)return;
   const edition=cache.season_editions.find(x=>String(x.id)===String(tournament.season_edition_id));
   if(!edition||edition.status==='CERRADA'){const message='No se puede eliminar un torneo de una edición cerrada. El historial está protegido.';status.textContent=message;powerNotice(message,'error');return;}
   const registrations=cache.teams.filter(x=>String(x.tournament_id)===String(id));
   const games=cache.matches.filter(x=>String(x.tournament_id)===String(id));
   if(registrations.length||games.length){const message=`No se puede eliminar ${tournament.name}: tiene ${registrations.length} inscripción(es) y ${games.length} partido(s). Para proteger resultados y estadísticas, conserva el torneo y cierra su edición cuando corresponda.`;status.textContent=message;powerNotice(message,'error');return;}
   if(!confirm(`¿Eliminar definitivamente ${tournament.name} de ${editionLabel(edition)}?\n\nEl torneo no tiene equipos ni partidos asociados. La edición se conservará. Esta acción no se puede deshacer.`))return;
   button.disabled=true;button.textContent='Eliminando…';status.textContent='Eliminando torneo…';
   try{
    const result=await sb.from('tournaments').delete().eq('id',id).select('id');
    if(result.error)throw result.error;
    if(!result.data||result.data.length!==1)throw new Error('Supabase no confirmó el borrado. Verifica los permisos RLS de administrador.');
    status.textContent=`Torneo ${tournament.name} eliminado correctamente. La edición y los demás datos se conservaron.`;
    await fetchLists();
   }catch(error){button.disabled=false;button.textContent='Eliminar torneo';status.textContent=`No se pudo eliminar el torneo: ${error.message||error}`;powerNotice(status.textContent,'error');}
  }));

 }
 if(pane==='teams'){
  const identityCards=cache.team_identities.map(identity=>{
   const registrations=cache.teams.filter(t=>t.identity_id===identity.id);
   return `<div class="data-row team-identity-card"><div class="team-identity-head"><strong>${esc(identity.name)}</strong>${identity.logo_url?`<img src="${esc(identity.logo_url)}" alt="Escudo de ${esc(identity.name)}" style="width:76px;height:76px;object-fit:contain;display:block;margin:8px 0">`:''}</div><strong>Inscripciones</strong>${registrations.length?registrations.map(r=>{const tr=cache.tournaments.find(t=>t.id===r.tournament_id);return `<div class="team-registration-row"><small>${esc(tr?`${tr.name} · ${tr.season}`:'Torneo no identificado')} · ${esc(canonicalCategory(r.category))}</small><div class="team-registration-actions"><button type="button" class="action-button" data-print-roster="${r.id}">Imprimir roster</button><button type="button" class="action-button" data-edit-registration="${r.id}">Editar inscripción</button><button type="button" class="action-button danger" data-delete-registration="${r.id}">Eliminar inscripción</button></div><form class="admin-form" data-registration-edit-form="${r.id}" data-category-by-tournament hidden><label>Torneo<select name="tournament_id" required>${cache.tournaments.map(t=>`<option value="${t.id}" ${t.id===r.tournament_id?'selected':''}>${esc(t.name)} · ${t.season}</option>`).join('')}</select></label><label>Categoría<select name="category" required>${POWER_CATEGORIES.map(c=>`<option value="${c}" ${normalizeCategory(c)===normalizeCategory(r.category)?'selected':''}>${c}</option>`).join('')}</select></label><button class="action-button full">Guardar inscripción</button><button type="button" class="action-button" data-cancel-registration="${r.id}">Cancelar</button></form></div>`}).join(''):'<small>Sin inscripciones</small>'}<div class="team-registration-actions"><button type="button" class="action-button" data-edit-identity="${identity.id}">Editar equipo</button><button type="button" class="action-button danger" data-delete-identity="${identity.id}">Eliminar equipo</button></div><form class="admin-form" data-identity-edit-form="${identity.id}" hidden>${formField('Nombre del equipo','identity_name')}<button class="action-button full">Guardar nombre</button><button type="button" class="action-button" data-cancel-identity="${identity.id}">Cancelar</button></form><form class="admin-form" data-add-registration="${identity.id}" data-category-by-tournament><strong>Agregar inscripción</strong><label>Torneo<select name="tournament_id" required>${cache.tournaments.map(t=>`<option value="${t.id}">${esc(t.name)} · ${t.season}</option>`).join('')}</select></label><label>Categoría<select name="category" required><option value="">Selecciona categoría</option>${POWER_CATEGORIES.map(c=>`<option value="${c}">${c}</option>`).join('')}</select></label><button class="action-button full">Agregar inscripción</button></form><label>Subir/cambiar escudo<input type="file" accept="image/jpeg,image/png,image/webp" data-identity-logo="${identity.id}"></label></div>`;
  }).join('');
  el.innerHTML=`<form id="f" class="admin-form" data-category-by-tournament>${formField('Nombre del equipo','name')}<label>Torneo<select name="tournament_id" required>${cache.tournaments.map(t=>`<option value="${t.id}">${esc(t.name)} · ${t.season}</option>`).join('')}</select></label><label>Categoría<select name="category" required><option value="">Selecciona categoría</option>${POWER_CATEGORIES.map(c=>`<option value="${c}">${c}</option>`).join('')}</select></label><label>Escudo del equipo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp"></label><button class="action-button full">Registrar equipo o nueva inscripción</button></form><div class="admin-list">${identityCards||'<div class="empty-state">No hay equipos registrados.</div>'}</div>`;
  wireTournamentCategoryForms(el);
  el.querySelectorAll('[data-edit-identity]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.editIdentity;const form=el.querySelector(`[data-identity-edit-form="${id}"]`);const identity=cache.team_identities.find(x=>x.id===id);form.hidden=!form.hidden;if(identity)form.elements.identity_name.value=identity.name||'';}));
  el.querySelectorAll('[data-cancel-identity]').forEach(button=>button.addEventListener('click',()=>{el.querySelector(`[data-identity-edit-form="${button.dataset.cancelIdentity}"]`).hidden=true;}));
  el.querySelectorAll('[data-delete-identity]').forEach(button=>button.addEventListener('click',async()=>{const id=button.dataset.deleteIdentity;const identity=cache.team_identities.find(x=>String(x.id)===String(id));if(!identity)return;const registrations=cache.teams.filter(t=>String(t.identity_id)===String(id));if(registrations.length){status.textContent=`No se puede eliminar ${identity.name}: todavía tiene ${registrations.length} inscripción(es). Elimina o resuelve las inscripciones desde sus controles correspondientes; no se borrará su historial.`;return;}if(!confirm(`Vas a eliminar definitivamente el equipo ${identity.name}. No tiene inscripciones registradas. Esta acción no se puede deshacer. ¿Continuar?`))return;status.textContent='Eliminando equipo…';const {error}=await sb.from('team_identities').delete().eq('id',id);if(error){status.textContent='No se pudo eliminar el equipo: '+error.message;return;}status.textContent='Equipo eliminado correctamente.';await fetchLists();}));
  el.querySelectorAll('[data-identity-edit-form]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const id=form.dataset.identityEditForm;const name=form.elements.identity_name.value.trim();if(!name)return;status.textContent='Actualizando identidad del equipo…';const {error}=await sb.from('team_identities').update({name}).eq('id',id);if(error){status.textContent='No se pudo actualizar el equipo: '+error.message;return;}status.textContent='Equipo actualizado correctamente.';await fetchLists();}));
  el.querySelectorAll('[data-add-registration]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const identity_id=form.dataset.addRegistration;const tournament_id=form.elements.tournament_id.value;const category=canonicalCategory(form.elements.category.value);const identity=cache.team_identities.find(x=>x.id===identity_id);if(!identity||!tournament_id||!category)return;if(!tournamentCategories(tournament_id).includes(category)){status.textContent='Esa categoría no está habilitada para el torneo seleccionado.';return;}status.textContent='Agregando inscripción…';const {error}=await sb.from('teams').insert({identity_id,name:identity.name,logo_url:identity.logo_url,tournament_id,category});if(error){status.textContent=error.code==='23505'?'Ese equipo ya tiene una inscripción en ese torneo y categoría.':'No se pudo agregar la inscripción: '+error.message;return;}status.textContent='Inscripción agregada correctamente.';await fetchLists();}));
  el.querySelectorAll('[data-print-roster]').forEach(button=>button.addEventListener('click',()=>printTeamRoster(button.dataset.printRoster)));
  el.querySelectorAll('[data-edit-registration]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.editRegistration;const form=el.querySelector(`[data-registration-edit-form="${id}"]`);form.hidden=!form.hidden;}));
  el.querySelectorAll('[data-cancel-registration]').forEach(button=>button.addEventListener('click',()=>{el.querySelector(`[data-registration-edit-form="${button.dataset.cancelRegistration}"]`).hidden=true;}));
  el.querySelectorAll('[data-registration-edit-form]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const teamId=form.dataset.registrationEditForm;const tournament_id=form.elements.tournament_id.value;const category=canonicalCategory(form.elements.category.value);const current=cache.teams.find(t=>t.id===teamId);if(!current)return;if(!tournamentCategories(tournament_id).includes(category)){status.textContent='Esa categoría no está habilitada para el torneo seleccionado.';return;}if(current.tournament_id===tournament_id&&normalizeCategory(current.category)===normalizeCategory(category)){form.hidden=true;return;}status.textContent='Actualizando inscripción…';const {error}=await sb.rpc('power_update_team_registration',{p_team_id:teamId,p_tournament_id:tournament_id,p_category:category});if(error){status.textContent='No se pudo cambiar la inscripción: '+error.message;return;}status.textContent='Inscripción actualizada correctamente.';await fetchLists();}));
  el.querySelectorAll('[data-delete-registration]').forEach(button=>button.addEventListener('click',async()=>{const teamId=button.dataset.deleteRegistration;const team=cache.teams.find(t=>t.id===teamId);if(!team)return;const tr=cache.tournaments.find(t=>t.id===team.tournament_id);const label=`${team.name} · ${tr?`${tr.name} ${tr.season}`:'Torneo'} · ${team.category}`;if(!confirm(`Vas a eliminar la inscripción ${label}. También se eliminarán los partidos de esta inscripción y sus estadísticas asociadas. Los perfiles de jugadores y sus otras inscripciones/estadísticas se conservarán. ¿Continuar?`))return;status.textContent='Eliminando inscripción y sus partidos asociados…';const {error}=await sb.rpc('power_delete_team_registration',{p_team_id:teamId});if(error){status.textContent='No se pudo eliminar la inscripción: '+error.message;return;}status.textContent='Inscripción eliminada. Se conservaron los perfiles y demás estadísticas de los jugadores.';await fetchLists();}));
  el.querySelectorAll('[data-identity-logo]').forEach(input=>input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;try{status.textContent='Subiendo escudo…';const url=await uploadTeamLogo(file,input.dataset.identityLogo);const {error}=await sb.from('team_identities').update({logo_url:url}).eq('id',input.dataset.identityLogo);if(error)throw error;status.textContent='Escudo actualizado para todas las inscripciones.';await fetchLists();}catch(err){status.textContent='No se pudo actualizar el escudo: '+err.message;}}));
 }
 if(pane==='players'){
  const tournamentOptions=cache.tournaments.map(t=>`<option value="${t.id}">${esc(t.name)} · ${t.season}</option>`).join('');
  const playerOptions=cache.players.filter(p=>(p.player_status||'ACTIVO')==='ACTIVO').map(p=>`<option value="${p.id}">${esc(p.full_name)} · #${esc(p.jersey_number??'Sin número')}</option>`).join('');
  const filterTournaments=cache.tournaments.map(t=>`<option value="${t.id}" ${playerFilters.tournament===t.id?'selected':''}>${esc(t.name)} · ${t.season}</option>`).join('');
  const filterTeams=cache.teams.filter(t=>!playerFilters.tournament||t.tournament_id===playerFilters.tournament).filter(t=>!playerFilters.category||normalizeCategory(t.category)===normalizeCategory(playerFilters.category)).map(t=>`<option value="${t.id}" ${playerFilters.team===t.id?'selected':''}>${esc(t.name)} · ${esc(canonicalCategory(t.category||''))}</option>`).join('');
  const filteredPlayers=cache.players.filter(p=>{
   const memberships=cache.player_team_memberships.filter(m=>m.player_id===p.id);
   const matchesTournament=!playerFilters.tournament||memberships.some(m=>m.tournament_id===playerFilters.tournament);
   const matchesCategory=!playerFilters.category||memberships.some(m=>normalizeCategory(m.category)===normalizeCategory(playerFilters.category));
   const matchesTeam=!playerFilters.team||memberships.some(m=>m.team_id===playerFilters.team);
   const q=playerFilters.search.trim().toLowerCase();
   const matchesSearch=!q||p.full_name.toLowerCase().includes(q)||String(p.jersey_number??'').includes(q);
   return matchesTournament&&matchesCategory&&matchesTeam&&matchesSearch;
  });
  const playerCards=filteredPlayers.map(x=>{
   const memberships=cache.player_team_memberships.filter(m=>m.player_id===x.id);
   const labels=memberships.map(m=>{const t=cache.teams.find(t=>t.id===m.team_id);const tr=cache.tournaments.find(t=>t.id===m.tournament_id);return t&&tr?`${tr.name} · ${m.category} · ${t.name}`:''}).filter(Boolean);
   const isActive=(x.player_status||'ACTIVO')==='ACTIVO';
   return `<div class="data-row player-admin-card"><div class="player-admin-summary"><strong>${esc(x.full_name)}</strong><small>#${esc(x.jersey_number??'')}</small><span style="display:inline-block;padding:4px 9px;border-radius:20px;font-size:11px;font-weight:800;background:${isActive?'#123b2b':'#4a1717'};color:#fff">${isActive?'ACTIVO':'BAJA'}</span>${x.photo_url?`<img src="${esc(x.photo_url)}" alt="Foto de ${esc(x.full_name)}" class="player-admin-photo">`:''}<button type="button" class="action-button" data-edit-player="${x.id}">Editar jugador</button>${isActive?`<button type="button" class="action-button" data-open-player-transfer="${x.id}">Cambiar equipo</button><button type="button" class="action-button" data-open-player-baja="${x.id}">Dar de baja</button>`:`<button type="button" class="action-button" data-reactivate-player="${x.id}">Reactivar jugador</button>`}<button type="button" class="action-button danger" data-delete-player="${x.id}">Eliminar definitivamente</button></div><div class="player-admin-memberships">${labels.length?labels.map(label=>`<span>${esc(label)}</span>`).join(''):'<span>Sin asignaciones</span>'}</div>${!isActive?`<small style="color:#e7a3a3">Fecha de baja: ${esc(x.baja_date||'No registrada')}</small>`:''}<form class="admin-form player-baja-form" data-player-baja-form="${x.id}" hidden><label>Fecha de baja<input name="baja_date" type="date" required></label><button type="submit" class="action-button">Confirmar baja</button><button type="button" class="action-button" data-cancel-player-baja="${x.id}">Cancelar</button></form><form class="admin-form player-edit-form" data-player-edit-form="${x.id}" hidden>${formField('Nombre completo','edit_full_name')}${formField('Número','edit_jersey_number','number',false)}<label>Inscripción que deseas actualizar<select name="edit_membership_id"><option value="">Selecciona inscripción vigente</option>${memberships.filter(m=>!m.end_date).map(m=>{const t=cache.teams.find(t=>t.id===m.team_id);const tr=cache.tournaments.find(t=>t.id===m.tournament_id);return t&&tr?`<option value="${m.id}">${esc(tr.name)} · ${esc(canonicalCategory(m.category))} · ${esc(t.name)}</option>`:''}).join('')}</select></label><label>Equipo<select name="edit_team_id" disabled><option value="">Selecciona primero una inscripción</option></select></label><label>Posición<select name="edit_position"><option value="">Sin especificar</option><option value="QB">QB — Quarterback</option><option value="C">C — Centro</option><option value="WR">WR — Receptor</option><option value="R">R — Rusher</option><option value="DB">DB — Defensivo</option><option value="S">S — Safety</option></select></label><label>Fecha efectiva del cambio<input name="edit_effective_date" type="date"></label><small>Si cambias equipo o posición, se conservará la inscripción anterior en la trayectoria.</small><button class="action-button full">Guardar cambios</button><button type="button" class="action-button" data-cancel-player="${x.id}">Cancelar</button></form><form class="admin-form player-transfer-form" data-player-transfer-form="${x.id}" hidden><strong>Cambio de equipo · ${esc(x.full_name)}</strong><label>Inscripción vigente<select name="membership_id" required><option value="">Selecciona inscripción</option>${memberships.filter(m=>!m.end_date).map(m=>{const t=cache.teams.find(t=>t.id===m.team_id);const tr=cache.tournaments.find(t=>t.id===m.tournament_id);return t&&tr?`<option value="${m.id}">${esc(tr.name)} · ${esc(canonicalCategory(m.category))} · ${esc(t.name)}</option>`:''}).join('')}</select></label><label>Nuevo equipo<select name="new_team_id" required><option value="">Primero selecciona inscripción</option></select></label><label>Fecha efectiva del cambio<input name="effective_date" type="date" required></label><label>Posición en el nuevo equipo<select name="position"><option value="">Sin especificar</option><option value="QB">QB — Quarterback</option><option value="C">C — Centro</option><option value="WR">WR — Receptor</option><option value="R">R — Rusher</option><option value="DB">DB — Defensivo</option><option value="S">S — Safety</option></select></label><button type="submit" class="action-button full">Confirmar cambio de equipo</button><button type="button" class="action-button" data-cancel-player-transfer="${x.id}">Cancelar</button></form><label class="player-photo-upload">Subir/cambiar foto<input type="file" accept="image/jpeg,image/png,image/webp" data-player-photo="${x.id}"></label></div>`;
  }).join('');
  el.innerHTML=`<form id="f" class="admin-form">
  <label>Tipo de registro<select name="player_mode" id="playerMode"><option value="new">Registrar jugador nuevo</option><option value="existing">Asignar jugador ya registrado</option></select></label>
  <div id="newPlayerFields">${formField('Nombre completo','full_name')}${formField('Número','jersey_number','number',false)}<label>Fotografía del jugador<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
  <div id="existingPlayerFields" hidden><label>Seleccionar jugador existente<select name="existing_player_id" id="existingPlayer"><option value="">Selecciona un jugador</option>${playerOptions}</select></label></div>
  <label>Torneo<select name="tournament_id" id="playerTournament" required>${tournamentOptions}</select></label>
  <label>Categoría<select name="category" id="playerCategory" required><option value="">Primero selecciona torneo</option></select></label>
  <label>Equipo<select name="team_id" id="playerTeam" required><option value="">Primero selecciona torneo y categoría</option></select></label>
  <label>Posición en este equipo<select name="position"><option value="">Sin especificar</option><option value="QB">QB — Quarterback</option><option value="C">C — Centro</option><option value="WR">WR — Receptor</option><option value="R">R — Rusher</option><option value="DB">DB — Defensivo</option><option value="S">S — Safety</option></select></label>
  <button class="action-button full">Guardar jugador y asignación</button></form>
  <section class="player-manager">
   <h3>Plantillas y jugadores registrados</h3>
   <div class="player-filters">
    <label>Buscar jugador<input id="playerSearch" type="search" placeholder="Nombre o número" value="${esc(playerFilters.search)}"></label>
    <label>Torneo<select id="filterTournament"><option value="">Todos los torneos</option>${filterTournaments}</select></label>
    <label>Categoría<select id="filterCategory"><option value="">Todas las categorías</option>${POWER_CATEGORIES.map(c=>`<option value="${c}" ${normalizeCategory(playerFilters.category)===normalizeCategory(c)?'selected':''}>${c}</option>`).join('')}</select></label>
    <label>Equipo<select id="filterTeam"><option value="">Todos los equipos</option>${filterTeams}</select></label>
   </div>
   <p class="player-results-count">${filteredPlayers.length} de ${cache.players.length} jugadores</p>
   <div class="admin-list">${playerCards||'<div class="empty-state">No hay jugadores que coincidan con estos filtros.</div>'}</div>
  </section>`;
  const refreshPlayerFilters=()=>{playerFilters.tournament=document.getElementById('filterTournament').value;playerFilters.category=document.getElementById('filterCategory').value;playerFilters.team=document.getElementById('filterTeam').value;playerFilters.search=document.getElementById('playerSearch').value;renderPane();};
  document.getElementById('filterTournament').addEventListener('change',()=>{playerFilters.tournament=document.getElementById('filterTournament').value;playerFilters.team='';renderPane();});
  document.getElementById('filterCategory').addEventListener('change',()=>{playerFilters.category=document.getElementById('filterCategory').value;playerFilters.team='';renderPane();});
  document.getElementById('filterTeam').addEventListener('change',refreshPlayerFilters);
  document.getElementById('playerSearch').addEventListener('change',refreshPlayerFilters);
  el.querySelectorAll('[data-edit-player]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.editPlayer;const form=el.querySelector(`[data-player-edit-form="${id}"]`);const player=cache.players.find(x=>x.id===id);form.hidden=!form.hidden;form.elements.edit_full_name.value=player?.full_name||'';form.elements.edit_jersey_number.value=player?.jersey_number??'';form.elements.edit_membership_id.value='';form.elements.edit_team_id.innerHTML='<option value="">Selecciona primero una inscripción</option>';form.elements.edit_team_id.disabled=true;form.elements.edit_position.value='';form.elements.edit_effective_date.value='';}));
  el.querySelectorAll('[data-cancel-player]').forEach(button=>button.addEventListener('click',()=>{el.querySelector(`[data-player-edit-form="${button.dataset.cancelPlayer}"]`).hidden=true;}));
  el.querySelectorAll('[data-open-player-transfer]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.openPlayerTransfer;const form=el.querySelector(`[data-player-transfer-form="${id}"]`);form.hidden=!form.hidden;const now=new Date();form.elements.effective_date.value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');}));
  el.querySelectorAll('[data-cancel-player-transfer]').forEach(button=>button.addEventListener('click',()=>{el.querySelector(`[data-player-transfer-form="${button.dataset.cancelPlayerTransfer}"]`).hidden=true;}));
  el.querySelectorAll('[data-player-transfer-form]').forEach(form=>{const membershipEl=form.elements.membership_id,teamEl=form.elements.new_team_id;membershipEl.addEventListener('change',()=>{const m=cache.player_team_memberships.find(x=>x.id===membershipEl.value);const options=m?cache.teams.filter(t=>t.tournament_id===m.tournament_id&&normalizeCategory(t.category)===normalizeCategory(m.category)&&t.id!==m.team_id):[];teamEl.innerHTML=options.length?'<option value="">Selecciona nuevo equipo</option>'+options.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join(''):'<option value="">No hay otro equipo disponible</option>';});form.addEventListener('submit',async e=>{e.preventDefault();const playerId=form.dataset.playerTransferForm;const player=cache.players.find(p=>p.id===playerId);const old=cache.player_team_memberships.find(m=>m.id===membershipEl.value&&m.player_id===playerId&&!m.end_date);const newTeam=cache.teams.find(t=>t.id===teamEl.value);const effective=form.elements.effective_date.value;if(!player||!old||!newTeam||!effective){status.textContent='Completa la inscripción vigente, el nuevo equipo y la fecha efectiva.';return;}if(newTeam.tournament_id!==old.tournament_id||normalizeCategory(newTeam.category)!==normalizeCategory(old.category)){status.textContent='El nuevo equipo debe pertenecer al mismo torneo y categoría.';return;}if(old.start_date&&effective<=old.start_date){status.textContent='La fecha efectiva debe ser posterior al inicio de la inscripción actual.';return;}const d=new Date(effective+'T00:00:00');d.setDate(d.getDate()-1);const oldEnd=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');if(!confirm(`¿Cambiar a ${player.full_name} de equipo?

La inscripción anterior terminará el ${oldEnd} y comenzará con ${newTeam.name} el ${effective}. Se conservarán estadísticas y registros históricos.`))return;const submit=form.querySelector('button[type="submit"]');submit.disabled=true;submit.textContent='Guardando cambio…';status.textContent='Actualizando trayectoria del jugador…';const {error:closeError}=await sb.from('player_team_memberships').update({end_date:oldEnd}).eq('id',old.id);if(closeError){submit.disabled=false;submit.textContent='Confirmar cambio de equipo';status.textContent='No se pudo cerrar la inscripción anterior: '+closeError.message;return;}const {error:insertError}=await sb.from('player_team_memberships').insert({player_id:playerId,team_id:newTeam.id,tournament_id:old.tournament_id,category:old.category,position:form.elements.position.value||old.position||null,start_date:effective,end_date:null});if(insertError){await sb.from('player_team_memberships').update({end_date:null}).eq('id',old.id);submit.disabled=false;submit.textContent='Confirmar cambio de equipo';status.textContent='No se pudo crear la nueva inscripción; se restauró la inscripción anterior: '+insertError.message;return;}status.textContent='Cambio de equipo guardado. La inscripción anterior y su historial se conservaron.';await fetchLists();});});
  el.querySelectorAll('[data-open-player-baja]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.openPlayerBaja;const form=el.querySelector(`[data-player-baja-form="${id}"]`);const now=new Date();form.elements.baja_date.value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');form.hidden=!form.hidden;}));
  el.querySelectorAll('[data-cancel-player-baja]').forEach(button=>button.addEventListener('click',()=>{el.querySelector(`[data-player-baja-form="${button.dataset.cancelPlayerBaja}"]`).hidden=true;}));
  el.querySelectorAll('[data-player-baja-form]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const id=form.dataset.playerBajaForm;const button=form.querySelector('button[type="submit"]');const player=cache.players.find(p=>p.id===id);if(!player)return;if(!confirm(`¿Confirmas dar de baja a ${player.full_name}? Su perfil, estadísticas e historial se conservarán.`))return;const payload={player_status:'BAJA',baja_date:form.elements.baja_date.value,baja_reason:null};button.disabled=true;button.textContent='Procesando baja…';status.textContent='Registrando baja del jugador…';const {error}=await sb.from('players').update(payload).eq('id',id);if(error){button.disabled=false;button.textContent='Confirmar baja';status.textContent='No se pudo dar de baja al jugador: '+error.message;return;}status.textContent='Jugador dado de baja correctamente. Su historial y estadísticas se conservaron.';await fetchLists();}));
  el.querySelectorAll('[data-delete-player]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.deletePlayer;
   const player=cache.players.find(p=>p.id===id);
   if(!player)return;
   const first=confirm(`ELIMINACIÓN DEFINITIVA\n\nVas a eliminar a ${player.full_name} (#${player.jersey_number??'Sin número'}).\n\nTambién se eliminarán permanentemente sus inscripciones, estadísticas, asistencias, PLAYMAKERS, campeonatos y liderazgos asociados. Esta acción no se puede deshacer.\n\n¿Deseas continuar?`);
   if(!first)return;
   const typed=prompt(`Para confirmar, escribe exactamente el nombre del jugador:\n${player.full_name}`);
   if(typed!==player.full_name){status.textContent='Eliminación cancelada: el nombre no coincide.';return;}
   button.disabled=true;
   const original=button.textContent;
   button.textContent='Eliminando…';
   status.textContent=`Eliminando definitivamente a ${player.full_name} y su historial…`;
   const {data:deleted,error}=await sb.from('players').delete().eq('id',id).select('id');
   if(error){button.disabled=false;button.textContent=original;status.textContent='No se pudo eliminar al jugador: '+error.message;return;}
   if(!deleted||deleted.length===0){button.disabled=false;button.textContent=original;status.textContent='No se eliminó ningún registro. Verifica los permisos de administrador.';return;}
   let storageWarning='';
   try{
    const folder=`players/${id}`;
    const {data:files,error:listError}=await sb.storage.from('power-assets').list(folder,{limit:100});
    if(listError)throw listError;
    if(files?.length){const paths=files.map(file=>`${folder}/${file.name}`);const {error:removeError}=await sb.storage.from('power-assets').remove(paths);if(removeError)throw removeError;}
   }catch(storageError){storageWarning=' El registro y su historial se eliminaron, pero no se pudo limpiar la fotografía almacenada: '+storageError.message;}
   status.textContent=`Jugador ${player.full_name} eliminado definitivamente junto con sus registros asociados.${storageWarning}`;
   await fetchLists();
  }));
  el.querySelectorAll('[data-reactivate-player]').forEach(button=>button.addEventListener('click',async()=>{const id=button.dataset.reactivatePlayer;const player=cache.players.find(p=>p.id===id);if(!player)return;if(!confirm(`¿Deseas reactivar a ${player.full_name}?`))return;button.disabled=true;button.textContent='Reactivando…';status.textContent='Reactivando jugador…';const {error}=await sb.from('players').update({player_status:'ACTIVO',baja_date:null,baja_reason:null}).eq('id',id);if(error){button.disabled=false;button.textContent='Reactivar jugador';status.textContent='No se pudo reactivar al jugador: '+error.message;return;}status.textContent='Jugador reactivado correctamente.';await fetchLists();}));
  el.querySelectorAll('[data-player-edit-form]').forEach(form=>{
  const membershipEl=form.elements.edit_membership_id,teamEl=form.elements.edit_team_id;
  membershipEl.addEventListener('change',()=>{
    const m=cache.player_team_memberships.find(x=>String(x.id)===String(membershipEl.value));
    if(!m){
      teamEl.innerHTML='<option value="">Selecciona primero una inscripción</option>';
      teamEl.disabled=true;
      form.elements.edit_position.value='';
      return;
    }
    const teams=cache.teams.filter(t=>String(t.tournament_id)===String(m.tournament_id)&&normalizeCategory(t.category)===normalizeCategory(m.category));
    teamEl.innerHTML=teams.map(t=>`<option value="${t.id}" ${String(t.id)===String(m.team_id)?'selected':''}>${esc(t.name)}</option>`).join('');
    teamEl.disabled=!teams.length;
    form.elements.edit_position.value=m.position||'';
  });
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const id=form.dataset.playerEditForm;
    const full_name=form.elements.edit_full_name.value.trim();
    const raw=form.elements.edit_jersey_number.value;
    if(!full_name){status.textContent='Escribe el nombre completo.';return;}
    const membershipId=membershipEl.value;
    const current=membershipId?cache.player_team_memberships.find(m=>String(m.id)===String(membershipId)&&String(m.player_id)===String(id)&&!m.end_date):null;
    if(membershipId&&!current){status.textContent='No se encontró una inscripción vigente válida para este jugador. No se guardó ningún cambio.';return;}
    const selectedTeam=teamEl.value?cache.teams.find(t=>String(t.id)===String(teamEl.value)):null;
    if(membershipId&&!selectedTeam){status.textContent='Selecciona un equipo válido antes de guardar.';return;}
    const newPosition=form.elements.edit_position.value||null;
    const effective=form.elements.edit_effective_date.value;
    const changingEnrollment=!!current&&!!selectedTeam&&(String(selectedTeam.id)!==String(current.team_id)||(newPosition||null)!==(current.position||null));
    if(changingEnrollment){
      if(!effective){status.textContent='Indica la fecha efectiva del cambio de equipo o posición.';return;}
      if(current.start_date&&effective<=current.start_date){status.textContent='La fecha efectiva debe ser posterior al inicio de la inscripción actual.';return;}
      const d=new Date(effective+'T00:00:00');
      d.setDate(d.getDate()-1);
      const oldEnd=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
      if(!confirm(`¿Guardar los cambios de ${full_name}?\n\nLa inscripción actual terminará el ${oldEnd}. La nueva inscripción comenzará el ${effective}, conservando la trayectoria anterior.`))return;
      status.textContent='Guardando cambio de trayectoria…';
      const {error:closeError}=await sb.from('player_team_memberships').update({end_date:oldEnd}).eq('id',current.id);
      if(closeError){status.textContent='No se pudo cerrar la inscripción anterior: '+closeError.message;return;}
      const {error:insertError}=await sb.from('player_team_memberships').insert({player_id:id,team_id:selectedTeam.id,tournament_id:current.tournament_id,category:current.category,position:newPosition,start_date:effective,end_date:null});
      if(insertError){
        const {error:rollbackError}=await sb.from('player_team_memberships').update({end_date:null}).eq('id',current.id);
        status.textContent='No se pudo crear la nueva inscripción: '+insertError.message+(rollbackError?' Además, falló la restauración automática de la inscripción anterior: '+rollbackError.message:' La inscripción anterior fue restaurada.');
        return;
      }
    }
    status.textContent='Guardando datos del jugador…';
    const {error}=await sb.from('players').update({full_name,jersey_number:raw===''?null:Number(raw)}).eq('id',id);
    if(error){
      status.textContent=changingEnrollment?'La nueva inscripción se creó y la anterior se conservó, pero falló la actualización del nombre/número: '+error.message:'No se pudieron guardar nombre/número: '+error.message;
      await fetchLists();
      return;
    }
    status.textContent=changingEnrollment?'Cambio de equipo/posición guardado y trayectoria conservada.':'Datos del jugador actualizados. No se realizó ningún cambio de equipo o posición.';
    await fetchLists();
  });
});
  el.querySelectorAll('[data-player-photo]').forEach(input=>input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;try{status.textContent='Subiendo fotografía…';const url=await uploadPlayerPhoto(file,input.dataset.playerPhoto);const {error}=await sb.from('players').update({photo_url:url}).eq('id',input.dataset.playerPhoto);if(error)throw error;status.textContent='Fotografía actualizada correctamente.';await fetchLists();}catch(err){status.textContent='No se pudo actualizar la fotografía: '+err.message;}}));
  const modeEl=document.getElementById('playerMode'),newFields=document.getElementById('newPlayerFields'),existingFields=document.getElementById('existingPlayerFields'),existingPlayerEl=document.getElementById('existingPlayer');
  const updatePlayerMode=()=>{const isNew=modeEl.value==='new';newFields.hidden=!isNew;existingFields.hidden=isNew;newFields.querySelectorAll('input').forEach(input=>input.required=isNew&&input.name==='full_name');existingPlayerEl.required=!isNew;};
  modeEl.addEventListener('change',updatePlayerMode);updatePlayerMode();
  const tournamentEl=document.getElementById('playerTournament'),categoryEl=document.getElementById('playerCategory'),teamEl=document.getElementById('playerTeam');
  const updateCategoriesAndTeams=()=>{const tr=cache.tournaments.find(t=>String(t.id)===String(tournamentEl.value));const cats=POWER_CATEGORIES;categoryEl.innerHTML='<option value="">Selecciona categoría</option>'+cats.map(c=>`<option value="${c}">${c}</option>`).join('');teamEl.innerHTML='<option value="">Primero selecciona categoría</option>';teamEl.disabled=true;};
  const updateTeams=()=>{const matches=cache.teams.filter(t=>t.tournament_id===tournamentEl.value&&normalizeCategory(t.category)===normalizeCategory(categoryEl.value));teamEl.innerHTML=matches.length?matches.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join(''):'<option value="">No hay equipos para este torneo y categoría</option>';teamEl.disabled=!matches.length;};
  tournamentEl.addEventListener('change',updateCategoriesAndTeams);categoryEl.addEventListener('change',updateTeams);updateCategoriesAndTeams();
 }
 if(pane==='matches'){
  const matchTournamentOptions=cache.tournaments.map(t=>`<option value="${t.id}">${esc(t.name)} · ${t.season}</option>`).join('');
  const teamName=id=>cache.teams.find(t=>t.id===id)?.name||'Equipo';
  const tournamentName=id=>cache.tournaments.find(t=>t.id===id)?.name||'Torneo';
  const matchRows=cache.matches.slice().sort((a,b)=>(b.game_date||'').localeCompare(a.game_date||''));
  const rosterForMatch=m=>cache.player_team_memberships.filter(x=>x.tournament_id===m.tournament_id&&normalizeCategory(x.category)===normalizeCategory(m.category)&&[m.home_team_id,m.away_team_id].includes(x.team_id)&&(!x.start_date||!m.game_date||x.start_date<=m.game_date)&&(!x.end_date||!m.game_date||x.end_date>=m.game_date)).map(x=>({...x,player:cache.players.find(p=>p.id===x.player_id)})).filter(x=>x.player&&((x.player.player_status||'ACTIVO')==='ACTIVO'||(x.player.baja_date&&m.game_date&&x.player.baja_date>m.game_date)));
  const attendanceMarkup=m=>{const roster=rosterForMatch(m);const existing=cache.player_match_attendance.filter(a=>a.match_id===m.id);const currentAward=cache.playmaker_awards.find(a=>a.match_id===m.id);return `<details style="grid-column:1/-1;margin:8px 0;padding:12px;border:1px solid #394150;border-radius:10px"><summary style="cursor:pointer;font-weight:800">Asistencia, estadísticas y PLAYMAKER (${roster.length} jugadores)</summary><p class="admin-note">Marca PRESENTE a quienes participaron. Captura sus números individuales; se guardarán por jugador y partido, sin duplicar registros.</p>${roster.length?roster.map(x=>{const saved=existing.find(a=>a.player_id===x.player_id);const stats=cache.player_match_stats.find(a=>a.match_id===m.id&&a.player_id===x.player_id)||{};const team=cache.teams.find(t=>t.id===x.team_id)?.name||'Equipo';return `<div style="padding:10px 0;border-bottom:1px solid #303744"><label style="display:flex;align-items:center;justify-content:space-between;gap:12px">${esc(x.player.full_name)} · ${esc(team)}<select name="attendance_${x.player_id}" data-attendance-player="${x.player_id}" data-attendance-team="${x.team_id}" style="max-width:190px"><option value="NO REGISTRADO" ${(!saved||saved.attendance_status==='NO REGISTRADO')?'selected':''}>NO REGISTRADO</option><option value="PRESENTE" ${saved?.attendance_status==='PRESENTE'?'selected':''}>PRESENTE</option><option value="AUSENTE" ${saved?.attendance_status==='AUSENTE'?'selected':''}>AUSENTE</option><option value="JUSTIFICADO" ${saved?.attendance_status==='JUSTIFICADO'?'selected':''}>JUSTIFICADO</option></select></label><div style="display:grid;grid-template-columns:repeat(4,minmax(90px,1fr));gap:8px;margin-top:8px">${[['Pases TD','passing_touchdowns'],['Carreras TD','rushing_touchdowns'],['TD por recepción','receiving_touchdowns'],['Intercepciones','interceptions'],['Sacks','sacks']].map(([label,key])=>`<label style="font-size:12px">${label}<input type="number" min="0" step="1" value="${Number(stats[key]||0)}" data-player-stat="${key}" data-stat-player="${x.player_id}" data-stat-team="${x.team_id}" style="width:100%;box-sizing:border-box"></label>`).join('')}</div><label style="display:flex;align-items:center;gap:8px;margin-top:8px;color:#f0cf62;font-weight:700"><input type="checkbox" data-player-ejected data-ejected-player="${x.player_id}" ${stats.ejected?'checked':''}> EXPULSADO EN ESTE ENCUENTRO</label></div>`}).join(''):'<p class="admin-note">No se encontraron inscripciones vigentes para los equipos de este partido.</p>'}<label>PLAYMAKER del encuentro<select name="playmaker_player_id"><option value="">Sin PLAYMAKER asignado</option>${roster.map(x=>`<option value="${x.player_id}" ${currentAward?.player_id===x.player_id?'selected':''}>${esc(x.player.full_name)} · ${esc(cache.teams.find(t=>t.id===x.team_id)?.name||'Equipo')}</option>`).join('')}</select></label><label>Oficial que determinó el PLAYMAKER<input name="official_name" type="text" value="${esc(currentAward?.official_name||'')}" placeholder="Nombre del oficial (opcional)"></label></details>`;};
  el.innerHTML=`<p class="admin-note">Los partidos de temporada regular reciben automáticamente la jornada vigente de su torneo y categoría. Al terminar de programar esa jornada, usa «Avanzar jornada». Los juegos de reposición conservan la jornada original.</p>
  <form id="f" class="admin-form">
   <label>Torneo<select name="tournament_id" id="matchTournament" required><option value="">Selecciona torneo</option>${matchTournamentOptions}</select></label>
   <label>Categoría<select name="category" id="matchCategory" required><option value="">Selecciona categoría</option>${POWER_CATEGORIES.map(c=>`<option value="${c}">${c}</option>`).join('')}</select></label>
   <label>Tipo de partido<select name="match_type" id="matchType"><option value="regular">Temporada regular</option><option value="makeup">Juego de reposición</option><option value="playoffs">Playoffs</option><option value="semifinal">Semifinal</option><option value="final">Final</option></select></label>
   <label id="roundWrap">Jornada actual<select id="roundSelect" disabled><option>Selecciona torneo y categoría</option></select></label>
   <label id="makeupRoundWrap" hidden>Jornada original del partido<select name="round_number" id="makeupRound"><option value="">Selecciona jornada</option></select></label>
   <div id="roundInfo" class="admin-note">La jornada se asignará automáticamente al guardar.</div>
   <label>Equipo local<select name="home_team_id" id="matchHomeTeam" required disabled><option value="">Primero selecciona torneo y categoría</option></select></label>
   <label>Equipo visitante<select name="away_team_id" id="matchAwayTeam" required disabled><option value="">Primero selecciona equipo local</option></select></label>
   ${formField('Fecha','game_date','date')}
   ${formField('Hora','game_time','time',false)}
   ${formField('Campo','field_name','text',false)}
   <div style="grid-column:1/-1"><strong style="display:block;margin:8px 0">Oficiales del partido (máximo 4)</strong><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${[1,2,3,4].map(n=>`<label>Oficial ${n}<input name="official_${n}" type="text" maxlength="120" placeholder="Nombre del oficial ${n}"></label>`).join('')}</div><small class="admin-note">Captura de 1 a 4 nombres. Los campos pueden quedar vacíos.</small></div>
   <button class="action-button full">Guardar partido</button>
  </form>
  <div class="admin-list" style="margin-top:24px"><h3>Partidos programados</h3>${matchRows.length?matchRows.map(m=>`<div class="data-row" style="display:block"><strong>${esc(teamName(m.home_team_id))} vs ${esc(teamName(m.away_team_id))}</strong><small>${esc(tournamentName(m.tournament_id))} · ${esc(canonicalCategory(m.category))} · ${esc(m.match_type==='makeup'?'REPOSICIÓN':m.match_type==='playoffs'?'PLAYOFFS':m.match_type==='semifinal'?'SEMIFINAL':m.match_type==='final'?'FINAL':'TEMPORADA REGULAR')} · ${m.round_number?`Jornada ${m.round_number} · `:''}${esc(m.game_date||'Fecha pendiente')} · ${esc(m.game_time||'Hora pendiente')} · ${esc(m.field_name||'Campo pendiente')}</small><form class="admin-form" data-score-form="${m.id}" style="margin-top:10px"><label>Marcador local<input name="home_score" type="number" min="0" value="${m.home_score??''}" placeholder="Pendiente"></label><label>Marcador visitante<input name="away_score" type="number" min="0" value="${m.away_score??''}" placeholder="Pendiente"></label><label>Estado<select name="status"><option value="scheduled" ${m.status==='scheduled'?'selected':''}>Pendiente</option><option value="completed" ${m.status==='completed'?'selected':''}>Finalizado</option><option value="cancelled" ${m.status==='cancelled'?'selected':''}>Cancelado</option></select></label><div style="grid-column:1/-1"><strong style="display:block;margin:8px 0">Oficiales del partido (máximo 4)</strong><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${[1,2,3,4].map((n)=>`<label>Oficial ${n}<input name="official_${n}" type="text" maxlength="120" value="${esc(Array.isArray(m.officials)?(m.officials[n-1]||''):'')}" placeholder="Nombre del oficial ${n}"></label>`).join('')}</div><small class="admin-note">Puedes agregar, corregir o quitar nombres. Los campos vacíos no se mostrarán públicamente.</small></div>${attendanceMarkup(m)}<button type="submit" class="action-button">Guardar resultado y asistencia</button><div class="score-feedback" aria-live="polite" style="grid-column:1/-1;font-weight:700;min-height:1.2em"></div></form></div>`).join(''):'<p class="admin-note">Todavía no hay partidos programados.</p>'}</div>`;
  const tournamentEl=document.getElementById('matchTournament'),categoryEl=document.getElementById('matchCategory'),homeEl=document.getElementById('matchHomeTeam'),awayEl=document.getElementById('matchAwayTeam'),typeEl=document.getElementById('matchType'),roundSelect=document.getElementById('roundSelect'),roundWrap=document.getElementById('roundWrap'),makeupWrap=document.getElementById('makeupRoundWrap'),makeupRound=document.getElementById('makeupRound'),roundInfo=document.getElementById('roundInfo');
  let activeRound=1;
  const currentCounter=()=>cache.match_round_counters.find(x=>x.tournament_id===tournamentEl.value&&normalizeCategory(x.category)===normalizeCategory(categoryEl.value));
  const getRounds=()=>[...new Set(cache.matches.filter(m=>m.tournament_id===tournamentEl.value&&normalizeCategory(m.category)===normalizeCategory(categoryEl.value)&&m.round_number).map(m=>Number(m.round_number)))].sort((a,b)=>a-b);
  const updateRound=async()=>{
   const counter=currentCounter();activeRound=counter?.current_round||1;
   roundSelect.innerHTML=`<option>Jornada ${activeRound} (automática)</option>`;
   const existing=getRounds();const available=[...new Set([...Array.from({length:activeRound},(_,i)=>i+1),...existing])].sort((a,b)=>a-b);makeupRound.innerHTML='<option value="">Selecciona jornada original</option>'+available.map(n=>`<option value="${n}">Jornada ${n}</option>`).join('');
   roundInfo.textContent=`La temporada regular se guardará como Jornada ${activeRound}. Para reponer un partido, selecciona su jornada original.`;
  };
  const matchingTeams=()=>cache.teams.filter(t=>t.tournament_id===tournamentEl.value&&normalizeCategory(t.category)===normalizeCategory(categoryEl.value));
  const updateHomeTeams=()=>{const list=matchingTeams();homeEl.innerHTML=list.length?'<option value="">Selecciona equipo local</option>'+list.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join(''):'<option value="">No hay equipos en esta categoría</option>';homeEl.disabled=!list.length;awayEl.innerHTML='<option value="">Primero selecciona equipo local</option>';awayEl.disabled=true;};
  const updateAwayTeams=()=>{const list=matchingTeams().filter(t=>t.id!==homeEl.value);awayEl.innerHTML=list.length?'<option value="">Selecciona equipo visitante</option>'+list.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join(''):'<option value="">No hay otro equipo disponible</option>';awayEl.disabled=!list.length;};
  const updateType=()=>{const makeup=typeEl.value==='makeup';roundWrap.hidden=!['regular','makeup'].includes(typeEl.value);makeupWrap.hidden=!makeup;roundSelect.disabled=true;roundInfo.hidden=!['regular','makeup'].includes(typeEl.value);};
  tournamentEl.addEventListener('change',()=>{updateHomeTeams();updateRound();});categoryEl.addEventListener('change',()=>{updateHomeTeams();updateRound();});homeEl.addEventListener('change',updateAwayTeams);typeEl.addEventListener('change',updateType);updateType();
  el.querySelectorAll('[data-score-form]').forEach(form=>form.addEventListener('submit',async e=>{
   e.preventDefault();
   const id=form.dataset.scoreForm,button=form.querySelector('button[type="submit"]'),feedback=form.querySelector('.score-feedback');
   const fd=new FormData(form),hs=fd.get('home_score'),as=fd.get('away_score'),st=fd.get('status');
   if(st==='completed'&&(hs===''||as==='')){feedback.textContent='Para finalizar el partido debes capturar ambos marcadores.';feedback.style.color='#ffb3b3';powerNotice('Faltan los dos marcadores para finalizar el partido.','error');return;}
   const officials=[1,2,3,4].map(n=>String(fd.get(`official_${n}`)||'').trim()).filter(Boolean);
   const payload={home_score:hs===''?null:Number(hs),away_score:as===''?null:Number(as),status:st,officials};
   const original=button.textContent;button.disabled=true;button.textContent='Guardando resultado…';feedback.textContent='Guardando resultado…';feedback.style.color='#d7dce5';
   try{
    const {error}=await sb.from('matches').update(payload).eq('id',id);
    if(error)throw error;
    if(st==='completed'){
     const attendanceRows=[...form.querySelectorAll('[data-attendance-player]')].map(sel=>({match_id:id,player_id:sel.dataset.attendancePlayer,team_id:sel.dataset.attendanceTeam,attendance_status:sel.value,updated_at:new Date().toISOString()}));
     if(attendanceRows.length){const {error:attendanceError}=await sb.from('player_match_attendance').upsert(attendanceRows,{onConflict:'match_id,player_id'});if(attendanceError)throw new Error('El marcador se guardó, pero falló la asistencia: '+attendanceError.message);}
     const attendanceByPlayer=new Map(attendanceRows.map(a=>[a.player_id,a.attendance_status]));
     const statGroups=new Map();
     form.querySelectorAll('[data-player-stat]').forEach(input=>{const playerId=input.dataset.statPlayer;const key=input.dataset.playerStat;const group=statGroups.get(playerId)||{match_id:id,player_id:playerId,team_id:input.dataset.statTeam,passing_touchdowns:0,rushing_touchdowns:0,receiving_touchdowns:0,interceptions:0,sacks:0};group[key]=Math.max(0,Math.trunc(Number(input.value)||0));statGroups.set(playerId,group);});
     form.querySelectorAll('[data-player-ejected]').forEach(input=>{const playerId=input.dataset.ejectedPlayer;const group=statGroups.get(playerId)||{match_id:id,player_id:playerId,team_id:form.querySelector(`[data-attendance-player="${playerId}"]`)?.dataset.attendanceTeam,passing_touchdowns:0,rushing_touchdowns:0,receiving_touchdowns:0,interceptions:0,sacks:0};group.ejected=input.checked;statGroups.set(playerId,group);});
     const statsRows=[...statGroups.values()].filter(row=>attendanceByPlayer.get(row.player_id)==='PRESENTE'||row.ejected);
     const statsEnteredButNotPresent=[...statGroups.values()].filter(row=>attendanceByPlayer.get(row.player_id)!=='PRESENTE'&&(row.passing_touchdowns||row.rushing_touchdowns||row.receiving_touchdowns||row.interceptions||row.sacks));
     if(statsEnteredButNotPresent.length)throw new Error('Marca PRESENTE a cada jugador al que le captures estadísticas.');
     if(statsRows.length){const {error:statsError}=await sb.from('player_match_stats').upsert(statsRows,{onConflict:'match_id,player_id'});if(statsError)throw new Error('El marcador y la asistencia se guardaron, pero fallaron las estadísticas individuales: '+statsError.message);}
     const playmakerId=fd.get('playmaker_player_id');
     if(playmakerId){const chosen=rosterForMatch(cache.matches.find(m=>m.id===id)||{}).find(x=>x.player_id===playmakerId);const award={match_id:id,player_id:playmakerId,team_id:chosen?.team_id,official_name:(fd.get('official_name')||'').trim()||null};const {error:awardError}=await sb.from('playmaker_awards').upsert(award,{onConflict:'match_id'});if(awardError)throw new Error('El marcador y la asistencia se guardaron, pero falló el PLAYMAKER: '+awardError.message);}
     else {const {error:deleteAwardError}=await sb.from('playmaker_awards').delete().eq('match_id',id);if(deleteAwardError)throw new Error('El marcador se guardó, pero no se pudo limpiar el PLAYMAKER anterior: '+deleteAwardError.message);}
    }
    const row=cache.matches.find(m=>m.id===id);if(row)Object.assign(row,payload);
    feedback.textContent=st==='completed'?'✓ Marcador final, asistencia, estadísticas individuales y PLAYMAKER guardados correctamente.':'✓ Resultado actualizado correctamente.';feedback.style.color='#83e0a7';
    status.textContent=st==='completed'?'Marcador final, asistencia, estadísticas individuales y PLAYMAKER guardados correctamente.':'Resultado actualizado correctamente.';
    powerNotice('✓ '+status.textContent);
    await fetchLists();
   }catch(error){
    feedback.textContent='No se pudo guardar el resultado: '+error.message;feedback.style.color='#ffb3b3';
    status.textContent='No se pudo guardar el resultado: '+error.message;powerNotice('No se pudo guardar el resultado: '+error.message,'error');
   }finally{
    button.disabled=false;button.textContent=original;
   }
  }));
  const advance=document.createElement('button');advance.type='button';advance.className='action-button full';advance.textContent='Avanzar a la siguiente jornada';advance.style.marginTop='10px';advance.onclick=async()=>{if(!tournamentEl.value||!categoryEl.value){status.textContent='Selecciona primero torneo y categoría.';powerNotice('Selecciona torneo y categoría antes de avanzar.','error');return;}const next=activeRound+1;advance.disabled=true;advance.textContent='Avanzando jornada…';status.textContent='Avanzando jornada…';const {error}=await sb.from('match_round_counters').upsert({tournament_id:tournamentEl.value,category:categoryEl.value,current_round:next,updated_at:new Date().toISOString()},{onConflict:'tournament_id,category'});if(error){status.textContent='No se pudo avanzar la jornada: '+error.message;powerNotice('No se pudo avanzar la jornada: '+error.message,'error');advance.disabled=false;advance.textContent='Avanzar a la siguiente jornada';return;}status.textContent=`Jornada actualizada a ${next}.`;powerNotice(`✓ Jornada ${next} actualizada correctamente.`);await fetchLists();};
  fPlaceholder();
  function fPlaceholder(){}
  document.getElementById('f').appendChild(advance);
 }
  if(pane==='stats'){
   const rows=[...cache.player_match_stats].sort((a,b)=>{const ma=cache.matches.find(m=>m.id===a.match_id)||{},mb=cache.matches.find(m=>m.id===b.match_id)||{};return (mb.game_date||'').localeCompare(ma.game_date||'')||(cache.players.find(p=>p.id===a.player_id)?.full_name||'').localeCompare(cache.players.find(p=>p.id===b.player_id)?.full_name||'');});
   el.innerHTML=`<p class="admin-note">Consulta de estadísticas registradas desde Partidos. Para capturar o corregir números, abre el encuentro correspondiente en la pestaña Partidos. Cada jugador conserva un solo registro por partido.</p><div class="admin-list"><h3>Registros existentes</h3>${rows.length?rows.map(r=>{const m=cache.matches.find(x=>x.id===r.match_id)||{},p=cache.players.find(x=>x.id===r.player_id)||{},t=cache.teams.find(x=>x.id===r.team_id)||{},tournament=cache.tournaments.find(x=>x.id===m.tournament_id)||{};return `<article class="data-row" style="display:block"><strong>${esc(p.full_name||'Jugador')} ${r.ejected?'<span style="color:#e8c547;font-weight:800"> · EXPULSADO</span>':''}</strong><small>${esc(tournament.name||'Torneo')} · ${esc(canonicalCategory(m.category||'CATEGORÍA'))} · ${esc(t.name||'Equipo')} · ${esc(m.game_date||'Fecha pendiente')}</small><small style="display:block;margin-top:6px">${Number(r.passing_touchdowns||0)} Pases TD · ${Number(r.rushing_touchdowns||0)} Carreras TD · ${Number(r.receiving_touchdowns||0)} TD recepción · ${Number(r.interceptions||0)} INT · ${Number(r.sacks||0)} Sacks</small></article>`}).join(''):'<p class="admin-note">Todavía no hay estadísticas registradas.</p>'}</div>`;
  }
 const f=document.getElementById('f');if(!f)return;
 f.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(f));let table=pane;
  if(pane==='tournaments'){const edition=(cache.season_editions||[]).find(x=>String(x.id)===String(v.season_edition_id));if(!edition){status.textContent='Selecciona una edición válida antes de crear el torneo.';powerNotice(status.textContent,'error');return;}if(edition.status==='CERRADA'){status.textContent='No puedes crear torneos dentro de una edición cerrada.';powerNotice(status.textContent,'error');return;}v.name=(v.name||'').trim();v.slogan=(v.slogan||'').trim();if(!v.name){status.textContent='Escribe el nombre del torneo.';return;}const duplicate=cache.tournaments.some(t=>String(t.season_edition_id)===String(edition.id)&&String(t.name||'').trim().toLowerCase()===v.name.toLowerCase());if(duplicate){status.textContent='Ese torneo ya existe dentro de esta edición. No se creó un duplicado.';powerNotice(status.textContent,'error');return;}v.season=Number(edition.season_year);v.is_active=true;}
  if(pane==='seasons'){v.edition_name=(v.edition_name||'').trim().toUpperCase();if(!v.edition_name){status.textContent='Escribe el nombre temático de la edición.';return;}v.season_year=Number(v.season_year);if(!Number.isInteger(v.season_year)||v.season_year<2000||v.season_year>2200){status.textContent='Captura un año válido.';return;}if(v.end_date&&v.start_date&&v.end_date<v.start_date){status.textContent='La fecha de cierre no puede ser anterior al inicio.';return;}let parent=cache.seasons.find(x=>Number(x.season_year)===v.season_year);if(!parent){const {data,error}=await sb.from('seasons').insert({season_year:v.season_year,status:'BORRADOR',start_date:v.start_date||null}).select('*').single();if(error){status.textContent='No se pudo crear el año base: '+error.message;return;}parent=data;}const nextNumber=Math.max(0,...cache.season_editions.filter(x=>Number(x.season_year)===v.season_year).map(x=>Number(x.edition_number)))+1;const payload={season_year:v.season_year,edition_number:nextNumber,edition_name:v.edition_name?.trim().toUpperCase()||null,start_date:v.start_date||null,end_date:v.end_date||null,status:'BORRADOR'};const {error}=await sb.from('season_editions').insert(payload);if(error){status.textContent='No se pudo crear la edición: '+error.message;return;}status.textContent=`Edición ${nextNumber} de ${v.season_year} creada correctamente.`;await fetchLists();return;}
  if(pane==='teams'){
   const logoFile=f.querySelector('input[name="logo"]')?.files?.[0];
   status.textContent='Registrando equipo…';
   const teamName=v.name.trim();
   let identity=cache.team_identities.find(x=>x.name.trim().toLowerCase()===teamName.toLowerCase());
   if(!identity){const {data:createdIdentity,error:identityError}=await sb.from('team_identities').insert({name:teamName}).select('*').single();if(identityError){status.textContent='No se pudo crear la identidad del equipo: '+identityError.message;return;}identity=createdIdentity;}
   const {data:created,error:createError}=await sb.from('teams').insert({identity_id:identity.id,name:identity.name,logo_url:identity.logo_url,tournament_id:v.tournament_id,category:canonicalCategory(v.category)}).select('id').single();
   if(createError){status.textContent=createError.code==='23505'?'Ese equipo ya está inscrito en ese torneo y categoría.':'No se pudo registrar la inscripción: '+createError.message;return;}
   if(logoFile){try{const url=await uploadTeamLogo(logoFile,identity.id);const {error:logoError}=await sb.from('team_identities').update({logo_url:url}).eq('id',identity.id);if(logoError)throw logoError;}catch(logoError){status.textContent='La inscripción se guardó, pero no se pudo subir el escudo: '+logoError.message;await fetchLists();return;}}
   status.textContent='Equipo e inscripción guardados correctamente.';await fetchLists();return;
  }
  if(pane==='players'){
   const membership={team_id:v.team_id,tournament_id:v.tournament_id,category:canonicalCategory(v.category),position:v.position||null};
   let playerId=v.player_mode==='existing'?v.existing_player_id:null;
   let createdNew=false;
   status.textContent='Guardando jugador y asignación al equipo…';
   if(!playerId){
    const player={full_name:v.full_name.trim(),jersey_number:v.jersey_number?Number(v.jersey_number):null};
    const {data:created,error:createError}=await sb.from('players').insert(player).select('id').single();
    if(createError){status.textContent='No se pudo guardar el jugador: '+createError.message;return;}
    playerId=created.id;createdNew=true;
    const photoFile=f.querySelector('input[name="photo"]')?.files?.[0];
    if(photoFile){try{const photoUrl=await uploadPlayerPhoto(photoFile,playerId);const {error:photoError}=await sb.from('players').update({photo_url:photoUrl}).eq('id',playerId);if(photoError)throw photoError;}catch(photoError){await sb.from('players').delete().eq('id',playerId);status.textContent='No se pudo subir la fotografía: '+photoError.message;return;}}
   }
   const {error:membershipError}=await sb.from('player_team_memberships').insert({...membership,player_id:playerId});
   if(membershipError){if(createdNew)await sb.from('players').delete().eq('id',playerId);status.textContent='No se pudo asignar el jugador: '+membershipError.message+'. Revisa si ya está inscrito en otro equipo de esa misma categoría y torneo.';return;}
   status.textContent=createdNew?'Jugador nuevo registrado y asignado correctamente.':'Jugador existente asignado correctamente; se conservó su perfil.';
   await fetchLists();return;
  }
  if(pane==='matches'){
   if(!v.tournament_id||!canonicalCategory(v.category)||!v.home_team_id||!v.away_team_id){status.textContent='Selecciona torneo, categoría y los dos equipos.';return;}
   if(v.home_team_id===v.away_team_id){status.textContent='El equipo local y visitante deben ser diferentes.';return;}
   const type=v.match_type||'regular';
   if(type==='regular'||type==='makeup'){
    if(type==='makeup'){if(!v.round_number){status.textContent='Selecciona la jornada original del partido de reposición.';return;}v.round_number=Number(v.round_number);}
    else {const counter=cache.match_round_counters.find(x=>x.tournament_id===v.tournament_id&&normalizeCategory(x.category)===normalizeCategory(v.category));v.round_number=counter?.current_round||1;}
   } else {v.round_number=null;}
   v.status='scheduled';
   v.officials=[1,2,3,4].map(n=>String(v[`official_${n}`]||'').trim()).filter(Boolean);
   [1,2,3,4].forEach(n=>delete v[`official_${n}`]);
  }
  
  const submitButton=f.querySelector('button[type="submit"]');
  if(pane==='matches'&&submitButton){submitButton.disabled=true;submitButton.textContent='Guardando partido…';}
  const {data:savedRow,error}=await sb.from(table).insert(v).select('*').single();if(error){if(pane==='matches'&&submitButton){submitButton.disabled=false;submitButton.textContent='Guardar partido';}status.textContent='No se pudo guardar: '+error.message;if(pane==='matches')powerNotice('No se pudo guardar el partido: '+error.message,'error');return;}status.textContent=pane==='matches'?'¡Partido guardado correctamente!':pane==='seasons'?'Temporada creada correctamente.':'Registro guardado.';if(pane==='matches')powerNotice('✓ ¡Partido guardado correctamente!');await fetchLists();if(pane==='matches'&&savedRow)powerShowMatchImageAction(savedRow);
 };
}
sb?.auth.getSession().then(({data})=>{if(data.session)loadAdmin()});