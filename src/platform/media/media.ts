export const MAX_MEDIA = 10 * 1024 * 1024;
export async function sha256(bytes: Uint8Array) {
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('');
}
export function imageMime(bytes: Uint8Array) {
  const is = (a: number[], offset = 0) => a.every((v, i) => bytes[i + offset] === v);
  if (is([137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (is([255, 216, 255])) return 'image/jpeg';
  if (is([71, 73, 70, 56]) && (bytes[4] === 55 || bytes[4] === 57) && bytes[5] === 97)
    return 'image/gif';
  if (is([82, 73, 70, 70]) && is([87, 69, 66, 80], 8)) return 'image/webp';
  throw new Error('Only PNG, JPEG, GIF and WebP images are allowed.');
}
export async function prepareImage(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > MAX_MEDIA) throw new Error('Image exceeds the 10 MB limit.');
  const type = imageMime(bytes);
  return { hash: await sha256(bytes), blob: new Blob([new Uint8Array(bytes)], { type }) };
}
