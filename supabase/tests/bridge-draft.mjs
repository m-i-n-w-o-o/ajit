// Disposable local SQL fixture only. Roll back the draft DDL and every row.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
export async function checkBridgeDraft(db,user){
  const q=(s)=>db.query(s)
  const blocked=async (s)=>{
    await db.exec("savepoint negative_case")
    await assert.rejects(q(s))
    await db.exec("rollback to negative_case")
  }
  await db.exec("begin;reset role")
  try{
    await db.exec(readFileSync(new URL('../drafts/plot-merges.sql',import.meta.url),'utf8'))
    const f=(await q("insert into families(name,owner_id) values ('다리검증','"+user+"') returning id")).rows[0].id
    await db.exec(`insert into plots(plot_no,family_id,building_data)
      select n,'${f}','{"floors":1}' from unnest(array[7,15,23]) n
      on conflict(plot_no) do update set family_id=excluded.family_id,building_data=excluded.building_data`)
    const add=(n,id)=>`insert into plot_merges values('${f}',7,${n},'{"${id}":0}')`
    const edge=1658880+32*792
    await blocked(add(23,edge))
    await blocked(add(15,edge-792))
    await blocked(add(15,edge+1))
    await blocked(`update plots set building_data='{"cells":[${edge}]}' where plot_no=7`)
    await db.exec("set role authenticated")
    await blocked(add(15,edge))
    await db.exec("reset role")
    await q(add(15,edge))
    await blocked(add(15,edge))
    await db.exec("update plots set family_id=null where plot_no=15")
    assert.equal((await q("select count(*)::int n from plot_merges")).rows[0].n,0)
    await blocked(add(15,edge))
    console.log('PASS draft: permissions, horizontal pair, reserved road, support, duplicate, JSON bypass and lease loss')
  }finally{await db.exec("rollback")}
}
