// Arrastra el cuadro (.modal) tomándolo de su barra de título, con mouse o dedo.
export function arrastrarModal(e) {
  if (e.button !== 0 || e.target.closest('button, a, input, select')) return;
  const barra = e.currentTarget;
  const caja = barra.closest('.modal');
  const x0 = Number(caja.dataset.x || 0), y0 = Number(caja.dataset.y || 0);
  const r = caja.getBoundingClientRect();
  const limitar = (v, min, max) => Math.min(Math.max(v, min), max);
  const mover = (ev) => {
    // Siempre queda visible una parte de la barra para volver a tomarla
    const dx = limitar(ev.clientX - e.clientX, 80 - r.right, window.innerWidth - 80 - r.left);
    const dy = limitar(ev.clientY - e.clientY, -r.top, window.innerHeight - 60 - r.top);
    caja.dataset.x = x0 + dx;
    caja.dataset.y = y0 + dy;
    caja.style.transform = `translate(${x0 + dx}px, ${y0 + dy}px)`;
  };
  const soltar = () => {
    barra.removeEventListener('pointermove', mover);
    barra.removeEventListener('pointerup', soltar);
    barra.removeEventListener('pointercancel', soltar);
  };
  barra.setPointerCapture(e.pointerId);
  barra.addEventListener('pointermove', mover);
  barra.addEventListener('pointerup', soltar);
  barra.addEventListener('pointercancel', soltar);
}
