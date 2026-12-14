/** Buyer inquiry (prototype): deliberately minimal — name, phone, optional message, consent. */
import { parseColombianPhone, sanitizeText } from '@/domain/validation'

export interface BuyerInquiryValues {
  name: string
  phone: string
  message: string
  consent: boolean
}
export type BuyerInquiryErrors = Partial<Record<keyof BuyerInquiryValues, string>>

export function validateBuyerInquiry(values: BuyerInquiryValues): BuyerInquiryErrors {
  const errors: BuyerInquiryErrors = {}
  if (sanitizeText(values.name, 80).length < 2) errors.name = 'Escribí tu nombre.'
  if (!parseColombianPhone(values.phone))
    errors.phone = 'Escribí un celular colombiano de 10 dígitos.'
  if (values.message.length > 600) errors.message = 'Usá como máximo 600 caracteres.'
  if (!values.consent) errors.consent = 'Necesitamos tu autorización para contactarte.'
  return errors
}
