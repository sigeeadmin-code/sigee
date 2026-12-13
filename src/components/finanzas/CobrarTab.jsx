import React from 'react';

/** Stub temporal: el módulo completo de cobro se reincorpora en el siguiente lote. */
export default function CobrarTab({ toast }) {
  return (
    <div className="card">
      <div className="ch"><h3>Cobrar</h3></div>
      <div className="cb muted">
        Esta pestaña se activará en cuanto termine el despliegue del módulo completo de cobros.
        Mientras tanto usa <strong>Cartera</strong> para ver saldos y <strong>Cronograma</strong> para generar cuotas.
        {toast ? null : null}
      </div>
    </div>
  );
}
