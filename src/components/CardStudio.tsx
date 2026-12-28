import React,{useState} from 'react';
import {blank,checkCard,cardPrompt,parseDraft,compressPhoto,browserDraft,cloudDraft,languages,type Language} from '../lib/cardStudio';
import {isAndroid,nano} from '../lib/native';
import type {Phrase} from '../lib/parser';
export function CardStudio({initial,onSave,onClose,collections,shared}:{initial?:Phrase;onSave:(p:Phrase)=>Promise<void>;onClose:()=>void;collections:string[];shared?:{text?:string;image?:string}}){
 const [p,P]=useState(initial||blank()),[topic,T]=useState(shared?.text||''),[image,I]=useState(shared?.image||''),[raw,R]=useState(''),[busy,B]=useState(false),[message,M]=useState(''),[engine,E]=useState('external');
 const lang=(p.language||'de-DE') as Language;
 const [nanoStatus,NS]=useState('');
 const prompt=cardPrompt(topic,lang,!!image);
 async function generate(){B(true);M('');try{const answer=engine==='nano'?(await nano.generate({prompt,image:image||undefined})).text:engine==='browser'?await browserDraft(prompt,image||undefined):await cloudDraft(prompt,image||undefined,M);P({...parseDraft(answer,lang),id:p.id,tag:p.tag,favorite:p.favorite,archived:p.archived});M('Черновик готов. Проверьте перевод и сохраните.')}catch(e){M(String(e))}finally{B(false)}}
 function field(k:keyof Phrase,value:string){P(v=>({...v,[k]:value}))}
 return <section className="card-studio">
 <h2>{initial?'Редактор карточки':'Новая карточка'}</h2>
 <label>Язык<select aria-label="Язык" value={lang} disabled={!!initial||busy} onChange={e=>field('language',e.target.value)}>{Object.entries(languages).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
 {!initial&&<details open={shared?true:undefined}><summary>✨ Создать с ИИ</summary>
 <label>Предмет или выражение<input value={topic} onChange={e=>T(e.target.value)} placeholder="Например, штангенциркуль"/></label>
 <label>Фото с камеры или галереи<input type="file" accept="image/*" disabled={busy} onChange={async e=>{const f=e.target.files?.[0];if(!f)return;B(true);I('');try{I(await compressPhoto(f))}catch(err){M(String(err))}finally{B(false)} e.target.value=''}}/></label>
 {image&&<><img className="studio-preview" src={image} alt="Фото для анализа"/><button onClick={()=>I('')} disabled={busy}>Убрать фото</button></>}
 <label>Источник ИИ<select aria-label="Источник ИИ" value={engine} onChange={e=>E(e.target.value)} disabled={busy}><option value="external">Внешний Gemini / другой ИИ — без ключа</option>{isAndroid()&&<option value="nano">Gemini Nano — Android, локально</option>}<option value="browser">Встроенный ИИ браузера</option><option value="cloud">Облачный ИИ — мои ключи</option></select></label>
 {engine==='nano'&&<><button disabled={busy} onClick={async()=>{B(true);try{const r=await nano.status();NS(r.status)}catch(e){M(String(e))}finally{B(false)}}}>Проверить Gemini Nano</button><p>{({available:'Модель готова',downloadable:'Модель доступна для загрузки',downloading:'Модель загружается',unavailable:'Устройство не поддерживает модель'} as Record<string,string>)[nanoStatus]}</p>{nanoStatus==='downloadable'&&<button disabled={busy} onClick={async()=>{B(true);try{NS((await nano.download()).status)}catch(e){M(String(e))}finally{B(false)}}}>Загрузить системную модель (через Wi-Fi)</button>}</>}
 {engine==='external'?<><p>Скопируйте запрос, откройте Gemini, приложите фото вручную при необходимости. Вставьте полученный JSON.</p><textarea aria-label="Запрос для ИИ" readOnly value={prompt}/><button onClick={async()=>{try{await navigator.clipboard.writeText(prompt);M('Запрос скопирован')}catch{M('Выделите и скопируйте запрос вручную')}}}>Копировать запрос</button><a href="https://gemini.google.com/" target="_blank" rel="noopener noreferrer">Открыть Gemini ↗</a><label>Ответ JSON<textarea aria-label="Ответ JSON" value={raw} onChange={e=>R(e.target.value)}/></label><button onClick={()=>{try{P({...parseDraft(raw,lang),id:p.id,tag:p.tag});M('Проверьте черновик')}catch(e){M(String(e))}}}>Импортировать ответ ИИ</button></>:<><p>{engine==='cloud'?'Фото и текст будут переданы подключённому провайдеру. Не отправляйте конфиденциальные данные. Фото используется для анализа и не сохраняется в колоде.':'Модель работает при поддержке браузером; может потребоваться загрузка модели.'}</p><button disabled={busy||(!topic.trim()&&!image)||(engine==='nano'&&nanoStatus!=='available')} onClick={generate}>{busy?'Обработка…':engine==='cloud'?'Отправить в ИИ и создать':'Создать локально'}</button></>}
 </details>}
 <label>Колода / тема<input list="studio-collections" value={p.tag||p.verb||''} onChange={e=>field('tag',e.target.value)}/></label><datalist id="studio-collections">{collections.map(x=><option key={x} value={x}/>)}</datalist>
 <label>Выражение<textarea aria-label="Выражение" value={p.de} onChange={e=>field('de',e.target.value)}/></label><label>Перевод<textarea aria-label="Перевод" value={p.ru} onChange={e=>field('ru',e.target.value)}/></label>
 <label>Формы, множественное число / пиньинь<input value={p.forms} onChange={e=>field('forms',e.target.value)}/></label>
 <label>Грамматика и объяснение<textarea aria-label="Грамматика и объяснение" value={p.rule} onChange={e=>field('rule',e.target.value)}/></label>
 <label>Пример<textarea aria-label="Пример" value={p.exampleDe||''} onChange={e=>field('exampleDe',e.target.value)}/></label><label>Перевод примера<textarea aria-label="Перевод примера" value={p.exampleRu||''} onChange={e=>field('exampleRu',e.target.value)}/></label>
 {lang==='de-DE'&&<small>Для сборки по частям поставьте | между началом и хвостом в обеих фразах.</small>}
 <p role="status">{message}</p><button disabled={busy} onClick={async()=>{B(true);try{await onSave(checkCard(p))}catch(e){M(String(e))}finally{B(false)}}}>Сохранить карточку</button><button disabled={busy} onClick={onClose}>Отмена</button>
 </section>
}
