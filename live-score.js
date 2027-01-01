const ready=window.POWER_SUPABASE_URL?.startsWith('https://')&&window.POWER_SUPABASE_ANON_KEY&&!window.POWER_SUPABASE_URL.includes('PEGA_AQUI')&&!window.POWER_SUPABASE_ANON_KEY.includes('PEGA_AQUI');
const db=ready?window.supabase.createClient(window.POWER_SUPABASE_URL,window.POWER_SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);const status=$('status');let matches=[];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function say(message,error=false){status.textContent=message;status.style.color=error?'#ff9b9b':'#d9c77b';}
if(!db){$('loginForm').hidden=true;say('No se encontró la configuración de Supabase.',true);}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);say('Verificando acceso…');const {error}=await db.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error){say('No se pudo iniciar sesión. Verifica tus datos.',true);return;}await load();});
async function load(){const {data:{user}}=await db.auth.getUser();if(!user){say('Sesión no válida.',true);return;}const {data:allowed,error:authErr}=await db.from('admin_users').select('user_id').eq('user_id',user.id).maybeSingle();if(authErr||!allowed){await db.auth.signOut();say('Esta cuenta no tiene permisos para capturar resultados.',true);return;}
 const {data,error}=await db.from('matches').select('id,game_date,game_time,category,round_number,match_type,status,home_score,away_score,tournament:tournaments(name),home:teams!matches_home_team_id_fkey(name,logo_url),away:teams!matches_away_team_id_fkey(name,logo_url)').neq('status','cancelled').order('game_date',{ascending:false});
 if(error){say('No se pudieron cargar los partidos: '+error.message,true);return;}matches=data||[];$('loginForm').hidden=true;$('liveArea').hidden=false;const select=$('matchSelect');select.innerHTML='<option value="">Selecciona un partido…</option>'+matches.map(m=>`<option value="${m.id}">${esc(m.game_date||'Sin fecha')} · ${esc(m.tournament?.name||'Torneo')} · ${esc(m.category||'')} · ${esc(m.home?.name||'Local')} vs ${esc(m.away?.name||'Visitante')}${m.status==='completed'?' · FINAL':''}</option>`).join('');say(matches.length?'Selecciona el partido para capturar el marcador.':'No hay partidos disponibles.');}
$('matchSelect').addEventListener('change',()=>{const m=matches.find(x=>String(x.id)===$('matchSelect').value);const form=$('scoreForm');if(!m){form.hidden=true;return;}form.hidden=false;$('matchInfo').textContent=`${m.tournament?.name||'Torneo'} · ${m.category||'Categoría'} · ${m.game_date||'Fecha pendiente'} ${m.game_time||''}`;$('homeLabel').firstChild.textContent=(m.home?.name||'Equipo local')+' ';$('awayLabel').firstChild.textContent=(m.away?.name||'Equipo visitante')+' ';form.elements.home_score.value=m.home_score??'';form.elements.away_score.value=m.away_score??'';form.dataset.matchId=m.id;$('resultImageAction').hidden=m.status!=='completed';});

function tournamentLogo(name){
 const n=String(name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(n.includes('monday')||n.includes('lunes'))return 'assets/tournaments/monday-night.png';
 if(n.includes('respect')||n.includes('jueves'))return 'assets/tournaments/respect-thursday.png';
 if(n.includes('thunder'))return 'assets/tournaments/thunder-thursday.png';
 if(n.includes('showtime')||n.includes('saturday')||n.includes('sabado'))return 'assets/tournaments/saturday-showtime.png';
 if(n.includes('acapulco'))return 'assets/tournaments/acapulco-pie-de-la-cuesta-2027.png';
 return '';
}
async function createResultImage(m){
 const W=1080,H=1440,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 const bg=x.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#080909');bg.addColorStop(.48,'#151616');bg.addColorStop(1,'#080909');x.fillStyle=bg;x.fillRect(0,0,W,H);
 const glow=x.createRadialGradient(540,650,80,540,650,760);glow.addColorStop(0,'rgba(190,145,54,.11)');glow.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=glow;x.fillRect(0,0,W,H);
 const path=tournamentLogo(m.tournament?.name);
 if(path){
  const im=new Image();
  im.crossOrigin='anonymous';
  const logoUrl=new URL(path,document.baseURI).href;
  const loaded=await new Promise(resolve=>{
   im.onload=()=>resolve(true);
   im.onerror=()=>resolve(false);
   im.src=logoUrl;
  });
  if(loaded&&im.naturalWidth){
   x.save();x.globalAlpha=.20;
   const sc=Math.min(960/im.width,900/im.height),w=im.width*sc,h=im.height*sc;
   x.drawImage(im,(W-w)/2,665-h/2,w,h);x.restore();
  }
 }
 x.strokeStyle='#d7ad4e';x.lineWidth=5;x.strokeRect(34,34,1012,1372);x.strokeStyle='rgba(215,173,78,.42)';x.lineWidth=1.5;x.strokeRect(54,54,972,1332);
 const gold='#d7ad4e',white='#f4f1e9',silver='#aeb2b8';const gf=(a,b)=>{const g=x.createLinearGradient(0,a,0,b);g.addColorStop(0,'#f2dc9a');g.addColorStop(.42,'#d7ad4e');g.addColorStop(.72,'#9b7129');g.addColorStop(1,'#e5c777');return g;};
 x.textAlign='center';x.fillStyle=gf(94,150);x.font='900 48px Impact,Arial';x.fillText('POWER+',540,145);x.fillStyle='rgba(215,173,78,.75)';x.font='800 17px Arial';x.fillText('POWER FLAG LEAGUE  /  FINAL SCORE',540,184);
 x.strokeStyle='rgba(215,173,78,.65)';x.lineWidth=2;x.beginPath();x.moveTo(170,213);x.lineTo(910,213);x.stroke();
 const tn=String(m.tournament?.name||'POWER FLAG LEAGUE').toUpperCase();x.fillStyle=white;x.font='900 54px Impact,Arial';x.fillText(tn,540,292);x.fillStyle=gf(315,360);x.font='800 36px Impact,Arial';x.fillText(String(m.category||'').toUpperCase(),540,350);
 x.fillStyle='#d7ad4e';x.fillRect(470,380,140,3);
 async function loadLogo(url){if(!url)return null;return new Promise(r=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>r(im);im.onerror=()=>r(null);im.src=url;});}
 const [hl,al]=await Promise.all([loadLogo(m.home?.logo_url),loadLogo(m.away?.logo_url)]);
 function plate(cx){x.fillStyle='rgba(215,173,78,.055)';x.fillRect(cx-190,455,380,430);x.strokeStyle='rgba(215,173,78,.24)';x.strokeRect(cx-190,455,380,430);}
 function drawLogo(im,cx){if(im){const s=Math.min(245/im.width,245/im.height),w=im.width*s,h=im.height*s;x.drawImage(im,cx-w/2,630-h/2,w,h);}else{x.fillStyle='#202222';x.beginPath();x.arc(cx,630,112,0,Math.PI*2);x.fill();x.fillStyle=gold;x.font='900 58px Impact,Arial';x.fillText('PFL',cx,650);}}
 plate(285);plate(795);drawLogo(hl,285);drawLogo(al,795);
 const hn=String(m.home?.name||'LOCAL').toUpperCase(),an=String(m.away?.name||'VISITANTE').toUpperCase();
 x.fillStyle=white;x.font='900 38px Impact,Arial';x.fillText(hn,285,820);x.fillText(an,795,820);
 x.fillStyle=gf(550,700);x.font='900 118px Impact,Arial';x.fillText(`${Number(m.home_score)||0}  –  ${Number(m.away_score)||0}`,540,690);
 x.fillStyle=gf(730,790);x.font='900 40px Impact,Arial';x.fillText('FINAL',540,770);
 x.strokeStyle='rgba(215,173,78,.72)';x.lineWidth=2;x.beginPath();x.moveTo(130,930);x.lineTo(950,930);x.stroke();
 const label=m.match_type==='makeup'?'JUEGO DE REPOSICIÓN':m.match_type==='final'?'FINAL':m.match_type==='semifinal'?'SEMIFINAL':m.match_type==='playoffs'?'PLAYOFFS':`JORNADA ${m.round_number||1}`;
 x.fillStyle=gf(970,1020);x.font='900 42px Impact,Arial';x.fillText(label,540,1005);
 const date=m.game_date?new Date(`${m.game_date}T12:00:00`).toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'FECHA POR CONFIRMAR';
 x.fillStyle=white;x.font='900 36px Impact,Arial';x.fillText(date.toUpperCase(),540,1090);x.fillStyle=silver;x.font='800 38px Impact,Arial';x.fillText(m.game_time?`HORA ${m.game_time}`:'',540,1165);
 x.fillStyle=white;x.font='900 30px Impact,Arial';x.fillText('POWER FLAG LEAGUE',540,1340);
 const a=document.createElement('a');a.download=`POWER-RESULTADO-${hn.replace(/[^A-Z0-9]+/g,'-')}-VS-${an.replace(/[^A-Z0-9]+/g,'-')}.png`;a.href=c.toDataURL('image/png');a.click();
}
$('createResultImage').addEventListener('click',async e=>{const b=e.currentTarget,m=matches.find(v=>String(v.id)===$('scoreForm').dataset.matchId);if(!m||m.status!=='completed'){say('Guarda primero el marcador final.',true);return;}b.disabled=true;b.textContent='GENERANDO…';try{await createResultImage(m);$('resultImageFeedback').textContent='Imagen del resultado generada.';}catch(err){$('resultImageFeedback').textContent='No se pudo generar la imagen: '+err.message;}finally{b.disabled=false;b.textContent='GENERAR IMAGEN DEL RESULTADO';}});

$('scoreForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,m=matches.find(x=>String(x.id)===form.dataset.matchId);if(!m)return;const hs=form.elements.home_score.value,as=form.elements.away_score.value;if(hs===''||as===''){say('Captura los dos marcadores.',true);return;}const wasFinal=m.status==='completed';const confirmText=wasFinal?`Este partido ya tiene resultado (${m.home_score}–${m.away_score}). ¿Quieres reemplazarlo por ${hs}–${as}?`:`¿Confirmas el resultado final ${hs}–${as}?`;if(!window.confirm(confirmText))return;const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Guardando…';const {error}=await db.from('matches').update({home_score:Number(hs),away_score:Number(as),status:'completed'}).eq('id',m.id);button.disabled=false;button.textContent='Guardar marcador final';if(error){say('No se pudo guardar el marcador: '+error.message,true);return;}say('✓ Marcador final guardado correctamente.');await load();$('matchSelect').value=String(m.id);$('matchSelect').dispatchEvent(new Event('change'));});
$('logout').addEventListener('click',async()=>{await db.auth.signOut();$('liveArea').hidden=true;$('loginForm').hidden=false;$('scoreForm').hidden=true;say('Sesión cerrada.');});
db?.auth.getSession().then(({data})=>{if(data.session)load();});
