import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import {readAnki} from './ankiImport';
self.onmessage=async(e:MessageEvent<{name:string;buffer:ArrayBuffer}>)=>{
 try{const SQL=await initSqlJs({locateFile:()=>wasmUrl});const result=readAnki(e.data.name,new Uint8Array(e.data.buffer),SQL);self.postMessage({result});}
 catch(e){self.postMessage({error:String(e)});}
};
