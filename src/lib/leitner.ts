/** Pure calendar-day scheduling. No FSRS state is read or written. */
export type LearningMethod='hybrid'|'leitner'|'classic';
export type SessionMode='all'|'new'|'reviews'|'extra';
export type ExtraMode='ask'|'always'|'off';
export type LeitnerConfig={zone:string;intervals:number[];control:number;newLimit:number;reviewLimit:number;totalLimit:number;adaptive:boolean;extraMode:ExtraMode};
export type LeitnerEvent={day:string;action:'read'|'remember'|'forget'|'extra-good'|'extra-bad';box:number};
export type LeitnerCard={box:number;firstDay:string;lastDay:string;due:string;successes:number;errors:number;extras:number;extra?:{day:string;status:'offered'|'queued'|'done'|'declined'};history:LeitnerEvent[]};
export type DailyQueue={day:string;pending:string[];completed:string[];extras:string[];offers:string[];newDone:number;reviewDone:number;session?:{mode:SessionMode;ids?:string[]}};
export type LeitnerState={config:LeitnerConfig;cards:Record<string,LeitnerCard>;queues:Record<string,DailyQueue>};
export const standardIntervals=[1,3,7,15,30,60];
export const methods:LearningMethod[]=['hybrid','leitner','classic'];
export const defaultConfig=():LeitnerConfig=>({zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',intervals:[...standardIntervals],control:90,newLimit:10,reviewLimit:100,totalLimit:110,adaptive:true,extraMode:'ask'});
export const emptyLeitner=():LeitnerState=>({config:defaultConfig(),cards:{},queues:{}});
export function studyDay(zone:string,now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k)!.value).join('-');
}
export function plusDays(day:string,n:number){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
const validDay=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const int=(v:unknown,min=0,max=1000000):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
export function validateConfig(c:any):LeitnerConfig{
 if(!c||typeof c.zone!=='string'||!Array.isArray(c.intervals)||c.intervals.length!==6||c.intervals[0]!==1||!c.intervals.every((n:unknown,i:number)=>int(n,1,3650)&&(!i||n>c.intervals[i-1]))||!int(c.control,c.intervals[5],3650)||![c.newLimit,c.reviewLimit,c.totalLimit].every(n=>int(n,0,30000))||typeof c.adaptive!=='boolean'||!['ask','always','off'].includes(c.extraMode))throw Error('Некорректные настройки Лейтнера');
 studyDay(c.zone);return {zone:c.zone,intervals:[...c.intervals],control:c.control,newLimit:c.newLimit,reviewLimit:c.reviewLimit,totalLimit:c.totalLimit,adaptive:c.adaptive,extraMode:c.extraMode};
}
export function scopeKey(profile?:string){return profile?'profile:'+profile:'base';}
const getCard=(s:LeitnerState,id:string)=>Object.hasOwn(s.cards,id)?s.cards[id]:undefined;
const modes:SessionMode[]=['all','new','reviews','extra'];
function eligible(c:LeitnerCard|undefined,day:string){return !c||c.lastDay<day&&c.due<=day;}
function shuffled<T>(a:T[],rng:()=>number){for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function ordered(s:LeitnerState,ids:string[],day:string,rng:()=>number){
 const priority=(id:string)=>{const c=getCard(s,id);return !c?'3':c.box===1?'2':c.due<day?'0:'+c.due:'1';};
 return shuffled(ids,rng).sort((a,b)=>priority(a).localeCompare(priority(b)));
}
/** The full profile has one shared day queue; a section is only a session filter. */
export function ensureDaily(s:LeitnerState,scope:string,ids:string[],day:string,rng=Math.random):LeitnerState{
 const old=s.queues[scope];if(old&&old.day>day)return s;
 const active=new Set(ids),same=old?.day===day;
 const prior=same?old:undefined,done=new Set(prior?.completed||[]);
 const pending=(prior?.pending||[]).filter(id=>active.has(id)&&!done.has(id)&&eligible(getCard(s,id),day));
 const known=new Set(pending);
 const add=ordered(s,[...active].filter(id=>!known.has(id)&&!done.has(id)&&eligible(getCard(s,id),day)),day,rng);
 // Preserve the saved ordering within each priority group; insert new arrivals in their priority.
 const combined=[...pending,...add];const priority=(id:string)=>{const c=getCard(s,id);return !c?'3':c.box===1?'2':c.due<day?'0:'+c.due:'1';};
 combined.sort((a,b)=>priority(a).localeCompare(priority(b)));
 const extras=(prior?.extras||[]).filter(id=>active.has(id)&&getCard(s,id)?.extra?.status==='queued');
 const offers=(prior?.offers||[]).filter(id=>active.has(id)&&getCard(s,id)?.extra?.status==='offered');
 // Unarchiving on the original day restores an unfinished optional task.
 for(const id of active){const e=getCard(s,id)?.extra;if(e?.day!==day)continue;if(e.status==='queued'&&!extras.includes(id))extras.push(id);if(e.status==='offered'&&!offers.includes(id))offers.push(id);}
 const q:DailyQueue={day,pending:combined,completed:prior?.completed||[],extras,offers,newDone:prior?.newDone||0,reviewDone:prior?.reviewDone||0,...(prior?.session?{session:prior.session}:{})};
 return prior&&JSON.stringify(q)===JSON.stringify(prior)?s:{...s,queues:{...s.queues,[scope]:q}};
}
export function available(s:LeitnerState,q:DailyQueue,mode:SessionMode='all',ids?:string[]){
 const c=s.config,filter=ids?new Set(ids):undefined,within=(id:string)=>!filter||filter.has(id);
 const total=Math.max(0,c.totalLimit-q.newDone-q.reviewDone),reviewBudget=Math.max(0,Math.min(total,c.reviewLimit-q.reviewDone));
 const reviews=q.pending.filter(id=>!!getCard(s,id)),reserved=Math.min(reviews.length,reviewBudget);
 const newBudget=Math.max(0,Math.min(c.newLimit-q.newDone,total-(c.adaptive?reserved:0)));
 if(mode==='extra')return [];
 const selectedReviews=mode==='new'?[]:reviews.filter(within).slice(0,reviewBudget);
 const selectedNew=mode==='reviews'?[]:q.pending.filter(id=>!getCard(s,id)&&within(id)).slice(0,Math.min(newBudget,total-selectedReviews.length));
 return [...selectedReviews,...selectedNew];
}
export function startSession(s:LeitnerState,scope:string,mode:SessionMode,ids?:string[]):LeitnerState{
 const q=s.queues[scope];if(!q)throw Error('Очередь ещё не готова');
 return {...s,queues:{...s.queues,[scope]:{...q,session:{mode,...(ids?{ids:[...new Set(ids)]}:{})}}}};
}
export function nextTask(s:LeitnerState,scope:string,day:string){
 const q=s.queues[scope];if(!q||q.day!==day||!q.session)return;
 const {mode,ids}=q.session,filter=ids?new Set(ids):undefined,within=(id:string)=>!filter||filter.has(id);
 const offer=q.offers.find(within);if(offer)return {id:offer,kind:'offer' as const};
 const id=available(s,q,mode,ids)[0];
 if(id)return {id,kind:(!getCard(s,id)||getCard(s,id)!.box===1?'read':'review') as 'read'|'review'};
 // Optional practice comes only after the available mandatory queue, including other sections.
 if((mode==='all'||mode==='extra')&&!available(s,q).length){const extra=q.extras.find(within);if(extra)return {id:extra,kind:'extra' as const};}
}
export function answer(s:LeitnerState,scope:string,day:string,id:string,action:'read'|'remember'|'forget'|'yes'|'no',expected:'read'|'review'|'offer'|'extra'):LeitnerState{
 const task=nextTask(s,scope,day),q=s.queues[scope];if(!task||task.id!==id||task.kind!==expected)throw Error('Карточка уже обработана или очередь изменилась');
 const old=getCard(s,id);let c:LeitnerCard;let next={...q};
 if(task.kind==='offer'){
  if(!old||!['yes','no'].includes(action))throw Error('Неверное решение');
  c={...old,extra:{day,status:action==='yes'?'queued':'declined'}};
  next={...next,offers:q.offers.filter(x=>x!==id),extras:action==='yes'?[...q.extras,id]:q.extras};
 }else if(task.kind==='extra'){
  if(!old||old.firstDay!==day||old.extra?.status!=='queued'||!['remember','forget'].includes(action))throw Error('Закрепление недоступно');
  c={...old,extras:old.extras+1,extra:{day,status:'done'},history:[...old.history,{day,box:old.box,action:action==='remember'?'extra-good':'extra-bad'}]};
  next.extras=q.extras.filter(x=>x!==id);
 }else{
  if(task.kind==='read'?action!=='read':!['remember','forget'].includes(action))throw Error('Неверный ответ');
  const box=action==='read'?2:action==='forget'?1:Math.min(7,old!.box+1);
  const interval=action==='forget'||action==='read'?1:old!.box===7?s.config.control:s.config.intervals[box-2];
  const extra=!old&&s.config.extraMode!=='off'?{day,status:s.config.extraMode==='always'?'queued' as const:'offered' as const}:old?.extra;
  c={box,firstDay:old?.firstDay||day,lastDay:day,due:plusDays(day,interval),successes:(old?.successes||0)+Number(action==='remember'),errors:(old?.errors||0)+Number(action==='forget'),extras:old?.extras||0,...(extra?{extra}:{}),history:[...(old?.history||[]),{day,box,action:action as 'read'|'remember'|'forget'}]};
  next={...next,pending:q.pending.filter(x=>x!==id),completed:[...q.completed,id],newDone:q.newDone+Number(!old),reviewDone:q.reviewDone+Number(!!old)};
  if(!old&&extra?.status==='offered')next.offers=[...q.offers,id];
  if(!old&&extra?.status==='queued')next.extras=[...q.extras,id];
 }
 return {...s,cards:{...s.cards,[id]:c},queues:{...s.queues,[scope]:next}};
}
export function validateLeitner(v:any,allowed:(id:string)=>boolean,profiles:string[]):LeitnerState{
 const fail=()=>{throw Error('Некорректная резервная копия Лейтнера');};
 if(!v||!v.cards||!v.queues||typeof v.cards!=='object'||typeof v.queues!=='object'||Array.isArray(v.cards)||Array.isArray(v.queues))return fail();
 const config=validateConfig(v.config);
 const cards=Object.fromEntries(Object.entries<any>(v.cards).map(([id,c])=>{
  if(!allowed(id)||!c||!int(c.box,1,7)||!validDay(c.firstDay)||!validDay(c.lastDay)||!validDay(c.due)||c.firstDay>c.lastDay||c.due<=c.lastDay||![c.successes,c.errors,c.extras].every(n=>int(n))||!Array.isArray(c.history)||!c.history.every((e:any)=>e&&validDay(e.day)&&e.day>=c.firstDay&&e.day<=c.lastDay&&int(e.box,1,7)&&['read','remember','forget','extra-good','extra-bad'].includes(e.action)))return fail();
  if(c.extra&&(!validDay(c.extra.day)||c.extra.day!==c.firstDay||!['offered','queued','done','declined'].includes(c.extra.status)))return fail();
  return [id,{box:c.box,firstDay:c.firstDay,lastDay:c.lastDay,due:c.due,successes:c.successes,errors:c.errors,extras:c.extras,history:c.history.map((e:any)=>({day:e.day,box:e.box,action:e.action})),...(c.extra?{extra:{day:c.extra.day,status:c.extra.status}}:{})} as LeitnerCard];
 }));
 const queues=Object.fromEntries(Object.entries<any>(v.queues).map(([key,q])=>{
  if(key!=='base'&&!profiles.some(p=>key===scopeKey(p)))return fail();
  const valid=(id:unknown)=>typeof id==='string'&&allowed(id)&&(key==='base'?!id.startsWith('profile:'):id.startsWith(key+':'));
  const list=(a:any)=>Array.isArray(a)&&a.every(valid)&&new Set(a).size===a.length;
  if(!q||!validDay(q.day)||![q.pending,q.completed,q.extras,q.offers].every(list)||!int(q.newDone)||!int(q.reviewDone)||q.completed.length!==q.newDone+q.reviewDone||q.pending.some((id:string)=>q.completed.includes(id))||q.completed.some((id:string)=>cards[id]?.lastDay!==q.day)||q.extras.some((id:string)=>cards[id]?.extra?.status!=='queued'||cards[id]?.extra?.day!==q.day)||q.offers.some((id:string)=>cards[id]?.extra?.status!=='offered'||cards[id]?.extra?.day!==q.day))return fail();
  if(q.session&&(!modes.includes(q.session.mode)||q.session.ids!==undefined&&!list(q.session.ids)))return fail();
  return [key,{day:q.day,pending:q.pending,completed:q.completed,extras:q.extras,offers:q.offers,newDone:q.newDone,reviewDone:q.reviewDone,...(q.session?{session:{mode:q.session.mode,ids:q.session.ids}}:{})} as DailyQueue];
 }));
 return {config,cards,queues};
}
