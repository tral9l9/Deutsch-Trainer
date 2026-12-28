import {additions} from './verbs197';
import deck from '../deck.json';
import {normalize} from './parser';

export type Sense = {meaning:string; model:string; de:string; ru:string; note?:string};
export type Entry = {lemma:string; present:string; past:string; perfect:string; senses:Sense[]; source?:string; occurrences?:number};
const links:Record<string,string>={
  abhängen:'401438', verlassen:'401064/1', helfen:'400561', denken:'400445', antworten:'400306/1', freuen:'400611',
  vorstellen:'401123', ankommen:'400292', warten:'401186/2'
};
const names:Record<string,string>={A:'Akkusativ',D:'Dativ',Inf:'Infinitiv',Adj:'Adjektiv'};
function sense(meaning:string,model:string,de:string,ru:string,note?:string):Sense{
  return {meaning,model:model.replace(/\b(A|D|Inf|Adj)\b/g,key=>names[key]),de,ru,note};
}
// Independent editorial data. The ID selects an immutable bilingual example from the starter deck.
const rows = `
1;sein;ist;war;ist gewesen;быть на месте;da sein
2;haben;hat;hatte;hat gehabt;иметь;A
3;können;kann;konnte;hat gekonnt;мочь;Inf
4;werden;wird;wurde;ist geworden;становиться;es wird + Adj
5;machen;macht;machte;hat gemacht;делать;A
6;sagen;sagt;sagte;hat gesagt;сообщать;(D) + Bescheid sagen
7;geben;gibt;gab;hat gegeben;давать;(D) + A
8;müssen;muss;musste;hat gemusst;быть вынужденным уйти;los müssen
9;gehen;geht;ging;ist gegangen;речь идёт о чём-либо;es geht um + A
10;glauben;glaubt;glaubte;hat geglaubt;верить кому-либо;D
11;kommen;kommt;kam;ist gekommen;быть родом;aus + D
12;wollen;will;wollte;hat gewollt;хотеть;Inf
13;wissen;weiß;wusste;hat gewusst;знать факт;A
14;sehen;sieht;sah;hat gesehen;видеть;A
15;finden;findet;fand;hat gefunden;оценивать;A + Adj
16;denken;denkt;dachte;hat gedacht;помнить о чём-либо;an + A
17;mögen;mag;mochte;hat gemocht;любить, испытывать симпатию;A
18;fragen;fragt;fragte;hat gefragt;спрашивать;(A) + nach + D
19;heißen;heißt;hieß;hat geheißen;называться;wie heißt …?
20;leben;lebt;lebte;hat gelebt;жить;in + D
21;arbeiten;arbeitet;arbeitete;hat gearbeitet;работать над чем-либо;an + D
22;lernen;lernt;lernte;hat gelernt;учить;A
23;sollen;soll;sollte;hat gesollt;предлагать помощь вопросом;soll ich + Inf?
24;sprechen;spricht;sprach;hat gesprochen;говорить с кем-либо о чём-либо;(mit + D) + über + A
25;meinen;meint;meinte;hat gemeint;иметь в виду;A + (mit + D)
26;fahren;fährt;fuhr;ist gefahren;ехать на транспорте;mit + D
27;tun;tut;tat;hat getan;делать для кого-либо;A + (für + A)
28;brauchen;braucht;brauchte;hat gebraucht;нуждаться в чём-либо;A
29;bekommen;bekommt;bekam;hat bekommen;получать;A
30;stehen;steht;stand;hat gestanden;быть написанным;auf + D
31;gucken;guckt;guckte;hat geguckt;смотреть, разговорное;auf + A
32;essen;isst;aß;hat gegessen;есть, принимать пищу;(A)
33;wohnen;wohnt;wohnte;hat gewohnt;проживать;in + D
34;kennen;kennt;kannte;hat gekannt;знать человека;A
35;fühlen;fühlt;fühlte;hat gefühlt;чувствовать себя;sich (A) + Adj
36;schreiben;schreibt;schrieb;hat geschrieben;писать кому-либо;(D) + A
37;passieren;passiert;passierte;ist passiert;случаться;etwas passiert (D)
38;dürfen;darf;durfte;hat gedurft;иметь разрешение;Inf
39;nehmen;nimmt;nahm;hat genommen;выбирать транспорт;A
40;verstehen;versteht;verstand;hat verstanden;понимать;A
41;freuen;freut;freute;hat gefreut;предвкушать;sich (A) + auf + A
42;laufen;läuft;lief;ist gelaufen;обстоять (о делах);es läuft (bei + D)
43;kaufen;kauft;kaufte;hat gekauft;покупать;(D) + A
44;lassen;lässt;ließ;hat gelassen;позволять;A + Inf
45;helfen;hilft;half;hat geholfen;помогать человеку;D + (bei + D)
46;hören;hört;hörte;hat gehört;слышать;A
47;funktionieren;funktioniert;funktionierte;hat funktioniert;работать исправно;etwas funktioniert
48;spielen;spielt;spielte;hat gespielt;играть с кем-либо;mit + D
49;aussehen;sieht aus;sah aus;hat ausgesehen;выглядеть;Adj
50;reden;redet;redete;hat geredet;разговаривать;über + A
51;bleiben;bleibt;blieb;ist geblieben;оставаться;где?
52;versuchen;versucht;versuchte;hat versucht;пытаться;zu + Inf
53;treffen;trifft;traf;hat getroffen;встречаться;sich (A) + mit + D
54;benutzen;benutzt;benutzte;hat benutzt;использовать;A
55;hoffen;hofft;hoffte;hat gehofft;надеяться;auf + A
56;studieren;studiert;studierte;hat studiert;изучать в вузе;(A)
57;gehören;gehört;gehörte;hat gehört;принадлежать;D
58;schauen;schaut;schaute;hat geschaut;смотреть;auf + A
59;vorstellen;stellt vor;stellte vor;hat vorgestellt;представлять себе;sich (D) + A
60;kriegen;kriegt;kriegte;hat gekriegt;получать, разговорное;A
61;halten;hält;hielt;hat gehalten;считать кого-либо каким-либо;A + für + Adj
62;trinken;trinkt;trank;hat getrunken;пить;(A)
63;lieben;liebt;liebte;hat geliebt;любить;A
64;bauen;baut;baute;hat gebaut;строить;A
65;bringen;bringt;brachte;hat gebracht;приносить;(D) + A
66;stimmen;stimmt;stimmte;hat gestimmt;соответствовать действительности;etwas stimmt
67;zeigen;zeigt;zeigte;hat gezeigt;показывать;(D) + A
68;anfangen;fängt an;fing an;hat angefangen;начинать;mit + D
69;lesen;liest;las;hat gelesen;читать;(A)
70;liegen;liegt;lag;hat gelegen;объясняться причиной;es liegt an + D
71;merken;merkt;merkte;hat gemerkt;запоминать;sich (D) + A
72;erzählen;erzählt;erzählte;hat erzählt;рассказывать;(D) + von + D
73;ahnen;ahnt;ahnte;hat geahnt;предчувствовать;A
74;stellen;stellt;stellte;hat gestellt;ставить на поверхность;A + auf + A
75;bedeuten;bedeutet;bedeutete;hat bedeutet;означать;A
76;antworten;antwortet;antwortete;hat geantwortet;отвечать;(D) + (auf + A)
77;sitzen;sitzt;saß;hat gesessen;сидеть;an + D
78;fallen;fällt;fiel;ist gefallen;падать на поверхность;auf + A
79;planen;plant;plante;hat geplant;планировать;A
80;erfahren;erfährt;erfuhr;hat erfahren;узнавать о чём-либо;von + D
81;besuchen;besucht;besuchte;hat besucht;навещать;A
82;nennen;nennt;nannte;hat genannt;называть;A + A
83;fliegen;fliegt;flog;ist geflogen;лететь;nach + название города
84;schaffen;schafft;schaffte;hat geschafft;справляться;A
85;danken;dankt;dankte;hat gedankt;благодарить;D + (für + A)
86;unterstützen;unterstützt;unterstützte;hat unterstützt;поддерживать;A + (bei + D)
87;ziehen;zieht;zog;ist gezogen;переезжать;nach + название города
88;entwickeln;entwickelt;entwickelte;hat entwickelt;развиваться;sich (A)
89;ankommen;kommt an;kam an;ist angekommen;зависеть от чего-либо;es kommt auf + A + an
90;reisen;reist;reiste;ist gereist;путешествовать;nach + страна без артикля
91;suchen;sucht;suchte;hat gesucht;искать;A
92;erklären;erklärt;erklärte;hat erklärt;объяснять;(D) + A
93;kosten;kostet;kostete;hat gekostet;стоить;цена (A)
94;nutzen;nutzt;nutzte;hat genutzt;использовать;A
95;entscheiden;entscheidet;entschied;hat entschieden;выбирать;sich (A) + für + A
96;empfehlen;empfiehlt;empfahl;hat empfohlen;рекомендовать;(D) + A
97;führen;führt;führte;hat geführt;вести к месту;zu + D
98;anschauen;schaut an;schaute an;hat angeschaut;рассматривать;(sich D) + A
99;beschreiben;beschreibt;beschrieb;hat beschrieben;описывать;(D) + A
100;erinnern;erinnert;erinnerte;hat erinnert;помнить;sich (A) + an + A
`.trim().split('\n');
const more:Record<string,Sense[]>={
  helfen:[sense('помогать против чего-либо','gegen + A','Was hilft gegen Kopfschmerzen?','Что помогает от головной боли?','Здесь речь об эффекте средства. Для получателя помощи используй Dativ.')],
  glauben:[sense('верить в кого-либо','an + A','Ich glaube an dich.','Я в тебя верю.','Ich glaube dir означает, что я верю твоим словам.')],
  gehen:[sense('идти к кому-либо','zu + D','Ich gehe zum Arzt.','Я иду к врачу.','zum = zu dem')],
  finden:[sense('находить','A','Ich finde meinen Schlüssel nicht.','Я не могу найти свой ключ.')],
  denken:[sense('полагать','dass + придаточное','Ich denke, dass er noch arbeitet.','Думаю, он ещё работает.')],
  fragen:[sense('задавать косвенный вопрос','(A) + ob + придаточное','Sie fragt mich, ob ich Zeit habe.','Она спрашивает меня, есть ли у меня время.','Человек, к которому обращаются с вопросом, стоит в Akkusativ.')],
  freuen:[sense('радоваться тому, что уже есть','sich (A) + über + A','Ich freue mich über deine Nachricht.','Я рад твоему сообщению.','Для радостного ожидания будущего события используй auf.')],
  vorstellen:[sense('представляться','sich (A) + (D)','Ich stelle mich dem Team vor.','Я представляюсь команде.','Сравни mich с mir в значении «представляю себе».'),sense('представлять кого-либо','D + A','Ich stelle dir meinen Bruder vor.','Я познакомлю тебя со своим братом.')],
  treffen:[sense('встретить кого-либо','A','Ich treffe ihn morgen.','Я встречусь с ним завтра.')],
  erinnern:[sense('напоминать','A + an + A','Erinnere mich bitte an den Termin.','Напомни мне, пожалуйста, о встрече.')],
  halten:[sense('останавливаться','an + D','Der Bus hält an der Ecke.','Автобус останавливается на углу.')],
  merken:[sense('замечать','dass + придаточное','Ich merke, dass du müde bist.','Я замечаю, что ты устал.')],
  ankommen:[sense('прибывать','in + D','Wir kommen in der Stadt an.','Мы прибываем в город.')],
  stellen:[sense('задавать вопрос','(D) + eine Frage stellen','Darf ich dir eine Frage stellen?','Можно задать тебе вопрос?')],
  schreiben:[sense('обращаться письменно к адресату','an + A','Ich schreibe an die Verwaltung.','Я пишу в администрацию.')],
  fahren:[sense('везти кого-либо','A + направление','Ich fahre dich nach Hause.','Я отвезу тебя домой.','В этом значении Perfekt с haben. Ich habe dich nach Hause gefahren.')],
  sprechen:[sense('владеть языком','A','Sie spricht Deutsch.','Она говорит по-немецки.')],
  wissen:[sense('знать ответ на косвенный вопрос','wo + придаточное','Weißt du, wo er wohnt?','Ты знаешь, где он живёт?')],
};
const modal=new Set(['können','wollen','dürfen','sollen','mögen','müssen']);
const examples = new Map(deck.map(p=>[p.id,p]));
const plain=(s:string)=>s.replace(/\s*\|\s*/g,' ');
export const dictionary:Entry[]=rows.map(row=>{
  const [id,lemma,present,past,perfect,meaning,model]=row.split(';');
  const p=examples.get(id)!;
  const note=modal.has(lemma)?'Форма Perfekt дана для самостоятельного употребления. С другим инфинитивом обычно используется двойной инфинитив, например Ich habe warten müssen.':undefined;
  return {lemma,present,past,perfect,senses:[sense(meaning,model,plain(p.de),plain(p.ru),note),...(more[lemma]||[])],source:links[lemma]};
});
dictionary.push(
  {lemma:'warten',present:'wartet',past:'wartete',perfect:'hat gewartet',source:links.warten,senses:[sense('ждать','auf + A','Wir warten auf den Bus.','Мы ждём автобус.')]},
  {lemma:'anrufen',present:'ruft an',past:'rief an',perfect:'hat angerufen',senses:[sense('звонить','A','Ich rufe dich gleich an.','Я сейчас тебе позвоню.','Кому звонят по-русски, того по-немецки ставят в Akkusativ.')]},
  {lemma:'zuhören',present:'hört zu',past:'hörte zu',perfect:'hat zugehört',senses:[sense('слушать внимательно','D','Hör mir bitte zu.','Пожалуйста, выслушай меня.','Сравни с Ich höre dich — я тебя слышу.')]}
);
for(const [lemma,present,past,perfect,meaning,model,de,ru,occurrences] of additions){
  dictionary.push({lemma,present,past,perfect,occurrences,source:links[lemma],
    senses:[sense(meaning,model,de,ru)]});
}
dictionary.sort((a,b)=>a.lemma.localeCompare(b.lemma,'de'));
// The bundled dictionary is immutable. Normalize once per sense for mobile search.
const searchIndex = dictionary.map(entry => ({
  entry,
  senses:entry.senses.map(s=>({
    model:s.model,
    fields:[entry.lemma,entry.present,entry.past,entry.perfect,s.meaning,s.model,s.de,s.ru].map(normalize)
  }))
}));
export function lookup(query:string,filter:string){
  const q=normalize(query);
  return searchIndex.filter(row=>row.senses.some(s=>
    s.model.includes(filter) && s.fields.some(value=>value.includes(q))
  )).map(row=>row.entry);
}
export function entryFor(card:{id:string;de:string;ru:string}){
  const p=examples.get(card.id);
  if(!p||card.de!==p.de||card.ru!==p.ru)return;
  return dictionary.find(v=>v.lemma===(p.id==='chunk-4'?'anrufen':p.verb));
}
