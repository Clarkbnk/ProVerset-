// Exercice hors réseau de la passerelle, avec réponses simulées des fournisseurs.
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
let handle,identity;
const env={SUPABASE_URL:'https://local.invalid',SUPABASE_SERVICE_ROLE_KEY:'local'};
const providerData={user:{id:crypto.randomUUID(),identities:[{provider:'apple'}]},access_token:'test'};
async function request(url,options){
 if(url.includes('token?grant_type=pkce')){
  assert.equal(JSON.parse(options.body).code_verifier,'a'.repeat(64));
  return Response.json(providerData);
 }
 if(url.includes('logout'))return new Response();
 const payload=JSON.parse(options.body);
 if(url.endsWith('pv_identity')){
   identity=payload;
   return Response.json({ticket:'verified'});
 }
 assert.ok(url.endsWith('pv_gifts'));
 assert.deepEqual(Object.keys(payload).sort(),['action','input','session_token']);
 return Response.json({orders:[]});
}
new Function('Deno','fetch',stripTypeScriptTypes(readFileSync(new URL('index.ts',import.meta.url),'utf8')))({serve:f=>handle=f,env:{get:k=>env[k]}},request);
const call=(action,input)=>handle(new Request('https://local.invalid',{method:'POST',headers:{authorization:'Bearer '+'b'.repeat(64)},body:JSON.stringify({action,input})}));
const data={provider:'apple',subject:crypto.randomUUID(),code:'test-code-fictif',verifier:'a'.repeat(64),link:true};
assert.equal((await call('oauth_exchange',{...data,verifier:'x'})).status,400);
assert.equal((await call('oauth_exchange',{...data,provider:'google'})).status,403);
assert.equal(identity,undefined);
assert.equal((await (await call('oauth_exchange',data)).json()).ticket,'verified');
assert.equal(identity.input.subject,providerData.user.id);
assert.equal(identity.session_token,'b'.repeat(64));
assert.equal(identity.input.link,true);
providerData.user.identities=[{provider:'google'}];
assert.equal((await call('oauth_exchange',{...data,provider:'google'})).status,200);
assert.equal((await call('oauth_finish',{ticket:'verified',pseudo:'mia',subject:'bad'})).status,200);
assert.deepEqual(identity.input,{ticket:'verified',pseudo:'mia'});
assert.equal((await call('gift_list',{})).status,200);
console.log('Échanges Google, Apple et routage des cartes simulés avec succès.');
