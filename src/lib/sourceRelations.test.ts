import {it,expect} from 'vitest';
import {createRelationLookup} from './sourceRelations';
it('indexes known group and direct references lazily without inferring unknown semantics',()=>{
 const rows=[{id:'a',de:'helfen',group_id:'g',related_ids:['c'],competency_ids:['k']},{id:'b',de:'Hilfe',group_id:'g',competency_ids:['k']},{id:'c',de:'anderes'},{id:'d',unknown_id:'g'}];
 const lookup=createRelationLookup(rows);
 expect(lookup(rows[0])).toEqual({items:[{id:'b',label:'Hilfe',via:['group_id','competency_ids']},{id:'c',label:'anderes',via:['related_ids']}],total:2});
 expect(lookup(rows[3]).total).toBe(0);
});
