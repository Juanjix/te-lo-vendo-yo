/**
 * Presentation model of an asset, shared by the prototypes and the real catalogue (RFC-004).
 * NOT the database schema. Only fields that may be public appear here:
 * no owner data, no exact address, no serial number, no plate (RFC-001 domain model §6).
 */
export type AssetKind = 'machinery' | 'vehicle'
export type Availability = 'available' | 'reserved' | 'sold'

export interface AssetMedia {
  readonly src: string
  /** Responsive variants of real photos. */
  readonly srcSet?: string
  /** Largest variant, for the expanded view. */
  readonly large?: string
  readonly alt: string
  readonly width: number
  readonly height: number
  readonly caption: string
}

export interface AssetSpec {
  readonly label: string
  readonly value: string
  /** Marks specs that still need verification by the team. */
  readonly pendingVerification?: boolean
}

export interface AssetPreview {
  /** Synthetic data must be flagged and shown as "Ejemplo". */
  readonly isExample: boolean
  readonly kind: AssetKind
  readonly referenceCode: string
  readonly title: string
  readonly brand: string
  readonly model: string
  /** null only in the preview of an incomplete draft. */
  readonly year: number | null
  readonly priceCop: number | null
  readonly availability: Availability
  readonly location: { readonly city: string; readonly department: string }
  /** value null: the owner does not know it (RFC-005). Shown as such, never as zero. */
  readonly usage:
    | { readonly kind: 'hours'; readonly value: number | null }
    | { readonly kind: 'mileage'; readonly value: number | null }
  readonly specs: readonly AssetSpec[]
  readonly description: string
  readonly media: readonly AssetMedia[]
  readonly condition: {
    readonly general: string
    /** Declared by the owner, not verified. */
    readonly operating?: string | null
    /** null hides the block: the owner did not answer. */
    readonly maintenance: string | null
    /** Known defects are shown openly: they build trust (RFC-002.1). Empty = owner reports none. */
    readonly knownDefects: readonly string[]
  }
  /** Short highlights shown under the title (max. 4). */
  readonly highlights: readonly string[]
}
