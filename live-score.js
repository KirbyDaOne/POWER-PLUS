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
 const gold='#d9ad43',goldLight='#f6d77c',white='#f4f1e9',silver='#b9bdc2',ink='#101315';
 const gf=(a,b)=>{const g=x.createLinearGradient(0,a,0,b);g.addColorStop(0,'#fff0b2');g.addColorStop(.28,'#e8bd55');g.addColorStop(.62,'#b78325');g.addColorStop(1,'#f5d779');return g;};
 // Fondo grafito con luz central y textura diagonal sutil.
 const bg=x.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#252729');bg.addColorStop(.42,'#111416');bg.addColorStop(1,'#292a2b');x.fillStyle=bg;x.fillRect(0,0,W,H);
 const glow=x.createRadialGradient(540,650,80,540,650,820);glow.addColorStop(0,'rgba(218,169,62,.19)');glow.addColorStop(.58,'rgba(181,143,62,.07)');glow.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=glow;x.fillRect(0,0,W,H);
 x.save();x.globalAlpha=.08;x.strokeStyle='#e7e0d0';x.lineWidth=2;
 for(let i=-900;i<1800;i+=34){x.beginPath();x.moveTo(i,0);x.lineTo(i+850,H);x.stroke();}x.restore();
 // Bandas metálicas diagonales en esquinas.
 function metalBand(points){const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#fff4cf');g.addColorStop(.25,'#d5a63d');g.addColorStop(.55,'#f8dc88');g.addColorStop(.8,'#9d7024');g.addColorStop(1,'#f5d77d');x.fillStyle=g;x.beginPath();points.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.fill();}
 metalBand([[0,0],[280,0],[0,280]]);metalBand([[1080,1160],[1080,1440],[800,1440]]);metalBand([[1080,0],[1080,190],[970,300]]);
 // Marca de agua del torneo: debajo de todos los elementos principales.
 const path=tournamentLogo(m.tournament?.name);
 if(!path)throw new Error('No se identificó el logo para el torneo: '+(m.tournament?.name||'sin nombre'));
 const watermark=await new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=new URL('/'+path.replace(/^\/+/,''),window.location.origin).href;});
 if(!watermark)throw new Error('No se pudo cargar el logo del torneo: '+path);
 x.save();x.globalAlpha=.105;const ws=Math.min(760/watermark.width,650/watermark.height),ww=watermark.width*ws,wh=watermark.height*ws;x.drawImage(watermark,(W-ww)/2,760-wh/2,ww,wh);x.restore();
 // Marco exterior.
 x.strokeStyle=gold;x.lineWidth=7;x.strokeRect(18,18,1044,1404);x.strokeStyle='rgba(246,215,124,.52)';x.lineWidth=2;x.strokeRect(42,42,996,1356);
 x.textAlign='center';x.fillStyle=gf(55,145);x.font='italic 900 72px Arial';x.fillText('POWER+',540,118);
 x.fillStyle=white;x.font='800 18px Arial';x.letterSpacing='7px';x.fillText('P O W E R   F L A G   L E A G U E',540,160);x.letterSpacing='0px';
 // Banda FINAL SCORE.
 const banner=(y,w,h,label)=>{x.save();x.beginPath();x.moveTo(540-w/2+24,y);x.lineTo(540+w/2,y);x.lineTo(540+w/2-24,y+h);x.lineTo(540-w/2,y+h);x.closePath();const g=x.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#ffe08a');g.addColorStop(.5,'#d7a637');g.addColorStop(1,'#a87822');x.fillStyle=g;x.fill();x.strokeStyle='#f8dc8c';x.lineWidth=2;x.stroke();x.fillStyle='#111315';x.font='italic 900 34px Arial';x.fillText(label,540,y+h*.68);x.restore();};
 banner(190,590,62,'FINAL SCORE');
 const tn=String(m.tournament?.name||'POWER FLAG LEAGUE').toUpperCase();
 x.fillStyle=white;x.font='italic 900 60px Arial';x.fillText(tn,540,350);
 x.fillStyle=gf(370,425);x.font='italic 900 40px Arial';x.fillText(String(m.category||'').toUpperCase(),540,420);
 // Small gold rule.
 x.fillStyle=gold;x.fillRect(440,450,200,5);
 async function loadLogo(url){if(!url)return null;return new Promise(r=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>r(im);im.onerror=()=>r(null);im.src=url;});}
 const [hl,al]=await Promise.all([loadLogo(m.home?.logo_url),loadLogo(m.away?.logo_url)]);
 // Scoreboard plates.
 function plate(cx){x.save();x.shadowColor='rgba(238,185,65,.4)';x.shadowBlur=22;x.beginPath();x.moveTo(cx-215,600);x.lineTo(cx+215,600);x.lineTo(cx+245,630);x.lineTo(cx+220,910);x.lineTo(cx-205,910);x.lineTo(cx-245,880);x.closePath();const g=x.createLinearGradient(0,600,0,910);g.addColorStop(0,'#202326');g.addColorStop(.55,'#090b0d');g.addColorStop(1,'#1c2022');x.fillStyle=g;x.fill();x.shadowBlur=0;x.strokeStyle=goldLight;x.lineWidth=4;x.stroke();x.restore();}
 plate(270);plate(810);
 function drawLogo(im,cx){if(im){const s=Math.min(225/im.width,225/im.height),w=im.width*s,h=im.height*s;x.drawImage(im,cx-w/2,755-h/2,w,h);}else{x.fillStyle='#25292b';x.beginPath();x.arc(cx,755,100,0,Math.PI*2);x.fill();x.fillStyle=gold;x.font='900 48px Arial';x.fillText('PFL',cx,770);}}
 drawLogo(hl,270);drawLogo(al,810);
 const hn=String(m.home?.name||'LOCAL').toUpperCase(),an=String(m.away?.name||'VISITANTE').toUpperCase();
 x.fillStyle=white;x.font='italic 900 38px Arial';x.fillText(hn,270,870);x.fillText(an,810,870);
 // Marcador central y divisor luminoso.
 x.save();x.shadowColor='rgba(246,194,73,.65)';x.shadowBlur=24;x.fillStyle=gf(650,830);x.font='italic 900 112px Arial';x.fillText(`${Number(m.home_score)||0} – ${Number(m.away_score)||0}`,540,790);x.restore();
 x.fillStyle=gf(810,860);x.font='italic 900 38px Arial';x.fillText('FINAL',540,850);
 // Información de jornada.
 const label=m.match_type==='makeup'?'JUEGO DE REPOSICIÓN':m.match_type==='final'?'FINAL':m.match_type==='semifinal'?'SEMIFINAL':m.match_type==='playoffs'?'PLAYOFFS':`JORNADA ${m.round_number||1}`;
 banner(990,470,64,label);
 const date=m.game_date?new Date(`${m.game_date}T12:00:00`).toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'FECHA POR CONFIRMAR';
 x.fillStyle=white;x.font='italic 900 34px Arial';x.fillText(date.toUpperCase(),540,1140);
 x.fillStyle=silver;x.font='italic 900 34px Arial';x.fillText(m.game_time?`HORA ${m.game_time}`:'',540,1210);
 x.strokeStyle='rgba(246,215,124,.7)';x.lineWidth=3;x.beginPath();x.moveTo(170,1300);x.lineTo(910,1300);x.stroke();
 x.fillStyle=white;x.font='900 26px Arial';x.letterSpacing='5px';x.fillText('P O W E R   F L A G   L E A G U E',540,1350);x.letterSpacing='0px';
 const a=document.createElement('a');a.download=`POWER-RESULTADO-${hn.replace(/[^A-Z0-9]+/g,'-')}-VS-${an.replace(/[^A-Z0-9]+/g,'-')}.png`;a.href=c.toDataURL('image/png');a.click();
}
$('createResultImage').addEventListener('click',async e=>{const b=e.currentTarget,m=matches.find(v=>String(v.id)===$('scoreForm').dataset.matchId);if(!m||m.status!=='completed'){say('Guarda primero el marcador final.',true);return;}b.disabled=true;b.textContent='GENERANDO…';try{await createResultImage(m);$('resultImageFeedback').textContent='Imagen del resultado generada.';}catch(err){$('resultImageFeedback').textContent='No se pudo generar la imagen: '+err.message;}finally{b.disabled=false;b.textContent='GENERAR IMAGEN DEL RESULTADO';}});

$('scoreForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,m=matches.find(x=>String(x.id)===form.dataset.matchId);if(!m)return;const hs=form.elements.home_score.value,as=form.elements.away_score.value;if(hs===''||as===''){say('Captura los dos marcadores.',true);return;}const wasFinal=m.status==='completed';const confirmText=wasFinal?`Este partido ya tiene resultado (${m.home_score}–${m.away_score}). ¿Quieres reemplazarlo por ${hs}–${as}?`:`¿Confirmas el resultado final ${hs}–${as}?`;if(!window.confirm(confirmText))return;const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Guardando…';const {error}=await db.from('matches').update({home_score:Number(hs),away_score:Number(as),status:'completed'}).eq('id',m.id);button.disabled=false;button.textContent='Guardar marcador final';if(error){say('No se pudo guardar el marcador: '+error.message,true);return;}say('✓ Marcador final guardado correctamente.');await load();$('matchSelect').value=String(m.id);$('matchSelect').dispatchEvent(new Event('change'));});
$('logout').addEventListener('click',async()=>{await db.auth.signOut();$('liveArea').hidden=true;$('loginForm').hidden=false;$('scoreForm').hidden=true;say('Sesión cerrada.');});
db?.auth.getSession().then(({data})=>{if(data.session)load();});
