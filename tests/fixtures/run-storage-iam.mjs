// Real RustFS IAM exercise. Only disposable generated credentials/containers are used.
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const image='rustfs/rustfs:1.0.6', suffix=randomUUID().slice(0,8), name='mya164-iam-'+suffix, network=name+'-net';
const env={...process.env,STORE_ADMIN_KEY:'admin-'+suffix,STORE_ADMIN_SECRET:randomUUID(),
  STORE_APP_KEY:'app-'+suffix,STORE_APP_SECRET:randomUUID(),STORE_BUCKET:'trial-private'};
env.RUSTFS_ACCESS_KEY=env.STORE_ADMIN_KEY;env.RUSTFS_SECRET_KEY=env.STORE_ADMIN_SECRET;
const label='mya.fixture=stage164security';
const docker=(args)=>spawnSync('docker',args,{encoding:'utf8',windowsHide:true,env,timeout:120_000});
const must=(args,description)=>{const r=docker(args);if(r.status!==0)throw Error(description+' failed');return r;};
const fixtureEnv=['STORE_ADMIN_KEY','STORE_ADMIN_SECRET','STORE_APP_KEY','STORE_APP_SECRET','STORE_BUCKET'].flatMap(k=>['-e',k]);
const provisionArgs=['run','--rm','--pull','never','--network',network,...fixtureEnv,'--mount',
  'type=bind,source='+resolve('infra/storage/provision-private.sh')+',target=/setup/provision-private.sh,readonly',
  '--entrypoint','/bin/sh',image,'/setup/provision-private.sh'];
let madeNet=false,madeStore=false;
try{
  must(['network','create','--label',label,network],'Network');madeNet=true;
  must(['run','--pull','never','-d','--name',name,'--label',label,'--network',network,'--network-alias','storage',
    '-e','RUSTFS_ACCESS_KEY','-e','RUSTFS_SECRET_KEY','-e','RUSTFS_CONSOLE_ENABLE=false',image],'Storage');madeStore=true;
  const ready=must(provisionArgs,'Scoped provisioning');
  assert(ready.stdout.includes('scoped object principal ready'));
  const repeated=docker(provisionArgs);
  assert.notEqual(repeated.status,0);assert(repeated.stdout.includes('Refusing to overwrite existing')||repeated.stderr.includes('Refusing to overwrite existing'));
  const script=`
    set -eu
    HOME="$(mktemp -d)"
    export HOME
    trap 'rm -rf "$HOME"' EXIT
    ok() { if ! "$@" >/dev/null 2>&1; then echo 'Unexpected IAM probe failure' >&2; exit 1; fi; }
    denied() {
      if result=$("$@" 2>&1); then echo 'Unexpectedly allowed' >&2; exit 1; fi
      if ! printf '%s' "$result" | grep -Eiq 'access.denied|403|forbidden|not.authorized'; then
        echo 'Probe failed for a reason other than access denial' >&2; exit 1
      fi
    }
    ok rc alias set owner http://storage:9000 "$STORE_ADMIN_KEY" "$STORE_ADMIN_SECRET"
    ok rc alias set app http://storage:9000 "$STORE_APP_KEY" "$STORE_APP_SECRET"
    ok rc alias set guest http://storage:9000 --anonymous
    ok rc bucket create owner/other-private
    printf 'synthetic payload' > "$HOME/value"
    ok rc object copy "$HOME/value" owner/other-private/sibling
    ok rc object copy "$HOME/value" "app/$STORE_BUCKET/probe"
    ok rc object copy "app/$STORE_BUCKET/probe" "$HOME/read"
    ok cmp "$HOME/value" "$HOME/read"
    denied rc bucket list app/
    denied rc bucket list "app/$STORE_BUCKET"
    denied rc bucket create app/forbidden-bucket
    denied rc object copy app/other-private/sibling "$HOME/forbidden-read"
    denied rc object copy "$HOME/value" app/other-private/forbidden-write
    denied rc object remove app/other-private/sibling
    denied rc object copy "guest/$STORE_BUCKET/probe" "$HOME/anonymous-read"
    denied rc bucket list "guest/$STORE_BUCKET"
    ok rc object copy owner/other-private/sibling "$HOME/sibling"
    ok cmp "$HOME/value" "$HOME/sibling"
    ok rc object remove "app/$STORE_BUCKET/probe"
    echo 'Object IAM and anonymous access checks: PASS'
  `;
  const result=must(['run','--rm','--pull','never','--network',network,...fixtureEnv,'--entrypoint','/bin/sh',image,'-c',script],'IAM assertions');
  assert(result.stdout.includes('Object IAM and anonymous access checks: PASS'));
  console.log('Real RustFS 1.0.6: scoped PUT/GET/DELETE, bucket/list/sibling and anonymous denials, and bootstrap overwrite refusal passed.');
}finally{
  if(madeStore)must(['rm','-f','-v',name],'Fixture cleanup');
  if(madeNet)must(['network','rm',network],'Network cleanup');
}
