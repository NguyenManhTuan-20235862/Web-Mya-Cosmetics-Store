import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {expect,it} from 'vitest';
import ts from 'typescript';

const spec=JSON.parse(readFileSync(new URL('../../docs/openapi.yaml',import.meta.url),'utf8')) as {paths:Record<string,Record<string,unknown>>};
it('keeps every literal generated client call in the published HTTP contract',()=>{
  const root=new URL('../../apps/web/src/',import.meta.url);
  const files:string[]=[];
  function walk(path:string){for(const entry of readdirSync(path,{withFileTypes:true})){
    const next=join(path,entry.name);
    if(entry.isDirectory())walk(next);else if(/\.tsx?$/u.test(entry.name))files.push(next);
  }}
  walk(decodeURIComponent(root.pathname.replace(/^\/(?=[A-Za-z]:\/)/u,'')));
  const seen=new Set<string>(),unknown:string[]=[];
  for(const file of files){
    const ast=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
    const visit=(node:ts.Node)=>{
      if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&node.expression.expression.getText(ast)==='api'){
        const verb=node.expression.name.text.toLowerCase(),path=node.arguments[0];
        if(['get','post','put','patch','delete'].includes(verb)&&path&&ts.isStringLiteral(path)){
          seen.add(verb+' '+path.text);
          if(!spec.paths[path.text]?.[verb])unknown.push(file+': '+verb+' '+path.text);
        }
      }
      ts.forEachChild(node,visit);
    };
    visit(ast);
  }
  expect(seen.size).toBeGreaterThan(100);
  expect(unknown).toEqual([]);
});
