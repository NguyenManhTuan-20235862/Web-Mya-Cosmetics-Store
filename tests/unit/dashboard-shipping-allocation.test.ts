import {expect,it} from 'vitest';
import {recognizedGoods} from '../../apps/server/src/modules/cashbook/shipping-allocation.js';
it('separates customer shipping from actual gross paid, preserving full receipt',()=>{
 expect(recognizedGoods(60000n,100000n,20000n,'proportional')).toBe(50000n);
 expect(recognizedGoods(60000n,100000n,20000n,'shipping-first')).toBe(40000n);
 expect(recognizedGoods(120000n,100000n,20000n,'proportional')).toBe(100000n);
 expect(recognizedGoods(0n,100000n,20000n,'proportional')).toBe(0n);
 expect(recognizedGoods(100n,0n,100n,'proportional')).toBe(0n);
 const goods=100001n,shipping=20000n;let prior=0n,cash=0n;const portions=[33333n,44444n,42224n].map(part=>{cash+=part;const next=recognizedGoods(cash,goods,shipping,'proportional');const delta=next-prior;prior=next;return delta;});
 expect(portions.reduce((a,b)=>a+b,0n)).toBe(goods);
 expect(recognizedGoods(120000n,100000n,20000n,'proportional')-recognizedGoods(60000n,100000n,20000n,'proportional')).toBe(50000n);
});
