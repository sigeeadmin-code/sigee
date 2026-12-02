// Pruebas de las notificaciones push: motor de envío, vínculo con representantes y escape de HTML del aviso por correo.
process.env.SUPABASE_URL ??= 'http://localhost:54321';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'clave-de-prueba';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const P = await import('../server/src/lib/pushEnvio.js');
const N = await import('../server/src/lib/notificacionesAsistencia.js');

// ── Funciones puras ─────────────────────────────────────────────────────────
assert.equal(P.urlInterna('/mi-asistencia'), '/mi-asistencia');
for (const mala of ['https://malo.com', '//malo.com', 'javascript:alert(1)', '/a\r\nB', '/\\evil', '', null, undefined]) {
  assert.equal(P.urlInterna(mala), '/', `URL no permitida: ${String(mala)}`);
}
assert.equal(P.debeDesactivar({ statusCode: 410 }), true);
assert.equal(P.debeDesactivar({ statusCode: 404 }), true);
for (const e of [{ statusCode: 500 }, { statusCode: 401 }, { statusCode: 403 }, { message: 'invalid vapid' }, {}, null]) assert.equal(P.debeDesactivar(e), false);
assert.equal(P.quiereAviso(undefined, 'faltas_atrasos'), true);
assert.equal(P.quiereAviso({ faltas_atrasos: false }, 'faltas_atrasos'), false);
assert.equal(P.quiereAviso({ otra: false }, 'faltas_atrasos'), true);
const m = JSON.parse(P.construirMensaje({ titulo: 'T'.repeat(500), cuerpo: 'c'.repeat(900), url: 'https://x.com', tag: 'a' }));
assert.equal(m.titulo.length, 120); assert.equal(m.cuerpo.length, 300); assert.equal(m.url, '/');

// ── Base de datos y web-push simulados ──────────────────────────────────────
function crearDb({ subs = [], vinculos = [], perfiles = [] } = {}) {
  const actualizaciones = [];
  const consulta = (filas) => {
    const q = { _f: filas, select() { return q; }, in(c, v) { q._f = q._f.filter(r => v.includes(r[c])); return q; }, eq(c, v) { q._f = q._f.filter(r => r[c] === v); return q; },
      then(ok) { return Promise.resolve({ data: q._f, error: null }).then(ok); } };
    return q;
  };
  return {
    actualizaciones,
    from(t) {
      if (t === 'push_subscriptions') return { select: () => consulta(subs), update: (v) => ({ in: async (c, ids) => { actualizaciones.push({ v, ids }); return { error: null }; } }) };
      if (t === 'representantes_estudiantes') return consulta(vinculos);
      if (t === 'profiles') return consulta(perfiles);
      throw new Error('tabla inesperada ' + t);
    }
  };
}
const sub = (id, usuario, extra = {}) => ({ id, usuario_id: usuario, activo: true, plataforma: 'web', endpoint: `https://push.test/${id}`, p256dh: 'k', auth_key: 'a', preferencias: {}, ...extra });
const wpOk = () => { const llamadas = []; return { llamadas, sendNotification: async (s, msg, op) => { llamadas.push({ s, msg, op }); } }; };

// Envío correcto: usa TTL y tiempo máximo, marca ultimo_uso y no devuelve ids de usuarios
{
  const db = crearDb({ subs: [sub('s1', 'u1'), sub('s2', 'u2')] }); const wp = wpOk();
  const r = await P.enviarPushAUsuarios(['u1', 'u2'], { titulo: 'Hola', cuerpo: 'x', url: '/mi-asistencia', tag: 't', preferencia: 'faltas_atrasos' }, { db, wp });
  assert.equal(r.enviados, 2); assert.equal(r.fallidos, 0);
  assert.equal(wp.llamadas[0].op.TTL, P.TTL_SEGUNDOS); assert.ok(wp.llamadas[0].op.timeout > 0);
  assert.ok(!JSON.stringify(r).includes('u1'), 'el resultado no debe exponer ids de usuarios');
  assert.deepEqual(db.actualizaciones[0].ids, ['s1', 's2']);
}
// 410 desactiva; un 500 NO desactiva a nadie
{
  const db = crearDb({ subs: [sub('s1', 'u1'), sub('s2', 'u2'), sub('s3', 'u3')] });
  const wp = { sendNotification: async (s) => { if (s.endpoint.endsWith('s1')) throw Object.assign(new Error('Gone'), { statusCode: 410 }); if (s.endpoint.endsWith('s2')) throw Object.assign(new Error('boom'), { statusCode: 500 }); } };
  const r = await P.enviarPushAUsuarios(['u1', 'u2', 'u3'], { titulo: 'x', cuerpo: 'y' }, { db, wp });
  assert.equal(r.enviados, 1); assert.equal(r.fallidos, 2);
  const baja = db.actualizaciones.find(a => a.v.activo === false);
  assert.deepEqual(baja.ids, ['s1'], 'solo el 410 se desactiva');
}
// Preferencias, plataformas no web y falta de dispositivos
{
  const db = crearDb({ subs: [sub('s1', 'u1', { preferencias: { faltas_atrasos: false } }), sub('s2', 'u2', { plataforma: 'android', endpoint: null })] });
  const r = await P.enviarPushAUsuarios(['u1', 'u2', 'u9'], { titulo: 'x', cuerpo: 'y', preferencia: 'faltas_atrasos' }, { db, wp: wpOk() });
  assert.equal(r.enviados, 0); assert.equal(r.omitidos, 2);
  const vacio = await P.enviarPushAUsuarios(['uX'], { titulo: 'x', cuerpo: 'y' }, { db: crearDb(), wp: wpOk() });
  assert.equal(vacio.enviados, 0); assert.ok(vacio.omitidos >= 1);
}
// Sin claves VAPID en el servidor: se omite, sin lanzar errores
{
  delete process.env.VAPID_PUBLIC_KEY; delete process.env.VAPID_PRIVATE_KEY;
  const r = await P.enviarPushAUsuarios(['u1'], { titulo: 'x', cuerpo: 'y' }, { db: crearDb({ subs: [sub('s1', 'u1')] }) });
  assert.equal(r.enviados, 0); assert.equal(r.omitidos, 1);
}
// web-push real: la API vive en .default (con el import de la versión original fallaba SIEMPRE)
{
  const wp = createRequire(new URL('../server/package.json', import.meta.url))('web-push');   // dependencia del servidor
  const k = wp.generateVAPIDKeys();
  assert.doesNotThrow(() => wp.setVapidDetails('mailto:soporte@sigee.test', k.publicKey, k.privateKey));
}

// ── Representantes: vínculo oficial por profile_id; respaldo por correo solo mismo plantel y rol padre ──
{
  const vinculos = [
    { estudiante_id: 'e1', representantes: { id: 'r1', institucion_id: 'i1', profile_id: 'p1', email: null, activo: true } },
    { estudiante_id: 'e2', representantes: { id: 'r2', institucion_id: 'i1', profile_id: null, email: 'Mama@Correo.com', activo: true } },
    { estudiante_id: 'e3', representantes: { id: 'r3', institucion_id: 'i1', profile_id: 'p3', email: null, activo: false } },
    { estudiante_id: 'e4', representantes: { id: 'r4', institucion_id: 'i1', profile_id: null, email: 'otro@correo.com', activo: true } }
  ];
  const perfiles = [
    { id: 'p2', email: 'mama@correo.com', institucion_id: 'i1', rol: 'padre' },
    { id: 'pX', email: 'otro@correo.com', institucion_id: 'i2', rol: 'padre' },        // mismo correo, OTRO plantel
    { id: 'pY', email: 'otro@correo.com', institucion_id: 'i1', rol: 'docente' }       // mismo plantel, pero no es padre
  ];
  const mapa = await P.usuariosPorEstudiante(['e1', 'e2', 'e3', 'e4'], crearDb({ vinculos, perfiles }));
  assert.deepEqual(mapa.get('e1'), ['p1']);
  assert.deepEqual(mapa.get('e2'), ['p2']);
  assert.equal(mapa.has('e3'), false, 'representante inactivo no recibe avisos');
  assert.equal(mapa.has('e4'), false, 'el respaldo por correo no cruza planteles ni roles');
}

// ── Aviso por correo: el HTML debe ir escapado (la versión original lo dejaba pasar sin escapar) ──
{
  const r = N.plantillaAvisoAsistencia({ estudianteNombre: 'Ana <img src=x onerror=alert(1)> & "Co"', curso: '1ro', materia: '<b>Mat</b>', docenteNombre: 'D', fecha: '2026-11-30', estado: 'ausente', institucionNombre: 'Colegio' });
  assert.ok(!r.html.includes('<img src=x'), 'HTML sin escapar en el correo');
  assert.ok(r.html.includes('&lt;img src=x'));
  assert.ok(r.html.includes('&amp;'));
}

console.log('push.test.mjs: OK');
