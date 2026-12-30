// Run with node --test tests/estate.test.mjs (Node 24).
import assert from "node:assert/strict";
import test from "node:test";
import {ledger, submit, settle} from "../src/estate.ts";
import {center, footprint, FIRST_FLOOR, legacyCells, snapCell, MAX_LAYERS} from "../src/grid.ts";

const now=Date.parse("2026-03-30T12:00:00Z");
function bid(book, owner, ...prices){
  submit(book,owner,prices.map((price,i)=>({price:price*1000,plot:"p"+i})),5000000);
}

test("KST boundary, displacement through three priorities, full refund and no double charge",()=>{
  const book=ledger(now);
  assert.equal(book.deadline,Date.parse("2026-03-31T15:00:00Z"));
  bid(book,"b",90,220,300);
  bid(book,"a",100,1200,700);
  bid(book,"c",80,200,350);
  bid(book,"d",70,100,300);
  assert(!settle(book,book.deadline-1));
  const cutoff=book.deadline;
  assert(settle(book,cutoff));
  assert(!settle(book,cutoff));
  assert.deepEqual(book.net,{a:-100000,b:-220000,c:-350000,d:0});
  assert.equal(book.realEstateTreasury.balance,670*700);
  assert.equal(book.realEstateTreasury.history.length,3);
});

test("strictly higher challenge, defence, then loss and relocation",()=>{
  const book=ledger(now);
  bid(book,"a",100);settle(book,now,true);
  bid(book,"d",100);settle(book,now,true);
  assert.equal(book.leases.p0.owner,"a");
  bid(book,"d",110);bid(book,"a",120);settle(book,now,true);
  assert.equal(book.leases.p0.owner,"a");
  assert(!book.changes.a.lost);
  bid(book,"d",150);bid(book,"a",130,80);settle(book,now,true);
  assert.equal(book.leases.p0.owner,"d");
  assert.equal(book.leases.p1.owner,"a");
  assert(book.changes.a.lost);
  assert.equal(book.realEstateTreasury.balance,450*700);
});

test("invalid and duplicate bids never reserve funds",()=>{
  const book=ledger(now);
  for(const prices of [[0],[NaN],[1,2,3,4],[2000,4000]])assert.throws(()=>bid(book,"a",...prices));
  assert.deepEqual(book.net,{});
  bid(book,"a",50);
  assert.throws(()=>bid(book,"a",100));
  assert.equal(book.net.a,-50000);
});

test("three courses of floors share the same collision, placement and snap cells",()=>{
  const ids=legacyCells(FIRST_FLOOR+2*118*32),used=new Set();
  assert.equal(ids.length,11226);
  assert.equal(MAX_LAYERS,160);
  for(const id of ids){
    const {x,z,y,w,d}=footprint(id);
    assert(center(id).y>0);
    for(let i=x;i<x+w;i++)for(let j=z;j<z+d;j++){
      const key=[i,j,y].join();
      assert(!used.has(key));used.add(key);
      assert.equal(snapCell(i,y,j),id);
    }
  }
  assert.equal(used.size,89808);
});
