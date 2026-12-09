'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Eye, RefreshCw } from 'lucide-react';
import { DOCUMENTOS, TIPO_LABEL, CARGO_CORTO, formatHoras, type EstadoDocumento } from '@/lib/oficios-data';
import { EstadoBadge, TipoBadge, VersionChip } from '@/components/ui/Badge';
import { RouteMini } from '@/components/ui/RouteStepper';

/**
 * Tabla emisor (versión compacta de referencia).
 * Claude: portar la EmisorTable completa del prototipo (tabs, bulk, modales) si se necesita 1:1.
 */
export default function EmisorTable() {
  const [busqueda, setBusqueda] = useState('');
  const [tab, setTab] = useState<'todos' | EstadoDocumento | 'en_ruta'>('todos');

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return DOCUMENTOS.filter((d) => {
      if (tab === 'en_ruta' && d.estado !== 'en_ruta' && d.estado !== 'aprobado_final') return false;
      if (tab !== 'todos' && tab !== 'en_ruta' && d.estado !== tab) return false;
      if (q && !`${d.numero} ${d.asunto} ${d.estudiante}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [busqueda, tab]);

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-lg font-semibold text-foreground">Mis documentos</h2>
        <div className="flex gap-2">
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar N° o estudiante…"
              className="h-10 rounded-md border border-input bg-card pl-9 pr-3 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/25"
            />
          </label>
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">
            <RefreshCw className="h-4 w-4" />
            Actualizar
          </button>
        </div>
      </div>
      <div className="flex gap-1 border-b border-border px-4">
        {(
          [
            ['todos', 'Todos'],
            ['borrador', 'Borradores'],
            ['observado', 'Observados'],
            ['en_ruta', 'En ruta'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`border-b-2 px-3 py-2.5 text-sm font-semibold ${tab === k ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/60 text-[12px] uppercase text-muted-foreground">
              <th className="px-4 py-3">N° documento</th>
              <th className="px-3 py-3">Asunto</th>
              <th className="px-3 py-3">Tipo</th>
              <th className="px-3 py-3">Estado</th>
              <th className="px-3 py-3">Paso</th>
              <th className="px-3 py-3">Versión</th>
              <th className="px-3 py-3">Trámite</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((d) => (
              <tr key={d.id} className="border-b border-border hover:bg-primary/5">
                <td className="px-4 py-3">
                  <Link href="/detalle-del-documento" className="font-doc text-[13px] font-semibold text-primary hover:underline">
                    {d.numero}
                  </Link>
                </td>
                <td className="max-w-[280px] truncate px-3 py-3 font-medium">{d.asunto}</td>
                <td className="px-3 py-3"><TipoBadge tipo={d.tipo} /></td>
                <td className="px-3 py-3"><EstadoBadge estado={d.estado} /></td>
                <td className="px-3 py-3">
                  {d.pasoActual ? (
                    <div className="space-y-1">
                      <p className="font-medium">{CARGO_CORTO[d.pasoActual]}</p>
                      <RouteMini ruta={d.ruta} />
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-3 py-3"><VersionChip version={d.version} /></td>
                <td className="px-3 py-3 font-semibold tabular">{formatHoras(d.horasEnTramite)}</td>
                <td className="px-4 py-3 text-right">
                  <Link href="/detalle-del-documento" className="inline-flex rounded-md p-1.5 hover:bg-muted" aria-label="Ver detalle">
                    <Eye className="h-4 w-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtrados.length === 0 && (
        <p className="px-4 py-12 text-center text-sm text-muted-foreground">Ningún documento coincide con el filtro.</p>
      )}
    </section>
  );
}
