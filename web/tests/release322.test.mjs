import {test,assert,src,methods} from './checks326.mjs';
import {bookRows} from '../src/collectionBook.ts';
import {records} from '../src/classification.ts';
test("322 all eligible items once, independent filters",()=>{
  assert.deepEqual(bookRows.map(v=>v.key),Array.from(records.keys()).filter(k=>!["d:10","d:11"].includes(k)));
  assert.match(src("collectionBook.ts"),/분류","등급","획득처.*new Option\("전체",""\)/s);
});
