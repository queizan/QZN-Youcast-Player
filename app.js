import {SKIPS, DEFAULTS, settingsFrom, clampTime, formatTime, trackId, readTags} from './core.js';
import {dbCall} from './store.js';
const $=id=>document.getElementById(id), audio=$('audio');
let settings, positions, lastId;
try {settings=settingsFrom(JSON.parse(localStorage.getItem('youcast-settings')||'{}'));positions=JSON.parse(localStorage.getItem('youcast-positions')||'{}');lastId=localStorage.getItem('youcast-current');} catch {settings={...DEFAULTS};positions={};}
let tracks=[], selected=null, sourceURL=null, sourceHandle=null, folderName='', view='all', importing=false, loading=0, pendingPosition=0, toastTimer, lastSave=0;
const coverURLs=new Map();
const icon=name=>{const el=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS(el.namespaceURI,'use');u.setAttribute('href',`#i-${name}`);el.append(u);return el;};
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,6000);}
function saveLocal(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{toast('El navegador no ha podido guardar tus preferencias.');}}
function coverURL(track){if(!track.cover)return null;if(!coverURLs.has(track.id))coverURLs.set(track.id,URL.createObjectURL(track.cover));return coverURLs.get(track.id);}
function coverElement(track){const cover=document.createElement('div');cover.className='cover-art';const url=coverURL(track);if(url){const img=new Image();img.src=url;img.alt='';img.loading='lazy';cover.append(img);}else{cover.classList.add('cover-fallback');cover.append(icon('headphones'));}return cover;}
function sortedTracks(){let list=tracks.filter(t=>(view!=='progress'||(positions[t.id]?.time>2&&!positions[t.id]?.finished))&&`${t.title} ${t.artist} ${t.name}`.toLocaleLowerCase().includes($('search').value.toLocaleLowerCase()));const sort=$('sort').value;list.sort(sort==='title'?(a,b)=>a.title.localeCompare(b.title,'es'):sort==='artist'?(a,b)=>a.artist.localeCompare(b.artist,'es'):(a,b)=>b.added-a.added);return list;}
function render(){
  $('nav-count').textContent=tracks.length;const list=sortedTracks();$('track-count').textContent=list.length;
  $('welcome').hidden=tracks.length>0;$('empty').hidden=list.length>0;
  const filtered=$('search').value.trim()||view==='progress';$('empty').querySelector('h3').textContent=filtered?'No hay audios en esta vista.':'Tu colección está a punto de empezar.';$('empty').querySelector('p').textContent=filtered?'Prueba otra búsqueda o abre tu biblioteca.':'Añade un MP3 o elige tu carpeta de Youcast.';
  $('library').replaceChildren();
  for(const track of list){
    const card=document.createElement('article');card.className=`audio-card${track.id===selected?.id?' selected':''}`;
    const art=coverElement(track);const play=document.createElement('button');play.className='card-play';play.setAttribute('aria-label',`Reproducir ${track.title}`);play.append(icon(track.id===selected?.id&&!audio.paused?'pause':'play'));play.onclick=()=>track.id===selected?.id?togglePlay():selectTrack(track,true);art.append(play);
    const info=document.createElement('button');info.className='card-info';info.onclick=()=>selectTrack(track,true);
    const title=document.createElement('h3');title.textContent=track.title;title.title=track.title;const artist=document.createElement('p');artist.textContent=track.artist;info.append(title,artist);
    const meta=document.createElement('div');meta.className='card-meta';const status=document.createElement('span'),p=positions[track.id];status.textContent=p?.finished?'Escuchado':p?.time>2?`Por ${formatTime(p.time)}`:'Sin escuchar';
    const remove=document.createElement('button');remove.className='remove-track';remove.setAttribute('aria-label',`Quitar ${track.title} de la biblioteca`);remove.title='Quitar de la biblioteca (conserva el archivo)';remove.append(icon('trash'));remove.onclick=()=>removeTrack(track);
    meta.append(status,remove);card.append(art,info,meta);if(p?.duration){const line=document.createElement('progress');line.max=p.duration;line.value=p.time;line.setAttribute('aria-label','Progreso de escucha');card.append(line);}$('library').append(card);
  }
}
function remember(force=false){if(!selected||!Number.isFinite(audio.duration))return;if(!force&&Date.now()-lastSave<4000)return;lastSave=Date.now();positions[selected.id]={time:audio.currentTime,duration:audio.duration,finished:audio.ended,updated:Date.now()};saveLocal('youcast-positions',positions);try{localStorage.setItem('youcast-current',selected.id);}catch{}}
function updateTimeline(){const duration=Number.isFinite(audio.duration)?audio.duration:0,time=audio.currentTime||0;$('seek').max=duration||100;$('seek').value=time;$('seek').style.setProperty('--played',`${duration?time/duration*100:0}%`);$('seek').setAttribute('aria-valuetext',`${formatTime(time)} de ${formatTime(duration)}`);$('elapsed').textContent=formatTime(time);$('remaining').textContent=`−${formatTime(Math.max(0,duration-time))}`;
  if('mediaSession'in navigator&&duration>0){try{navigator.mediaSession.setPositionState({duration,playbackRate:audio.playbackRate,position:clampTime(time,duration)});}catch{}}
}
function updatePlaying(){const playing=!audio.paused&&!audio.ended;$('play').replaceChildren(icon(playing?'pause':'play'));$('play').setAttribute('aria-label',playing?'Pausar':'Reproducir');document.body.classList.toggle('is-playing',playing);$('playing-status').textContent=playing?'REPRODUCIENDO':selected?'EN PAUSA':'LISTO PARA ESCUCHAR';if('mediaSession'in navigator)navigator.mediaSession.playbackState=playing?'playing':'paused';render();}
async function selectTrack(track,play=false){
  const request=++loading;remember(true);audio.pause();selected=track;
  if(play && matchMedia('(max-width:900px)').matches)mobilePlayer(true);
  for(const id of ['play','stop','back','forward','seek','rate'])$(id).disabled=true;
  $('now-title').textContent=track.title;$('now-artist').textContent=track.artist;$('large-cover').replaceChildren();const url=coverURL(track);$('large-cover').classList.toggle('placeholder',!url);if(url){const img=new Image();img.src=url;img.alt=`Carátula de ${track.title}`;$('large-cover').append(img);}else $('large-cover').append(icon('headphones'));
  render();
  try{
    if(track.handle&&await track.handle.queryPermission({mode:'read'})!=='granted'&&await track.handle.requestPermission({mode:'read'})!=='granted')throw new Error('Vuelve a elegir la carpeta para dar acceso a este audio.');
    const file=track.handle?await track.handle.getFile():track.file;
    if(request!==loading)return;if(!file)throw new Error('No se encuentra el archivo. Vuelve a añadirlo a la biblioteca.');
    if(sourceURL)URL.revokeObjectURL(sourceURL);sourceURL=URL.createObjectURL(file);
    pendingPosition=settings.resume&&!positions[track.id]?.finished?positions[track.id]?.time||0:0;
    audio.src=sourceURL;audio.playbackRate=settings.rate;audio.load();
    if('mediaSession'in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:track.title,artist:track.artist,album:track.album||'Youcast',artwork:url?[{src:url,type:track.cover.type}]:[]});}catch{}}
    if(play)await audio.play();
  }catch(error){if(request!==loading)return;toast(error.message||'No se puede reproducir este archivo.');$('playing-status').textContent='ARCHIVO NO DISPONIBLE';}
}
async function togglePlay(){if(!selected)return;try{audio.paused?await audio.play():audio.pause();}catch{toast('No se ha podido reproducir. Vuelve a seleccionar el archivo.');}}
function skip(delta){if(selected)audio.currentTime=clampTime(audio.currentTime+delta,audio.duration);remember(true);updateTimeline();}
function stop(){if(!selected)return;audio.pause();audio.currentTime=0;pendingPosition=0;remember(true);updateTimeline();render();}
function applySettings(){
  audio.playbackRate=settings.rate;audio.volume=settings.volume;$('volume').value=settings.volume;
  document.documentElement.dataset.theme=settings.theme;
  for(const side of ['back','forward']){$(side).querySelector('span').textContent=settings[side];$(side).setAttribute('aria-label',`${side==='back'?'Retroceder':'Avanzar'} ${settings[side]} segundos`);$(side+'-setting').value=settings[side];}
  $('skip-summary').textContent=`${settings.back} s atrás. ${settings.forward} s adelante.`;$('rate').textContent=`${String(settings.rate).replace('.',',')}×`;
  $('rate-setting').value=settings.rate;$('resume-setting').checked=settings.resume;$('autoplay-setting').checked=settings.autoplay;$('theme-setting').value=settings.theme;
}
function changeSettings(){settings=settingsFrom({back:$('back-setting').value,forward:$('forward-setting').value,rate:$('rate-setting').value,resume:$('resume-setting').checked,autoplay:$('autoplay-setting').checked,theme:$('theme-setting').value,volume:settings.volume});saveLocal('youcast-settings',settings);applySettings();}
for(const side of ['back','forward'])for(const seconds of SKIPS){const option=new Option(`${seconds} segundos`,seconds);$(side+'-setting').append(option);}
for(const id of ['back','forward','rate','resume','autoplay','theme'])$(id+'-setting').addEventListener('change',changeSettings);
for(const id of ['settings','settings-mobile','customize'])$(id).onclick=()=>{$('settings-dialog').showModal();};
$('settings-dialog').addEventListener('click',event=>{if(event.target===$('settings-dialog')){const r=$('settings-dialog').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('settings-dialog').close();}});
$('play').onclick=togglePlay;$('back').onclick=()=>skip(-settings.back);$('forward').onclick=()=>skip(settings.forward);$('stop').onclick=stop;$('seek').oninput=()=>{audio.currentTime=Number($('seek').value);updateTimeline();remember(true);};
$('volume').oninput=()=>{audio.muted=false;settings.volume=+$('volume').value;audio.volume=settings.volume;saveLocal('youcast-settings',settings);$('mute').setAttribute('aria-label','Silenciar');};$('mute').onclick=()=>{audio.muted=!audio.muted;$('mute').setAttribute('aria-label',audio.muted?'Activar sonido':'Silenciar');$('mute').classList.toggle('muted',audio.muted);};
$('rate').onclick=()=>{const rates=[.75,1,1.25,1.5,1.75,2];settings.rate=rates[(rates.indexOf(settings.rate)+1)%rates.length];saveLocal('youcast-settings',settings);applySettings();};
audio.addEventListener('loadedmetadata',()=>{audio.currentTime=clampTime(pendingPosition,audio.duration);pendingPosition=0;for(const id of ['play','stop','back','forward','seek','rate'])$(id).disabled=false;$('playing-status').textContent=audio.paused?'EN PAUSA':'REPRODUCIENDO';updateTimeline();});
audio.addEventListener('timeupdate',()=>{updateTimeline();remember();});audio.addEventListener('play',updatePlaying);audio.addEventListener('pause',()=>{remember(true);updatePlaying();});audio.addEventListener('error',()=>{if(audio.getAttribute('src'))toast('Este archivo no se puede reproducir. Comprueba que sea un MP3 válido.');});
audio.addEventListener('ended',()=>{remember(true);render();if(settings.autoplay){const list=sortedTracks(),index=list.findIndex(t=>t.id===selected?.id);if(index>=0&&index+1<list.length)selectTrack(list[index+1],true);}});
window.addEventListener('pagehide',()=>remember(true));
if('mediaSession'in navigator){for(const [action,handler]of Object.entries({play:togglePlay,pause:()=>audio.pause(),stop,seekbackward:()=>skip(-settings.back),seekforward:()=>skip(settings.forward),seekto:e=>{audio.currentTime=clampTime(e.seekTime,audio.duration);}})){try{navigator.mediaSession.setActionHandler(action,handler);}catch{}}}
async function importEntries(entries,source='Archivos seleccionados'){
  if(importing)return;importing=true;setImportUI(true);let count=0,failed=0,persistFailed=false;const seen=new Set(tracks.map(t=>t.id));
  try{for(const entry of entries){try{const file=entry.file||await entry.handle.getFile();if(!/\.mp3$/i.test(file.name))continue;const id=entry.path?`${source}/${entry.path}:${file.size}:${file.lastModified}`:trackId(file);if(seen.has(id))continue;seen.add(id);
    const tags=await readTags(file).catch(()=>({}));const record={id,name:file.name,title:tags.title||file.name.replace(/\.mp3$/i,''),artist:tags.artist||'Audio local',album:tags.album||'',cover:tags.cover||null,file:entry.handle?null:file,handle:entry.handle||null,source,added:Date.now()};
    tracks.push(record);count++;try{await dbCall('tracks','put',record);}catch{persistFailed=true;}
    if(count%6===0){render();await new Promise(r=>setTimeout(r,0));}
  }catch{failed++;}}
  render();if(!selected&&tracks.length)await selectTrack(tracks[0],false);toast(persistFailed?`${count} audios añadidos. No hay espacio para conservarlos al cerrar; podrás volver a abrirlos.`:count?`${count} ${count===1?'audio añadido':'audios añadidos'} a tu biblioteca.${failed?` ${failed} no se pudieron leer.`:''}`:failed?'No se han podido leer los archivos.':'No se han encontrado MP3 nuevos.');
  }finally{importing=false;setImportUI(false);}
}
function setImportUI(value){for(const id of ['open-files','open-folder','welcome-folder','refresh','folder-nav'])$(id).disabled=value;$('open-folder').lastChild.textContent=value?'Leyendo…':'Abrir carpeta';}
async function directoryEntries(handle,prefix='',result=[]){for await(const [name,child]of handle.entries()){if(name.startsWith('.'))continue;const relative=prefix+name;if(child.kind==='directory')await directoryEntries(child,relative+'/',result);else if(/\.mp3$/i.test(name))result.push({handle:child,path:relative});}return result;}
async function openFolder(){if(importing)return;if(!('showDirectoryPicker'in window)){$('folder-input').click();return;}try{const handle=await showDirectoryPicker({id:'youcast-library',mode:'read',startIn:'downloads'});await loadDirectory(handle);}catch(error){if(error.name!=='AbortError')toast('No se ha podido abrir la carpeta. Prueba con «Añadir MP3».');}}
async function loadDirectory(handle){
  try{sourceHandle=handle;folderName=handle.name;$('folder-label').textContent=folderName;$('reconnect').hidden=true;try{await dbCall('meta','put',handle,'folder');}catch{}
    const entries=await directoryEntries(handle);await importEntries(entries,handle.name);
  }catch{toast('No hay acceso a la carpeta. Vuelve a seleccionarla.');$('reconnect').hidden=false;}
}
$('open-files').onclick=()=>$('files-input').click();for(const id of ['open-folder','welcome-folder','folder-nav'])$(id).onclick=openFolder;
$('files-input').onchange=async e=>{await importEntries([...e.target.files].map(file=>({file})));e.target.value='';};
$('folder-input').onchange=async e=>{const files=[...e.target.files];folderName=files[0]?.webkitRelativePath.split('/')[0]||'Carpeta seleccionada';$('folder-label').textContent=folderName;await importEntries(files.map(file=>({file})),folderName);e.target.value='';};
$('refresh').onclick=async()=>{if(!sourceHandle){openFolder();return;}try{if(await sourceHandle.requestPermission({mode:'read'})==='granted')await loadDirectory(sourceHandle);else toast('Permite leer la carpeta para actualizarla.');}catch{toast('Vuelve a elegir tu carpeta de audio.');}};
$('reconnect').onclick=$('refresh').onclick;
async function removeTrack(track){
  if(selected?.id===track.id){++loading;audio.pause();audio.removeAttribute('src');audio.load();if(sourceURL)URL.revokeObjectURL(sourceURL);sourceURL=null;selected=null;for(const id of ['play','stop','back','forward','seek','rate'])$(id).disabled=true;$('now-title').textContent='Un momento para ti.';$('now-artist').textContent='Elige un audio de tu biblioteca.';$('large-cover').replaceChildren(icon('headphones'));$('large-cover').classList.add('placeholder');updateTimeline();updatePlaying();}
  tracks=tracks.filter(t=>t.id!==track.id);try{await dbCall('tracks','delete',track.id);}catch{}if(coverURLs.has(track.id)){URL.revokeObjectURL(coverURLs.get(track.id));coverURLs.delete(track.id);}render();toast('Quitado de la biblioteca. El archivo original se conserva.');
}
$('search').oninput=render;$('sort').onchange=render;
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>{view=button.dataset.view;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b===button));const title=view==='all'?'Tu biblioteca.':'Sigue donde lo dejaste.';$('page-title').textContent=title;$('view-label').textContent=view==='all'?'Todos los audios':'Seguir escuchando';$('library-heading').firstChild.textContent=view==='all'?'Todos los audios ':'En reproducción ';render();};
let dragDepth=0;window.addEventListener('dragenter',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();dragDepth++;$('drop-overlay').hidden=false;}});window.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});window.addEventListener('dragleave',()=>{if(--dragDepth<=0){dragDepth=0;$('drop-overlay').hidden=true;}});window.addEventListener('drop',e=>{e.preventDefault();dragDepth=0;$('drop-overlay').hidden=true;importEntries([...e.dataTransfer.files].map(file=>({file})));});
window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key===','){e.preventDefault();$('settings-dialog').showModal();return;}if($('settings-dialog').open||e.target.matches('input,select,textarea')||e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==='Space'){e.preventDefault();togglePlay();}else if(e.key==='ArrowLeft'){e.preventDefault();skip(-settings.back);}else if(e.key==='ArrowRight'){e.preventDefault();skip(settings.forward);}});
applySettings();render();
try{tracks=await dbCall('tracks','getAll');sourceHandle=await dbCall('meta','get','folder');if(sourceHandle){folderName=sourceHandle.name;$('folder-label').textContent=folderName;$('reconnect').hidden=await sourceHandle.queryPermission({mode:'read'})==='granted';}render();const saved=tracks.find(t=>t.id===lastId);if(saved&&(!saved.handle||await saved.handle.queryPermission({mode:'read'})==='granted'))await selectTrack(saved,false);}catch{toast('La biblioteca funcionará durante esta sesión; este navegador no permite guardarla.');}
function mobilePlayer(open){document.body.classList.toggle('player-open',open);$('tab-library').classList.toggle('active',!open);$('tab-player').classList.toggle('active',open);}
$('tab-library').onclick=()=>mobilePlayer(false);$('tab-player').onclick=()=>mobilePlayer(true);$('collapse-player').onclick=()=>mobilePlayer(false);$('tab-settings').onclick=()=>$('settings-dialog').showModal();
for(const el of [$('large-cover'),document.querySelector('.now-titles')]){el.addEventListener('click',()=>{if(matchMedia('(max-width:900px)').matches)mobilePlayer(true);});}
if(!('showDirectoryPicker'in window)){$('welcome-folder').lastChild.textContent='Elegir mis MP3';$('welcome-folder').onclick=()=>$('files-input').click();document.querySelector('.welcome-copy p').textContent='Elige los MP3 que has guardado con Youcast desde la app Archivos de tu móvil.';$('folder-label').textContent='Añade MP3 desde Archivos';}
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
