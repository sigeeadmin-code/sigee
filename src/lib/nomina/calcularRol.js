/**
 * SIGEE · Motor de cálculo de rol (puro, sin red).
 * Origen de ideas: diseño Gemini; adaptado a trabajadores B2 + parametros_anuales.
 * Todo monto pasa por round2.
 */

export function round2(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

/**
 * @param {object} input
 * @param {object} input.contrato - { sueldo_base, valor_hora, horas_mensuales }
 * @param {object} input.modelo - { codigo, formula_base, aplica_iess, aplica_beneficios, tipo_pago, cuenta_gasto_codigo }
 * @param {object} input.novedad - días, horas, bonos, anticipos, prestamos_iess, retencion_ir, otros_descuentos
 * @param {object} input.parametros - { pct_iess_personal, pct_iess_patronal, pct_fondo_reserva, sbu }
 * @param {object} [input.flags] - { acumula_decimo_13, acumula_decimo_14, acumula_fondos_reserva, provisionar_decimos }
 */
export function calcularRol(input) {
  const contrato = input.contrato || {};
  const modelo = input.modelo || { codigo: 'FIJO', formula_base: '(sueldo_base / 30) * dias_trabajados', aplica_iess: true, aplica_beneficios: true };
  const nov = input.novedad || {};
  const p = input.parametros || {};
  const flags = input.flags || {};

  const sueldo_base = Number(contrato.sueldo_base) || 0;
  const valor_hora = Number(contrato.valor_hora) || 0;
  const horas_mensuales = Number(contrato.horas_mensuales) || 0;
  const dias_trabajados = nov.dias_trabajados != null ? Number(nov.dias_trabajados) : 30;
  const horas_dictadas = Number(nov.horas_dictadas) || horas_mensuales || 0;
  const horas_sup = Number(nov.horas_suplementarias) || 0;
  const horas_ext = Number(nov.horas_extraordinarias) || 0;
  const bonos = Number(nov.bonos) || 0;
  const anticipos = Number(nov.anticipos) || 0;
  const prestamos_iess = Number(nov.prestamos_iess) || 0;
  const retencion_ir = Number(nov.retencion_ir) || 0;
  const otros_descuentos = Number(nov.otros_descuentos) || 0;

  const pctPer = Number(p.pct_iess_personal) || 0.0945;
  const pctPat = Number(p.pct_iess_patronal) || 0.1115;
  const pctFr = Number(p.pct_fondo_reserva) || 0.083333;
  const sbu = Number(p.sbu) || 482;

  // Base según modelo (expresiones conocidas; no eval libre)
  let base = 0;
  const codigo = (modelo.codigo || 'FIJO').toUpperCase();
  if (codigo === 'HORA_CATEDRA' || codigo === 'HONORARIOS') {
    base = horas_dictadas * valor_hora;
  } else {
    // FIJO y default
    base = (sueldo_base / 30) * dias_trabajados;
  }
  base = round2(base);

  // Horas extra (simplificado: suplementaria 1.5, extraordinaria 2.0 sobre valor_hora o sueldo/240)
  const vh = valor_hora > 0 ? valor_hora : (sueldo_base > 0 ? sueldo_base / 240 : 0);
  const pagoSup = round2(horas_sup * vh * 1.5);
  const pagoExt = round2(horas_ext * vh * 2);

  const ingresos_gravables = round2(base + pagoSup + pagoExt + bonos);
  const ingresos_no_gravables = 0;

  let aporte_iess_personal = 0;
  let aporte_iess_patronal = 0;
  if (modelo.aplica_iess !== false && modelo.tipo_pago !== 'servicios') {
    aporte_iess_personal = round2(ingresos_gravables * pctPer);
    aporte_iess_patronal = round2(ingresos_gravables * pctPat);
  }

  // Provisiones mensuales opcionales (no pago líquido salvo política del plantel)
  let decimo_tercero = 0;
  let decimo_cuarto = 0;
  let fondo_reserva = 0;
  if (modelo.aplica_beneficios && flags.provisionar_decimos) {
    if (flags.acumula_decimo_13 !== false) decimo_tercero = round2(ingresos_gravables / 12);
    if (flags.acumula_decimo_14 !== false) decimo_cuarto = round2(sbu / 12);
  }
  if (modelo.aplica_beneficios && flags.acumula_fondos_reserva) {
    fondo_reserva = round2(ingresos_gravables * pctFr);
  }

  const total_descuentos = round2(
    aporte_iess_personal + anticipos + prestamos_iess + retencion_ir + otros_descuentos
  );
  const total_egresos_patronales = round2(aporte_iess_patronal + fondo_reserva);
  const liquido_a_pagar = round2(ingresos_gravables + ingresos_no_gravables - total_descuentos);

  return {
    modelo_codigo: codigo,
    base,
    pago_horas_suplementarias: pagoSup,
    pago_horas_extraordinarias: pagoExt,
    ingresos_gravables,
    ingresos_no_gravables,
    aporte_iess_personal,
    aporte_iess_patronal,
    decimo_tercero,
    decimo_cuarto,
    fondo_reserva,
    total_descuentos,
    total_egresos_patronales,
    liquido_a_pagar,
    detalle: {
      dias_trabajados,
      horas_dictadas,
      sueldo_base,
      valor_hora,
      bonos,
      anticipos,
      prestamos_iess,
      retencion_ir,
      otros_descuentos,
      pct_iess_personal: pctPer,
      pct_iess_patronal: pctPat
    }
  };
}

/**
 * Construye asiento simple de nómina. Solo es válido si cuadrado === true.
 */
export function construirAsientoContable({ periodo, roles, cuentaGastoDefault = '510101' }) {
  const lineas = [];
  let totalGasto = 0;
  let totalIessPat = 0;
  let totalPorPagar = 0;
  let totalIessPorPagar = 0;

  for (const r of roles || []) {
    totalGasto = round2(totalGasto + (r.ingresos_gravables || 0) + (r.aporte_iess_patronal || 0));
    totalIessPat = round2(totalIessPat + (r.aporte_iess_patronal || 0));
    totalPorPagar = round2(totalPorPagar + (r.liquido_a_pagar || 0));
    totalIessPorPagar = round2(
      totalIessPorPagar + (r.aporte_iess_personal || 0) + (r.aporte_iess_patronal || 0)
    );
  }

  if (totalGasto > 0) {
    lineas.push({ cuenta_codigo: cuentaGastoDefault, cuenta_nombre: 'Gasto sueldos y aportes', debe: totalGasto, haber: 0 });
  }
  if (totalPorPagar > 0) {
    lineas.push({ cuenta_codigo: '210101', cuenta_nombre: 'Sueldos por pagar', debe: 0, haber: totalPorPagar });
  }
  if (totalIessPorPagar > 0) {
    lineas.push({ cuenta_codigo: '210201', cuenta_nombre: 'IESS por pagar', debe: 0, haber: totalIessPorPagar });
  }

  const total_debe = round2(lineas.reduce((s, l) => s + l.debe, 0));
  const total_haber = round2(lineas.reduce((s, l) => s + l.haber, 0));
  const cuadrado = total_debe === total_haber;

  return {
    periodo,
    glosa: `Nómina ${periodo}`,
    total_debe,
    total_haber,
    cuadrado,
    lineas,
    estado: cuadrado ? 'cuadrado' : 'borrador'
  };
}

/** Filas para archivo bancario (excluye sin banco/cuenta). */
export function filasArchivoBancario(trabajadoresConRol) {
  return (trabajadoresConRol || [])
    .filter(t => t.banco && t.cuenta_bancaria && (t.liquido_a_pagar || 0) > 0)
    .map(t => ({
      cedula: t.cedula || '',
      nombre: t.nombre || `${t.apellidos || ''} ${t.nombres || ''}`.trim(),
      banco: t.banco,
      cuenta: t.cuenta_bancaria,
      tipo_cuenta: t.tipo_cuenta || '',
      valor: round2(t.liquido_a_pagar)
    }));
}
