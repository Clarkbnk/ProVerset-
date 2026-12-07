import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const app=new URL('../',import.meta.url);
const source=await readFile(new URL('data_src/bonus-kids.txt',app),'utf8');
const index=JSON.parse(await readFile(new URL('assets/reader/bible/index.json',app),'utf8'));
const codes={Ge:1,Ex:2,Lv:3,No:4,Dt:5,Jo:6,Jg:7,Ru:8,'1S':9,'2S':10,'1R':11,'2R':12,Ne:16,Ps:19,Pr:20,
  Es:23,Jr:24,Ez:26,Da:27,Jon:32,Mi:33,Za:38,Mt:40,Mc:41,Lc:42,Jn:43,Ac:44,Rm:45,'1Co':46,Ga:48,He:58};
const normalize=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const books=new Map();
const deck=[];
let level;
const problems=[];
for(const input of source.split(/\r?\n/)){
  const line=input.trim();
  if(!line||line.startsWith('#'))continue;
  if(line.startsWith('@')){level=Number(line[1]);continue;}
  const [location,answer,wrong,question,image,contextVerse]=line.split('|');
  const [,bookCode,chapterText,startText,endText]=location.match(/^(\w+) (\d+):(\d+)(?:-(\d+))?$/)||[];
  const book=codes[bookCode], chapter=Number(chapterText), start=Number(startText), end=Number(endText||startText);
  assert.ok(book&&level&&start&&end>=start,location);
  if(!books.has(book))books.set(book,JSON.parse(await readFile(new URL('assets/reader/bible/'+book+'.json',app),'utf8')));
  const verses=books.get(book)[chapter-1];
  const evidence=verses?.slice(start-1,end).map(text=>text.trim()).join(' ').replace(/\s+/g,' ');
  assert.ok(evidence&&verses[end-1],location);
  const answerKey=normalize(answer);
  const match=new RegExp('(?:^| )'+answerKey+'(?: |$)');
  assert.ok(question.includes('?')&&!match.test(normalize(question)),location+' · question ambiguë ou réponse visible');
  if(!match.test(normalize(evidence))){
    const adjacent=verses.map((text,i)=>match.test(normalize(text))?i+1:null).filter(Boolean).join(', ');
    problems.push(location+' · '+answer+' · '+evidence+' · autre verset '+adjacent);
    continue;
  }
  const choices=wrong.split(',');
  assert.equal(new Set([answer,...choices].map(normalize)).size,choices.length+1,location);
  const reference=index.find(item=>item.id===book).name+' '+chapter+':'+start+(end===start?'':'–'+end);
  const theme=book===1?'Les origines et les familles':book<=5?'Moïse et le désert':book<=8?'Juges et premiers récits':
    book<=12?'Rois et prophètes':book<=22?'Prières et sagesse':book<=39?'Les prophètes':
      book<=43?'Jésus et ses disciples':'Les premières Églises';
  const related=Number(contextVerse);
  if(contextVerse)assert.ok(verses[related-1],location+' · contexte biblique introuvable');
  deck.push({id:[book,chapter,start,end].join('.'),level,theme,book,chapter,start,end,reference,answer,choices,question,evidence,
    ...(related?{context:{reference:index.find(item=>item.id===book).name+' '+chapter+':'+related,start:related}}:{}),
    ...(image?{image}:{})});
}
if(problems.length){
  console.error(problems.join('\n'));
  process.exitCode=1;
} else {
  assert.equal(new Set(deck.map(item=>item.id)).size,deck.length,'Références répétées');
  assert.ok(deck.length>=200,'200 fiches attendues');
  for(let i=1;i<=7;i++)assert.ok(deck.filter(item=>item.level===i).length>=27,'Niveau '+i);
  await writeFile(new URL('assets/js/data/kids-deck.js',app),
    '/* Défi Bonus Kids · Généré par node app/tools/build-kids.mjs depuis les fiches et le texte LS1910. */\n'+
    'window.PV_KIDS_DECK='+JSON.stringify(deck)+';\n','utf8');
  console.log(deck.length+' fiches rapprochées de la Bible Louis Segond 1910.');
}
