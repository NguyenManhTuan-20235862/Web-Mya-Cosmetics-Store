import {chromium} from '@playwright/test';
import {expect,it} from 'vitest';
import {verifyDecodableImage} from '../../apps/server/src/platform/image-decode.js';
import {validateImage} from '../../apps/server/src/platform/image-validation.js';
import {testPng} from '../product-image-fixture.js';

it('accepts decoded JPEG and WebP, bounds concurrent decoding and rejects malformed PNG',async()=>{
  const browser=await chromium.launch({headless:true,timeout:8000});
  let images:string[];
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'});
    images=await page.evaluate(()=>{
      const canvas=document.createElement('canvas');
      canvas.width=4;canvas.height=4;
      const context=canvas.getContext('2d')!;context.fillStyle='#20778a';context.fillRect(0,0,4,4);
      return ['image/jpeg','image/webp'].map(type=>canvas.toDataURL(type));
    });
  }finally{await browser.close();}
  const jpeg=Buffer.from(images[0]!.split(',')[1]!,'base64');
  const webp=Buffer.from(images[1]!.split(',')[1]!,'base64');
  expect(validateImage(jpeg)).toBe('image/jpeg');
  expect(validateImage(webp)).toBe('image/webp');
  const decoded=[verifyDecodableImage(jpeg,'image/jpeg'),verifyDecodableImage(webp,'image/webp')];
  await expect(verifyDecodableImage(testPng(),'image/png')).rejects.toMatchObject({status:503});
  await expect(Promise.all(decoded)).resolves.toEqual([undefined,undefined]);
  await expect(verifyDecodableImage(testPng(0,true),'image/png')).rejects.toMatchObject({status:422});
  await expect(verifyDecodableImage(testPng(),'image/png')).resolves.toBeUndefined();
},30000);
