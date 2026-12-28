import React,{useState} from 'react';
import type {Phrase} from '../lib/parser';
import {CardStudio} from '../components/CardStudio';
import {languages} from '../lib/cardStudio';
export function LibraryTab({phrases,speak,onSave,onStudy,shared,onSharedConsumed}:{phrases:Phrase[];speak:(s:string,lang?:string)=>void;onSave:(p:Phrase)=>Promise<void>;onStudy:(p:Phrase[])=>void;shared?:{text?:string;image?:string};onSharedConsumed?:()=>void}){
 const [search,S]=useState(''),[collection,C]=useState(''),[lang,L]=useState(''),[fav,F]=useState(false),[archive,A]=useState(false),[edit,E]=useState<Phrase|'new'|null>(shared?'new':null);
 const [saving,Busy]=useState(false),[error,ErrorMessage]=useState('');
 async function save(p:Phrase){Busy(true);ErrorMessage('');try{await onSave(p)}catch(e){ErrorMessage('Не удалось сохранить: '+String(e));throw e}finally{Busy(false)}}
 const group=(p:Phrase)=>p.tag||p.verb||'Без темы';
 const collections=[...new Set(phrases.map(group))].sort();
 const found=phrases.filter(x=>(!!x.archived===archive)&&(!fav||x.favorite)&&(!collection||group(x)===collection)&&(!lang||(x.language||'de-DE')===lang)&&(x.de+' '+x.ru+' '+x.rule).replaceAll('|',' ').replace(/\s+/g,' ').toLowerCase().includes(search.trim().toLowerCase()));
 if(edit)return <CardStudio shared={edit==='new'?shared:undefined} key={edit==='new'?'new':edit.id} initial={edit==='new'?undefined:edit} collections={collections} onClose={()=>{E(null);onSharedConsumed?.()}} onSave={async p=>{await save(p);E(null);onSharedConsumed?.()}}/>;
 return <><h2>Библиотека · {phrases.length}</h2><button className="start" onClick={()=>E('new')}>＋ Новая карточка / ИИ</button><input aria-label="Поиск" placeholder="Поиск выражений" value={search} onChange={e=>S(e.target.value)}/>
 <div className="library-filters"><select aria-label="Колода" value={collection} onChange={e=>C(e.target.value)}><option value="">Все колоды</option>{collections.map(x=><option key={x}>{x}</option>)}</select><select aria-label="Язык" value={lang} onChange={e=>L(e.target.value)}><option value="">Все языки</option>{Object.entries(languages).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select><button aria-pressed={fav} onClick={()=>F(!fav)}>★ Избранное</button><button aria-pressed={archive} onClick={()=>A(!archive)}>Архив</button></div>
 {error&&<p role="alert">{error}</p>}<p>Найдено: {found.length}</p><button disabled={archive||!found.length} onClick={()=>onStudy(found)}>Учить выбранные по FSRS</button>
 {found.map(x=><section key={x.id}><div className="library-head"><small>{group(x)} · {languages[(x.language||'de-DE') as keyof typeof languages]||x.language}</small><button aria-label={x.favorite?'Убрать из избранного':'В избранное'} aria-pressed={!!x.favorite} disabled={saving} onClick={()=>void save({...x,favorite:!x.favorite}).catch(()=>{})}>{x.favorite?'★':'☆'}</button></div><b>{x.de.replace('|',' ')}</b><p>{x.ru.replace('|',' ')}</p>{x.forms&&<small>{x.forms}</small>}<p><small>{x.rule}</small></p>{x.exampleDe&&<p>{x.exampleDe}<br/><small>{x.exampleRu}</small></p>}<div className="library-actions"><button onClick={()=>speak(x.de.replace('|',' '),x.language)}>♫</button><button disabled={saving} onClick={()=>E(x)}>Изменить</button><button disabled={saving} onClick={()=>void save({...x,archived:!x.archived}).catch(()=>{})}>{x.archived?'Восстановить':'В архив'}</button></div></section>)}</>
}
