import{test,expect,vi}from'vitest';import{route,type Key}from'./aiRouter';const key=(id:string):Key=>({id,label:id,provider:'groq',apiKey:'test',model:'test',enabled:true,status:'ok'});test('single key works',async()=>{const f=vi.fn(async()=>new Response(JSON.stringify({choices:[{message:{content:'OK'}}]})));expect(await route([{role:'user',content:'hi'}],[key('1')],()=>{},()=>{},f as typeof fetch)).toBe('OK')});test('fallback after 429',async()=>{const f=vi.fn().mockResolvedValueOnce(new Response('',{status:429})).mockResolvedValueOnce(new Response(JSON.stringify({choices:[{message:{content:'OK'}}]})));const u=vi.fn();expect(await route([{role:'user',content:'hi'}],[key('1'),key('2')],u,()=>{},f)).toBe('OK');expect(u.mock.calls[0][0][0].status).toBe('rate_limited');expect(f).toHaveBeenCalledTimes(2)});test('no key stays offline',async()=>{const f=vi.fn();await expect(route([],[],()=>{},()=>{},f)).rejects.toThrow();expect(f).not.toHaveBeenCalled()});
import {ask} from './aiRouter';
test('local and off engines never call cloud',async()=>{
 const fetchMock=vi.fn();
 const model={availability:vi.fn(async()=> 'available'),create:vi.fn(async()=>({prompt:async()=> 'LOCAL',destroy:()=>{}}))};
 vi.stubGlobal('localStorage',{getItem:(k:string)=>k==='fluency-ai-engine'?'local':null});
 vi.stubGlobal('fetch',fetchMock);vi.stubGlobal('LanguageModel',model);
 try{
  expect(await ask([{role:'user',content:'hi'}])).toBe('LOCAL');
  expect(fetchMock).not.toHaveBeenCalled();
  vi.stubGlobal('localStorage',{getItem:()=> 'off'});
  await expect(ask([{role:'user',content:'hi'}])).rejects.toThrow('ИИ отключён');
  expect(fetchMock).not.toHaveBeenCalled();
 }finally{vi.unstubAllGlobals()}
});
