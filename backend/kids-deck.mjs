import {readFileSync, writeFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';

const context=createContext({});
context.window=context;
for(const name of ['core/util', 'data/kids-deck', 'engine/kids']){
  runInContext(readFileSync(new URL('../app/assets/js/'+name+'.js',import.meta.url),'utf8'),context);
}
const {kidsEngine,util}=context.PV;
const rows=[];
for(let level=1;level<=7;level++)for(const format of Object.keys(kidsEngine.formats))for(let bank=1;bank<=6;bank++){
  const draw=kidsEngine.draw(level,format,util.rng(bank*53461+level*21089));
  const items=draw.map(({cards,kind,prompt,options,correct,gap,statement,image,letters})=>({
    kind,prompt,options,correct,gap,statement,image,letters,ids:cards.map(card=>card.id),
    prompts:kind==='pairs'?cards.map(card=>card.question):undefined
  }));
  rows.push(`(${level},'${format}',${bank},$kids$${JSON.stringify(items)}$kids$::jsonb)`);
}
const sql=`-- Généré par node backend/kids-deck.mjs\ninsert into proversets.kids_banks(level,format,bank,items) values\n${rows.join(',\n')}\non conflict(level,format,bank) do update set items=excluded.items;\n`;
writeFileSync(new URL('kids-deck.generated.sql',import.meta.url),sql);
