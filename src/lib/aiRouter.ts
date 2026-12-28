import {isAndroid,nano} from './native';
import {browserDraft} from './localAI';
export type Provider='gemini'|'groq'|'openrouter'|'openai'|'qwen'|'deepseek';
export type Key={id:string;label:string;provider:Provider;apiKey:string;model:string;enabled:boolean;status:'ok'|'rate_limited'|'error';cooldownUntil?:number};
export const providers:Record<Provider,{url:string;models:string[]}>={
gemini:{url:'https://generativelanguage.googleapis.com/v1beta/models/',models:['gemini-2.5-flash','gemini-2.5-flash-lite']},
groq:{url:'https://api.groq.com/openai/v1/chat/completions',models:['llama-3.3-70b-versatile','qwen/qwen3-32b']},
openrouter:{url:'https://openrouter.ai/api/v1/chat/completions',models:['openrouter/free','google/gemma-3-27b-it:free','deepseek/deepseek-chat-v3-0324:free']},
openai:{url:'https://api.openai.com/v1/chat/completions',models:['gpt-4o-mini','gpt-4.1-mini']},
qwen:{url:'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',models:['qwen-plus']},
deepseek:{url:'https://api.deepseek.com/chat/completions',models:['deepseek-chat']}};
export type Message={role:'user'|'assistant'|'system';content:string};
const storage='fluency-ai-keys-v1';
export function readKeys():Key[]{try{const x=JSON.parse(localStorage.getItem(storage)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
export function saveKeys(keys:Key[]){localStorage.setItem(storage,JSON.stringify(keys))}
export async function route(messages:Message[],keys:Key[],update:(keys:Key[])=>void,notice:(s:string)=>void=()=>{},fetcher=fetch,image?:string):Promise<string>{let pool=keys.map(k=>({...k}));for(const k of pool){if(!k.enabled||!k.apiKey||(k.cooldownUntil||0)>Date.now())continue;if(image&&!['gemini','openai','openrouter','groq','qwen'].includes(k.provider))continue;try{const p=providers[k.provider];const gem=k.provider==='gemini';const url=gem?p.url+encodeURIComponent(k.model)+':generateContent':p.url;const headers:Record<string,string>={'Content-Type':'application/json'};if(gem)headers['x-goog-api-key']=k.apiKey;else headers.Authorization='Bearer '+k.apiKey;const body=gem?{systemInstruction:{parts:[{text:messages.filter(m=>m.role==='system').map(m=>m.content).join('\n')||'Answer the user.'}]},contents:messages.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content},...(image&&m===messages.at(-1)?[{inlineData:{mimeType:'image/jpeg',data:image.split(',')[1]}}]:[])]}))}:{model:k.model,messages:messages.map(m=>image&&m===messages.at(-1)?{...m,content:[{type:'text',text:m.content},{type:'image_url',image_url:{url:image}}]}:m)};const r=await fetcher(url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});if(!r.ok){const limited=r.status===429||r.status===402;const retry=Number(r.headers.get('Retry-After'));k.status=limited?'rate_limited':'error';k.cooldownUntil=Date.now()+(limited?Math.max(3600000,Number.isFinite(retry)?retry*1000:0):r.status===401||r.status===403?3600000:60000);update(pool.map(x=>({...x})));notice(k.label+': HTTP '+r.status+'. Проверяю доступный резерв.');continue}const j=await r.json();const answer=gem?j.candidates?.[0]?.content?.parts?.filter((p:any)=>!p.thought).map((p:any)=>p.text||'').join(''):j.choices?.[0]?.message?.content;if(typeof answer!=='string'||!answer.trim())throw Error('Empty response');k.status='ok';delete k.cooldownUntil;update(pool.map(x=>({...x})));return answer}catch{k.status='error';k.cooldownUntil=Date.now()+60000;update(pool.map(x=>({...x})));notice(k.label+': сеть, CORS или тайм-аут. Проверяю резерв.')}}throw Error('Нет доступного ИИ. Проверьте ключи, лимиты и подключение. Офлайн-тренировка доступна.')}
export type AIEngine='cloud'|'local'|'auto'|'off';
export function readEngine():AIEngine{try{const p=localStorage.getItem('fluency-ai-engine');return p==='local'||p==='auto'||p==='off'?p:'cloud'}catch{return 'cloud'}}
export function saveEngine(engine:AIEngine){localStorage.setItem('fluency-ai-engine',engine)}
export async function ask(messages:Message[],notice?:(s:string)=>void){
 const engine=readEngine();
 if(engine==='off')throw Error('ИИ отключён в настройках');
 if(engine!=='cloud'){
   const prompt=messages.map(m=>m.role.toUpperCase()+': '+m.content).join('\n')+'\nОтветь на последнее сообщение.';
   try{
     if(isAndroid()){if((await nano.status()).status!=='available')throw Error('Gemini Nano не готов');return (await nano.generate({prompt})).text}
     return await browserDraft(prompt);
   }catch(e){if(engine==='local')throw e;notice?.('Локальный ИИ недоступен. Использую разрешённый облачный резерв.')}
 }
 return route(messages,readKeys(),saveKeys,notice);
}