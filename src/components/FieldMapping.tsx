import {LocalMedia} from './LocalMedia';
import type {CardMedia} from '../lib/importMedia';
import React from 'react';
import {fieldText,roleNames,type Mapping,type Role,type Row} from '../lib/universalImport';
import type {Phrase} from '../lib/parser';
export function FieldMapping({fields,row,mapping,onChange,allowDiscard=true}:{fields:string[];row?:Row;mapping:Mapping;onChange:(m:Mapping)=>void;allowDiscard?:boolean}){
 return <>{fields.map(f=><div key={f} className="import-field"><label>{f}<small>{fieldText(row?.[f]).slice(0,250)||(row?.[f]===undefined?'—':'(структурированные данные)')}</small><select aria-label={'Назначение поля '+f} value={mapping[f]||'hidden'} onChange={e=>onChange({...mapping,[f]:e.target.value as Role})}>{Object.entries(roleNames).filter(([v])=>allowDiscard||v!=='discard').map(([v,n])=><option key={v} value={v}>{v==='de'&&!allowDiscard?'Основной ответ':v==='ru'&&!allowDiscard?'Основной вопрос':n}</option>)}</select></label></div>)}</>;
}
export function CardPreview({phrase,media}:{phrase:Phrase|null;media?:CardMedia[]}){return <><h3>Предпросмотр карточки</h3>{phrase?<><p><strong>Вопрос</strong><br/>{phrase.ru}</p><LocalMedia items={media} side="front"/><p><strong>Ответ</strong><br/>{phrase.de}</p><LocalMedia items={media} side="back"/>{phrase.rule&&<p>{phrase.rule}</p>}{phrase.forms&&<p>{phrase.forms}</p>}{phrase.exampleDe&&<p>{phrase.exampleDe}<br/>{phrase.exampleRu}</p>}</>:<p>Назначьте непустые вопрос и ответ. Записи без них не станут учебными карточками.</p>}</>;}
