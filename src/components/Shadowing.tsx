import React,{useEffect,useRef,useState} from 'react';
export function Shadowing({text,speak}:{text:string;speak:(s:string)=>void}){
  const [status,setStatus]=useState<'idle'|'pending'|'recording'|'ready'>('idle'),[url,setUrl]=useState(''),[error,setError]=useState('');
  const active=useRef(true),stream=useRef<MediaStream|undefined>(undefined),rec=useRef<MediaRecorder|undefined>(undefined),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),objectUrl=useRef('');
  function release(){if(timer.current)clearTimeout(timer.current);stream.current?.getTracks().forEach(t=>t.stop());stream.current=undefined}
  useEffect(()=>{active.current=true;return()=>{active.current=false;if(rec.current?.state==='recording')rec.current.stop();release();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current)}},[]);
  function stop(){if(rec.current?.state==='recording')rec.current.stop();release()}
  async function start(){
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){setError('Запись недоступна в этом браузере.');return}
    setError('');setStatus('pending');if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current='';setUrl('')}
    try{
      const input=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!active.current){input.getTracks().forEach(t=>t.stop());return}
      stream.current=input;const recorder=new MediaRecorder(input);rec.current=recorder;const chunks:Blob[]=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onstop=()=>{release();if(!active.current)return;if(!chunks.length){setStatus('idle');setError('Запись пуста. Попробуйте ещё раз.');return}if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType||chunks[0].type}));setUrl(objectUrl.current);setStatus('ready')};
      recorder.onerror=()=>{release();if(active.current){setStatus('idle');setError('Не удалось записать звук.')}};
      recorder.start();setStatus('recording');timer.current=setTimeout(stop,30000);
      if('speechSynthesis' in window)speechSynthesis.cancel();
    }catch{release();if(active.current){setStatus('idle');setError('Не удалось получить доступ к микрофону. Проверьте разрешения браузера.')}}
  }
  return <div className="shadowing"><h3>Повтори за диктором</h3><p>{text}</p><div className="tool-row"><button disabled={status==='recording'||status==='pending'} onClick={()=>speak(text)}>Прослушать образец</button><button disabled={status==='pending'} onClick={status==='recording'?stop:start}>{status==='recording'?'■ Остановить':status==='pending'?'Ожидаю разрешение…':'● Записать себя'}</button></div>{status==='recording'&&<small role="status">Идёт запись (до 30 секунд)…</small>}{error&&<p role="alert">{error}</p>}{url&&status==='ready'&&<><audio controls src={url} aria-label="Моя запись"/><button onClick={()=>{URL.revokeObjectURL(objectUrl.current);objectUrl.current='';setUrl('');setStatus('idle')}}>Удалить запись</button></>}<small>Только на этом устройстве, до закрытия упражнения. Никуда не отправляется.</small></div>;
}
