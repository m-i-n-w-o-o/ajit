import test from 'node:test'
import assert from 'node:assert/strict'
import {gmError} from '../src/gmErrors.ts'
import {courseVehicle,BIKES} from '../src/bikes.ts'
import {permissions,featureFor,features} from '../src/compatibility.ts'
import {jetpack} from '../src/jetpack.ts'
test('exam prefers owned bikes; online stunt needs a bike',()=>{
 for(const owned of [0,1,2,3,4]){
   const bike=courseVehicle(false,owned)
   assert.equal(bike.loan,!owned);assert.equal(bike.style,owned||1)
   assert.equal(BIKES[bike.style-1].id,BIKES[(owned||1)-1].id)
 }
 assert.equal(courseVehicle(true,0).sku,null)
 assert.equal(courseVehicle(true,4).sku,'i:395')
})
test('220 deployments keep existing features but cannot initiate 236 transactions',()=>{
 const allowed=permissions({protocol:1,schema_version:220,contract_version:220,features:Object.fromEntries(features.map(k=>[k,true]))},true)
 assert(allowed.has('player')&&allowed.has('register'))
 assert(!allowed.has('adminShop')&&!allowed.has(featureFor('commerce_action')))
})
test('distinct GM errors and no raw upstream diagnostics',()=>{
 for(const [code,word] of [[401,'권한'],[403,'권한'],[404,'배포'],[422,'명령'],[undefined,'네트워크']]){
   const message=gmError(code,'sensitive')
   assert(message.includes(word)&&!message.includes('sensitive'))
 }
})
test('two animated rocket jets enabled only in flight',()=>{
 const suit=jetpack()
 const jets=suit.root.children[0].children.filter(c=>c.children.length===7&&c.children[0]?.geometry?.type==='ConeGeometry')
 assert.equal(jets.length,2)
 suit.step(0,0,'idle',false,0);assert(jets.every(j=>!j.visible))
 suit.step(.1,.1,'fly',false,0);const lengths=jets.map(j=>j.scale.y)
 suit.step(.2,.1,'fly',false,0);assert(jets.every((j,i)=>j.visible&&j.scale.y!==lengths[i]))
})
