// Cómo llega el virus a la Tierra. Solo datos; el motor aplica los efectos.
// `efecto` se escribe solo a partir de los números: al retocarlos, el texto no se queda viejo.
const LLEGADA = {
  via: {
    meteorito: { nombre: 'Meteorito', texto: 'Tu roca cruza el cielo ardiendo. Por dentro sigue helada, y tú con ella.', brote: 2, gotas: 1, vacuna: 2 },
    polvo: { nombre: 'Polvo de cometa', texto: 'Caes tan despacio que nadie mira hacia arriba.', oculto: 3, brote: 0.6 },
    satelite: { nombre: 'Satélite caído', texto: 'Te subiste a una máquina suya. Ahora vuelve a casa contigo.', gotas: 1, s: -1, vacuna: 2 },
    hielo: { nombre: 'Hielo antiguo', texto: 'Llegaste hace miles de años. El glaciar que te guardaba se derrite.', esencia: 3, vacuna: 4 },
  },
  huesped: {
    viajera: { nombre: 'Una viajera', texto: 'Tose una vez en la sala de espera. Su avión sale en una hora.', salta: true, brote: 0.5, vacuna: 3 },
    enfermero: { nombre: 'Un enfermero', texto: 'Turno de noche, muchas manos que tocar. Y un laboratorio al lado.', c: 1, vacuna: 4 },
    ave: { nombre: 'Un ave migratoria', texto: 'Nadie le pregunta a un ave si tiene fiebre.', oculto: 2, esencia: -1 },
    tendera: { nombre: 'Una tendera', texto: 'Medio barrio pasa por su puesto. El otro medio lo comenta.', gotas: 1, s: -1 },
  },
};
for (const x of [...Object.values(LLEGADA.via), ...Object.values(LLEGADA.huesped)]) {
  const mas = n => (n > 0 ? '+' : '−') + Math.abs(n), pct = Math.round(Math.abs((x.brote || 1) - 1) * 100), frases = [ // [número, frase]: si es positivo, a favor
    [x.brote ? x.brote - 1 : 0, `empiezas con un ${pct} % ${x.brote > 1 ? 'más' : 'menos'} de infectados`],
    [x.esencia, `${mas(x.esencia)} de esencia, lo que gastas para mutar`],
    [x.gotas, `${x.gotas} ${x.gotas === 1 ? 'gota' : 'gotas'} de esencia de más en tu primera región`],
    [x.oculto, `${x.oculto} ${x.oculto === 1 ? 'semana' : 'semanas'} sin que puedan descubrirte donde naces`],
    [x.salta ? 1 : 0, 'aparece también un foco pequeño en una región vecina'],
    [x.c, `${mas(x.c)} de contagio`], [x.s, `${mas(x.s)} de sigilo: ${x.s > 0 ? 'cuesta más verte' : 'te descubren antes'}`], [x.l, `${mas(x.l)} de letalidad`],
    [-x.vacuna, `la vacuna empieza un ${Math.abs(x.vacuna)} % más ${x.vacuna > 0 ? 'avanzada' : 'atrasada'}`],
  ].filter(f => f[0]);
  const lista = f => { const t = f.map(y => y[1]).join('; '); return t && t[0].toUpperCase() + t.slice(1) + '.'; };
  x.favor = lista(frases.filter(f => f[0] > 0)); x.contra = lista(frases.filter(f => f[0] < 0));
  x.efecto = [x.favor, x.contra].filter(Boolean).join(' ');
}
if (typeof module !== 'undefined') module.exports = LLEGADA;
