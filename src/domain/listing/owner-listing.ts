/** What the guided form receives: plain data, loaded with the owner's session. */
import type { AssetKindCode, RevisionStatusCode } from '../inventory/labels'
import type { QualityFlag } from '../media/quality'
import type { OwnerValues } from './owner-draft'

export interface OwnerPhoto {
  readonly id: string
  readonly slotId: string
  readonly width: number
  readonly height: number
  readonly flags: readonly QualityFlag[]
}
export interface OwnerSlot {
  readonly id: string
  readonly title: string
  readonly required: boolean
  readonly isPrivate: boolean
  readonly max: number
}
export interface Correction {
  readonly id: string
  readonly kind: 'field' | 'photo' | 'general'
  readonly target: string | null
  readonly message: string
  readonly resolved: boolean
}

export interface EditableListing {
  readonly asset: {
    readonly id: string
    readonly reference: string
    readonly kind: AssetKindCode
    readonly category: string
  }
  readonly revision: {
    readonly id: string
    readonly status: RevisionStatusCode
    /** updated_at: optimistic concurrency. */
    readonly version: string
  }
  readonly values: OwnerValues
  readonly photos: readonly OwnerPhoto[]
  readonly slots: readonly OwnerSlot[]
  readonly corrections: readonly Correction[]
  readonly categories: readonly { readonly code: string; readonly label: string }[]
  readonly hasPhone: boolean
}
