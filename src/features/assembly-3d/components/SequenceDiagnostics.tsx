'use client'

import { useEffect, useState } from 'react'
import type { SequenceStats } from '../engine/SequencePlayer'

/** Prototype-only readout of the sequence loader (for the RFC-002.2 evaluation). */
export function SequenceDiagnostics() {
  const [stats, setStats] = useState<SequenceStats | null>(null)
  useEffect(() => {
    const id = window.setInterval(() => {
      const player = (window as { __tlvSequence?: { stats(): SequenceStats } }).__tlvSequence
      if (player) setStats(player.stats())
    }, 1000)
    return () => window.clearInterval(id)
  }, [])
  if (!stats)
    return (
      <p className="text-on-night-muted text-sm">
        La secuencia empieza a cargarse cuando se activa la escena.
      </p>
    )
  return (
    <dl
      className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4"
      data-testid="sequence-stats"
    >
      <dt className="text-on-night-muted">Variante</dt>
      <dd>{stats.variant}</dd>
      <dt className="text-on-night-muted">Cuadros descargados</dt>
      <dd className="tabular">
        {stats.loaded} de {stats.total}
      </dd>
      <dt className="text-on-night-muted">Transferido</dt>
      <dd className="tabular">{Math.round(stats.bytes / 1024)} KB</dd>
      <dt className="text-on-night-muted">Decodificados en memoria</dt>
      <dd className="tabular">
        {stats.decoded} ({stats.decodedMB} MB)
      </dd>
      <dt className="text-on-night-muted">Primer cuadro</dt>
      <dd className="tabular">{stats.firstFrameMs ?? '—'} ms</dd>
      <dt className="text-on-night-muted">Todo descargado</dt>
      <dd className="tabular">{stats.allLoadedMs ?? '—'} ms</dd>
      <dt className="text-on-night-muted">Fallidos</dt>
      <dd className="tabular">{stats.failed}</dd>
      <dt className="text-on-night-muted">Solo cuadros clave</dt>
      <dd>{stats.keyframesOnly ? 'sí (ahorro de datos)' : 'no'}</dd>
    </dl>
  )
}
