import React from 'react';
import type {CardMedia} from '../lib/importMedia';
export function LocalMedia({items,side,reverse=false}:{items?:CardMedia[];side?:"front"|"back";reverse?:boolean}){
 const visible=items?.filter(m=>!side||(side==='front'?m.role===(reverse?'de':'ru'):m.role!==(reverse?'de':'ru')));
 if(!visible?.length)return null;
 return <div className="import-media">{visible.map((m,i)=>m.mime.startsWith('image/')?<img key={i} loading="lazy" decoding="async" alt={m.name} src={'data:'+m.mime+';base64,'+m.data}/>:<div key={i}><small>{m.name}</small><audio controls preload="none" src={'data:'+m.mime+';base64,'+m.data}/></div>)}</div>;
}
