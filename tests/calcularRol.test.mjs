import assert from 'node:assert/strict';
import { round2, calcularRol, construirAsientoContable, filasArchivoBancario } from '../src/lib/nomina/calcularRol.js';

assert.equal(round2(1.005), 1.01);
assert.equal(round2(1.004), 1);

const fijo = calcularRol({
  contrato: { sueldo_base: 1000 },
  modelo: { codigo: 'FIJO', aplica_iess: true, aplica_beneficios: true, tipo_pago: 'dependencia' },
  novedad: { dias_trabajados: 30, bonos: 50, anticipos: 20 },
  parametros: { pct_iess_personal: 0.0945, pct_iess_patronal: 0.1115, sbu: 482 },
  flags: { provisionar_decimos: true, acumula_fondos_reserva: true }
});
assert.equal(fijo.ingresos_gravables, 1050);
assert.equal(fijo.aporte_iess_personal, 99.23);
assert.equal(fijo.liquido_a_pagar, round2(1050 - 99.23 - 20));

const hon = calcularRol({
  contrato: { valor_hora: 10 },
  modelo: { codigo: 'HONORARIOS', aplica_iess: false, tipo_pago: 'servicios' },
  novedad: { horas_dictadas: 40 },
  parametros: {}
});
assert.equal(hon.ingresos_gravables, 400);
assert.equal(hon.aporte_iess_personal, 0);

const asiento = construirAsientoContable({
  periodo: '2026-12',
  roles: [
    { ingresos_gravables: 1000, aporte_iess_personal: 94.5, aporte_iess_patronal: 111.5, liquido_a_pagar: 905.5 }
  ]
});
assert.equal(asiento.cuadrado, true);
assert.equal(asiento.total_debe, asiento.total_haber);

const banco = filasArchivoBancario([
  { cedula: '1', nombres: 'A', apellidos: 'B', banco: 'Pichincha', cuenta_bancaria: '123', liquido_a_pagar: 100 },
  { cedula: '2', nombres: 'C', apellidos: 'D', banco: null, cuenta_bancaria: null, liquido_a_pagar: 50 }
]);
assert.equal(banco.length, 1);
assert.equal(banco[0].valor, 100);

console.log('calcularRol OK');
