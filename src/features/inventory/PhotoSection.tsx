'use client'

import {
  PhotoManager,
  type ManagedPhoto,
  type PhotoSlotOption,
} from '@/features/media-manager/PhotoManager'
import { arrangePhotos, removePhoto } from './actions'

/** Connects the generic photo manager to inventory actions. */
export function PhotoSection({
  assetId,
  revisionId,
  photos,
  slots,
}: {
  assetId: string
  revisionId: string
  photos: readonly ManagedPhoto[]
  slots: readonly PhotoSlotOption[]
}) {
  return (
    <PhotoManager
      photos={photos}
      slots={slots}
      uploadUrl={`/admin/inventario/${assetId}/fotos?version=${revisionId}`}
      onArrange={(next) => arrangePhotos(assetId, revisionId, next)}
      onRemove={(id) => removePhoto(assetId, revisionId, id)}
    />
  )
}
