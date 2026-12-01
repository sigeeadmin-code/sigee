import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MANUALES, manualesVisibles, filtrarManuales } from '../src/lib/manuales.js';

const pub = path.resolve(import.meta.dirname, '../public');
const GRUPOS = ['super_admin', 'admin_plantel', 'secretario', 'inspector', 'docente', 'alumno', 'padre'];

// 1) Catálogo íntegro: ids únicos y archivos reales (PDF válido + portada).
assert.equal(new Set(MANUALES.map(m => m.id)).size, MANUALES.length, 'ids repetidos');
for (const m of MANUALES) {
  const pdf = path.join(pub, m.archivo);
  assert.ok(fs.existsSync(pdf), `falta el PDF de ${m.id}`);
  assert.equal(fs.readFileSync(pdf).subarray(0, 4).toString(), '%PDF', `${m.id} no es un PDF`);
  assert.ok(fs.existsSync(path.join(pub, m.portada)), `falta la portada de ${m.id}`);
  assert.ok(m.descarga.endsWith('.pdf'));
  for (const g of m.grupos) assert.ok(GRUPOS.includes(g), `grupo desconocido ${g} en ${m.id}`);
}

// 2) Cada rol con menú «Manuales» ve al menos un manual; el DECE (sin manual aún) no.
for (const g of GRUPOS) assert.ok(manualesVisibles(g, g).length > 0, `${g} no ve ningún manual`);
assert.equal(manualesVisibles('dece', 'dece').length, 0);

// 3) Reglas por rol.
const ids = (g, db) => manualesVisibles(g, db).map(m => m.id);
assert.equal(ids('super_admin', 'super_admin').length, MANUALES.length, 'el Super Admin ve todos');
assert.deepEqual(ids('docente', 'docente'), ['asistencia', 'calificaciones', 'horarios', 'docente-tutor']);
assert.ok(!ids('docente', 'docente').includes('inspector-general'));
assert.ok(ids('inspector', 'inspector_general').includes('inspector-general'));
assert.ok(!ids('inspector', 'inspector_general').includes('docente-tutor'));
for (const g of ['alumno', 'padre']) assert.deepEqual(ids(g, g === 'alumno' ? 'estudiante' : 'padre'), ['asistencia', 'calificaciones', 'horarios']);
assert.ok(!ids('secretario', 'secretario').includes('calificaciones'));

// 4) El manual del Supervisor solo para supervisores/administración, no para el contador general.
assert.ok(ids('admin_plantel', 'supervisor_plantel').includes('supervisor-vicerrector'));
assert.ok(ids('admin_plantel', 'admin_plantel').includes('supervisor-vicerrector'));
assert.ok(!ids('admin_plantel', 'contador_general').includes('supervisor-vicerrector'));
// El supervisor ve los manuales de módulo y el suyo, pero no los de otros cargos; el administrador del plantel ve todos.
assert.deepEqual(ids('admin_plantel', 'supervisor_plantel'), ['asistencia', 'calificaciones', 'horarios', 'supervisor-vicerrector']);
assert.equal(ids('admin_plantel', 'admin_plantel').length, MANUALES.length);

// 5) Búsqueda sin tildes ni mayúsculas, y filtro por tipo.
const todos = manualesVisibles('super_admin', 'super_admin');
assert.equal(filtrarManuales(todos, { texto: 'CALIFICACIÓN' }).some(m => m.id === 'calificaciones'), true);
assert.equal(filtrarManuales(todos, { tipo: 'Rol' }).every(m => m.tipo === 'Rol'), true);
assert.equal(filtrarManuales(todos, { texto: 'zzzz' }).length, 0);

console.log('manuales.test.mjs: OK');
