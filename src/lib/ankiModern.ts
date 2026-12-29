import {Decompress} from 'fzstd';
/** Accept one ordinary Zstandard frame; bound its window and decoded size before/while decoding. */
export function boundedZstd(bytes:Uint8Array,max:number):Uint8Array{
 const invalid=()=>{throw Error('Некорректный или слишком большой Zstandard-пакет Anki');};
 if(bytes.length<6||bytes[0]!==0x28||bytes[1]!==0xb5||bytes[2]!==0x2f||bytes[3]!==0xfd)return invalid();
 const flags=bytes[4],single=!!(flags&32),sizeFlag=flags>>6,checksum=!!(flags&4);if(flags&24||flags&3)return invalid();
 let offset=5;
 if(!single){const w=bytes[offset++],base=2**(10+(w>>3));if(base+base/8*(w&7)>24*1024*1024)return invalid();}
 const sizeBytes=sizeFlag===0?(single?1:0):sizeFlag===1?2:sizeFlag===2?4:8;
 if(offset+sizeBytes>bytes.length)return invalid();
 let size=0;for(let i=0;i<sizeBytes;i++)size+=bytes[offset+i]*2**(i*8);
 if(sizeBytes===2)size+=256;if(sizeBytes&&(!Number.isSafeInteger(size)||size>max))return invalid();offset+=sizeBytes;
 let last=false;
 while(!last){if(offset+3>bytes.length)return invalid();const block=bytes[offset]|bytes[offset+1]<<8|bytes[offset+2]<<16;offset+=3;last=!!(block&1);const type=(block>>1)&3,n=block>>3;if(type===3||n>131072)return invalid();offset+=type===1?1:n;if(offset>bytes.length)return invalid();}
 if(offset+(checksum?4:0)!==bytes.length)return invalid();
 const chunks:Uint8Array[]=[];let total=0;
 new Decompress(chunk=>{total+=chunk.length;if(total>max)return invalid();if(chunk.length)chunks.push(chunk.slice());}).push(bytes,true);
 if(sizeBytes&&total!==size)return invalid();
 const out=new Uint8Array(total);let start=0;for(const chunk of chunks){out.set(chunk,start);start+=chunk.length;}return out;
}
type Wire={field:number;number?:number;bytes?:Uint8Array};
function proto(data:Uint8Array,maxFields:number):Wire[]{
 let i=0;const out:Wire[]=[];
 const invalid=()=>{throw Error('Некорректный protobuf Anki');};
 function varint(){let n=0,factor=1;for(let j=0;j<8;j++){if(i>=data.length)return invalid();const b=data[i++];n+=(b&127)*factor;if(!Number.isSafeInteger(n))return invalid();if(!(b&128))return n;factor*=128;}return invalid();}
 while(i<data.length){if(out.length>=maxFields)return invalid();const tag=varint(),field=Math.floor(tag/8),type=tag%8;if(!field)return invalid();
  if(type===0)out.push({field,number:varint()});
  else if(type===2){const n=varint();if(i+n>data.length)return invalid();out.push({field,bytes:data.subarray(i,i+n)});i+=n;}
  else if(type===1||type===5){i+=type===1?8:4;if(i>data.length)return invalid();}
  else return invalid();
 }return out;
}
export function readModernManifest(data:Uint8Array){
 const decoder=new TextDecoder('utf-8',{fatal:true});
 return Object.fromEntries(proto(data,10000).filter(f=>f.field===1&&f.bytes).map((field,index)=>{
  const items=proto(field.bytes!,20),name=items.find(f=>f.field===1)?.bytes;if(!name)throw Error('Нет имени медиа Anki');
  return [String(index),decoder.decode(name)];
 }));
}
export function validateModernMeta(data:Uint8Array|undefined){
 if(!data||proto(data,16).find(f=>f.field===1)?.number!==3)throw Error('Неподдерживаемая версия современного APKG (Zstandard)');
}
