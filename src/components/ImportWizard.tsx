import {rowMedia} from '../lib/importMedia';
import React,{useEffect,useMemo,useState} from 'react';
import {cardFromRow,inferMapping,makeImportPlan,roleNames,sampleRows,type DuplicatePolicy,type ImportDocument,type ImportPlan,type Mapping} from '../lib/universalImport';
import {readImportFile} from '../lib/readImportFile';
import type {Phrase} from '../lib/parser';
import {FieldMapping,CardPreview} from './FieldMapping';
import {templateSignature,type ImportTemplate} from '../lib/cardProfiles';

export type ImportTarget={key:string;label:string};
export type ImportRequest={target:string;name:string;section:string;policy:DuplicatePolicy;doc:ImportDocument;mapping:Mapping;plan:ImportPlan;saveTemplate:boolean};
const templateKey=(d:ImportDocument)=>'fluency-import-template-v1:'+templateSignature(d);
function savedMapping(d:ImportDocument,templates:ImportTemplate[]){
 const known=templates.find(t=>templateSignature(t)===templateSignature(d));
 if(known)return {...known.mapping};
 try{const m=JSON.parse(localStorage.getItem(templateKey(d))||'null');if(m&&d.fields.every(f=>Object.hasOwn(roleNames,m[f])))return Object.fromEntries(d.fields.map(f=>[f,m[f]])) as Mapping;}catch{}return undefined;
}
export function ImportWizard({targets,current,templates=[],onReadTarget,onCommit,onClose}:{targets:ImportTarget[];current:string;templates?:ImportTemplate[];onReadTarget:(key:string)=>Promise<Phrase[]>;onCommit:(r:ImportRequest)=>Promise<void>;onClose:()=>void}){
 const [file,F]=useState<File>(),[doc,D]=useState<ImportDocument>(),[mapping,Map]=useState<Mapping>({}),[step,Step]=useState(1),[sample,Sample]=useState(0),[busy,Busy]=useState(false),[error,E]=useState(''),[target,Target]=useState('new'),[name,Name]=useState(''),[section,Section]=useState(''),[policy,Policy]=useState<DuplicatePolicy>('skip'),[existing,Existing]=useState<Phrase[]>([]),[loading,Loading]=useState(false),[saveTemplate,SaveTemplate]=useState(false),[reused,Reused]=useState(false);
 const [batchId]=useState(()=>crypto.randomUUID()),[createdAt]=useState(()=>Date.now());
 const ids=doc?sampleRows(doc):[],row=doc?.rows[ids[sample]||0];
 const preview=row?cardFromRow(row,mapping,'preview',section):null;
 useEffect(()=>{if(step!==3)return;let active=true;Loading(true);E('');(target==='new'?Promise.resolve([]):onReadTarget(target)).then(p=>{if(active)Existing(p)}).catch(e=>{if(active)E(String(e))}).finally(()=>{if(active)Loading(false)});return()=>{active=false}},[target,step]);
 const plan=useMemo(()=>{if(step!==3||!doc||loading)return;try{return makeImportPlan(doc,mapping,existing,policy,section.trim(),batchId,createdAt)}catch{return undefined}},[step,doc,mapping,existing,policy,section,loading,batchId,createdAt]);
 async function open(f:File,header?:boolean){Busy(true);E('');try{const d=await readImportFile(f,header);D(d);const template=savedMapping(d,templates);Map(template||inferMapping(d));Reused(!!template);SaveTemplate(!!template);Sample(0);Name(d.module?.module_id||f.name.replace(/\.[^.]+$/,''));F(f);Step(2);}catch(e){E(String(e))}finally{Busy(false)}}
 const hasPair=Object.values(mapping).includes('de')&&Object.values(mapping).includes('ru');
 return <section className="card import-wizard">
 <h2>Импорт учебной базы</h2><p>Шаг {step} из 3 · {['Файл','Поля и предпросмотр','Место и подтверждение'][step-1]}</p>
 {error&&<p role="alert">{error}</p>}
 {step===1&&<><label>Файл учебной базы<input aria-label="Файл учебной базы" type="file" accept=".csv,.tsv,.txt,.json,.apkg" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void open(f);e.target.value=''}}/></label><ul><li>CSV, TSV, TXT — таблицы до 12 МиБ, до 30 000 строк.</li><li>JSON — список объектов или структурированная база.</li><li>APKG — Anki (.anki2, .anki21, .anki21b/Zstandard), до 32 МиБ. Локальные изображения и аудио (до 2 МиБ на файл, 8 МиБ суммарно). Без переноса расписания и сложных шаблонов.</li></ul><p>Обработка локальная. До подтверждения ничего не сохраняется.</p></>}
 {step===2&&doc&&<><p>{doc.format} · {doc.rows.length} записей · {doc.fields.length} полей</p>
 {['CSV','TSV','TXT'].includes(doc.format)&&file&&<label><input type="checkbox" checked={!!doc.metadata?.header} disabled={busy} onChange={e=>void open(file,e.target.checked)}/> Первая строка содержит названия полей</label>}
 <div className="tool-row"><button disabled={sample===0} onClick={()=>Sample(s=>s-1)}>←</button><span>Пример {sample+1} из {ids.length}</span><button disabled={sample+1===ids.length} onClick={()=>Sample(s=>s+1)}>→</button></div>
 {reused&&<p role="note">Применён сохранённый шаблон. Поля можно изменить. <button onClick={()=>{Map(inferMapping(doc));Reused(false)}}>Сбросить сопоставление</button></p>}
 <FieldMapping fields={doc.fields} row={row} mapping={mapping} onChange={Map}/>
 <label><input type="checkbox" checked={saveTemplate} onChange={e=>SaveTemplate(e.target.checked)}/> Сохранить шаблон сопоставления</label>
 <CardPreview phrase={preview} media={rowMedia(row,doc.media,mapping)}/>
 <p>Поля «Скрыть» и «Метаданные» сохраняются; «Удалить» исключает поле из строки исходных данных.</p><button disabled={!hasPair||busy} onClick={()=>{Step(3);E('')}}>Далее: место импорта</button></>}
 {step===3&&doc&&<><label>Место импорта<select aria-label="Место импорта" value={target} disabled={busy} onChange={e=>Target(e.target.value)}><option value="new">Новая самостоятельная база</option>{targets.map(t=><option key={t.key} value={t.key}>{t.label}{t.key===current?' (текущая)':''}</option>)}</select></label>
 {target==='new'&&<label>Название новой базы<input aria-label="Название новой базы" value={name} onChange={e=>Name(e.target.value)} maxLength={100} disabled={busy}/></label>}
 <label>Подраздел (новый или существующий)<input aria-label="Подраздел импорта" value={section} onChange={e=>Section(e.target.value)} maxLength={100} disabled={busy} list="import-sections"/></label><datalist id="import-sections">{[...new Set(existing.flatMap(p=>p.collections||[]))].map(s=><option key={s} value={s}/>)}</datalist>
 <label>Дубликаты<select aria-label="Дубликаты импорта" value={policy} onChange={e=>Policy(e.target.value as DuplicatePolicy)} disabled={busy}><option value="skip">Пропустить</option><option value="merge">Объединить (заполнить пустые поля)</option><option value="update">Обновить (сохранить ID и прогресс)</option><option value="separate">Сохранить отдельные карточки</option></select></label>
 {loading?<p>Проверка базы…</p>:plan&&<dl><dt>Записей</dt><dd>{plan.total}</dd><dt>Новых карточек</dt><dd>{plan.added}</dd><dt>Дубликатов</dt><dd>{plan.duplicates}</dd><dt>Обновляемых / пропускаемых</dt><dd>{plan.updated} / {plan.skipped}</dd><dt>Некорректных / пустых обязательных полей</dt><dd>{plan.invalid}</dd><dt>Подразделов</dt><dd>{plan.sections.length}</dd><dt>Неподдерживаемые данные</dt><dd>{doc.format==='APKG'?'Шаблоны, расписание, '+(Number(doc.metadata?.mediaCount||0)-Number(doc.metadata?.mediaImported||0))+' медиа пропущено; '+(doc.metadata?.mediaImported||0)+' сохранено':'Нет обнаруженных; нестандартные поля сохранены как исходные'}</dd></dl>}
 {Object.values(mapping).includes('discard')&&<p role="note">Некоторые поля будут исключены из исходных строк. Метаданные верхнего уровня сохраняются.</p>}
 <button className="primary" disabled={loading||busy||!plan||!plan.batch.links.length||!!error||(target==='new'&&!name.trim())} onClick={async()=>{if(!plan)return;Busy(true);E('');try{await onCommit({target,name:name.trim(),section:section.trim(),policy,doc,mapping,plan,saveTemplate});if(saveTemplate)try{localStorage.setItem(templateKey(doc),JSON.stringify(mapping))}catch{}onClose();}catch(e){E(String(e))}finally{Busy(false)}}}>Подтвердить импорт</button></>}
 {busy&&<p role="status">Обработка…</p>}
 {step>1&&<button disabled={busy} onClick={()=>{Step(s=>s-1);E('')}}>Назад</button>}<button disabled={busy} onClick={onClose}>Отмена</button>
 </section>;
}
