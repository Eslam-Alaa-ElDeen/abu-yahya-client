import { getDict } from '../i18n/i18n'

export const MAX_FILE = 5 * 1024 * 1024
const OK = ['image/jpeg', 'image/png', 'image/gif']

/** بيجهّز الصورة للباك: بيقبل JPG/PNG/GIF لحد 5 ميجا، فبنصغّر الكبير ونحوّل WebP وغيره لـ JPG */
export async function prepareImage(file: File): Promise<File> {
  const msg = getDict().images
  if (!file.type.startsWith('image/')) throw new Error(msg.notImage)
  if (file.type === 'image/gif') {
    if (file.size > MAX_FILE) throw new Error(msg.gifTooLarge)
    return file
  }
  if (OK.includes(file.type) && file.size < 900_000) return file
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error(msg.cannotRead) })
  const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close()
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86))
  if (!blob || blob.size > MAX_FILE) throw new Error(msg.cannotResize)
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' })
}
