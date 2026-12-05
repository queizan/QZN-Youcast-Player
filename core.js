export const SKIPS = [5, 10, 15, 30, 45, 60];
export const DEFAULTS = {back: 15, forward: 30, rate: 1, volume: .8, resume: true, autoplay: true, theme: 'system'};
export function settingsFrom(value = {}) {
  return {back: SKIPS.includes(+value.back) ? +value.back : 15, forward: SKIPS.includes(+value.forward) ? +value.forward : 30,
    rate: [.75,1,1.25,1.5,1.75,2].includes(+value.rate) ? +value.rate : 1,
    volume: Number.isFinite(+value.volume) ? Math.min(1, Math.max(0,+value.volume)) : .8,
    resume: typeof value.resume === 'boolean' ? value.resume : true, autoplay: typeof value.autoplay === 'boolean' ? value.autoplay : true,
    theme: ['light','dark','system'].includes(value.theme) ? value.theme : 'system'};
}
export function clampTime(time, duration) {return Math.max(0, Math.min(Number.isFinite(duration) ? duration : Infinity, Number.isFinite(time) ? time : 0));}
export function formatTime(value = 0) {const t = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0)); return t >= 3600 ? `${Math.floor(t/3600)}:${String(Math.floor(t%3600/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}` : `${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;}
export function trackId(file) {return `${file.webkitRelativePath || file.name}:${file.size}:${file.lastModified}`;}
const syncSize = (data, pos) => ((data[pos]&127)<<21)|((data[pos+1]&127)<<14)|((data[pos+2]&127)<<7)|(data[pos+3]&127);
const uint32 = (d,p) => d[p]*16777216+d[p+1]*65536+d[p+2]*256+d[p+3];
const ascii = d => new TextDecoder('latin1').decode(d);
function deunsync(d) {const out=[]; for(let i=0;i<d.length;i++){out.push(d[i]);if(d[i]===255&&d[i+1]===0)i++;}return new Uint8Array(out);}
function text(d) {
  const encoding = d[0], content = d.subarray(1);
  try {return new TextDecoder(encoding===3?'utf-8':encoding===2?'utf-16be':encoding===1?'utf-16':'latin1').decode(content).replace(/\0/g,'').trim();} catch {return '';}
}
export function parseID3(buffer) {
  let data = new Uint8Array(buffer); const result = {};
  if (ascii(data.subarray(0,3)) !== 'ID3' || ![2,3,4].includes(data[3])) return result;
  const version = data[3], flags = data[5], end = Math.min(data.length, 10+syncSize(data,6));
  data=data.subarray(10,end);
  if (flags & 128 && version<4) data=deunsync(data);
  if (version===2 && flags&64) return result;
  let pos=0;
  if(flags&64 && version>=3) pos=version===4 ? syncSize(data,0) : uint32(data,0)+4;
  for(let count=0;count<10000 && pos+(version===2?6:10)<=data.length;count++) {
    const id=ascii(data.subarray(pos,pos+(version===2?3:4)));
    if(!/^[A-Z0-9]{3,4}$/.test(id))break;
    const size = version===2 ? data[pos+3]*65536+data[pos+4]*256+data[pos+5] : version===4?syncSize(data,pos+4):uint32(data,pos+4);
    const header=version===2?6:10;
    if(size<=0 || pos+header+size>data.length)break;
    const frameFlags=version===2?0:data[pos+9];
    let body=data.subarray(pos+header,pos+header+size);pos+=header+size;
    if((version===3&&(frameFlags&192))||(version===4&&(frameFlags&12)))continue;
    if(version===4&&(frameFlags&2 || flags&128))body=deunsync(body);
    if(version===4&&frameFlags&1)body=body.subarray(4);
    if(['TIT2','TT2'].includes(id))result.title=text(body);
    if(['TPE1','TP1'].includes(id))result.artist=text(body);
    if(['TALB','TAL'].includes(id))result.album=text(body);
    if(['APIC','PIC'].includes(id) && (!result.cover || result.coverType!==3)) {
      const encoding=body[0]; let p=1, mime;
      if(id==='PIC'){mime=ascii(body.subarray(p,p+3)).toLowerCase();p+=3;mime=mime==='jpg'?'image/jpeg':`image/${mime}`;}
      else {let stop=body.indexOf(0,p);if(stop<0)continue;mime=ascii(body.subarray(p,stop));p=stop+1;}
      const coverType=body[p++];
      if(encoding===1||encoding===2){while(p+1<body.length&&(body[p]!==0||body[p+1]!==0))p+=2;p+=2;}
      else {const stop=body.indexOf(0,p);p=stop<0?body.length:stop+1;}
      if(['image/jpeg','image/jpg','image/png','image/webp'].includes(mime)&&p<body.length){result.cover = new Blob([body.slice(p)], {type:mime});result.coverType=coverType;}
    }
  }
  return result;
}
export async function readTags(file) {return parseID3(await file.slice(0, 12*1024*1024).arrayBuffer());}
