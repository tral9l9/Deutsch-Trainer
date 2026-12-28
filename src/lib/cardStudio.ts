import type { Phrase } from './parser';
import { route, readKeys, saveKeys } from './aiRouter';
export const languages = {'de-DE':'Немецкий','en-US':'Английский','fr-FR':'Французский','es-ES':'Испанский','zh-CN':'Китайский','it-IT':'Итальянский'} as const;
export type Language = keyof typeof languages;
export function isGerman(p:Phrase){return !p.language || p.language==='de-DE'}
export function blank(language:Language='de-DE'):Phrase{
  return {id:crypto.randomUUID(),de:'',ru:'',rule:'',forms:'',verb:'',tag:'Мои карточки',language,exampleDe:'',exampleRu:''};
}
export function checkCard(p:Phrase):Phrase{
  if(!p.de.trim()||!p.ru.trim())throw Error('Заполните выражение и перевод');
  for(const s of [p.de,p.ru])if(s.includes('|')&&(s.split('|').length!==2||s.split('|').some(x=>!x.trim())))throw Error('Разделитель | должен отделять две непустые части');
  if(p.de.includes('|')!==p.ru.includes('|'))throw Error('Разделитель | нужен в обеих фразах или ни в одной');
  if(p.language && !Object.hasOwn(languages,p.language))throw Error('Неизвестный язык');
  return {...p,de:p.de.trim(),ru:p.ru.trim(),tag:p.tag?.trim()||'Мои карточки'};
}
export function cardPrompt(topic:string,lang:Language,photo:boolean){
 return `Ты преподаватель языка ${languages[lang]}. ${photo?'Рассмотри приложенную фотографию. Определи предмет, не выдумывай детали; если не уверен, сообщи об этом в rule.':''} Создай одну учебную карточку по теме: ${topic||'предмет на фото'}. Для существительного укажи артикль (если применим), множественное число в forms, естественный разговорный пример и русский перевод. Для китайского дай пиньинь в forms. Верни только JSON объект с полями de (изучаемый язык), ru (русский перевод), forms, rule (краткое объяснение на русском и изучаемом языке), exampleDe, exampleRu. Все поля строки. Без markdown и без разделителя |.`;
}
export function parseDraft(raw:string,lang:Language):Phrase{
 const x=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Нужен JSON-объект карточки');
 const p=blank(lang);
 for(const k of ['de','ru','forms','rule','exampleDe','exampleRu'] as const){
   if(typeof x[k]!=='string'||x[k].length>4000)throw Error('Некорректное поле '+k);
   p[k]=x[k];
 }
 return checkCard(p);
}
export async function compressPhoto(file:File):Promise<string>{
 if(!/^image\//.test(file.type)||file.size>30*1024*1024)throw Error('Выберите изображение до 30 МБ');
 const bitmap=await createImageBitmap(file);
 try{
 const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Обработка изображения недоступна');
 ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.78);
 }finally{bitmap.close()}
}
export {browserDraft} from './localAI';
export async function cloudDraft(prompt:string,image?:string,notice?:(s:string)=>void){
 return route([{role:'user',content:prompt}],readKeys(),saveKeys,notice,fetch,image);
}
