import { chromium } from 'playwright';
import { Problem } from './problem.js';

type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';
let activeValidations = 0;
const unavailable = () => new Problem(503, 'IMAGE_VALIDATION_UNAVAILABLE', 'Chưa thể kiểm tra ảnh. Vui lòng thử lại.');

// Only call after the shared structural size/type checks. Browser runs offline and
// is closed before a file can reach the database or object storage.
export async function verifyDecodableImage(data: Buffer, type: ImageType) {
  if (activeValidations >= 2) throw unavailable();
  activeValidations++;
  try {
    const browser = await chromium.launch({ headless: true, timeout: 8_000 });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const decoded = await Promise.race([
        (async () => {
          const context = await browser.newContext({ offline: true, serviceWorkers: 'block' });
          const page = await context.newPage();
          // Image.decode() can succeed for a corrupt PNG that Chromium paints as blank.
          // createImageBitmap rejects that fixture and yields actual decoded dimensions.
          return page.evaluate(async ({ encoded, mime }) => {
            try {
              const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
              const bitmap = await createImageBitmap(new Blob([bytes], { type: mime }));
              try {
                const w = bitmap.width, h = bitmap.height;
                return w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 32_000_000;
              } finally { bitmap.close(); }
            } catch { return false; }
          }, { encoded: data.toString('base64'), mime: type });
        })(),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(unavailable()), 4_000); }),
      ]);
      if (!decoded) throw new Problem(422, 'IMAGE_TYPE', 'Không giải mã được ảnh.');
    } finally {
      if (timer) clearTimeout(timer);
      await browser.close();
    }
  } catch (error) {
    if (error instanceof Problem) throw error;
    throw unavailable();
  } finally { activeValidations--; }
}
