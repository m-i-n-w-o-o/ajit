// Runs in web, Android and iOS builds without credentials, git history or a database.
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=new URL('../',import.meta.url);
const read=f=>readFileSync(new URL(f,root),'utf8').replaceAll('\r\n','\n');
const expected=JSON.parse(read('migration-lock.json'));
const files=['migrations','upgrades'].flatMap(dir=>readdirSync(new URL(dir+'/',root))
  .filter(file=>file.endsWith('.sql')).sort().map(file=>dir+'/'+file));
assert.deepEqual(files,Object.keys(expected),'Append new migrations to the reviewed manifest');
for(const file of files)assert.equal(createHash('sha256').update(read(file)).digest('hex'),expected[file],
  'Published SQL changed: '+file+'. Add an incremental migration instead.');
const contract=read(files.filter(f=>f.startsWith('migrations/')).at(-1));
const client=read('../web/src/compatibility.ts');
for(const [key,id] of [['protocol','protocol'],['contract_version','schemaVersion']]){
  const version=client.match(new RegExp(id+'=(\\d+)'))?.[1];
  assert.ok(version&&contract.includes("'"+key+"',"+version+","),key+' mismatch');
}
console.log('Migration hashes and app contract match');
