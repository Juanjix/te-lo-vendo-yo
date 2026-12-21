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
    throw new Error('No pudimos abrir la foto. Usá JPG, PNG o WebP.')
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

/** XMLHttpRequest because fetch() still cannot report upload progress. */
export function uploadPhoto(url: string, body: Blob, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', url)
    request.setRequestHeader('Content-Type', 'application/octet-stream')
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onerror = () => reject(new Error('Se cortó la conexión.'))
    request.onload = () => {
      if (request.status === 201) return resolve()
      let message = 'No pudimos subir la foto.'
      try {
        message = (JSON.parse(request.responseText) as { message?: string }).message ?? message
      } catch {}
      reject(new Error(message))
    }
    request.send(body)
  })
}
