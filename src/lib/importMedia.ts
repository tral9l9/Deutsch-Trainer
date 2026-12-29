import type {ImportBatch,Mapping,Role,Row} from './universalImport';
import type {CardProfile} from './cardProfiles';
export const MAX_MEDIA_FILE=2*1024*1024,MAX_MEDIA_TOTAL=8*1024*1024;
export type ImportMedia={name:string;mime:string;data:string};
export type CardMedia=ImportMedia&{role?:Role};
export type MediaRef={field:string;name:string};
export function safeMediaName(name:unknown):name is string{return typeof name==='string'&&name.length>0&&name.length<=200&&!/[\\/\u0000-\u001f]/.test(name)&&!['.','..','__proto__','constructor','prototype'].includes(name);}
const ascii=(a:Uint8Array,start:number,len:number)=>String.fromCharCode(...a.subarray(start,start+len));
function mimeOf(a:Uint8Array){
 if(a.length>=24&&a[0]===137&&ascii(a,1,7)==='PNG\r\n\x1a\n'&&ascii(a,12,4)==='IHDR'){
  const d=new DataView(a.buffer,a.byteOffset,a.byteLength);if(!d.getUint32(16)||!d.getUint32(20)||d.getUint32(16)*d.getUint32(20)>16000000)return;return 'image/png';
 }
 if(a.length>=4&&a[0]===255&&a[1]===216&&a[2]===255){
  let i=2;while(i+4<a.length&&a[i]===255){while(a[i]===255)i++;const marker=a[i++];if(marker===216||marker===217||marker===218)break;const len=a[i]*256+a[i+1];if(len<2||i+len>a.length)break;
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&len>=8){const h=a[i+3]*256+a[i+4],w=a[i+5]*256+a[i+6];return h&&w&&h*w<=16000000?'image/jpeg':undefined;}i+=len;
  }return;
 }
 if(a.length>=10&&['GIF87a','GIF89a'].includes(ascii(a,0,6))){const d=new DataView(a.buffer,a.byteOffset,a.byteLength);if(!d.getUint16(6,true)||!d.getUint16(8,true)||d.getUint16(6,true)*d.getUint16(8,true)>16000000)return;return 'image/gif';}
 if(a.length>=30&&ascii(a,0,4)==='RIFF'&&ascii(a,8,4)==='WEBP'){
  const type=ascii(a,12,4),u24=(i:number)=>a[i]+a[i+1]*256+a[i+2]*65536;let w=0,h=0;
  if(type==='VP8X'){w=u24(24)+1;h=u24(27)+1;}
  else if(type==='VP8 '&&a[23]===157&&a[24]===1&&a[25]===42){w=(a[26]+a[27]*256)&16383;h=(a[28]+a[29]*256)&16383;}
  else if(type==='VP8L'&&a[20]===47){w=1+(a[21]|(a[22]&63)<<8);h=1+((a[22]>>6)|a[23]<<2|(a[24]&15)<<10);}
  return w&&h&&w*h<=16000000?'image/webp':undefined;
 }
 if(a.length>=12&&ascii(a,0,4)==='RIFF'&&ascii(a,8,4)==='WAVE')return 'audio/wav';
 if(a.length>=4&&ascii(a,0,4)==='OggS')return 'audio/ogg';
 if(a.length>=3&&(ascii(a,0,3)==='ID3'||a[0]===255&&(a[1]&224)===224))return 'audio/mpeg';
 if(a.length>=12&&ascii(a,4,4)==='ftyp'&&['M4A ','M4B ','mp42','isom','mp41'].includes(ascii(a,8,4)))return 'audio/mp4';
}
export function encodeMedia(name:string,bytes:Uint8Array):ImportMedia|undefined{
 if(!safeMediaName(name)||!bytes.length||bytes.length>MAX_MEDIA_FILE)return;
 const mime=mimeOf(bytes);if(!mime)return;
 let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {name,mime,data:btoa(raw)};
}
export function validateMedia(value:unknown):ImportMedia[]{
 if(!Array.isArray(value)||value.length>10000)throw Error('Некорректные медиа Anki');
 let total=0;const names=new Set<string>();
 return value.map(m=>{if(!m||!safeMediaName(m.name)||names.has(m.name)||typeof m.data!=='string'||m.data.length>Math.ceil(MAX_MEDIA_FILE/3)*4||typeof m.mime!=='string')throw Error('Некорректный медиафайл');
  const raw=atob(m.data);total+=raw.length;if(total>MAX_MEDIA_TOTAL||raw.length>MAX_MEDIA_FILE||mimeOf(Uint8Array.from(raw,c=>c.charCodeAt(0)))!==m.mime)throw Error('Небезопасный медиафайл');names.add(m.name);return {name:m.name,mime:m.mime,data:m.data};
 });
}
export function references(html:string,field:string):MediaRef[]{
 const names=new Set<string>();for(const m of html.matchAll(/\[sound:([^\]]+)\]|<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)){const raw=(m[1]||m[2]||m[3]||m[4]).replace(/&amp;/g,'&');if(safeMediaName(raw))names.add(raw);try{const decoded=decodeURIComponent(raw);if(safeMediaName(decoded))names.add(decoded)}catch{}}
 return [...names].map(name=>({field,name}));
}
export function rowMedia(row:Row|undefined,media:ImportMedia[]|undefined,mapping?:Mapping){
 if(!row||!media?.length||!Array.isArray(row.anki_media_refs))return [];
 const byName=new Map(media.map(m=>[m.name,m])),out=new Map<string,CardMedia>();
 for(const ref of row.anki_media_refs){if(!ref||typeof ref!=='object'||!safeMediaName(ref.name)||typeof ref.field!=='string')continue;
  if(mapping&&['hidden','meta','discard',undefined].includes(mapping[ref.field]))continue;
  const item=byName.get(ref.name);if(item){const role=mapping?.[ref.field];out.set(item.name+':'+role,{...item,role});}
 }return [...out.values()];
}
export function mediaForCards(batches:ImportBatch[],profile?:CardProfile){
 const out=new Map<string,CardMedia[]>();
 for(const b of batches){if(!b.media?.length)continue;
  const add=(id:string,row:Row,map:Mapping)=>{const items=rowMedia(row,b.media,map);if(items.length)out.set(id,[...(out.get(id)||[]),...items]);};
  if(profile?.source==='batch:'+b.id)b.rows.forEach((row,i)=>add('profile:'+profile.id+':'+i,row,profile.mapping));
  else if(!profile||profile.source==='base')for(const l of b.links)add(profile?'profile:'+profile.id+':'+l.cardId:l.cardId,b.rows[l.row],b.mapping);
 }return out;
}
