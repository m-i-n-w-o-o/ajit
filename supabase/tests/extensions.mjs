import assert from 'node:assert/strict';

// Each scenario runs before the regular beta fixtures and rolls back, including grants.
export async function verifyExtensions(db,user,admin){
  const exec=sql=>db.exec(sql);
  const value=async expr=>Object.values((await db.query('select '+expr)).rows[0])[0];
  const as=id=>exec("reset role; set local test.uid='"+id+"'; set local role authenticated");
  const reject=async(sql,reason)=>{
    await exec('savepoint attempt');
    try{await assert.rejects(exec(sql),reason)}
    finally{await exec('rollback to attempt;release attempt')}
  };
  const denied=(expr,reason)=>reject('select '+expr,reason);
  const me=()=>value('my_profile()');
  const scenario=async(label,test)=>{
    await exec('begin');
    try{
      for(const [id,name] of [[user,'도시주민'],[admin,'운영자']]){
        await as(id);
        await value(`register_player('${name}','{"skin":1,"face":1,"gender":"male","top":396,"pants":398,"shoes":400,"hair":1}')`);
      }
      await exec(`reset role;update profiles set money=290000 where id='${user}'`);
      await as(user);
      await test();
      console.log('PASS ⑦',label);
    }finally{await exec('rollback')}
  };
  await scenario('bag limits, tickets, deposits and verified grants',async()=>{
    await reject('update profiles set bag_stage=3');
    await denied('expand_bag(2147483647)',/올바르지/);
    await denied('expand_bag(1)',/잔액/);
    await exec(`reset role;insert into inventory(user_id,item_id,qty)
      select '${user}','fixture:'||i,1 from generate_series(1,27)i`);
    await reject(`insert into inventory(user_id,item_id,qty) values('${user}','extra',1)`,/빈칸/);
    await reject(`update profiles set tickets=1 where id='${user}'`,/빈칸/);
    await exec(`update inventory set qty=qty+1;update inventory set qty=qty-1;
      delete from inventory where item_id='fixture:1';update profiles set tickets=2 where id='${user}'`);
    await as(user);
    for(const [stage,money] of [260000,180000,0].entries()){
      assert.equal(await value('expand_bag('+stage+')'),stage+1);
      assert.equal((await me()).money,money);
      await denied('expand_bag('+stage+')',/잔액/);
    }
    await as(admin);
    await denied('expand_bag(0)',/잔액/);
    const grant=(sku,tx)=>`grant_verified_bag('${user}','${sku}','${tx}')`;
    await denied(grant('s','1'),/permission/);
    await exec('reset role');
    assert.equal(await value('count(*)::int from bag_products'),0);
    await exec("insert into bag_products values('s','small'),('l','large');set local role service_role");
    await value(grant('s','1'));
    await denied(grant('l','1'),/duplicate/);
    await denied(grant('s','2'),/duplicate/);
    await value(grant('l','2'));
    await as(user);
    const row=await me();
    assert.equal(30+10*row.bag_stage+20*row.bag_small+40*row.bag_large,120);
    await exec(`reset role;insert into inventory(user_id,item_id,qty) select '${user}','more:'||i,1 from generate_series(1,90)i`);
    await reject(`insert into inventory(user_id,item_id,qty) values('${user}','extra',1)`,/빈칸/);
  });
  await scenario('cash journal, balances, idempotency and safe integers',async()=>{
    const first=`cash_bank(10000,'${user}')`;
    assert.equal((await value(first)).deposit,10000);
    await denied(first,/이미 처리/);
    await denied('cash_bank(1,null)',/요청 번호/);
    await denied('cash_bank(280001,gen_random_uuid())',/현금이 부족/);
    await denied('cash_bank(-10001,gen_random_uuid())',/예금이 부족/);
    await denied('cash_bank(9007199254740992,gen_random_uuid())',/금액/);
    for(let i=1;i<=20;i++)await value('cash_bank(-'+i+',gen_random_uuid())');
    const row=await value('cash_bank(0,null)');
    assert.deepEqual([row.money,row.deposit,row.history.length,row.history[0].delta],[280210,9790,20,-20]);
    await exec('reset role');
    assert.equal(await value('count(*)::int from cash_journal'),21);
  });
  await scenario('tool prices and purchase restrictions',async()=>{
    await exec('reset role');
    const rows=(await db.query("select item,price::int,slot,weight,flags from catalog_prices where length(item)=5 and item between 'i:402' and 'i:422' order by item")).rows;
    assert.equal(rows.length,21);
    rows.forEach((r,i)=>assert.deepEqual(r,{item:'i:'+(402+i),price:[8000,48000,180000][i%3],slot:2,weight:0,flags:{shop:true}}));
    await as(user);
    await denied("player_action('buy','i:375')",/상점/);
    assert.equal((await value("player_action('buy','i:402')")).money,282000);
    await denied("player_action('buy','i:402')",/보유/);
    const equip=id=>"equip_player(array[-1,-1,"+id+",-1,-1,-1,-1,-1,-1,-1,-1,-1],array_fill(true,array[12]))";
    await denied(equip(403),/장비/);
    await value(equip(402));
    assert.equal((await me()).equipped.selected[2],402);
  });
  for(const [tier,fee] of [50000,100000,200000].entries()){
    await scenario('charter fee '+fee,async()=>{
      const charter=(name='주민팸',plot=1)=>`create_charter('${name}',${plot},${tier},false)`;
      await denied(charter('피 클'),/사용할 수 없는/);
      await denied(charter('A!'),/이름/);
      await denied(charter('강변',51),/부지/);
      await denied("create_charter('강변',1,3,true)",/등급/);
      await denied("create_charter('강변',1,0,null)",/방식/);
      const f=await value(charter(' Park '));
      assert.deepEqual([f.name,f.fee,f.leader,f.build,f.join_mode],['Park',fee,true,true,'auto']);
      assert.equal((await me()).money,290000-fee);
      assert.equal(await value("building_data->'signTier' from plots where plot_no=1"),tier);
      assert.equal(await value('winning_bid::int from plots where plot_no=1'),10000);
      await denied(charter('다른팸',2),/속해/);
      await as(admin);
      await denied(charter('PARK',3),/사용 중/);
      await denied(charter('빈자리'),/주인/);
      await exec(`reset role;insert into plots(plot_no) values(22) on conflict do nothing;
        insert into auction_bids(plot_no,family_id,preference,bid_amount) values(22,'${f.id}',1,10000)`);
      await as(admin);
      await denied(charter('빈자리',22),/경매/);
      assert.equal((await value(`family_action('join','${f.id}')`)).id,f.id);
      await value(`family_action('leave','${f.id}')`);
      await denied(charter('빈자리',23),/12시간/);
    });
  }
  await scenario('manual join, leader-only decisions and free admin charter',async()=>{
    await as(admin);
    assert.equal((await me()).license_at,null);
    const f=await value("create_charter('언덕마을',2,2,true)");
    assert.deepEqual([f.join_mode,f.fee,(await me()).money],['manual',0,0]);
    const action=(op,id=user)=>`family_action('${op}','${id}')`;
    for(const op of ['reject','approve']){
      await as(user);
      const result=await value(action('join',f.id));
      assert.deepEqual([result.id,result.requested,result.pending],[null,true,[]]);
      await value(action('join',f.id));
      await denied(action(op),/팸장만/);
      await as(admin);
      assert.deepEqual((await value('family_status()')).pending,[{id:user,nickname:'도시주민'}]);
      assert.deepEqual((await value(action(op))).pending,[]);
      await denied(action(op),/가입 신청/);
      await as(user);
      assert.equal((await value('family_status()')).id,op==='approve'?f.id:null);
    }
  });
  await scenario('race time boundaries, contacts, first licence and free entry',async()=>{
    await denied('admin_race(null,null)',/운영자만/);
    const start=async(bike='null')=>(await value("race_action('start',"+bike+")")).token;
    const time=async ms=>{
      await exec("reset role;update sessions_race set checkpoint=4,started=now()-interval '"+ms+" milliseconds'");
      await as(user);
    };
    let token=await start();
    const finish=hits=>`race_action('finish',run_id=>'${token}'${hits===undefined?'':',hits=>'+hits})`;
    await time(75000);await denied(finish(0),/초과/);
    await time(74900);
    for(const n of [-1,100])await denied(finish(n),/접촉 횟수/);
    await denied(finish(3),/탈락/);
    const first=await value(finish(2));
    assert.ok(first.license_at&&first.has_motorcycle_license);
    token=await start();await time(55000);
    await exec("reset role;update profiles set license_acquired_at=now()-interval '2 days' where has_motorcycle_license");
    await as(user);
    const saved=(await me()).license_at;
    assert.equal((await value(finish())).license_at,saved);
    await exec(`reset role;select adjust_item('${user}','i:54',1)`);await as(user);
    token=await start("'i:54'");await time(60000);await denied(finish(0),/초과/);
    await time(59900);await value(finish(0));
    await as(admin);
    assert.ok((await value('admin_race(null,null)')).token);
    assert.equal((await me()).money,0);
  });
}
