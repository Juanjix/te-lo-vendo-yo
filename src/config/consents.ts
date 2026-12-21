/**
 * Short authorisation texts and their versions. PROVISIONAL (D-LEG-02, D-LEG-03, D-SL-LEG-01/03):
 * a lawyer has not approved them, which is why the version says «borrador» and the features that use
 * them are off in production. Changing a text means changing its version: the database keeps the
 * version each person accepted.
 */
export const REGISTRATION_CONSENT = {
  version: 'registro-borrador-2026-12',
  text: 'Autorizo que TE LO VENDO YO use mi nombre, mi correo y mi celular para administrar mi cuenta y contactarme por mis publicaciones.',
} as const

export const LISTING_DECLARATION = {
  version: 'publicacion-borrador-2026-12',
  text: 'Soy el propietario o tengo permiso para ofrecer este activo, y los datos y las fotos muestran su estado real.',
} as const

export const SELLER_REQUEST_CONSENT = {
  version: 'asesoria-borrador-2026-12',
  text: 'Autorizo que TE LO VENDO YO me contacte a este número para hablar sobre la venta.',
} as const

export const INQUIRY_CONSENT = {
  version: 'consulta-borrador-2026-12',
  text: 'Autorizo que TE LO VENDO YO me contacte a este número por esta consulta.',
} as const
