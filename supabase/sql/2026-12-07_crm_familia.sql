-- =============================================================================
-- SIGEE · CRM Familia B1 — seguimientos manuales + cola de inasistencias
-- Fecha: 2026-12-07 · Integración preview (RLS corregida)
-- =============================================================================
-- NOTA: el SQL completo está en la rama de integración / el patch neto.
-- Este archivo en la rama se completa con el resto de objetos de la integración.
-- Ejecutar el SQL completo del patch antes de producción.
--
-- Resumen de seguridad:
--  · Sin USING (true)
--  · Solo admin_plantel, secretario, inspector_general, supervisor_plantel de la institución
--  · super_admin permitido
--  · Familia (representantes) nunca ve seguimientos CRM
--  · Cola: crm_cola_inasistencias() SECURITY INVOKER
--  · Oficios vía crm_oficios_estudiante() con oficios_puede_ver

-- Placeholder: aplicar `integracion/sigee_integracion_neto.patch` o el tar de integración
-- para obtener el SQL definitivo de 2026-12-07_crm_familia.sql (≈9.5 KB).
SELECT 1; -- marker: reemplazar por SQL completo del patch
