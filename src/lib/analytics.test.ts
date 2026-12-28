import {test,expect} from 'vitest';
import {constructionStats} from './analytics';
test('groups recorded answers, ignores missing cards and practices latest failures only',()=>{
 const p=(id:string)=>({id,de:'Ich | komme',ru:'Я | приду',rule:'',forms:'',verb:'kommen'});
 const e=(id:string,ok:boolean)=>({id,ok,at:1,rating:ok?3:1});
 const rows=constructionStats([p('a'),p('b')],[e('a',false),e('a',true),e('b',false),e('missing',false)]);
 expect(rows[0].attempts).toBe(3);expect(rows[0].accuracy).toBe(33);expect(rows[0].practice.map(p=>p.id)).toEqual(['b']);
});
