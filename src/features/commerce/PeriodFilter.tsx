import { longDate, PERIODS, type Period } from '@/domain/commerce/dates'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Input, Select } from '@/ui/form-controls'

/** Works without JavaScript: the dates only count with «Entre fechas». */
export function PeriodFilter({ period }: { period: Period }) {
  return (
    <form className="flex flex-col gap-2" role="search">
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-5 lg:items-end">
        <FormField id="periodo" label="Período" optionalLabel="filtro">
          <Select name="periodo" defaultValue={period.key}>
            {Object.entries(PERIODS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="tipo" label="Tipo de activo" optionalLabel="filtro">
          <Select name="tipo" defaultValue={period.tipo}>
            <option value="">Todos</option>
            <option value="maquinaria">Maquinaria</option>
            <option value="vehiculos">Carros y camionetas</option>
          </Select>
        </FormField>
        <FormField id="desde" label="Desde" optionalLabel="entre fechas">
          <Input className="h-12" name="desde" type="date" defaultValue={period.from} />
        </FormField>
        <FormField id="hasta" label="Hasta" optionalLabel="entre fechas">
          <Input className="h-12" name="hasta" type="date" defaultValue={period.to} />
        </FormField>
        <Button type="submit" variant="secondary" className="col-span-2 min-h-12 lg:col-span-1">
          Aplicar
        </Button>
      </div>
      <p className="text-ink-muted text-sm" data-testid="period">
        Del {longDate(period.from)} al {longDate(period.to)}, inclusive.
      </p>
    </form>
  )
}
