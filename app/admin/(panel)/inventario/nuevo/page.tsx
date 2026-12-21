import type { Metadata } from 'next'
import { NewAssetForm } from '@/features/inventory/NewAssetForm'
import { LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'

export const metadata: Metadata = { title: 'Cargar un activo' }

export default async function NewAssetPage() {
  const session = await requireStaffSession('/admin/inventario/nuevo')
  if (!session) return null
  const { data, error } = await session.db
    .from('asset_categories')
    .select('code, label, kind')
    .eq('active', true)
    .order('sort_order')
  if (error) return <LoadError />
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-poster text-3xl">Cargar un activo</h1>
        <p className="text-ink-muted max-w-text">
          Se guarda como borrador. En el paso siguiente completás los datos y las fotos.
        </p>
      </div>
      <NewAssetForm categories={data} />
    </div>
  )
}
