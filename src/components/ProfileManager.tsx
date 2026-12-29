import {rowMedia} from '../lib/importMedia';
import React,{useMemo,useState} from 'react';
import {currentProfile,makeProfileCard,readSource,sameTask,sourceOptions,type CardProfile,type ProfileData,type ProfileDraft} from '../lib/cardProfiles';
import {FieldMapping,CardPreview} from './FieldMapping';
import type {Mapping} from '../lib/universalImport';
export function ProfileManager({data,onSave,onSelect,onClose}:{data:ProfileData;onSave:(draft:ProfileDraft,editing?:string)=>Promise<void>;onSelect:(id:string)=>Promise<void>;onClose:()=>void}){
 const options=useMemo(()=>sourceOptions(data),[data.phrases,data.imports,data.modules]);
 const [edit,E]=useState<string|null>(null),[source,S]=useState('base'),[name,N]=useState(''),[mapping,M]=useState<Mapping>({}),[language,L]=useState(false),[sample,P]=useState(0),[busy,B]=useState(false),[error,X]=useState('');
 const selected=currentProfile(data),editing=edit&&edit!=='new'?data.profiles?.find(p=>p.id===edit):undefined;
 const src=useMemo(()=>edit?readSource(data,source):null,[edit,source,data.phrases,data.imports,data.modules]);
 const sampleCount=Math.min(8,src?.records.length||0),sampleIndex=sampleCount?Math.round(sample*(src!.records.length-1)/Math.max(1,sampleCount-1)):0;
 const record=src?.records[sampleIndex];
 const draft:ProfileDraft={source,name,mapping,languageExercises:language};
 const preview=record?makeProfileCard({...draft,id:'preview'},record):null;
 const changed=!!editing&&!sameTask(editing,draft);
 function choose(id:string){const s=readSource(data,id);S(id);M(s?.suggested||{});P(0);X('');}
 function open(p?:CardProfile){X('');P(0);if(p){E(p.id);S(p.source);N(p.name);M(Object.fromEntries((readSource(data,p.source)?.fields||[]).map(f=>[f,p.mapping[f]||'hidden'])));L(p.languageExercises);}else{E('new');N('');L(false);choose(options.find(o=>o.id!=='base'&&o.count)?.id||'base');}}
 if(!edit)return <section className="card import-wizard"><h2>Учебные профили</h2><p>Один источник данных, отдельные задания, прогресс и незавершённые занятия. Основные карточки остаются без изменений.</p>
 <div className="tool-row"><b>Основной профиль{!selected?' · выбран':''}</b><button disabled={busy||!selected} onClick={async()=>{B(true);try{await onSelect('');onClose()}catch(e){X(String(e))}finally{B(false)}}}>Выбрать</button></div>
 {(data.profiles||[]).map(p=><div className="import-field" key={p.id}><b>{p.name}{selected?.id===p.id?' · выбран':''}</b><small>{options.find(o=>o.id===p.source)?.name||'Источник недоступен'} · {p.languageExercises?'Языковые задания':'Вопрос–ответ'}</small><div className="tool-row"><button disabled={busy||selected?.id===p.id} onClick={async()=>{B(true);try{await onSelect(p.id);onClose()}catch(e){X(String(e))}finally{B(false)}}}>Выбрать</button><button disabled={busy} aria-label={'Изменить профиль '+p.name} onClick={()=>open(p)}>Изменить</button></div></div>)}
 {error&&<p role="alert">{error}</p>}<button className="primary" disabled={busy||!options.some(o=>o.count)} onClick={()=>open()}>Создать профиль</button><button disabled={busy} onClick={onClose}>Назад</button></section>;
 return <section className="card import-wizard"><h2>{editing?'Настройка профиля':'Новый учебный профиль'}</h2><label>Название профиля<input aria-label="Название профиля" value={name} maxLength={100} onChange={e=>N(e.target.value)} disabled={busy}/></label>
 <label>Исходные данные<select aria-label="Исходные данные профиля" value={source} onChange={e=>choose(e.target.value)} disabled={busy||!!editing}>{options.map(o=><option key={o.id} value={o.id} disabled={!o.count}>{o.name} · {o.count}</option>)}</select></label>
 <label><input type="checkbox" checked={language} onChange={e=>L(e.target.checked)} disabled={busy}/> Использовать языковые упражнения Hybrid</label><small>Включайте только для пар «немецкая фраза — русский перевод». Для грамматики, управления и других произвольных заданий используйте карточки вопрос–ответ.</small>
 {sampleCount>0&&<div className="tool-row"><button disabled={sample===0||busy} onClick={()=>P(v=>v-1)}>←</button><span>Пример {sample+1} из {sampleCount}</span><button disabled={sample+1===sampleCount||busy} onClick={()=>P(v=>v+1)}>→</button></div>}
 {src&&<FieldMapping fields={src.fields} row={record?.row} mapping={mapping} onChange={M} allowDiscard={false}/>}
 <CardPreview phrase={preview} media={rowMedia(record?.row,data.imports?.find(b=>draft.source==='batch:'+b.id)?.media,draft.mapping)}/>
 {changed&&<p role="note">Изменён основной вопрос, ответ или тип задания. Будет создан отдельный профиль. Прежний профиль, его прогресс и очередь останутся доступными.</p>}
 {editing&&!changed&&<p>Изменения отображения сохранят текущий прогресс.</p>}
 {error&&<p role="alert">{error}</p>}
 <button className="primary" disabled={busy||!name.trim()||!Object.values(mapping).includes('de')||!Object.values(mapping).includes('ru')} onClick={async()=>{B(true);X('');try{await onSave(draft,editing?.id);onClose();}catch(e){X(String(e))}finally{B(false)}}}>{changed?'Сохранить отдельным профилем':'Сохранить профиль'}</button>
 <button disabled={busy} onClick={()=>E(null)}>Назад</button></section>;
}
