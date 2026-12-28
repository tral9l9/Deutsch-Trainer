import React,{useEffect,useState} from 'react';
export function FullscreenButton({onError}:{onError:(s:string)=>void}){
 const [active,setActive]=useState(Boolean(document.fullscreenElement));
 useEffect(()=>{const update=()=>setActive(Boolean(document.fullscreenElement));document.addEventListener('fullscreenchange',update);return()=>document.removeEventListener('fullscreenchange',update)},[]);
 async function toggle(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.fullscreenEnabled&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else onError('Полный экран недоступен в этом браузере. Попробуйте установленное PWA.')}catch{onError('Браузер не разрешил переключить полный экран.')}}
 return <button className="fullscreen-toggle" aria-label={active?'Выйти из полного экрана':'Полный экран'} aria-pressed={active} onClick={toggle}><span aria-hidden="true">{active?'⊡':'⛶'}</span></button>
}
