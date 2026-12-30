// Si hay una versión publicada más nueva que esta página, la carga sola. Solo en la portada y sin ventanas abiertas: nunca corta una partida.
const Version = (() => {
  const mia = document.documentElement.dataset.version, CLAVE = 'planeta-huesped-alquimia-version'; // la pone tools/preparar.mjs; en local no hay
  let mirando = false;
  const libre = () => document.body.dataset.fase === 'inicio' && !document.querySelector('dialog[open]') && !document.hidden;
  async function mirar() {
    if (!mia || mirando || !libre()) return;
    mirando = true;
    try {
      const r = await fetch('version.txt?' + Date.now(), { cache: 'no-store' }), nueva = r.ok ? (await r.text()).trim() : '';
      if (!/^[0-9a-f]{10}$/.test(nueva) || nueva === mia || sessionStorage.getItem(CLAVE) === nueva) return; // un solo intento por versión: nunca en bucle
      await fetch(location.href, { cache: 'reload' }); // cambia la página guardada en el navegador por la nueva
      if (!libre()) return;
      sessionStorage.setItem(CLAVE, nueva); location.reload();
    } catch { /* sin conexión o sin permiso: se juega con la que hay */ } finally { mirando = false; }
  }
  document.addEventListener('visibilitychange', mirar); addEventListener('pageshow', mirar);
  return { mirar };
})();
