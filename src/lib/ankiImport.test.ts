import {it,expect} from 'vitest';
import initSqlJs from 'sql.js';
import {zipSync,strToU8} from 'fflate';
import {readAnki} from './ankiImport';
import {inferMapping,makeImportPlan} from './universalImport';
it('reads classic Anki SQLite notes, tags, decks, fields and source IDs without executing HTML',async()=>{
 const SQL=await initSqlJs();const db=new SQL.Database();
 db.run('CREATE TABLE col(models TEXT,decks TEXT);CREATE TABLE notes(id INTEGER,guid TEXT,mid INTEGER,tags TEXT,flds TEXT);CREATE TABLE cards(id INTEGER,nid INTEGER,did INTEGER);');
 db.run('INSERT INTO col VALUES (?,?)',[JSON.stringify({'1':{flds:[{name:'Front'},{name:'Back'},{name:'Grammar'}]}}),JSON.stringify({'2':{name:'Deutsch::Verben'}})]);
 db.run('INSERT INTO notes VALUES(1,\'GUID\',1,\' a b \',?)',['помогать\x1f<b>helfen</b><script>alert(1)</script>\x1fDativ']);
 db.run('INSERT INTO cards VALUES(5,1,2)');const bytes=db.export();db.close();
 const file=zipSync({'collection.anki2':bytes,media:strToU8('{}')});
 const d=readAnki('test.apkg',file,SQL);
 expect(d.rows[0]).toMatchObject({Front:'помогать',Back:'helfen',Grammar:'Dativ',anki_card_ids:['5'],deck:'Deutsch::Verben',tags:['a','b']});
 expect(d.rows[0].anki_original_fields).toEqual(['помогать','<b>helfen</b><script>alert(1)</script>','Dativ']);
 expect(makeImportPlan(d,inferMapping(d),[],'skip','','b',1).changes[0].after).toMatchObject({de:'helfen',ru:'помогать',rule:'Dativ'});
 expect(()=>readAnki('bad.apkg',zipSync({'../evil':strToU8('x')}),SQL)).toThrow(/Небезопасный/);
 expect(()=>readAnki('modern.apkg',zipSync({'collection.anki21b':strToU8('x')}),SQL)).toThrow(/Zstandard/);
});
