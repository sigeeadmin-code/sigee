'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Menu, Search, Bell, Command, CheckCircle2, AlertTriangle, ArrowRightCircle } from 'lucide-react';

interface TopbarProps {
  title: string;
  subtitle?: string;
  onOpenMobile: () => void;
}

const NOTIFICACIONES = [
  {
    id: 'notif-001',
    icon: 'warn',
    texto: 'El Rector observó el oficio 0142-2026-UEIPP',
    hora: 'hace 17 h',
    leida: false,
  },
  {
    id: 'notif-002',
    icon: 'ok',
    texto: 'Plan 0129-2026-UEIPP aprobado por el Vicerrector',
    hora: 'hace 22 h',
    leida: false,
  },
  {
    id: 'notif-003',
    icon: 'go',
    texto: 'El oficio 0147-2026-UEIPP llegó al DECE',
    hora: 'hace 1 d',
    leida: true,
  },
];

export default function Topbar({ title, subtitle, onOpenMobile }: TopbarProps) {
  const [openNotif, setOpenNotif] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpenNotif(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const sinLeer = NOTIFICACIONES.filter((n) => !n.leida).length;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur md:px-6 print-hide">
      <button
        type="button"
        onClick={onOpenMobile}
        className="rounded-md p-2 text-secondary-foreground transition-all duration-150 hover:bg-muted active:scale-95 md:hidden"
        aria-label="Abrir menú"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="min-w-0">
        <h1 className="truncate text-xl font-semibold leading-tight text-foreground md:text-2xl">{title}</h1>
        {subtitle && <p className="hidden truncate text-xs text-muted-foreground sm:block">{subtitle}</p>}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <label className="relative hidden lg:block">
          <span className="sr-only">Buscar documentos</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchRef}
            type="search"
            placeholder="Buscar N°, estudiante o asunto…"
            className="h-10 w-72 rounded-lg border border-input bg-card pl-9 pr-16 text-sm text-foreground placeholder:text-muted-foreground transition-all duration-150 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/25 xl:w-80"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
            <Command className="h-3 w-3" />K
          </kbd>
        </label>

        <div className="relative" ref={wrapRef}>
          <button
            type="button"
            onClick={() => setOpenNotif((v) => !v)}
            className="relative rounded-lg p-2.5 text-secondary-foreground transition-all duration-150 hover:bg-muted active:scale-95"
            aria-label="Notificaciones"
            aria-expanded={openNotif}
          >
            <Bell className="h-5 w-5" />
            {sinLeer > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground tabular">
                {sinLeer}
              </span>
            )}
          </button>
          {openNotif && (
            <div className="modal-in absolute right-0 mt-2 w-80 overflow-hidden rounded-lg border border-border bg-card shadow-xl">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <p className="text-sm font-semibold text-foreground">Notificaciones</p>
                <span className="text-xs text-muted-foreground">{sinLeer} sin leer</span>
              </div>
              <ul className="max-h-72 divide-y divide-border overflow-y-auto scroll-thin">
                {NOTIFICACIONES.map((n) => (
                  <li key={n.id} className={`flex gap-3 px-4 py-3 ${n.leida ? '' : 'bg-primary/5'}`}>
                    <span className="mt-0.5 shrink-0">
                      {n.icon === 'warn' && <AlertTriangle className="h-4 w-4 text-warning" />}
                      {n.icon === 'ok' && <CheckCircle2 className="h-4 w-4 text-success" />}
                      {n.icon === 'go' && <ArrowRightCircle className="h-4 w-4 text-info" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-foreground">{n.texto}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{n.hora}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
