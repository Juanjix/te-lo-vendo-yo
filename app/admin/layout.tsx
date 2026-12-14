import { notFound } from 'next/navigation'

/**
 * Administrative boundary (private). Reserved for RFC-003+: authentication, roles and RLS.
 * Until then every /admin route answers 404, so nothing private can be exposed by accident.
 */
export default function AdminLayout(): never {
  notFound()
}
