import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseID3,readTags,settingsFrom,clampTime,formatTime} from '../core.js';
import fs from 'node:fs/promises';
const sync=n=>Buffer.from([(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127]);
function frame(name,data,v=3){const size=Buffer.alloc(4);size.writeUInt32BE(data.length);return Buffer.concat([Buffer.from(name),v===4?sync(data.length):size,Buffer.alloc(2),data]);}
function tag(frames,v=3){const body=Buffer.concat(frames);return Buffer.concat([Buffer.from('ID3'),Buffer.from([v,0,0]),sync(body.length),body]);}
for(const v of [3,4])test(`ID3v2.${v}: extrae título Unicode, autor y carátula sin leer el audio`,async()=>{
 const title=Buffer.concat([Buffer.from([3]),Buffer.from('Título español 🎧')]);
 const artist=Buffer.concat([Buffer.from([1]),Buffer.from([255,254]),Buffer.from('Queizán','utf16le')]);
 const picture=Buffer.concat([Buffer.from([0]),Buffer.from('image/jpeg\0'),Buffer.from([3,0]),Buffer.from([255,216,255,217])]);
 const data=tag([frame('TIT2',title,v),frame('TPE1',artist,v),frame('APIC',picture,v)],v);
 const result=parseID3(data);assert.equal(result.title,'Título español 🎧');assert.equal(result.artist,'Queizán');assert.equal(result.cover.type,'image/jpeg');assert.equal(result.cover.size,4);
});
test('archivos sin etiquetas y etiquetas truncadas se toleran',()=>{assert.deepEqual(parseID3(Buffer.from('not audio')),{});assert.deepEqual(parseID3(tag([frame('TIT2',Buffer.from([3,65]))]).subarray(0,20)),{});});
test('saltos independientes, ajustes válidos y valores corruptos',()=>{const s=settingsFrom({back:30,forward:15,rate:1.5,volume:2,resume:false,theme:'dark'});assert.equal(s.back,30);assert.equal(s.forward,15);assert.equal(s.volume,1);assert.equal(s.resume,false);assert.equal(settingsFrom({back:-20,forward:'oops'}).back,15);assert.equal(settingsFrom({forward:'oops'}).forward,30);});
test('los saltos no salen de la duración y el tiempo soporta horas',()=>{assert.equal(clampTime(90,60),60);assert.equal(clampTime(-30,60),0);assert.equal(formatTime(3665),'1:01:05');assert.equal(formatTime(NaN),'0:00');});
test('MP3 real generado por Youcast: título y carátula incrustados',async()=>{
 const folder=new URL('../../test-artifacts/output/',import.meta.url);let files;
 try{files=await fs.readdir(folder);}catch{return;}
 const file=files.find(n=>n.endsWith('.mp3'));if(!file)return;
 const handle=await fs.open(new URL(file,folder));const bytes=Buffer.alloc(1024*1024);const {bytesRead}=await handle.read(bytes,0,bytes.length,0);await handle.close();
 const result=await readTags(new Blob([bytes.subarray(0,bytesRead)]));assert.match(result.title,/Big Buck Bunny/);assert.equal(result.artist,'Blender');assert.ok(result.cover.size>1000);
});
