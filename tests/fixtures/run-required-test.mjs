import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

// Vitest exits 0 when a name filter matches nothing or an opt-in test skips itself.
// Security and lock proofs must actually run: exactly one passed test per call.
const [file,name]=process.argv.slice(2);
if(!file)throw Error('Usage: run-required-test.mjs <file> [test name]');
const folder=mkdtempSync(join(tmpdir(),'mya-required-')),report=join(folder,'report.json');
try{
  const run=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run',file,'--maxWorkers=1','--reporter=default','--reporter=json','--outputFile.json='+report,...(name?['-t',name]:[])],{stdio:'inherit'});
  if(run.status!==0)process.exitCode=run.status??1;
  else{
    const {numPassedTests}=JSON.parse(readFileSync(report,'utf8'));
    if(numPassedTests!==1){console.error('Expected exactly 1 passed test, got '+numPassedTests+': '+(name??file));process.exitCode=1;}
  }
}finally{rmSync(folder,{recursive:true,force:true});}
