const supaReady = window.POWER_SUPABASE_URL?.startsWith('https://') && !window.POWER_SUPABASE_URL.includes('PEGA_AQUI') && window.POWER_SUPABASE_ANON_KEY && !window.POWER_SUPABASE_ANON_KEY.includes('PEGA_AQUI');
const client = supaReady ? window.supabase.createClient(window.POWER_SUPABASE_URL, window.POWER_SUPABASE_ANON_KEY) : null;
const seedTournaments=[{id:'monday',name:'MONDAY NIGHT',slogan:'THE GAME BEGINS HERE'},{id:'respect',name:'RESPECT THURSDAY',slogan:'EARN THE RESPECT'},{id:'thunder',name:'THUNDER THURSDAY',slogan:'UNLEASH THE THUNDER'},{id:'showtime',name:'SATURDAY SHOWTIME',slogan:'OWN THE SPOTLIGHT'}];
let tournaments=[],teams=[],games=[],stats=[],playmakers=[],selected='',activeTab='calendar',requestedTab=null,teamView=null,standingsSort={key:'official',dir:'asc'},leadersSort={key:'td',dir:-1};
let publicHonorsAwards=[],publicHonorRecords=[];

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name=id=>tournaments.find(t=>t.id===id)?.name||'Torneo';
const editionLabel=t=>t?.edition?`${t.edition.edition_name?`${t.edition.edition_name} · `:''}${t.edition.season_year}`:String(t?.season||'');
async function refresh(){
 await refreshPublicHonors();
 if(!client){tournaments=seedTournaments;teams=[];games=[];stats=[];playmakers=[];document.getElementById('connectionStatus').hidden=false;document.getElementById('connectionStatus').textContent='Modo de demostración: falta configurar la conexión con Supabase. No se muestran datos oficiales.';render();return;}
 // La versión pública solo muestra temporadas ACTIVAS o CERRADAS.
 // Las temporadas BORRADOR permanecen disponibles únicamente en administración.
 const editionsResult=await client.from('season_editions').select('id,season_year,edition_name,status,tournament_identity_id').in('status',['ACTIVA','CERRADA']);
 if(editionsResult.error){console.error(editionsResult.error);document.getElementById('connectionStatus').hidden=false;document.getElementById('connectionStatus').textContent='No se pudo cargar la información. Si aún no se aplicó la migración de ediciones, ejecútala desde el ZIP de actualización.';return;}
 const visibleEditionIds=(editionsResult.data||[]).map(s=>s.id);
 if(!visibleEditionIds.length){tournaments=[];teams=[];games=[];stats=[];playmakers=[];document.getElementById('connectionStatus').hidden=true;render();return;}
 const editionMap=new Map((editionsResult.data||[]).map(x=>[x.id,x]));
 const [a,b,c,d,e]=await Promise.all([client.from('tournaments').select('*').eq('is_active',true).in('season_edition_id',visibleEditionIds).order('season',{ascending:false}).order('name'),client.from('teams').select('*, identity:team_identities(name,logo_url)').order('name'),client.from('matches').select('*, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name)').order('game_date'),client.from('player_match_stats').select('*, players(full_name, jersey_number), teams(name), matches(tournament_id,category,round_number,match_type)'),client.from('playmaker_awards').select('player_id,team_id,match_id,players(full_name),teams(name),matches(tournament_id,category)')]);
 for(const r of [a,b,c,d,e]) if(r.error){console.error(r.error);document.getElementById('connectionStatus').hidden=false;document.getElementById('connectionStatus').textContent='No se pudo cargar la información. Intenta nuevamente más tarde.';return;}
 const visibleTournamentIds=new Set((a.data||[]).map(t=>t.id));
 tournaments=(a.data||[]).map(t=>({...t,edition:editionMap.get(t.season_edition_id)}));
 teams=(b.data||[]).filter(t=>visibleTournamentIds.has(t.tournament_id)).map(t=>({...t,display_name:t.identity?.name||t.name,display_logo:t.identity?.logo_url||t.logo_url}));
 games=(c.data||[]).filter(g=>visibleTournamentIds.has(g.tournament_id)).map(g=>({...g,home_team_name:g.home?.name,away_team_name:g.away?.name}));
 stats=(d.data||[]).filter(x=>visibleTournamentIds.has(x.matches?.tournament_id)).map(x=>({...x,tournament_id:x.matches?.tournament_id,category:x.matches?.category,round_number:x.matches?.round_number,player:x.players?.full_name,jersey:x.players?.jersey_number,team:x.teams?.name,td:Number(x.passing_touchdowns||0)+Number(x.receiving_touchdowns||0)+Number(x.rushing_touchdowns||0),interceptions:x.interceptions,sacks:x.sacks,pass_td:x.passing_touchdowns,rush_td:x.rushing_touchdowns,recv_td:x.receiving_touchdowns}));
 playmakers=(e.data||[]).filter(x=>visibleTournamentIds.has(x.matches?.tournament_id));
 document.getElementById('connectionStatus').hidden=true;render();
}
async function refreshPublicHonors(){
 const grid=document.getElementById('honorsGrid');
 if(!grid)return;
 if(!client){renderPublicHonors();return;}
 const [a,r]=await Promise.all([
  client.from('power_honor_awards').select('honor_type,category,stat_label,stat_value,awarded_at,players(full_name),teams(name)').order('awarded_at',{ascending:false}),
  client.from('power_honor_records').select('honor_type,stat_key,record_value,updated_at,players(full_name),team:team_identities(name)').order('honor_type')
 ]);
 if(a.error)console.error('POWER+ HONORS awards:',a.error);
 if(r.error)console.error('POWER+ HONORS records:',r.error);
 publicHonorsAwards=a.error?[]:(a.data||[]);
 publicHonorRecords=r.error?[]:(r.data||[]);
 renderPublicHonors();
}
function renderPublicHonors(){
 const grid=document.getElementById('honorsGrid');if(!grid)return;
 const definitions=[
  {kind:'CHAMPION',icon:'🏆',description:'Campeón oficial de torneo y categoría.',destination:'Historial de campeones.'},
  {kind:'PLAYMAKER',icon:'⭐',description:'Reconocimiento oficial al jugador destacado de cada partido.',destination:'Historial de PLAYMAKERS.'},
  {kind:'STAT LEADER',icon:'🥇',description:'Líderes estadísticos al cierre de cada edición.',destination:'Líderes estadísticos.'},
  {kind:'RECORD HOLDER',icon:'💎',description:'Poseedor vigente de un récord individual histórico.',destination:'Historial de récords.'},
  {kind:'DYNASTY HOLDER',icon:'👑',description:'Equipo con más campeonatos en la historia de la liga.',destination:'Historial de equipos campeones.'}
 ];
 const rows=[...publicHonorsAwards.map(x=>({...x,source:'award'})),...publicHonorRecords.map(x=>({...x,source:'record'}))];
 grid.innerHTML=definitions.map(d=>{
  const matches=rows.filter(x=>x.honor_type===d.kind);
  const detail=matches.length?matches.slice(0,2).map(x=>{
   const holder=x.source==='record'?(d.kind==='DYNASTY HOLDER'?(x.team?.name||'Equipo'):(x.players?.full_name||'Jugador')):(x.players?.full_name||x.teams?.name||'Reconocimiento');
   const extra=x.source==='record'?(d.kind==='DYNASTY HOLDER'?`${Number(x.record_value)||0} campeonatos`:`${x.stat_key||'Récord'}: ${x.record_value}`):[x.teams?.name,x.category,x.stat_label,x.stat_value].filter(v=>v!==null&&v!==undefined&&v!=='').join(' · ');
   return `<li><strong>${esc(holder)}</strong>${extra?`<small>${esc(extra)}</small>`:''}</li>`;
  }).join(''):'<li class="honors-empty">SIN GANADOR REGISTRADO</li>';
  return `<button type="button" class="honor-card honors-card" data-honor-type="${esc(d.kind)}" aria-label="Abrir ${esc(d.destination)}"><span class="info-icon">${d.icon}</span><h3>${d.kind}</h3><p>${d.description}</p><ul class="honors-winners">${detail}</ul><small class="honor-card-action">VER ${d.kind==='STAT LEADER'?'LÍDERES':d.kind==='DYNASTY HOLDER'?'HISTORIAL':'HISTORIAL'} →</small></button>`;
 }).join('');
}
function openHonorsHistory(kind){
 const panel=document.getElementById('honorsHistory');
 const title=document.getElementById('honorsHistoryTitle');
 const content=document.getElementById('honorsHistoryContent');
 if(!panel||!title||!content)return;
 const names={CHAMPION:'Historial de campeones',PLAYMAKER:'Historial de PLAYMAKERS','STAT LEADER':'Líderes estadísticos','RECORD HOLDER':'Historial de récords','DYNASTY HOLDER':'Historial de equipos campeones'};
 title.textContent=names[kind]||kind;
 const rows=[...publicHonorsAwards.filter(x=>x.honor_type===kind).map(x=>({...x,source:'award'})),...publicHonorRecords.filter(x=>x.honor_type===kind).map(x=>({...x,source:'record'}))];
 if(!rows.length){content.innerHTML='<div class="empty-state"><b>SIN REGISTROS TODAVÍA</b>Este historial aparecerá aquí cuando POWER+ registre oficialmente este reconocimiento.</div>';}
 else{
  content.innerHTML=rows.map(x=>{
   const isRecord=x.source==='record';
   const holder=isRecord?(kind==='DYNASTY HOLDER'?(x.team?.name||'Equipo'):(x.players?.full_name||'Jugador')):(x.players?.full_name||x.teams?.name||'Reconocimiento');
   const meta=isRecord?(kind==='DYNASTY HOLDER'?`${Number(x.record_value)||0} campeonatos`:`${x.stat_key||'Récord'}: ${x.record_value}`):[x.teams?.name,x.category,x.stat_label,x.stat_value].filter(v=>v!==null&&v!==undefined&&v!=='').join(' · ');
   const date=x.awarded_at||x.updated_at;
   return `<article class="honor-history-row"><div><strong>${esc(holder)}</strong>${meta?`<small>${esc(meta)}</small>`:''}</div><small>${esc(date?String(date).slice(0,10):'')}</small></article>`;
  }).join('');
 }
 panel.hidden=false;
 panel.scrollIntoView({behavior:'smooth',block:'start'});
}
const honorsGrid=document.getElementById('honorsGrid');
if(honorsGrid)honorsGrid.addEventListener('click',event=>{const card=event.target.closest('[data-honor-type]');if(card)openHonorsHistory(card.dataset.honorType);});
const honorsHistoryBack=document.getElementById('honorsHistoryBack');
if(honorsHistoryBack)honorsHistoryBack.addEventListener('click',()=>{const panel=document.getElementById('honorsHistory');panel.hidden=true;document.getElementById('honors').scrollIntoView({behavior:'smooth',block:'start'});});
function tournamentLogo(t){const key=`${t?.id||''} ${t?.name||''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');if(key.includes('monday')||key.includes('lunes'))return 'assets/tournaments/monday-night.png';if(key.includes('respect')||key.includes('jueves'))return 'assets/tournaments/respect-thursday.png';if(key.includes('thunder'))return 'assets/tournaments/thunder-thursday.png';if(key.includes('showtime')||key.includes('saturday')||key.includes('sabado'))return 'assets/tournaments/saturday-showtime.png';if(key.includes('acapulco'))return 'assets/tournaments/acapulco-pie-de-la-cuesta-2027.png';return '';}
function render(){document.getElementById('tournamentGrid').innerHTML=tournaments.map((t,i)=>{const logo=tournamentLogo(t);return `<button class="tournament-card" data-open="${esc(t.id)}">${logo?`<img class="tournament-card-logo" src="${logo}" alt="Logo ${esc(t.name)}" loading="lazy">`:''}<span class="number">PFL · ${esc(t.edition?.edition_name?`${t.edition.edition_name} · `:'')}${esc(t.edition?.season_year||t.season||'')}</span><strong>${esc(t.name)}</strong><small>${esc(t.slogan||'POWER FLAG LEAGUE')}</small></button>`}).join('')||'<div class="empty-state">No hay torneos publicados.</div>';document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openTournament(b.dataset.open));if(selected&&tournaments.some(t=>t.id===selected))showDetail(activeTab);}
function openTournament(id){selected=id;teamView=null;if(requestedTab){activeTab=requestedTab;requestedTab=null;}document.getElementById('connectionStatus').hidden=true;document.querySelectorAll('[data-open]').forEach(b=>b.classList.remove('module-choice-target'));document.getElementById('detalle').hidden=false;document.getElementById('detailTitle').textContent=name(id);document.getElementById('detailSlogan').textContent=tournaments.find(t=>t.id===id)?.slogan||'';const detailLogo=document.getElementById('detailTournamentLogo');const logo=tournamentLogo(tournaments.find(t=>t.id===id));if(detailLogo){detailLogo.src=logo||'pfl-logo-original.png';detailLogo.alt=logo?`Logo ${name(id)}`:'Logo POWER FLAG LEAGUE';}document.getElementById('detalle').scrollIntoView({behavior:'smooth'});showDetail(activeTab)}
function showDetail(tab){activeTab=tab;teamView=null;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));const el=document.getElementById('detailContent');
 if(tab==='calendar'){
  const rows=games.filter(g=>g.tournament_id===selected).sort((a,b)=>(a.game_date||'').localeCompare(b.game_date||'')||(a.game_time||'').localeCompare(b.game_time||''));
  const phaseLabel=g=>g.match_type==='makeup'?`REPOSICIÓN · JORNADA ${g.round_number||'POR DEFINIR'}`:g.match_type==='playoffs'?'PLAYOFFS':g.match_type==='semifinal'?'SEMIFINAL':g.match_type==='final'?'FINAL':`JORNADA ${g.round_number||'POR DEFINIR'}`;
  const groups={};rows.forEach(g=>{const phase=g.match_type||'regular';const key=phase==='regular'||phase==='makeup'?`${g.category||'Categoría'} · ${phaseLabel(g)}`:`${g.category||'Categoría'} · ${phaseLabel(g)}`;(groups[key]??=[]).push(g);});
  el.innerHTML=rows.length?`<div class="data-list">${Object.entries(groups).map(([heading,list])=>`<section style="margin-bottom:22px"><h3 style="margin:10px 0">${esc(heading)}</h3>${list.map(g=>{const final=g.status==='completed'&&g.home_score!==null&&g.home_score!==undefined&&g.away_score!==null&&g.away_score!==undefined;const cancelled=g.status==='cancelled';const expelled=stats.filter(s=>s.match_id===g.id&&s.ejected);return `<article class="data-row match-result-card"><div class="match-result-main"><small class="match-tournament-category" style="display:block;margin:0 0 7px;color:#e2c36d;font-size:11px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase">${esc(name(g.tournament_id))} · ${esc(g.category||"Categoría pendiente")}</small><strong>${esc(g.home_team_name)} vs ${esc(g.away_team_name)}</strong><small>${esc(g.game_date||'Fecha pendiente')} · ${esc(g.game_time||'Horario pendiente')} · CAMPO ${esc(g.field_name||'Pendiente')}</small>${Array.isArray(g.officials)&&g.officials.filter(Boolean).length?`<small class="match-officials"><strong>OFICIALES DEL PARTIDO:</strong> ${g.officials.filter(Boolean).map(esc).join(' · ')}</small>`:''}${expelled.length?`<div class="match-expulsions"><strong>EXPULSADO${expelled.length>1?'S':''}:</strong> ${expelled.map(s=>`${esc(s.player||'Jugador')} · ${esc(s.team||'Equipo')}`).join(' / ')}</div>`:''}<small class="match-status ${cancelled?'is-cancelled':final?'is-final':'is-pending'}">${cancelled?'CANCELADO':final?'FINALIZADO':'PENDIENTE'}</small></div><div class="match-result-score" style="text-align:right"><div class="score">${final?`${g.home_score} : ${g.away_score}`:'— : —'}</div>${final?(Number(g.home_score)>Number(g.away_score)?`<small class="final-result-label">GANADOR: ${esc(g.home_team_name)}</small>`:Number(g.away_score)>Number(g.home_score)?`<small class="final-result-label">GANADOR: ${esc(g.away_team_name)}</small>`:'<small class="final-result-label">EMPATE</small>'):''}</div></article>`}).join('')}</section>`).join('')}</div>`:'<div class="empty-state"><b>Calendario próximamente</b>Aún no hay partidos publicados.</div>';
 }
 if(tab==='teams'){teamView=null;const rows=teams.filter(t=>t.tournament_id===selected);el.innerHTML=rows.length?`<div class="data-list">${rows.map(t=>`<button type="button" class="data-row team-open" data-team="${esc(t.id)}" style="width:100%;text-align:left;cursor:pointer;color:inherit;background:transparent;border:0"><div style="display:flex;align-items:center;gap:16px">${t.display_logo?`<img src="${esc(t.display_logo)}" alt="Escudo de ${esc(t.display_name)}" loading="lazy" style="width:68px;height:68px;object-fit:contain;flex:0 0 68px">`:`<span aria-hidden="true" style="width:68px;height:68px;flex:0 0 68px;border-radius:12px;background:#20242b;display:grid;place-items:center;color:#aeb8c5;font-size:12px">PFL</span>`}<span><strong>${esc(t.display_name)}</strong><small>${esc(t.category||'Categoría pendiente')} · Ver plantilla →</small></span></div></button>`).join('')}</div>`:'<div class="empty-state"><b>Sin equipos publicados</b>Los equipos inscritos aparecerán aquí.</div>';}
 if(tab==='stats') renderLeaders(el);
 if(tab==='standings') renderStandings(el);
}


function renderLeaders(el,categoryFilter=''){
 const tournamentRows=stats.filter(s=>s.tournament_id===selected);
 const categories=[...new Set([...tournamentRows.map(s=>s.category||'Categoría'),...playmakers.filter(a=>a.matches?.tournament_id===selected).map(a=>a.matches?.category||'Categoría')])].sort((a,b)=>a.localeCompare(b,'es'));
 const chosen=categoryFilter||categories[0]||'';
 const rows=tournamentRows.filter(s=>(s.category||'Categoría')===chosen);
 const totals=new Map();
 rows.forEach(s=>{
  const key=[s.player_id,s.team_id].join('|');
  if(!totals.has(key))totals.set(key,{playerId:s.player_id,player:s.player||'Jugador',teamId:s.team_id,team:s.team||'Equipo',games:new Set(),pass:0,recv:0,rush:0,td:0,ints:0,sacks:0,playmaker:0});
  const x=totals.get(key);if(s.match_id)x.games.add(s.match_id);x.pass+=Number(s.pass_td||0);x.recv+=Number(s.recv_td||0);x.rush+=Number(s.rush_td||0);x.ints+=Number(s.interceptions||0);x.sacks+=Number(s.sacks||0);
 });
 const awardCounts=new Map();playmakers.filter(a=>a.matches?.tournament_id===selected&&(a.matches?.category||'Categoría')===chosen).forEach(a=>{const key=[a.player_id,a.team_id].join('|');awardCounts.set(key,(awardCounts.get(key)||0)+1);if(!totals.has(key))totals.set(key,{playerId:a.player_id,player:a.players?.full_name||'Jugador',teamId:a.team_id,team:a.teams?.name||'Equipo',games:new Set(),pass:0,recv:0,rush:0,td:0,ints:0,sacks:0,playmaker:0})});
 totals.forEach((x,key)=>{x.td=x.pass+x.recv+x.rush;x.playmaker=awardCounts.get(key)||0});
 const keys=[['player','NOMBRE'],['team','EQUIPO'],['pass','PASES DE TD'],['recv','TD POR RECEPCIÓN'],['rush','TD TERRESTRES'],['td','TD TOTALES'],['ints','INT'],['sacks','CAPTURAS'],['playmaker','PLAYMAKER']];
 const arr=[...totals.values()].sort((a,b)=>{const k=leadersSort.key;const av=a[k],bv=b[k];const cmp=typeof av==='string'?String(av).localeCompare(String(bv),'es',{sensitivity:'base'}):(Number(av)||0)-(Number(bv)||0);return cmp*leadersSort.dir||a.player.localeCompare(b.player,'es');});
 const selector=`<label style="display:block;margin:0 0 14px;font-weight:800">CATEGORÍA <select id="leadersCategory" style="display:block;width:100%;max-width:360px;margin-top:7px;padding:12px;border-radius:10px;background:#15191f;color:inherit;border:1px solid #555">${categories.map(c=>`<option value="${esc(c)}" ${c===chosen?'selected':''}>${esc(c)}</option>`).join('')}</select></label>`;
 const table=arr.length?`<div style="overflow-x:auto;border:1px solid #343941;border-radius:12px"><table style="width:100%;min-width:980px;border-collapse:collapse;font-size:13px"><thead><tr>${keys.map(([k,h])=>`<th style="padding:7px 9px;text-align:left;white-space:nowrap;background:#171b21;border-bottom:1px solid #555;color:#d6d9de"><button type="button" data-leaders-sort="${k}" aria-label="Ordenar por ${h}" style="padding:6px 2px;border:0;background:transparent;color:inherit;font:inherit;font-weight:800;cursor:pointer">${h}${leadersSort.key===k?(leadersSort.dir===1?' ↑':' ↓'):' ↕'}</button></th>`).join('')}</tr></thead><tbody>${arr.map(x=>`<tr style="border-bottom:1px solid #30343b"><td style="padding:13px 11px;white-space:nowrap"><button type="button" data-player="${esc(x.playerId)}" style="padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:800;text-align:left;cursor:pointer">${esc(x.player)}</button></td><td style="padding:13px 11px;white-space:nowrap">${esc(x.team)}</td><td style="padding:13px 11px;text-align:center">${x.pass}</td><td style="padding:13px 11px;text-align:center">${x.recv}</td><td style="padding:13px 11px;text-align:center">${x.rush}</td><td style="padding:13px 11px;text-align:center;font-weight:900;color:#e4c477">${x.td}</td><td style="padding:13px 11px;text-align:center">${x.ints}</td><td style="padding:13px 11px;text-align:center">${x.sacks}</td><td style="padding:13px 11px;text-align:center">${x.playmaker}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="margin-top:10px">${arr.length} jugadores · Acumulados del torneo y categoría seleccionados. Pulsa cualquier encabezado para ordenar.</p>`:`<div class="empty-state"><b>NO HAY ESTADÍSTICAS REGISTRADAS</b>Los jugadores aparecerán aquí cuando tengan estadísticas o reconocimientos PLAYMAKER en esta categoría.</div>`;
 el.innerHTML=`<h3 style="margin-top:0">Líderes · ${esc(name(selected))}</h3>${selector}${table}`;
 const select=document.getElementById('leadersCategory');if(select)select.onchange=()=>renderLeaders(el,select.value);
 el.querySelectorAll('[data-leaders-sort]').forEach(btn=>btn.addEventListener('click',()=>{const key=btn.dataset.leadersSort;if(leadersSort.key===key)leadersSort.dir*=-1;else leadersSort={key,dir:(key==='player'||key==='team')?1:-1};renderLeaders(el,chosen);}));
}


function renderStandings(el){
 const completed=games.filter(g=>g.tournament_id===selected&&g.status==='completed'&&g.home_score!==null&&g.away_score!==null&&g.status!=='cancelled');
 const categories=[...new Set(teams.filter(t=>t.tournament_id===selected).map(t=>t.category||'Categoría'))];
 if(!categories.length){el.innerHTML='<div class="empty-state"><b>Standings pendientes</b>Los equipos aparecerán cuando estén registrados.</div>';return;}
 const headers=[['pos','POS'],['jj','JJ'],['jg','JG'],['je','JE'],['jp','JP'],['pf','PF'],['pc','PC'],['dif','DIF']];
 const html=categories.map(category=>{
  const categoryTeams=teams.filter(t=>t.tournament_id===selected&&(t.category||'Categoría')===category);
  const rows=categoryTeams.map(t=>({id:t.id,name:t.display_name||t.name,logo:t.display_logo||t.identity?.logo_url||t.logo_url||'',category,jj:0,jg:0,je:0,jp:0,pf:0,pc:0,dif:0,h2h:0}));
  const byId=Object.fromEntries(rows.map(r=>[r.id,r]));
  const played=completed.filter(g=>(g.category||'Categoría')===category&&byId[g.home_team_id]&&byId[g.away_team_id]);
  played.forEach(g=>{const h=byId[g.home_team_id],a=byId[g.away_team_id],hs=Number(g.home_score),as=Number(g.away_score);h.jj++;a.jj++;h.pf+=hs;h.pc+=as;a.pf+=as;a.pc+=hs;if(hs>as){h.jg++;a.jp++;}else if(as>hs){a.jg++;h.jp++;}else{h.je++;a.je++;}});
  rows.forEach(r=>r.dif=r.pf-r.pc);
  // Desempate directo: victorias entre los equipos empatados en JJ/JG/JE/JP.
  const tiedGroups=[];const seen=new Set();
  rows.forEach(r=>{if(seen.has(r.id))return;const group=rows.filter(x=>x.jj===r.jj&&x.jg===r.jg&&x.je===r.je&&x.jp===r.jp);group.forEach(x=>seen.add(x.id));if(group.length>1)tiedGroups.push(group);});
  tiedGroups.forEach(group=>{const ids=new Set(group.map(x=>x.id));group.forEach(x=>x.h2h=0);played.filter(g=>ids.has(g.home_team_id)&&ids.has(g.away_team_id)).forEach(g=>{if(Number(g.home_score)>Number(g.away_score))byId[g.home_team_id].h2h++;else if(Number(g.away_score)>Number(g.home_score))byId[g.away_team_id].h2h++;});});
  const sorted=[...rows].sort((a,b)=>{if(standingsSort.key==='official')return (b.h2h-a.h2h)||(b.jg-a.jg)||(b.dif-a.dif)||(b.pf-a.pf)||(a.pc-b.pc)||a.name.localeCompare(b.name);const k=standingsSort.key;const d=(Number(a[k]||0)-Number(b[k]||0))*standingsSort.dir;return d||a.name.localeCompare(b.name);});
  return `<section class="standings-category"><h3>${esc(category)}</h3><div class="standings-scroll"><table class="standings-table"><thead><tr><th class="team-column">EQUIPO</th>${headers.map(([k,label])=>`<th><button type="button" data-sort="${k}" aria-label="Ordenar por ${label}">${label}${standingsSort.key===k?(standingsSort.dir===1?' ↑':' ↓'):''}</button></th>`).join('')}</tr></thead><tbody>${sorted.map((r,i)=>`<tr><td class="team-column"><div class="standings-team-cell">${r.logo?`<img class="standings-team-logo" src="${esc(r.logo)}" alt="Escudo de ${esc(r.name)}" loading="lazy">`:`<span class="standings-team-logo standings-team-logo-empty" aria-hidden="true">PFL</span>`}<span>${esc(r.name)}</span></div></td><td>${i+1}</td><td>${r.jj}</td><td>${r.jg}</td><td>${r.je}</td><td>${r.jp}</td><td>${r.pf}</td><td>${r.pc}</td><td>${r.dif>0?'+':''}${r.dif}</td></tr>`).join('')}</tbody></table></div>${played.length?'':'<p class="standings-hint">Aún no hay partidos finalizados en esta categoría.</p>'}</section>`;
 }).join('');
 el.innerHTML=`<div class="standings-toolbar"><span>CLASIFICACIÓN OFICIAL</span><button type="button" data-sort="official">Restaurar POSICIÓN</button></div>${html}`;
 el.querySelectorAll('[data-sort]').forEach(btn=>btn.addEventListener('click',()=>{const key=btn.dataset.sort;if(key==='official'||key==='pos')standingsSort={key:'official',dir:'asc'};else if(standingsSort.key===key)standingsSort.dir*=-1;else standingsSort={key,dir:-1};renderStandings(el);}));
}

async function openTeam(teamId){
 const team=teams.find(t=>t.id===teamId);
 if(!team)return;
 teamView={teamId,view:'roster'};
 const el=document.getElementById('detailContent');
 el.innerHTML='<div class="empty-state">Cargando plantilla…</div>';
 const {data,error}=await client.from('player_team_memberships')
   .select('id,position,category,players(id,full_name,jersey_number,photo_url,player_status)')
   .eq('team_id',teamId).order('created_at');
 if(error){console.error(error);el.innerHTML='<div class="empty-state">No se pudo cargar la plantilla. Intenta nuevamente.</div>';return;}
 const roster=(data||[]).filter(m=>m.players);
 el.innerHTML=`<div class="data-list">
   <button type="button" class="back-inline" data-roster-back>← Volver a equipos</button>
   <h3>${esc(team.display_name||team.name)}</h3><p>${esc(team.category||'')}</p>
   ${roster.length?roster.map(m=>`<button type="button" class="data-row player-open" data-player="${esc(m.players.id)}" data-membership="${esc(m.id)}" style="width:100%;text-align:left;cursor:pointer;color:inherit;background:transparent;border:0;display:flex;align-items:center;gap:14px">
     ${m.players.photo_url?`<img src="${esc(m.players.photo_url)}" alt="" loading="lazy" style="width:58px;height:58px;object-fit:cover;border-radius:50%">`:`<span aria-hidden="true" style="width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:#20242b">PFL</span>`}
     <span><strong>${esc(m.players.full_name)}</strong><small>#${esc(m.players.jersey_number??'—')} · ${esc(m.position||'Posición pendiente')}</small><span class="player-status ${String(m.players.player_status||'ACTIVO').toUpperCase()==='BAJA'?'is-inactive':'is-active'}" style="display:inline-block;margin-top:6px;padding:4px 10px;border-radius:999px;font-weight:800;font-size:12px;color:#fff;background:${String(m.players.player_status||'ACTIVO').toUpperCase()==='BAJA'?'#8f2525':'#12633c'}">${String(m.players.player_status||'ACTIVO').toUpperCase()==='BAJA'?'BAJA':'ACTIVO'}</span></span>
     <span style="margin-left:auto">Ver perfil →</span>
   </button>`).join(''):'<div class="empty-state">Este equipo todavía no tiene jugadores registrados.</div>'}
 </div>`;
}
async function openPlayer(playerId,membershipId){
 const el=document.getElementById('detailContent');
 const originTeam=teams.find(t=>t.id===teamView?.teamId);
 el.innerHTML='<div class="empty-state">Cargando biografía deportiva completa…</div>';
 const [playerRes,membershipRes,statsRes,awardRes,championshipRes,leadershipRes,tournamentRes,honorAwardsRes,honorRecordsRes]=await Promise.all([
  client.from('players').select('id,full_name,jersey_number,photo_url,player_status').eq('id',playerId).maybeSingle(),
  client.from('player_team_memberships').select('id,team_id,tournament_id,category,position,start_date,end_date,teams(name)').eq('player_id',playerId).order('start_date',{ascending:true}),
  client.from('player_match_stats').select('id,match_id,team_id,passing_touchdowns,rushing_touchdowns,receiving_touchdowns,touchdowns,interceptions,sacks,ejected,matches!inner(id,tournament_id,category,round_number,match_type,game_date,status,home_team_id,away_team_id),teams(name)').eq('player_id',playerId),
  client.from('playmaker_awards').select('id,match_id,team_id,official_name,awarded_at,matches(tournament_id,category,round_number,game_date),teams(name)').eq('player_id',playerId),
  client.from('player_championships').select('id,tournament_id,team_id,category,awarded_date,notes,teams(name)').eq('player_id',playerId),
  client.from('player_stat_leaderships').select('id,tournament_id,team_id,category,stat_key,stat_label,stat_value,scope,awarded_date,teams(name)').eq('player_id',playerId),
  client.from('tournaments').select('id,name,season,edition:season_editions(season_year,edition_name)'),
  client.from('power_honor_awards').select('honor_type,category,stat_label,stat_value,awarded_at').eq('player_id',playerId),
  client.from('power_honor_records').select('honor_type,stat_key,record_value,updated_at').eq('player_id',playerId)
 ]);
 const failed=[playerRes,membershipRes,statsRes,awardRes,championshipRes,leadershipRes,tournamentRes].find(r=>r.error);
 if(failed){console.error('Error al cargar biografía:',failed.error);el.innerHTML='<div class="empty-state">No se pudo cargar la biografía completa. Intenta nuevamente.</div>';return;}
 const p=playerRes.data;if(!p){el.innerHTML='<div class="empty-state">No se encontró el jugador.</div>';return;}
 const memberships=membershipRes.data||[],rows=statsRes.data||[],awards=awardRes.data||[],championships=championshipRes.data||[],leaderships=leadershipRes.data||[],honorAwards=honorAwardsRes.error?[]:(honorAwardsRes.data||[]),honorRecords=honorRecordsRes.error?[]:(honorRecordsRes.data||[]),tournamentMap=Object.fromEntries((tournamentRes.data||[]).map(t=>[t.id,t]));
 const sum=(list,key)=>list.reduce((n,x)=>n+Number(x[key]||0),0);
 const career={games:new Set(rows.map(x=>x.match_id)).size,pass:sum(rows,'passing_touchdowns'),rush:sum(rows,'rushing_touchdowns'),recv:sum(rows,'receiving_touchdowns'),td:sum(rows,'passing_touchdowns')+sum(rows,'receiving_touchdowns')+sum(rows,'rushing_touchdowns'),ints:sum(rows,'interceptions'),sacks:sum(rows,'sacks'),ejections:rows.filter(x=>x.ejected).length};
 const byKey=new Map();
 rows.forEach(r=>{const m=r.matches||{};const key=[m.tournament_id,m.category,r.team_id].join('|');if(!byKey.has(key))byKey.set(key,{tournament_id:m.tournament_id,category:m.category,team_id:r.team_id,team_name:r.teams?.name||'Equipo',rows:[]});byKey.get(key).rows.push(r);});
 const groups=[...byKey.values()].sort((a,b)=>{const ta=tournamentMap[a.tournament_id]||{},tb=tournamentMap[b.tournament_id]||{};return Number(tb.season||0)-Number(ta.season||0)||(ta.name||'').localeCompare(tb.name||'');});
 const membershipHtml=memberships.length?`<div class="data-list">${memberships.map(m=>{const t=tournamentMap[m.tournament_id]||m.tournaments||{};return `<article class="data-row"><div><strong>${esc(t.name||'Torneo')} · ${esc(editionLabel(t))}</strong><small>${esc(m.teams?.name||'Equipo')} · ${esc(m.category||'Categoría')} · ${esc(m.position||'Posición pendiente')} · Inicio: ${esc(m.start_date||'Sin fecha')} · Fin: ${esc(m.end_date||'Participación vigente')}</small></div></article>`}).join('')}</div>`:'<p class="empty-state">Todavía no hay inscripciones registradas.</p>';
 const statsHtml=groups.length?groups.map(g=>{const t=tournamentMap[g.tournament_id]||{};const rounds=new Map();g.rows.forEach(r=>{const m=r.matches||{};const round=m.round_number?`JORNADA ${m.round_number}`:(m.match_type||'PARTIDO').toUpperCase();if(!rounds.has(round))rounds.set(round,[]);rounds.get(round).push(r);});const total={pass:sum(g.rows,'passing_touchdowns'),rush:sum(g.rows,'rushing_touchdowns'),recv:sum(g.rows,'receiving_touchdowns'),td:sum(g.rows,'passing_touchdowns')+sum(g.rows,'receiving_touchdowns')+sum(g.rows,'rushing_touchdowns'),ints:sum(g.rows,'interceptions'),sacks:sum(g.rows,'sacks'),ejections:g.rows.filter(x=>x.ejected).length};return `<details class="data-row" style="display:block"><summary style="cursor:pointer"><strong>${esc(t.name||'Torneo')} ${esc(editionLabel(t))}</strong><small style="display:block">${esc(g.team_name)} · ${esc(g.category||'Categoría')} · ${g.rows.length} registros de partido</small><small style="display:block">${total.td} TOUCHDOWNS TOTALES · ${total.ints} INTERCEPCIONES · ${total.sacks} CAPTURAS · ${total.ejections} EXPULSIONES</small></summary><div class="data-list" style="margin-top:12px"><article class="data-row tournament-total-row"><strong>ACUMULADO DEL TORNEO</strong><span>${total.pass} pases TD · ${total.rush} carreras TD · ${total.recv} TD recepción · ${total.td} TOUCHDOWNS TOTALES · ${total.ints} INTERCEPCIONES · ${total.sacks} CAPTURAS · ${total.ejections} EXPULSIONES</span></article>${[...rounds.entries()].sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true})).map(([round,list])=>`<section><h4>${esc(round)}</h4>${list.sort((a,b)=>(a.matches?.game_date||'').localeCompare(b.matches?.game_date||'')).map(r=>{const m=r.matches||{};const home=teams.find(x=>x.id===m.home_team_id)?.display_name||teams.find(x=>x.id===m.home_team_id)?.name||'Local';const away=teams.find(x=>x.id===m.away_team_id)?.display_name||teams.find(x=>x.id===m.away_team_id)?.name||'Visitante';return `<article class="data-row"><div><strong>${esc(home)} vs ${esc(away)}</strong><small>${esc(m.game_date||'Fecha pendiente')} · ${esc(m.status||'')}</small>${r.ejected?'<span style="display:inline-block;margin-top:5px;padding:3px 8px;border-radius:5px;background:#e8c547;color:#171717;font-size:11px;font-weight:900">EXPULSADO</span>':''}</div><small>${Number(r.passing_touchdowns||0)+Number(r.receiving_touchdowns||0)+Number(r.rushing_touchdowns||0)} TOUCHDOWNS TOTALES · ${Number(r.passing_touchdowns||0)} PASES DE TOUCHDOWN · ${Number(r.receiving_touchdowns||0)} TOUCHDOWNS POR RECEPCIÓN · ${Number(r.rushing_touchdowns||0)} TOUCHDOWNS TERRESTRES · ${Number(r.interceptions||0)} INTERCEPCIONES · ${Number(r.sacks||0)} CAPTURAS</small></article>`}).join('')}</section>`).join('')}</div></details>`}).join(''):'<p class="empty-state">Todavía no hay estadísticas de partidos registradas.</p>';
 const awardsHtml=awards.length?`<div class="data-list">${awards.map(a=>{const m=a.matches||{},t=tournamentMap[m.tournament_id]||{};return `<article class="data-row"><div><strong>PLAYMAKER · ${esc(t.name||'Torneo')}</strong><small>${esc(a.teams?.name||'Equipo')} · ${esc(m.category||'')} · ${m.round_number?`Jornada ${m.round_number}`:'Partido'}</small></div><small>${esc(m.game_date||(a.awarded_at?String(a.awarded_at).slice(0,10):''))}</small></article>`}).join('')}</div>`:'<p class="empty-state">SIN PLAYMAKER REGISTRADOS.</p>';
 const honorIcons={'CHAMPION':'🏆','PLAYMAKER':'⭐','STAT LEADER':'🥇','RECORD HOLDER':'💎','DYNASTY HOLDER':'👑'};
 const honors=[
  ...championships.map(x=>({kind:'CHAMPION',label:`${x.teams?.name||'Equipo'} · ${x.category||''}`,date:x.awarded_date})),
  ...leaderships.map(x=>({kind:'STAT LEADER',label:`${x.stat_label} · ${x.stat_value??'—'} · ${x.scope||'TORNEO'} · ${x.teams?.name||'Equipo'}`,date:x.awarded_date})),
  ...awards.map(x=>({kind:'PLAYMAKER',label:`${x.teams?.name||'Equipo'} · ${x.official_name||''}`,date:x.awarded_at})),
  ...honorAwards.map(x=>({kind:x.honor_type,label:[x.stat_label,x.stat_value,x.category].filter(Boolean).join(' · '),date:x.awarded_at})),
  ...honorRecords.map(x=>({kind:x.honor_type,label:`${x.stat_key||'Récord'} · ${x.record_value}`,date:'VIGENTE'}))
 ];
 const honorsHtml=honors.length?`<div class="data-list">${honors.map(h=>`<article class="data-row"><div><strong>${honorIcons[h.kind]||'🏅'} ${esc(h.kind)}</strong><small>${esc(h.label)}</small></div><small>${esc(h.date||'')}</small></article>`).join('')}</div>`:'<p class="empty-state">Sin campeonatos ni liderazgos registrados.</p>';
 teamView={teamId:originTeam?.id||null,view:'player',playerId};
 el.innerHTML=`<div class="data-list"><button type="button" class="back-inline" data-roster-back>← Volver a equipos</button><article class="data-row" style="display:flex;align-items:center;gap:18px">${p.photo_url?`<img src="${esc(p.photo_url)}" alt="Fotografía de ${esc(p.full_name)}" style="width:112px;height:112px;object-fit:cover;border-radius:50%">`:`<div style="width:112px;height:112px;border-radius:50%;display:grid;place-items:center;background:#20242b">PFL</div>`}<div><h2>${esc(p.full_name)}</h2><strong>#${esc(p.jersey_number??'—')}</strong><span class="player-status" style="display:inline-block;margin-top:8px;padding:6px 12px;border-radius:999px;font-weight:800;font-size:13px;color:#fff;background:${String(p.player_status||'ACTIVO').toUpperCase()==='BAJA'?'#8f2525':'#12633c'}">${String(p.player_status||'ACTIVO').toUpperCase()==='BAJA'?'BAJA':'ACTIVO'}</span></div></article><h3>ESTADÍSTICAS ACUMULADAS · TODA SU TRAYECTORIA</h3><div class="data-list"><article class="data-row"><strong>PARTIDOS DISPUTADOS</strong><b>${career.games}</b></article><article class="data-row"><strong>PASES DE TOUCHDOWN</strong><b>${career.pass}</b></article><article class="data-row"><strong>TOUCHDOWNS POR RECEPCIÓN</strong><b>${career.recv}</b></article><article class="data-row"><strong>TOUCHDOWNS TERRESTRES</strong><b>${career.rush}</b></article><article class="data-row"><strong>TOUCHDOWNS TOTALES</strong><b>${career.td}</b></article><article class="data-row"><strong>INTERCEPCIONES</strong><b>${career.ints}</b></article><article class="data-row"><strong>CAPTURAS</strong><b>${career.sacks}</b></article><article class="data-row"><strong>EXPULSIONES</strong><b style="color:#e8c547">${career.ejections}</b></article><article class="data-row"><strong>PLAYMAKER</strong><b>${awards.length}</b></article></div><h3>INSCRIPCIONES Y TRAYECTORIA</h3>${membershipHtml}<h3>ESTADÍSTICAS POR TORNEO, EQUIPO Y JORNADA</h3>${statsHtml}<h3>PLAYMAKER</h3>${awardsHtml}<h3>HONORS</h3>${honorsHtml}</div>`;
}
document.getElementById('detailContent').addEventListener('click',e=>{
 const teamButton=e.target.closest('[data-team]');
 const playerButton=e.target.closest('[data-player]');
 if(teamButton){openTeam(teamButton.dataset.team);return;}
 if(playerButton){openPlayer(playerButton.dataset.player,playerButton.dataset.membership);return;}
 if(e.target.closest('[data-roster-back]')){if(teamView?.view==='player')openTeam(teamView.teamId);else showDetail('teams');}
});

document.querySelectorAll('[data-tab="stats"]').forEach(b=>b.textContent='Líderes');document.querySelectorAll('[data-module="stats"] h3').forEach(h=>h.textContent='Líderes');document.querySelectorAll('[data-module="stats"] p').forEach(p=>p.textContent='Consulta la clasificación estadística de cada torneo y categoría.');
document.querySelectorAll('[data-module]').forEach(card=>card.addEventListener('click',()=>{requestedTab=card.dataset.module;const labels={calendar:'Calendario',teams:'Equipos',stats:'Líderes',standings:'Standings'};const status=document.getElementById('connectionStatus');status.textContent=`Elegiste ${labels[requestedTab]}. Ahora selecciona el torneo que deseas consultar.`;status.hidden=false;document.getElementById('torneos').scrollIntoView({behavior:'smooth',block:'start'});document.querySelectorAll('[data-open]').forEach(b=>b.classList.add('module-choice-target'));}));
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{requestedTab=null;showDetail(b.dataset.tab)});document.getElementById('backToTournaments').onclick=()=>{document.getElementById('detalle').hidden=true;document.getElementById('torneos').scrollIntoView({behavior:'smooth'})};
refresh();
if(client){client.channel('public-pfl-updates').on('postgres_changes',{event:'*',schema:'public'},()=>refresh()).subscribe();}

// POWER+ — actualización manual segura, sin reinstalar la PWA.
(() => {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;

  const signatureKey = 'power-plus-release-signatures-v2';
  const assetsToCheck = ['./index.html', './app.js', './styles.css', './manifest.webmanifest'];
  let swRegistration = null;
  let updateInProgress = false;
  let reloadOnControllerChange = false;

  function ensureUpdateButton() {
    const topbar = document.querySelector('.topbar');
    if (!topbar || document.getElementById('powerPlusUpdateButton')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'powerPlusUpdateButton';
    button.className = 'power-update-button';
    button.innerHTML = '<span aria-hidden="true">↻</span><span class="power-update-label">ACTUALIZAR APP</span>';
    button.setAttribute('aria-label', 'Buscar e instalar actualización de POWER+');
    button.addEventListener('click', checkForUpdates);
    topbar.appendChild(button);
  }

  async function getAssetSignatures() {
    const result = {};
    for (const file of assetsToCheck) {
      try {
        const response = await fetch(file, { method: 'GET', cache: 'no-store' });
        if (!response.ok) continue;
        const content = await response.text();
        // Firma ligera del contenido para detectar cambios incluso si el servidor
        // no proporciona ETag o Last-Modified.
        let hash = 2166136261;
        for (let i = 0; i < content.length; i++) {
          hash ^= content.charCodeAt(i);
          hash = Math.imul(hash, 16777619);
        }
        result[file] = (hash >>> 0).toString(16) + ':' + content.length;
      } catch (_) {}
    }
    return result;
  }

  function setButtonState(label, disabled = false, available = false) {
    const button = document.getElementById('powerPlusUpdateButton');
    if (!button) return;
    button.disabled = disabled;
    button.classList.toggle('has-update', available);
    button.querySelector('.power-update-label').textContent = label;
  }

  function waitForControllerChange(timeoutMs = 12000) {
    return new Promise(resolve => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        navigator.serviceWorker.removeEventListener('controllerchange', finish);
        resolve();
      };
      const timer = setTimeout(finish, timeoutMs);
      navigator.serviceWorker.addEventListener('controllerchange', finish);
    });
  }

  async function activateWaitingWorker() {
    if (!swRegistration?.waiting) return false;
    reloadOnControllerChange = true;
    const changed = waitForControllerChange();
    swRegistration.waiting.postMessage({ type: 'POWER_PLUS_SKIP_WAITING' });
    await changed;
    if (reloadOnControllerChange) {
      setButtonState('ACTUALIZANDO…', true);
      location.reload();
      return true;
    }
    return false;
  }

  async function checkForUpdates() {
    if (updateInProgress) return;
    updateInProgress = true;
    setButtonState('BUSCANDO…', true);
    try {
      if (swRegistration) {
        await swRegistration.update();
        if (swRegistration.waiting) {
          await activateWaitingWorker();
          return;
        }
        // Espera a que termine una instalación que haya comenzado con update().
        if (swRegistration.installing) {
          await new Promise(resolve => {
            const worker = swRegistration.installing;
            const onState = () => {
              if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
                worker.removeEventListener('statechange', onState);
                resolve();
              }
            };
            worker.addEventListener('statechange', onState);
            onState();
            setTimeout(resolve, 10000);
          });
          if (swRegistration.waiting) {
            await activateWaitingWorker();
            return;
          }
        }
      }

      const latest = await getAssetSignatures();
      const savedRaw = localStorage.getItem(signatureKey);
      let changed = false;
      if (savedRaw) {
        try {
          const saved = JSON.parse(savedRaw);
          changed = Object.keys(latest).some(file => saved[file] && latest[file] && saved[file] !== latest[file]);
        } catch (_) {}
      }
      if (Object.keys(latest).length) localStorage.setItem(signatureKey, JSON.stringify(latest));

      if (changed) {
        setButtonState('ACTUALIZANDO…', true);
        location.reload();
        return;
      }
      setButtonState('APP ACTUALIZADA');
      window.setTimeout(() => setButtonState('ACTUALIZAR APP'), 3500);
    } catch (error) {
      console.warn('No se pudo comprobar la actualización de POWER+:', error);
      setButtonState('REINTENTAR');
      window.setTimeout(() => setButtonState('ACTUALIZAR APP'), 4000);
    } finally {
      updateInProgress = false;
    }
  }

  window.addEventListener('load', async () => {
    ensureUpdateButton();
    try {
      swRegistration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      await swRegistration.update();
      const signatures = await getAssetSignatures();
      if (Object.keys(signatures).length && !localStorage.getItem(signatureKey)) {
        localStorage.setItem(signatureKey, JSON.stringify(signatures));
      }
      if (swRegistration.waiting) setButtonState('ACTUALIZACIÓN LISTA', false, true);
    } catch (error) {
      console.warn('No se pudo registrar el actualizador de POWER+:', error);
      setButtonState('REINTENTAR');
    }
  });

  // Si el usuario acepta instalar una versión nueva, recargar cuando tome el control.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadOnControllerChange) location.reload();
  });
})();
