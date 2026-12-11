# Cómo aplicar la integración completa sobre `main`

La API de archivos de GitHub no es ideal para subir de golpe ~50 archivos grandes (App.jsx, páginas, SQL). El **patch neto** y el **tar** son la fuente de verdad.

## Opción A — patch (recomendado)

```bash
git checkout main && git pull
git checkout -b integracion/preview-2026-12
# Descargar sigee_integracion_neto.patch (adjunto del chat o artifacts)
git apply sigee_integracion_neto.patch
git add -A && git commit -m "feat: integración CRM/Finanzas/Nómina/Expediente"
git push -u origin integracion/preview-2026-12
```

## Opción B — tar

```bash
tar xzf sigee_integracion_preview.tar.gz
# revisar diff y commit
```

## Ya en esta rama (vía API)

- `docs/INTEGRACION_PREVIEW_2026-12.md`
- Rutas server: `nomina.js`, `finanzas.js`, `academico.js`, `index.js` (montaje de routers)
- Docs CRM parciales

## Post-merge

1. SQL Supabase en orden: historial → crm familia → laboral → nómina
2. Deploy Railway manual
3. VAPID en Railway para push

## Decisión Financiero

Usar **Finanzas del plantel** completo (no el stub de tablas inexistentes).
