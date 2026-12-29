import {analyzeText,MAX_TEXT_BYTES,type ImportDocument} from './universalImport';
export async function readImportFile(file:File,header?:boolean):Promise<ImportDocument>{
 if(!file.name.toLowerCase().endsWith('.apkg')){
  if(file.size>MAX_TEXT_BYTES)throw Error('Файл больше 12 МиБ');return analyzeText(file.name,await file.text(),header);
 }
 if(file.size>32*1024*1024)throw Error('APKG больше 32 МиБ');
 const buffer=await file.arrayBuffer();
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./ankiImport.worker.ts',import.meta.url),{type:'module'});
  const finish=(error?:unknown,result?:ImportDocument)=>{clearTimeout(timer);worker.terminate();error?reject(error):resolve(result!);};
  const timer=setTimeout(()=>finish(Error('Превышено время обработки Anki')),30000);
  worker.onmessage=e=>finish(e.data.error?Error(e.data.error):undefined,e.data.result);
  worker.onerror=()=>finish(Error('Не удалось запустить локальный конвертер Anki'));
  worker.postMessage({name:file.name,buffer},[buffer]);
 });
}
