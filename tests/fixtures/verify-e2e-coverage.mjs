import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const read=name=>JSON.parse(readFileSync('test-results/'+name+'.json','utf8'));
const identities=(report)=> {
  const result=[];
  function walk(suites,ancestors=[]){
    for(const suite of suites??[]){
      const parent=[...ancestors,suite.title];
      for(const spec of suite.specs??[]){
        const key=JSON.stringify([spec.file.replaceAll('\\','/'),...parent.slice(1),spec.title]);
        result.push({key,tests:spec.tests??[]});
      }
      walk(suite.suites,parent);
    }
  }
  walk(report.suites);return result;
};
export function verifyCoverage(discovery,reports){
  const expected=new Set(identities(discovery).map(x=>x.key));
  if(!expected.size)throw Error('No discovered E2E tests');
  const observed=new Set();
  for(const [name,report] of Object.entries(reports)){
    if(report.stats.skipped||report.stats.unexpected||report.stats.flaky||!report.stats.expected)
      throw Error(name+' contains skipped, failed, flaky, or zero tests');
    for(const {key,tests} of identities(report)){
      if(!tests.length||tests.some(t=>t.status!=='expected'||t.expectedStatus!=='passed'||!t.results?.some(r=>r.status==='passed')))
        throw Error('Test not passed: '+key);
      observed.add(key);
    }
  }
  const missing=[...expected].filter(key=>!observed.has(key));
  if(missing.length)throw Error('E2E tests missing from all fixture reports:\n'+missing.join('\n'));
  return expected.size;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const names=['standard','goods','booking','pricing','permissions','system-flow','counter','delivery','returns','employee'];
  const reports=Object.fromEntries(names.map(name=>[name,read(name+(name==='system-flow'?'-report':'-browser-report'))]));
  console.log('All '+verifyCoverage(read('e2e-discovery'),reports)+' discovered E2E tests passed in CI fixture groups, zero missing/skipped/flaky.');
}
