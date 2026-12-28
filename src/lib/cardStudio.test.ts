import {test,expect,vi} from 'vitest';
import {blank,checkCard,parseDraft,cardPrompt} from './cardStudio';
import {route,type Key} from './aiRouter';
import {serializeBackup,validateBackup} from './backup';
const draft={de:'der Messschieber',ru:'штангенциркуль',forms:'die Messschieber',rule:'Артикль der.',exampleDe:'Gib mir den Messschieber.',exampleRu:'Подай штангенциркуль.'};
test('AI response is validated and unknown data ignored',()=>{
 const p=parseDraft(JSON.stringify({...draft,apiKey:'SECRET',id:'evil'}),'de-DE');
 expect(p.de).toBe(draft.de);expect(p.id).not.toBe('evil');expect(p).not.toHaveProperty('apiKey');
 expect(()=>parseDraft('{"de":"hi"}','de-DE')).toThrow();expect(()=>checkCard({...blank(),de:'Ich |',ru:'Я'})).toThrow();
 expect(cardPrompt('tool','de-DE',true)).toContain('фотографию');
});
test('card metadata and existing ID survive safe backup',()=>{
 const p={...parseDraft(JSON.stringify(draft),'de-DE'),favorite:true,archived:true,apiKey:'SECRET'};
 const text=serializeBackup({phrases:[p],events:[],cards:{},limits:[10,100],light:false});
 expect(text).not.toContain('SECRET');expect(validateBackup(JSON.parse(text)).phrases[0]).toMatchObject({id:p.id,favorite:true,archived:true,language:'de-DE',exampleRu:draft.exampleRu});
});
test('image uses supported Gemini format, no DeepSeek call',async()=>{
 const base:Key={id:'1',label:'X',provider:'deepseek',apiKey:'test',model:'test',enabled:true,status:'ok'};
 const f=vi.fn(async(_url:unknown,_init:unknown)=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:'OK'}]}}]})));
 await expect(route([{role:'user',content:'photo'}],[base,{...base,id:'2',provider:'gemini'}],()=>{},()=>{},f as typeof fetch,'data:image/jpeg;base64,abc')).resolves.toBe('OK');
 expect(f).toHaveBeenCalledTimes(1);const body=JSON.parse((f.mock.calls[0][1] as RequestInit).body as string);expect(body.contents[0].parts[1]).toEqual({inlineData:{mimeType:'image/jpeg',data:'abc'}});
});
