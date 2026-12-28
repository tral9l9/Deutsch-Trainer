import {describe,it,expect} from 'vitest';
import {readSession} from './StudyControls';
describe('resume validation',()=>{it('rejects invalid checkpoint',()=>{expect(readSession(null,[])).toBeNull();expect(readSession({ids:['missing'],index:0,kind:null},[])).toBeNull()});});
