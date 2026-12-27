import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const content=readFileSync(new URL('../src/pass-links.ts',import.meta.url),'utf8');
const {hashFromLink}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(stripTypeScriptTypes(content)));
const app=JSON.parse(readFileSync(new URL('../app.json',import.meta.url),'utf8')).expo;
const domains=app.ios.associatedDomains.map(x=>x.slice('applinks:'.length));
const token='a'.repeat(64);
for(const host of domains){
 assert.ok(app.android.intentFilters.some(f=>f.autoVerify&&f.data.some(x=>x.host===host&&x.path==='/recevoir')));
 for(const kind of ['pass','activation','cadeau']){
  const hash='#/'+kind+'/'+token;
  for(const url of ['https://'+host+'/recevoir'+hash,'https://'+host+'/'+hash,'proversets://'+kind+'/'+token])assert.equal(hashFromLink(url),hash);
  for(const url of ['http://'+host+'/recevoir'+hash,'https://'+host+'.invalid/recevoir'+hash,'https://'+host+'/recevoir'+hash+'xx','https://'+host+'/recevoir#/admin'])assert.equal(hashFromLink(url),null);
 }
}
assert.equal(hashFromLink('proversets://lien/abc-89'),'#/lien/abc-89');
console.log('Réception mobile vérifiée sur '+domains.length+' domaines');
