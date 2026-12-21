/**
 * Shrinks a photo in the browser before uploading: phone photos (5–15 MB) become ~1 MB, which
 * matters on mobile data and fits the server's request limit. Convenience only: the server decodes
 * and validates everything again.
 */
const MAX_SIDE = 2400
export const ACCEPTED_IMAGES = 'image/jpeg,image/png,image/webp'
const ALREADY_LIGHT = 1.5 * 1024 * 1024

export async function prepareImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // iPhone offers JPEG because of `accept`; a HEIC file sent some other way only opens in Safari.
    const heic = /hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
    throw new Error(
      heic
        ? 'Tu navegador no puede abrir fotos HEIC. Sacala desde acá con «Tomar foto», o guardala como JPG.'
        : 'No pudimos abrir la foto. Usá JPG, PNG o WebP.',
    )
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && file.size <= ALREADY_LIGHT) {
    bitmap.close()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.88),
  )
  if (!blob) throw new Error('No pudimos preparar la foto. Probá con otra.')
  return blob
}

/** The server answered: retrying the same file gives the same answer. */
export class UploadRejected extends Error {}

const UPLOAD_TIMEOUT_MS = 90_000

/** XMLHttpRequest because fetch() still cannot report upload progress. */
export function uploadPhoto<T = unknown>(
  url: string,
  body: Blob,
  onProgress: (percent: number) => void,
) {
  return new Promise<T>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', url)
    request.timeout = UPLOAD_TIMEOUT_MS
    request.setRequestHeader('Content-Type', 'application/octet-stream')
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onerror = () => reject(new Error('Se cortó la conexión.'))
    request.ontimeout = () => reject(new Error('La conexión está muy lenta.'))
    request.onload = () => {
      let answer: { message?: string } = {}
      try {
        answer = JSON.parse(request.responseText) as { message?: string }
      } catch {}
      if (request.status === 201) return resolve(answer as T)
      const message = answer.message ?? 'No pudimos subir la foto.'
      reject(request.status >= 500 ? new Error(message) : new UploadRejected(message))
    }
    request.send(body)
  })
}
