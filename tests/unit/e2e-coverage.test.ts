import {expect,it} from 'vitest';
import {verifyCoverage} from '../fixtures/verify-e2e-coverage.mjs';
const file='sample.spec.ts';
function report(titles:string[],status='expected',skipped=0){
  return {stats:{expected:titles.length,unexpected:0,flaky:0,skipped},
    suites:[{title:file,file,specs:titles.map(title=>({file,title,tests:[{status,expectedStatus:'passed',results:[{status:'passed'}]}]}))}]};
}
it('accepts a discovered test only when a CI group passed it',()=>{
  expect(verifyCoverage(report(['a','b']),{one:report(['a']),two:report(['b'])})).toBe(2);
  expect(()=>verifyCoverage(report(['a','b']),{one:report(['a'])})).toThrow('missing');
});
it('rejects skipped and flaky even when another report passes the test',()=>{
  expect(()=>verifyCoverage(report(['a']),{one:report(['a']),two:report(['a'],'skipped',1)})).toThrow('skipped');
  expect(()=>verifyCoverage(report(['a']),{one:report(['a'],'flaky')})).toThrow('not passed');
});
