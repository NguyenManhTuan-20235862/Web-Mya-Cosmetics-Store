import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {mkdtemp,mkdir,readFile,readdir,realpath,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {randomBytes} from 'node:crypto';
import {Readable} from 'node:stream';
import {encryptPart,verifyPart,manifestFrom,retention} from '../../scripts/store-backup.mjs';
let root,id,key;
beforeEach(async()=>{
  root=await mkdtemp(join(await realpath(tmpdir()),'mya164backup-unit-'));
  id='mya-backup-20261224T120000Z-'+randomBytes(8).toString('hex');key=randomBytes(32);
});
afterEach(async()=>{
  const real=await realpath(root);expect(real).toBe(root);expect(dirname(real)).toBe(await realpath(tmpdir()));
  expect(basename(real)).toMatch(/^mya164backup-unit-/u);await rm(real,{recursive:true});key.fill(0);
});
describe('encrypted backup archive',()=>{
  it('authenticates plaintext, part names, backup ID and key, including a zero-byte object',async()=>{
    const data=randomBytes(128),proof=await encryptPart(root,id,'store.enc',key,Readable.from([data]));
    await verifyPart(root,id,'store.enc',key,proof);
    const empty=await encryptPart(root,id,'object-000000000.enc',key,Readable.from([]));
    expect(empty.size).toBe(0);await verifyPart(root,id,'object-000000000.enc',key,empty);
    const ciphertext=await readFile(join(root,'store.enc'));expect(ciphertext.includes(data)).toBe(false);
    await expect(verifyPart(root,id,'store.enc',randomBytes(32),proof)).rejects.toThrow();
    await expect(verifyPart(root,id+'-modified','store.enc',key,proof)).rejects.toThrow();
    await writeFile(join(root,'identity.enc'),ciphertext);
    await expect(verifyPart(root,id,'identity.enc',key,proof)).rejects.toThrow();
    ciphertext[12]^=0xff;await writeFile(join(root,'store.enc'),ciphertext);
    await expect(verifyPart(root,id,'store.enc',key,proof)).rejects.toThrow();
    await expect(encryptPart(root,id,'../escape.enc',key,Readable.from([]))).rejects.toThrow();
  });
  it('retention only removes expired archives authenticated by this key with exact known regular files',async()=>{
    const mk=async(suffix,createdAt,keyForArchive=key)=>{
      const archive='mya-backup-20261224T120000Z-'+suffix.repeat(16),dir=join(root,archive);await mkdir(dir);
      const parts={store:await encryptPart(dir,archive,'store.enc',keyForArchive,Readable.from(['db-fixture'])),
        identity:await encryptPart(dir,archive,'identity.enc',keyForArchive,Readable.from(['id-fixture']))};
      const manifest={version:1,id:archive,createdAt,parts,objects:[]};
      await encryptPart(dir,archive,'manifest.enc',keyForArchive,Readable.from([Buffer.from(JSON.stringify(manifest))]));
      expect(await manifestFrom(dir,archive,keyForArchive)).toEqual(manifest);return archive;
    };
    const old=new Date(Date.now()-4*86400000).toISOString(),now=new Date().toISOString();
    const expired=await mk('a',old),recent=await mk('b',now),otherKey=await mk('c',old,randomBytes(32)),extra=await mk('d',old),current=await mk('e',old);
    await writeFile(join(root,extra,'unrelated.txt'),'keep');
    await mkdir(join(root,'mya-backup-20261224T120000Z-ffffffffffffffff.partial'));await writeFile(join(root,'unrelated.txt'),'keep');
    await retention(root,key,3,current);
    const names=await readdir(root);expect(names).not.toContain(expired);
    expect(names).toEqual(expect.arrayContaining([recent,otherKey,extra,current,'mya-backup-20261224T120000Z-ffffffffffffffff.partial','unrelated.txt']));
  });
});
