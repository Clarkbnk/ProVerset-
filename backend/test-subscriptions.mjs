// Test local sur base éphémère. Fournir PGLITE_MODULE si PGlite est installé séparément.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
export const db=new PGlite();
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema extensions;
grant usage on schema extensions to service_role;
create function extensions.digest(text,text) returns bytea language sql as $$ select sha256(convert_to($1,'UTF8')) $$;
create function extensions.gen_random_bytes(int) returns bytea language sql as $$ select sha256(convert_to(gen_random_uuid()::text,'UTF8')) $$;`);
await db.exec(`create function extensions.crypt(text,text) returns text language sql as $$ select 'fixture'::text $$;
create function extensions.gen_salt(text,int) returns text language sql as $$select 'mock'::text$$;`);
for(const name of ['schema','access','subscriptions','subscriptions','identity','gifts','identity','gifts']){
 await db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8').replace('create extension if not exists pgcrypto with schema extensions;',''));
}
const users=['alice','bob','manager'];
for(const name of users){
 await db.query(`with a as (insert into proversets.accounts(pseudo,pseudo_key,password_hash,recovery_hash)
 values($1,$1,'test','') returning id) insert into proversets.sessions(token_hash,account_id)
 select extensions.digest($1,'sha256'),id from a`,[name]);
}
await db.exec("insert into proversets.access_issuers select id from proversets.accounts where pseudo='manager';set role service_role;");
export async function call(action,input={},user='alice'){
 return (await db.query('select public.pv_subscription($1,$2,$3) r',[action,input,user])).rows[0].r;
}
if(!process.env.PV_TEST_FIXTURE){
 const x=await call('pass_order',{tier:1,cost:1});
 assert.equal(x.cost,200);
 assert.ok((await call('pass_confirm',x)).error);
 const key=await call('pass_confirm',x,'manager');
 assert.ok((await call('pass_redeem',key,'bob')).error);
 assert.equal((await call('pass_preview',key)).activated,false);
 const a=await call('pass_redeem',key);
 assert.equal(a.tier,1);
 assert.equal((await call('pass_redeem',key)).until,a.until);
 assert.equal((await call('pass_status')).history.length,1);
 await db.exec("update proversets.pass_orders set begins=current_date-152,ends=current_date+304 where activated_at is not null");
 const keep=await call('pass_order',{tier:2,op:'keep'});
 const restart=await call('pass_order',{tier:2,op:'restart'});
 assert.equal(keep.cost,200);assert.equal(restart.cost,367);assert.equal(keep.credit,133);
 const voucher=await call('pass_confirm',keep,'manager');
 assert.ok((await call('pass_confirm',restart,'manager')).error);
 const p=await call('pass_redeem',voucher);
 assert.equal(p.until,keep.until);assert.equal(p.tier,2);
 assert.ok((await call('pass_confirm',restart,'manager')).error);
 assert.ok((await call('pass_guard',{level:2})).ok);
 assert.ok((await call('pass_guard',{level:2},'bob')).error);

 await db.exec(`reset role;
 insert into proversets.links(owner,kind,title,capacity) select id,'group','Test',4 from proversets.accounts where pseudo='alice';
 insert into proversets.members(link_id,account_id) select l.id,a.id from proversets.links l,proversets.accounts a where a.pseudo='bob';
 insert into proversets.progress(account_id,event_id,kind,reference) select id,'chap','reading','43.3' from proversets.accounts where pseudo='bob';
 set role service_role`);
 const id=(await db.query('select id from proversets.links')).rows[0].id;
 const plan={id,book:43,first:1,last:3,start:'2020-01-01',end:'2090-12-31'};
 assert.ok((await call('pass_plan_save',plan,'bob')).error);
 assert.ok((await call('pass_plan',plan,'manager')).error);
 assert.ok((await call('pass_plan_save',{...plan,last:0})).error);
 const group=await call('pass_plan_save',plan);
 assert.deepEqual(Object.values(group.counts),[1]);
 assert.equal((await call('pass_plan',plan,'bob')).plan.book,43);
 assert.equal((await call('pass_guard',{operation:'group',id,level:2},'bob')).ok,true);
 assert.ok((await call('pass_plan_save',{...plan,last:4})).plan);
 const renewal=await call('pass_order',{tier:2});
 assert.equal(renewal.cost,500);assert.equal(renewal.op,'renew');
 const renewed=await call('pass_redeem',await call('pass_confirm',renewal,'manager'));
 assert.equal(renewed.until,renewal.until);
 assert.equal((await call('pass_status')).history.length,3);
 await db.exec("update proversets.pass_orders set ends=now()-interval '1 day' where activated_at is not null");
 assert.equal((await call('pass_status')).tier,0);
 console.log('Pass, crédit, prolongation, expiration, bénéficiaire et émission vérifiés.');
 await db.close();
}
