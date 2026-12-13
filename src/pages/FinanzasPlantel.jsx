import React, { useEffect, useState, useCallback } from 'react';
import { useSession } from '../lib/SessionContext.jsx';
import { anioLectivoActual, fetchReportes } from '../lib/finanzas.js';
import { useToast } from '../components/finanzas/ui.jsx';
import CarteraTab from '../components/finanzas/CarteraTab.jsx';
import CobrarTab from '../components/finanzas/CobrarTab.jsx';
import TransferenciasTab from '../components/finanzas/TransferenciasTab.jsx';
import CronogramaTab from '../components/finanzas/CronogramaTab.jsx';
import RubrosTab from '../components/finanzas/RubrosTab.jsx';
import RecordatoriosTab from '../components/finanzas/RecordatoriosTab.jsx';
import ConfigTab from '../components/finanzas/ConfigTab.jsx';

const ROLES = ['admin_plantel', 'contador_plantel'];

export default function FinanzasPlantel() {
  const { profile, institucion } = useSession();
  const inst = institucion?.id;
  const toast = useToast();
  const [tab, setTab] = useState('cartera');
  const [anio, setAnio] = useState(anioLectivoActual());
  const [refresco, setRefresco] = useState(0);
  const [alumno, setAlumno] = useState(null);
  const [porRevisar, setPorRevisar] = useState(0);

  const contarPendientes = useCallback(async () => {
    try { setPorRevisar((await fetchReportes(inst, 'pendiente')).length); } catch { /* sin conteo */ }
  }, [inst]);
  useEffect(() => { if (inst) contarPendientes(); }, [inst, refresco, contarPendientes]);

  if (!ROLES.includes(profile.rolDb) || !inst) {
    return <div className="empty"><span className="ti ti-lock" /><p>Este módulo es para la Dirección y la Colecturía del plantel.</p></div>;
  }
  if (institucion.finanzas_habilitado === false) {
    return <div className="empty"><span className="ti ti-cash-off" /><p>El módulo de cobros aún no está habilitado para este plantel. Solicítalo al administrador de SIGEE.</p></div>;
  }

  const cambio = () => { setRefresco(x => x + 1); };
  const cobrarA = (e) => { setAlumno(e); setTab('cobrar'); };
  const irCronograma = () => setTab('cronograma');

  const TABS = [
    ['cartera', 'Cartera'],
    ['cobrar', 'Cobrar'],
    ['transferencias', `Transferencias${porRevisar ? ` (${porRevisar})` : ''}`],
    ['cronograma', 'Cronograma'],
    ['rubros', 'Rubros'],
    ['recordatorios', 'Recordatorios'],
    ['config', 'Configuración'],
  ];

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Finanzas del plantel</h2>
        <p className="muted" style={{ margin: '2px 0 0' }}>
          Control de matrículas, pensiones y rubros de {institucion.nombre}. Los estudiantes salen de la matrícula activa; las deudas aparecen cuando generas el cronograma de cuotas.
        </p>
      </div>
      <div className="tabs print-hide">{TABS.map(([k, t]) => (
        <button key={k} type="button" className={'tab ' + (tab === k ? 'on' : '')} onClick={() => setTab(k)}>{t}</button>
      ))}</div>
      {tab === 'cartera' && (
        <CarteraTab
          inst={inst}
          anio={anio}
          toast={toast}
          onCobrar={cobrarA}
          onIrCronograma={irCronograma}
          refresco={refresco}
        />
      )}
      {tab === 'cobrar' && <CobrarTab inst={inst} profile={profile} toast={toast} estudianteInicial={alumno} onCambio={cambio} />}
      {tab === 'transferencias' && <TransferenciasTab inst={inst} toast={toast} onCambio={cambio} />}
      {tab === 'cronograma' && <CronogramaTab inst={inst} anio={anio} setAnio={setAnio} toast={toast} onCambio={cambio} />}
      {tab === 'rubros' && <RubrosTab inst={inst} anio={anio} toast={toast} onCambio={cambio} />}
      {tab === 'recordatorios' && <RecordatoriosTab inst={inst} anio={anio} profile={profile} toast={toast} />}
      {tab === 'config' && <ConfigTab inst={inst} profile={profile} toast={toast} onPlan={cambio} />}
      {toast.nodo}
    </div>
  );
}
