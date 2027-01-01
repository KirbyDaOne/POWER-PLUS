const ready=window.POWER_SUPABASE_URL?.startsWith('https://')&&window.POWER_SUPABASE_ANON_KEY&&!window.POWER_SUPABASE_URL.includes('PEGA_AQUI')&&!window.POWER_SUPABASE_ANON_KEY.includes('PEGA_AQUI');
const db=ready?window.supabase.createClient(window.POWER_SUPABASE_URL,window.POWER_SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);const status=$('status');let matches=[];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function say(message,error=false){status.textContent=message;status.style.color=error?'#ff9b9b':'#d9c77b';}
if(!db){$('loginForm').hidden=true;say('No se encontró la configuración de Supabase.',true);}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);say('Verificando acceso…');const {error}=await db.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error){say('No se pudo iniciar sesión. Verifica tus datos.',true);return;}await load();});
async function load(){const {data:{user}}=await db.auth.getUser();if(!user){say('Sesión no válida.',true);return;}const {data:allowed,error:authErr}=await db.from('admin_users').select('user_id').eq('user_id',user.id).maybeSingle();if(authErr||!allowed){await db.auth.signOut();say('Esta cuenta no tiene permisos para capturar resultados.',true);return;}
 const {data,error}=await db.from('matches').select('id,game_date,game_time,category,round_number,match_type,field_name,status,home_score,away_score,tournament:tournaments(name),home:teams!matches_home_team_id_fkey(name,logo_url),away:teams!matches_away_team_id_fkey(name,logo_url)').neq('status','cancelled').order('game_date',{ascending:false});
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
 // Replica el generador de la ficha de partido de POWER+ (admin.js).
 // La única diferencia visual es que incorpora el marcador final debajo del VS.
 const W=1080,H=1440,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('El navegador no pudo crear el lienzo de imagen.');
 const bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#080909');bg.addColorStop(.48,'#151616');bg.addColorStop(1,'#080909');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 const glow=ctx.createRadialGradient(540,650,80,540,650,760);glow.addColorStop(0,'rgba(190,145,54,.11)');glow.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 ctx.save();ctx.strokeStyle='rgba(194,157,88,.055)';ctx.lineWidth=1;for(let y=110;y<H;y+=84){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}ctx.restore();
 const gold='#d7ad4e',white='#f4f1e9',silver='#aeb2b8';
 function goldFill(y1,y2){const g=ctx.createLinearGradient(0,y1,0,y2);g.addColorStop(0,'#f2dc9a');g.addColorStop(.42,'#d7ad4e');g.addColorStop(.72,'#9b7129');g.addColorStop(1,'#e5c777');return g;}
 function fit(text,maxWidth,size,weight='800'){let s=size;while(s>22){ctx.font=`${weight} ${s}px Impact,Arial,sans-serif`;if(ctx.measureText(text).width<=maxWidth)break;s-=2;}ctx.font=`${weight} ${s}px Impact,Arial,sans-serif`;}
 const tournamentName=String(m.tournament?.name||'POWER FLAG LEAGUE').toUpperCase();
 const tournamentPath=tournamentLogo(m.tournament?.name);
 if(tournamentPath){const watermark=await new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=new URL('/'+tournamentPath.replace(/^\/+/,''),window.location.origin).href;});if(watermark){ctx.save();ctx.globalAlpha=.20;const maxW=960,maxH=900,scale=Math.min(maxW/watermark.width,maxH/watermark.height),ww=watermark.width*scale,wh=watermark.height*scale;ctx.drawImage(watermark,(W-ww)/2,665-wh/2,ww,wh);ctx.restore();}}
 // Marco idéntico a la ficha original.
 ctx.strokeStyle='#d7ad4e';ctx.lineWidth=5;ctx.strokeRect(34,34,1012,1372);ctx.strokeStyle='rgba(215,173,78,.42)';ctx.lineWidth=1.5;ctx.strokeRect(54,54,972,1332);
 ctx.save();ctx.strokeStyle='#d7ad4e';ctx.lineWidth=7;[[34,34,1,1],[1046,34,-1,1],[34,1406,1,-1],[1046,1406,-1,-1]].forEach(([x,y,dx,dy])=>{ctx.beginPath();ctx.moveTo(x+dx*54,y);ctx.lineTo(x,y);ctx.lineTo(x,y+dy*54);ctx.stroke();});ctx.restore();
 ctx.textAlign='center';ctx.textBaseline='alphabetic';
 ctx.fillStyle=goldFill(94,150);ctx.font='900 48px Impact,Arial,sans-serif';ctx.fillText('POWER+',540,145);
 ctx.fillStyle='rgba(215,173,78,.75)';ctx.font='800 17px Arial,sans-serif';ctx.fillText('POWER FLAG LEAGUE  /  MATCH DAY',540,184);
 ctx.strokeStyle='rgba(215,173,78,.65)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(170,213);ctx.lineTo(910,213);ctx.stroke();
 fit(tournamentName,900,58,'900');ctx.fillStyle=white;ctx.fillText(tournamentName,540,292);
 ctx.fillStyle=goldFill(315,360);ctx.font='800 36px Impact,Arial,sans-serif';ctx.fillText(String(m.category||'').toUpperCase(),540,350);
 ctx.fillStyle='rgba(215,173,78,.75)';ctx.fillRect(470,380,140,3);
 const loadLogo=url=>new Promise(resolve=>{if(!url){resolve(null);return;}const im=new Image();im.crossOrigin='anonymous';im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=url;});
 const [homeLogo,awayLogo]=await Promise.all([loadLogo(m.home?.logo_url),loadLogo(m.away?.logo_url)]);
 function teamPlate(x){const g=ctx.createLinearGradient(x-190,0,x+190,0);g.addColorStop(0,'rgba(255,255,255,.015)');g.addColorStop(.5,'rgba(215,173,78,.055)');g.addColorStop(1,'rgba(255,255,255,.015)');ctx.fillStyle=g;ctx.fillRect(x-190,455,380,430);ctx.strokeStyle='rgba(215,173,78,.24)';ctx.lineWidth=1;ctx.strokeRect(x-190,455,380,430);}
 teamPlate(285);teamPlate(795);
 function logo(im,x,y){if(im){const max=245,scale=Math.min(max/im.width,max/im.height),w=im.width*scale,h=im.height*scale;ctx.save();ctx.shadowColor='rgba(0,0,0,.65)';ctx.shadowBlur=22;ctx.drawImage(im,x-w/2,y-h/2,w,h);ctx.restore();}else{ctx.fillStyle='#202222';ctx.beginPath();ctx.arc(x,y,112,0,Math.PI*2);ctx.fill();ctx.strokeStyle=gold;ctx.lineWidth=3;ctx.stroke();ctx.fillStyle=gold;ctx.font='900 70px Impact,Arial,sans-serif';ctx.fillText('PFL',x,y+24);}}
 logo(homeLogo,285,630);logo(awayLogo,795,630);
 ctx.fillStyle=goldFill(560,700);ctx.font='italic 900 102px Impact,Arial,sans-serif';ctx.fillText('VS',540,665);
 const hn=String(m.home?.name||'LOCAL').toUpperCase(),an=String(m.away?.name||'VISITANTE').toUpperCase();
 fit(hn,350,45,'900');ctx.fillStyle=white;ctx.fillText(hn,285,820);fit(an,350,45,'900');ctx.fillText(an,795,820);
 // Marcadores añadidos sin mover ni rediseñar la ficha original.
 const hs=String(Number(m.home_score)||0),as=String(Number(m.away_score)||0);
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 58px Impact,Arial,sans-serif';ctx.fillStyle=white;ctx.shadowColor='rgba(0,0,0,.75)';ctx.shadowBlur=8;
 ctx.fillText(hs,285,885);ctx.fillText(as,795,885);ctx.restore();
 ctx.strokeStyle='rgba(215,173,78,.72)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(130,930);ctx.lineTo(950,930);ctx.stroke();
 const matchLabel=m.match_type==='makeup'?'JUEGO DE REPOSICIÓN':m.match_type==='final'?'FINAL':m.match_type==='semifinal'?'SEMIFINAL':m.match_type==='playoffs'?'PLAYOFFS':`JORNADA ${m.round_number||1}`;
 ctx.fillStyle=goldFill(970,1020);ctx.font='900 42px Impact,Arial,sans-serif';ctx.fillText(matchLabel,540,1005);
 const date=m.game_date?new Date(`${m.game_date}T12:00:00`).toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Fecha por confirmar';fit(date.toUpperCase(),900,40,'900');ctx.fillStyle=white;ctx.fillText(date.toUpperCase(),540,1090);
 ctx.fillStyle=silver;ctx.font='800 38px Impact,Arial,sans-serif';ctx.fillText(m.game_time?`HORA ${String(m.game_time).slice(0,8)}`:'HORA POR CONFIRMAR',540,1165);
 ctx.fillStyle=white;ctx.font='800 36px Impact,Arial,sans-serif';ctx.fillText(m.field_name?`CAMPO ${String(m.field_name).toUpperCase()}`:'CAMPO POR CONFIRMAR',540,1235);
 ctx.strokeStyle='rgba(215,173,78,.3)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(300,1285);ctx.lineTo(780,1285);ctx.stroke();ctx.fillStyle=goldFill(1310,1355);ctx.font='900 30px Impact,Arial,sans-serif';ctx.fillText('POWER FLAG LEAGUE',540,1340);ctx.fillStyle='rgba(215,173,78,.65)';ctx.font='700 13px Arial,sans-serif';ctx.fillText('PLAY WITH POWER',540,1372);
 const clean=s=>String(s||'EQUIPO').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]+/g,'-').replace(/^-|-$/g,'');
 const link=document.createElement('a');link.download=`POWER-RESULTADO-${clean(hn)}-VS-${clean(an)}.png`;link.href=canvas.toDataURL('image/png');document.body.appendChild(link);link.click();link.remove();
}
async function createResultImage(m){return createUniversalTemplateImage(m);}

$('createResultImage').addEventListener('click',async e=>{const b=e.currentTarget,m=matches.find(v=>String(v.id)===$('scoreForm').dataset.matchId);if(!m||m.status!=='completed'){say('Guarda primero el marcador final.',true);return;}b.disabled=true;b.textContent='GENERANDO…';try{await createResultImage(m);$('resultImageFeedback').textContent='Imagen del resultado generada.';}catch(err){$('resultImageFeedback').textContent='No se pudo generar la imagen: '+err.message;}finally{b.disabled=false;b.textContent='GENERAR IMAGEN DEL RESULTADO';}});

$('scoreForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,m=matches.find(x=>String(x.id)===form.dataset.matchId);if(!m)return;const hs=form.elements.home_score.value,as=form.elements.away_score.value;if(hs===''||as===''){say('Captura los dos marcadores.',true);return;}const wasFinal=m.status==='completed';const confirmText=wasFinal?`Este partido ya tiene resultado (${m.home_score}–${m.away_score}). ¿Quieres reemplazarlo por ${hs}–${as}?`:`¿Confirmas el resultado final ${hs}–${as}?`;if(!window.confirm(confirmText))return;const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Guardando…';const {error}=await db.from('matches').update({home_score:Number(hs),away_score:Number(as),status:'completed'}).eq('id',m.id);button.disabled=false;button.textContent='Guardar marcador final';if(error){say('No se pudo guardar el marcador: '+error.message,true);return;}say('✓ Marcador final guardado correctamente.');await load();$('matchSelect').value=String(m.id);$('matchSelect').dispatchEvent(new Event('change'));});
$('logout').addEventListener('click',async()=>{await db.auth.signOut();$('liveArea').hidden=true;$('loginForm').hidden=false;$('scoreForm').hidden=true;say('Sesión cerrada.');});
db?.auth.getSession().then(({data})=>{if(data.session)load();});
