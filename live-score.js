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
async function createUniversalTemplateImage(m){
 const W=1080,H=1440,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d');
 const templateUrl=new URL('/assets/templates/power-informa-template.png',window.location.origin).href;
 const loadImage=(url,crossOrigin=false)=>new Promise(resolve=>{const im=new Image();if(crossOrigin)im.crossOrigin='anonymous';im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=url;});
 const template=await loadImage(templateUrl);
 if(!template)throw new Error('No se pudo cargar la plantilla POWER+ INFORMA. Verifica assets/templates/power-informa-template.png en la web.');
 // La plantilla ya contiene el diseño, POWER+, INFORMA y el panel vacío.
 ctx.drawImage(template,0,0,W,H);
 const gold='#f3c34e',white='#f5f2eb',silver='#c4c7ca';
 const fit=(value,x,y,maxWidth,size,minSize,color,weight='900 italic')=>{
  const str=String(value??'').toUpperCase();let s=size;ctx.textAlign='center';ctx.textBaseline='middle';
  do{ctx.font=`${weight} ${s}px Arial`;if(ctx.measureText(str).width<=maxWidth||s<=minSize)break;s-=2;}while(s>minSize);
  ctx.fillStyle=color;ctx.fillText(str,x,y);
 };
 const homeName=String(m.home?.name||'LOCAL'),awayName=String(m.away?.name||'VISITANTE');
 const [homeLogo,awayLogo]=await Promise.all([loadImage(m.home?.logo_url,true),loadImage(m.away?.logo_url,true)]);
 // Escudo oficial del torneo seleccionado: grande, centrado y detrás del enfrentamiento.
 const tournamentPath=tournamentLogo(m.tournament?.name);
 if(tournamentPath){
  const tournamentImage=await loadImage(new URL('/'+tournamentPath.replace(/^\/+/,''),window.location.origin).href);
  if(tournamentImage){
   const max=900,scale=Math.min(max/tournamentImage.width,max/tournamentImage.height),tw=tournamentImage.width*scale,th=tournamentImage.height*scale;
   ctx.save();ctx.globalAlpha=.19;ctx.drawImage(tournamentImage,(W-tw)/2,570+(900-th)/2,tw,th);ctx.restore();
  }
 }
 // Composición principal: escudos arriba, VS al centro y marcador debajo.
 const drawTeamLogo=(im,cx,cy,maxW,maxH)=>{
  if(!im)return;const s=Math.min(maxW/im.width,maxH/im.height),w=im.width*s,h=im.height*s;
  ctx.save();ctx.shadowColor='rgba(0,0,0,.18)';ctx.shadowBlur=16;ctx.drawImage(im,cx-w/2,cy-h/2,w,h);ctx.restore();
 };
 drawTeamLogo(homeLogo,275,600,285,285);
 drawTeamLogo(awayLogo,805,600,285,285);
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 italic 112px Arial';
 ctx.fillStyle='#171717';ctx.shadowColor='rgba(255,255,255,.55)';ctx.shadowBlur=8;ctx.fillText('VS',540,795);ctx.restore();
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 italic 190px Arial';
 ctx.shadowColor='rgba(0,0,0,.13)';ctx.shadowBlur=10;ctx.fillStyle='#171717';ctx.fillText(String(Number(m.home_score)||0),275,965);
 ctx.fillStyle='#f4f1eb';ctx.fillText(String(Number(m.away_score)||0),805,965);ctx.restore();
 // Nombres de equipos e información variable, con una jerarquía separada del marcador.
 fit(homeName,275,1080,470,58,34,'#242424','900 italic');
 fit(awayName,805,1080,470,58,34,'#242424','900 italic');
 const tournamentName=String(m.tournament?.name||'POWER FLAG LEAGUE');
 fit(tournamentName,540,1170,960,54,32,'#9b711c','900 italic');
 fit(String(m.category||''),540,1230,900,46,28,'#242424','900 italic');
 const round=m.match_type==='makeup'?'JUEGO DE REPOSICIÓN':m.match_type==='final'?'FINAL':m.match_type==='semifinal'?'SEMIFINAL':m.match_type==='playoffs'?'PLAYOFFS':`JORNADA ${m.round_number||1}`;
 fit(round,540,1290,900,46,28,'#9b711c','900 italic');
 const date=m.game_date?new Date(`${m.game_date}T12:00:00`).toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'FECHA POR CONFIRMAR';
 fit(date,540,1350,1000,38,26,'#242424','900 italic');
 const time=String(m.game_time||'').slice(0,5);
 fit(time?`HORA ${time}`:'',540,1400,900,32,22,'#777777','900 italic');
 const clean=s=>String(s||'EQUIPO').toUpperCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^A-Z0-9]+/g,'-').replace(/^-|-$/g,'');
 const link=document.createElement('a');link.download=`POWER-RESULTADO-${clean(homeName)}-VS-${clean(awayName)}.png`;link.href=canvas.toDataURL('image/png');link.click();
}
async function createResultImage(m){return createUniversalTemplateImage(m);}

$('createResultImage').addEventListener('click',async e=>{const b=e.currentTarget,m=matches.find(v=>String(v.id)===$('scoreForm').dataset.matchId);if(!m||m.status!=='completed'){say('Guarda primero el marcador final.',true);return;}b.disabled=true;b.textContent='GENERANDO…';try{await createResultImage(m);$('resultImageFeedback').textContent='Imagen del resultado generada.';}catch(err){$('resultImageFeedback').textContent='No se pudo generar la imagen: '+err.message;}finally{b.disabled=false;b.textContent='GENERAR IMAGEN DEL RESULTADO';}});

$('scoreForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,m=matches.find(x=>String(x.id)===form.dataset.matchId);if(!m)return;const hs=form.elements.home_score.value,as=form.elements.away_score.value;if(hs===''||as===''){say('Captura los dos marcadores.',true);return;}const wasFinal=m.status==='completed';const confirmText=wasFinal?`Este partido ya tiene resultado (${m.home_score}–${m.away_score}). ¿Quieres reemplazarlo por ${hs}–${as}?`:`¿Confirmas el resultado final ${hs}–${as}?`;if(!window.confirm(confirmText))return;const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Guardando…';const {error}=await db.from('matches').update({home_score:Number(hs),away_score:Number(as),status:'completed'}).eq('id',m.id);button.disabled=false;button.textContent='Guardar marcador final';if(error){say('No se pudo guardar el marcador: '+error.message,true);return;}say('✓ Marcador final guardado correctamente.');await load();$('matchSelect').value=String(m.id);$('matchSelect').dispatchEvent(new Event('change'));});
$('logout').addEventListener('click',async()=>{await db.auth.signOut();$('liveArea').hidden=true;$('loginForm').hidden=false;$('scoreForm').hidden=true;say('Sesión cerrada.');});
db?.auth.getSession().then(({data})=>{if(data.session)load();});
