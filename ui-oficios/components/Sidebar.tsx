'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Inbox,
  Stamp,
  FileText,
  ChevronsLeft,
  ChevronsRight,
  X,
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV = [
  { href: '/', label: 'Bandeja del emisor', icon: Inbox, badge: 2 },
  { href: '/bandeja-por-cargo', label: 'Bandeja por cargo', icon: Stamp, badge: 10 },
  { href: '/detalle-del-documento', label: 'Detalle del documento', icon: FileText },
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <>
      {mobileOpen && (
        <button type="button" aria-label="Cerrar menú" onClick={onCloseMobile} className="fixed inset-0 z-40 bg-foreground/40 md:hidden" />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border bg-card transition-all duration-300 md:static ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } ${collapsed ? 'md:w-16' : 'md:w-60'} w-64`}
      >
        <div className={`flex h-16 items-center border-b border-border ${collapsed ? 'md:justify-center px-2' : 'px-4'} justify-between`}>
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">SO</span>
            <span className={`text-base font-bold text-foreground ${collapsed ? 'md:hidden' : ''}`}>SigeeOficios</span>
          </Link>
          <button type="button" onClick={onCloseMobile} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted md:hidden" aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          <p className={`px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground ${collapsed ? 'md:hidden' : ''}`}>
            Tráfico documental
          </p>
          <ul className="space-y-0.5">
            {NAV.map((it) => {
              const active = isActive(it.href);
              const Icon = it.icon;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onCloseMobile}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150 ${
                      active ? 'bg-primary/10 text-primary' : 'text-secondary-foreground hover:bg-muted'
                    } ${collapsed ? 'md:justify-center' : ''}`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className={`flex-1 truncate ${collapsed ? 'md:hidden' : ''}`}>{it.label}</span>
                    {it.badge !== undefined && (
                      <span className={`rounded-full bg-info/15 px-1.5 text-[11px] font-bold text-info tabular ${collapsed ? 'md:hidden' : ''}`}>
                        {it.badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t border-border p-2">
          <button
            type="button"
            onClick={onToggle}
            className="hidden w-full items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-muted md:flex"
            aria-label={collapsed ? 'Expandir' : 'Contraer'}
          >
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>
    </>
  );
}
