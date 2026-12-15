import { redirect } from 'next/navigation'

/** The RFC-002.3 candidate is now the public homepage (RFC-003 §3). Kept as a redirect for old links. */
export default function HomeFinalPage(): never {
  redirect('/')
}
