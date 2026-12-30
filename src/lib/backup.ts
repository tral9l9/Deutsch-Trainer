import {validateHelp} from './cardHelp';
import {methods,validateLeitner} from './leitner';
import {taskValidator,validateProfiles,validateResume,validateTemplates,type ProfileData,type Resume} from './cardProfiles';
import type {Phrase} from './parser';
import {validateImportBatches} from './universalImport';
import {validateModules} from './structuredImport';
import { isActivity } from './activities';
import { labels, validPair } from './language';
import { isMode } from './drill';
const textFields = ['id', 'de', 'ru', 'rule', 'forms', 'verb'] as const;
const numericFields = [
  'stability',
  'difficulty',
  'elapsed_days',
  'scheduled_days',
  'reps',
  'lapses',
  'state',
] as const;
function date(value: unknown) {
  const d = value instanceof Date ? value : new Date(typeof value === 'string' ? value : NaN);
  if (!Number.isFinite(+d)) throw Error('Некорректная дата FSRS');
  return d.toISOString();
}
export function validateBackup(v: any) {
  if (
    !v ||
    !Array.isArray(v.phrases) ||
    !Array.isArray(v.events) ||
    !v.cards ||
    typeof v.cards !== 'object' ||
    Array.isArray(v.cards) ||
    !Array.isArray(v.limits) ||
    v.limits.length !== 2 ||
    !v.limits.every((x: any) => Number.isInteger(x) && x >= 0)
  )
    throw Error('Неверный формат резервной копии');
  const ids = new Set<string>();
  const phrases = v.phrases.map((p: any) => {
    if (
      !p ||
      !textFields.every((k) => typeof p[k] === 'string') ||
      !p.id ||
      !p.de.trim() ||
      !p.ru.trim() ||
      ids.has(p.id)
    )
      throw Error('Некорректная или повторная карточка');
    ids.add(p.id);
    const out: Record<string, unknown> = {};
    for (const k of textFields) out[k] = p[k];
    for (const k of ['tag', 'source', 'government', 'IDS', 'language', 'exampleDe', 'exampleRu', 'moduleId', 'sourceId']) if (typeof p[k] === 'string') out[k] = p[k];
    for (const k of ['rank', 'freq', 'block'])
      if (typeof p[k] === 'string' || Number.isFinite(p[k])) out[k] = p[k];
    for (const k of ['favorite', 'archived']) if (typeof p[k] === 'boolean') out[k] = p[k];
    if (Array.isArray(p.distractors) && p.distractors.every((x: unknown) => typeof x === 'string'))
      out.distractors = [...p.distractors];
    if (Array.isArray(p.collections) && p.collections.every((x:unknown)=>typeof x==='string')) out.collections=[...new Set<string>(p.collections)];
    if(typeof p.priority==='boolean') out.priority=p.priority;
    return out;
  });
  const modules=v.modules===undefined?undefined:validateModules(v.modules);
  const imports=v.imports===undefined?undefined:validateImportBatches(v.imports,ids);
  const profileData:ProfileData={phrases:phrases as unknown as Phrase[],modules,imports};
  const profiles=v.profiles===undefined?undefined:validateProfiles(v.profiles,profileData);
  const allowed=taskValidator({...profileData,profiles});
  if(v.learningMethod!==undefined&&!methods.includes(v.learningMethod))throw Error('Неизвестная методика');
  const leitner=v.leitner===undefined?undefined:validateLeitner(v.leitner,allowed,(profiles||[]).map(p=>p.id));
  const templates=v.templates===undefined?undefined:validateTemplates(v.templates);
  if(v.activeProfile!==undefined&&(typeof v.activeProfile!=='string'||v.activeProfile!==''&&!profiles?.some(p=>p.id===v.activeProfile)))throw Error('Неизвестный выбранный профиль');
  const resume=v.resume===undefined?undefined:validateResume(v.resume,id=>ids.has(id));
  let profileResumes:Record<string,Resume>|undefined;
  if(v.profileResumes!==undefined){
    if(!v.profileResumes||typeof v.profileResumes!=='object'||Array.isArray(v.profileResumes))throw Error('Некорректные очереди профилей');
    profileResumes=Object.fromEntries(Object.entries(v.profileResumes).map(([id,q])=>{
      if(!profiles?.some(p=>p.id===id))throw Error('Неизвестная очередь профиля');
      return [id,validateResume(q,task=>task.startsWith('profile:'+id+':')&&allowed(task))];
    }));
  }
  const events = v.events.map((e: any) => {
    if (
      !e ||
      typeof e.id!=='string'||!allowed(e.id) ||
      !Number.isFinite(e.at) ||
      typeof e.ok !== 'boolean' ||
      ![1, 2, 3, 4].includes(e.rating)
    )
      throw Error('Некорректная история');
    return {
      ...(e.practice === true ? { practice: true } : {}),
      ...(isActivity(e.activity) && e.activity !== 'mixed' ? { activity: e.activity } : {}),
      ...(e.activity === 'speak' && e.recognized === true ? { recognized: true } : {}),
      ...(Number.isSafeInteger(e.durationMs) && e.durationMs >= 0 ? { durationMs: e.durationMs } : {}),
      ...(Number.isSafeInteger(e.targetMs) && e.targetMs > 0 ? { targetMs: e.targetMs } : {}),
      ...(typeof e.issue === 'string' && Object.hasOwn(labels, e.issue) ? { issue: e.issue } : {}),
      ...(validPair(e.pair) ? { pair: e.pair } : {}),
      id: e.id,
      at: e.at,
      ok: e.ok,
      rating: e.rating,
      ...(Number.isSafeInteger(e.errors) && e.errors >= 0 ? { errors: e.errors } : {}),
      ...(Number.isSafeInteger(e.hints) && e.hints >= 0 ? { hints: e.hints } : {}),
      ...(isMode(e.mode) || e.mode === 'legacy' ? { mode: e.mode } : {}),
    };
  });
  const cards = Object.fromEntries(
    Object.entries<any>(v.cards).map(([id, c]) => {
      if (!allowed(id) || !c || !numericFields.every((k) => Number.isFinite(c[k])))
        throw Error('Некорректные данные FSRS');
      const out: Record<string, unknown> = { due: date(c.due) };
      for (const k of numericFields) out[k] = c[k];
      if (Number.isFinite(c.learning_steps)) out.learning_steps = c.learning_steps;
      if (c.last_review != null) out.last_review = date(c.last_review);
      return [id, out];
    }),
  );
  if(v.baseKey!==undefined&&(typeof v.baseKey!=='string'||!['main','kern'].includes(v.baseKey)&&(!v.baseKey.startsWith('module:')||v.baseKey.length<=7||v.baseKey.length>107)))throw Error('Некорректный идентификатор базы');
  return { ...(v.cardHelp===undefined?{}:{cardHelp:validateHelp(v.cardHelp)}), ...(v.learningMethod===undefined?{}:{learningMethod:v.learningMethod}), ...(leitner===undefined?{}:{leitner}), ...(modules===undefined?{}:{modules}), ...(v.baseKey===undefined?{}:{baseKey:v.baseKey as string}), ...(imports===undefined?{}:{imports}), ...(profiles===undefined?{}:{profiles}), ...(templates===undefined?{}:{templates}), ...(v.activeProfile===undefined?{}:{activeProfile:v.activeProfile as string}), ...(resume===undefined?{}:{resume}), ...(profileResumes===undefined?{}:{profileResumes}), phrases, cards, events, limits: [...v.limits], light: !!v.light };
}
export function serializeBackup(state: unknown): string {
  return JSON.stringify(validateBackup(state), null, 2);
}
