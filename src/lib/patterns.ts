import deck from '../deck.json';
import {normalize} from './parser';
import type {StudyEvent} from '../App';

type Item = {id:string; de:string; ru:string};
const originals = new Map(deck.map(p=>[p.id,p]));
function anchored(p:Item) {
  const base=originals.get(p.id);
  return base && base.de===p.de && base.ru===p.ru;
}

// Original teaching patterns for the particular sense used on the card.
type Frame = [string,string,string,string,string,string,string];
const frames:Record<string,Frame>={
  7:['geben','Dativ','gebe','gibst','geben','gegeben','den Schlüssel'],
  10:['glauben','Dativ','glaube','glaubst','glauben','geglaubt',''],
  14:['sehen','Akkusativ','sehe','siehst','sehen','gesehen',''],
  18:['fragen','Akkusativ','frage','fragst','fragen','gefragt','nach dem Weg'],
  23:['helfen','Dativ','helfe','hilfst','helfen','geholfen',''],
  34:['kennen','Akkusativ','kenne','kennst','kennen','gekannt',''],
  36:['schreiben','Dativ','schreibe','schreibst','schreiben','geschrieben','eine Nachricht'],
  40:['verstehen','Akkusativ','verstehe','verstehst','verstehen','verstanden',''],
  43:['kaufen','Dativ','kaufe','kaufst','kaufen','gekauft','ein Eis'],
  45:['helfen','Dativ','helfe','hilfst','helfen','geholfen','beim Packen'],
  46:['hören','Akkusativ','höre','hörst','hören','gehört',''],
  63:['lieben','Akkusativ','liebe','liebst','lieben','geliebt',''],
  65:['bringen','Dativ','bringe','bringst','bringen','gebracht','ein Glas Wasser'],
  67:['zeigen','Dativ','zeige','zeigst','zeigen','gezeigt','das Foto'],
  72:['erzählen','Dativ','erzähle','erzählst','erzählen','erzählt','von der Reise'],
  76:['antworten','Dativ','antworte','antwortest','antworten','geantwortet',''],
  81:['besuchen','Akkusativ','besuche','besuchst','besuchen','besucht',''],
  85:['danken','Dativ','danke','dankst','danken','gedankt','für die Hilfe'],
  86:['unterstützen','Akkusativ','unterstütze','unterstützt','unterstützen','unterstützt',''],
  91:['suchen','Akkusativ','suche','suchst','suchen','gesucht',''],
  92:['erklären','Dativ','erkläre','erklärst','erklären','erklärt','die Regel'],
  96:['empfehlen','Dativ','empfehle','empfiehlst','empfehlen','empfohlen','ein Buch'],
  99:['beschreiben','Dativ','beschreibe','beschreibst','beschreiben','beschrieben','den Weg'],
  'chunk-4':['anrufen','Akkusativ','rufe','rufst','rufen','angerufen',''],
};
export function frame(p:Item){return anchored(p) ? frames[p.id] : undefined}

const variants:Record<string,string[]> = {
  1:['Gleich bin ich da.'],3:['Kannst du mal kurz warten?'],
  5:['Was machst du denn morgen?'],
  16:['Bitte denk an den Termin.','Denke bitte an den Termin.'],
  20:['In Deutschland lebe ich.'],21:['Ich arbeite gerade am Bericht.','Gerade arbeite ich an dem Bericht.','Gerade arbeite ich am Bericht.'],
  22:['Gerade lerne ich Deutsch.'],26:['Ich fahre mit dem Fahrrad.'],
  29:['Wann kriege ich das Geld?'],47:['Es funktioniert jetzt wieder.'],
  51:['Heute bleibe ich zu Hause.','Heute bleibe ich zuhause.','Ich bleibe heute zuhause.'],
  60:['Wann bekomme ich das Geld?'],76:['Später antworte ich dir.'],
  94:['Jeden Tag nutze ich die App.'],'chunk-3':['Weil ich arbeiten muss, bleibe ich zu Hause.'],
  'chunk-4':['Wenn du Zeit hast, ruf mich an.'],'chunk-5':['Obwohl es regnet, gehe ich spazieren.']
};
export function alternative(p:Item,value:string){
  return !!anchored(p) && !!variants[p.id]?.some(v=>normalize(v)===normalize(value));
}

export function transform(p:Item,history:StudyEvent[]){
  const f=frame(p);
  if(!f)return;
  const [lemma,role,first,second,plural,participle,rest]=f;
  const particle=lemma==='anrufen'?' an':'';
  const suffix=rest?' '+rest:'';
  const dat=role==='Dativ';
  const obj=dat?'dir':'dich', him=dat?'ihm':'ihn';
  const base='Ich '+first+' '+obj+suffix+particle;
  const tasks=[
    ['Замени дополнение на er', 'Ich '+first+' '+him+suffix+particle],
    ['Замени подлежащее на wir, дополнение на er','Wir '+plural+' '+him+suffix+particle],
    ['Задай вопрос с du, дополнение — ich',second[0].toUpperCase()+second.slice(1)+' du '+(dat?'mir':'mich')+suffix+particle],
    ['Поставь в Perfekt','Ich habe '+obj+suffix+' '+participle],
    ['Добавь können','Ich kann '+obj+suffix+' '+lemma],
    ['Начни с Heute','Heute '+first+' ich '+obj+suffix+particle],
    ['Отрицай возможность с nicht können. Начни с Ich','Ich kann '+obj+' nicht '+lemma],
    ['Начни с Ich glaube, dass','Ich glaube, dass ich '+obj+suffix+' '+(particle?'an':'')+first],
  ];
  if(rest)tasks.splice(6,1);
  const attempts=history.filter(e=>e.id===p.id && e.activity==='transform');
  const index=attempts.filter(e=>e.ok&&e.hints===0).length%tasks.length;
  const [prompt,target]=tasks[index];
  return {base,prompt,target,rule:lemma+' · '+role+' · '+(dat?'mir / dir / ihm':'mich / dich / ihn'),index};
}
export function automaticity(events:StudyEvent[]){
  const timed=events.filter(e=>e.activity==='speed'&&e.targetMs&&e.durationMs!=null&&e.hints!=null).slice(-20);
  return {total:timed.length, independent:timed.filter(e=>e.ok&&!e.hints&&e.durationMs!<=e.targetMs!).length};
}

// Bind only the object slots of our generated sentences, never guess from an arbitrary noun.
export function slotCue(sentence:string, index:number){
  const words=normalize(sentence).split(' ');
  const token=words[index];
  if(!['mir','dir','ihm','mich','dich','ihn'].includes(token))return;
  for(const [lemma,role,first,second,plural,part] of Object.values(frames)){
    const prev=words[index-1];
    const end=words.at(-1);
    const direct=[first,plural].includes(prev) || (prev==='du' && words[index-2]===second)
      || (prev==='ich' && words[index-2]===first);
    const compound=(prev==='kann' && end===lemma) || (prev==='habe' && end===part);
    if((direct && (lemma!=='anrufen'||end==='an')) || compound){
      if((role==='Dativ')===['mir','dir','ihm'].includes(token))return lemma+' · '+role;
    }
  }
}
