import { hash32, rng } from './engine/random'

/**
 * Base de textos de las decisiones: la vida de cualquier persona.
 *
 * Recorrer el jardín es recorrer una vida. Cerca del presente, las decisiones
 * son de la adultez; hacia adelante, de la madurez y la vejez, y más allá, de
 * quienes vienen después. Hacia atrás, de la juventud, la adolescencia, la
 * infancia y, más atrás todavía, de quienes vinieron antes.
 *
 * Cada decisión muestra siempre la misma frase (sale de su semilla). Hay dos
 * fuentes, mezcladas:
 *  - frases escritas a mano, por etapa y por tema;
 *  - una gramática que combina apertura + acción + compañía + circunstancia +
 *    cierre, con piezas propias de cada etapa (cientos de miles de combinaciones;
 *    ver lifeFragmentCount).
 */

export type Stage =
  | 'antes'
  | 'infancia'
  | 'adolescencia'
  | 'juventud'
  | 'adultez'
  | 'madurez'
  | 'vejez'
  | 'despues'

export const STAGE_LABEL: Record<Stage, string> = {
  antes: 'Antes de nacer',
  infancia: 'Infancia',
  adolescencia: 'Adolescencia',
  juventud: 'Juventud',
  adultez: 'Adultez',
  madurez: 'Madurez',
  vejez: 'Vejez',
  despues: 'Después',
}

/** La etapa de la vida que corresponde a un nivel (decisiones desde el presente). */
export function stageOf(level: number): Stage {
  if (level <= -10) return 'antes'
  if (level <= -7) return 'infancia'
  if (level <= -4) return 'adolescencia'
  if (level <= -1) return 'juventud'
  if (level <= 2) return 'adultez'
  if (level <= 6) return 'madurez'
  if (level <= 10) return 'vejez'
  return 'despues'
}

interface StageBank {
  /** Frases completas escritas a mano. */
  curated: string[]
  /** Acciones en infinitivo (o, para «antes» y «después», sujeto + predicado). */
  actions: string[]
  /** Circunstancias propias de la etapa. */
  when: string[]
  /** Con quién (si no se da, se usa la lista general). */
  company?: string[]
}

const OPENERS = [
  'Casi sin pensarlo, ',
  'Por miedo, ',
  'Por amor, ',
  'Contra todo consejo, ',
  'Después de dudarlo mucho, ',
  'Sin decírselo a nadie, ',
  'Por orgullo, ',
  'Por cansancio, ',
  'Con alivio, ',
]

/** Con quién (lista general, para la vida adulta). */
const COMPANY = [' solo', ' sola', ' con un amigo', ' con una amiga', ' con su pareja', ' con un hermano', ' con su madre']

const CODAS = [', y no volver atrás', ', por primera vez', ', por última vez', ', otra vez', ', a medias']

const BANKS: Record<Stage, StageBank> = {
  antes: {
    curated: [
  'Tu bisabuela decide subir al barco.',
  'Un abuelo que no conociste se queda en el pueblo.',
  'Tus padres se conocen en otra fiesta.',
  'Tus padres no se conocen nunca.',
  'Alguien de tu familia aprende a leer de grande.',
  'Una tía abuela rechaza un casamiento arreglado.',
  'Tu abuelo pierde el tren que lo llevaba a la guerra.',
  'Tu madre elige tu nombre a último momento.',
  'Una carta llega tarde y una familia se separa.',
  'Alguien planta el árbol que vas a trepar.',
    ],
    actions: [
      'Tu bisabuela decide emigrar',
      'Tu abuelo se queda con el campo',
      'Una abuela abre un almacén',
      'Tus padres se mudan a la ciudad',
      'Tu madre sigue estudiando',
      'Tu padre acepta un trabajo lejos',
      'Un bisabuelo cambia de apellido',
      'Tu abuela aprende un oficio',
      'Alguien de tu familia se niega a callar',
      'Tus abuelos se casan',
      'Un pariente vende la casa familiar',
      'Tu madre vuelve a su país',
    ],
    when: [
      'hace un siglo',
      'mucho antes de que nacieras',
      'en otro país',
      'antes de la guerra',
      'en un pueblo que ya no existe',
      'con lo puesto',
      'una noche de invierno',
      'sin saber que vendrías',
    ],
  },
  infancia: {
    curated: [
  'Aprender a nadar.',
  'Tener miedo a la oscuridad.',
  'Elegir un mejor amigo para siempre.',
  'Romper un vidrio y decir la verdad.',
  'Esconderse debajo de la mesa.',
  'Perder el primer diente en la escuela.',
  'Preguntar de dónde vienen los bebés.',
  'No querer volver del cumpleaños.',
  'Leer un libro entero a escondidas.',
  'Enterrar un pájaro en el patio.',
    ],
    actions: [
      'aprender a andar en bicicleta',
      'pedir perdón',
      'compartir el último caramelo',
      'llorar en la puerta de la escuela',
      'trepar al árbol más alto',
      'inventar un amigo',
      'mentir sobre la tarea',
      'cuidar a un perro de la calle',
      'quedarse con la abuela',
      'dibujar en la pared',
      'perderse en el supermercado',
      'aprender a leer la hora',
      'decir la primera mala palabra',
      'regalar su juguete favorito',
      'animarse a saltar del trampolín',
      'quedarse callado en clase',
    ],
    company: [' con su abuela', ' con su madre', ' con su padre', ' con su hermano', ' con un amigo', ' solo', ' sola'],
    when: [
      'a los seis años',
      'en el recreo',
      'un domingo en la casa de la abuela',
      'en las vacaciones de verano',
      'antes de dormir',
      'el primer día de clases',
      'con las rodillas raspadas',
      'mientras los grandes hablaban',
    ],
  },
  adolescencia: {
    curated: [
  'Escribir una carta y no mandarla.',
  'Dejar el equipo de fútbol.',
  'Escaparse una noche.',
  'Decir que no a la primera pitada.',
  'Elegir una carrera por un profesor.',
  'Teñirse el pelo de verde.',
  'Pelearse con el mejor amigo.',
  'Escuchar el mismo disco cien veces.',
  'Confesar un amor en el último recreo.',
  'Repetir de año.',
    ],
    actions: [
      'besar por primera vez',
      'dejar de ir a misa',
      'aprender a tocar la guitarra',
      'defender a un compañero',
      'faltar a clase',
      'cambiar de grupo de amigos',
      'buscar el primer trabajo',
      'decir lo que pensaba en casa',
      'empezar un diario',
      'irse de viaje con amigos',
      'abandonar el piano',
      'ponerse a estudiar en serio',
      'hacerse un tatuaje',
      'dejar la casa de los padres por una noche',
      'ganar la primera discusión',
      'elegir un instrumento',
    ],
    company: [' con su mejor amiga', ' con su mejor amigo', ' con su hermano', ' con su primera novia', ' con su primer novio', ' solo', ' sola'],
    when: [
      'a los quince',
      'antes del examen',
      'en el último año de la secundaria',
      'en el viaje de egresados',
      'a la salida del colegio',
      'un sábado a la madrugada',
      'mientras todos miraban',
      'sin permiso',
    ],
  },
  juventud: {
    curated: [
  'Mudarse a otra ciudad.',
  'Dejar la carrera a la mitad.',
  'Aceptar el primer sueldo.',
  'Volver a casa de los padres.',
  'Viajar con una mochila y poco dinero.',
  'Alquilar el primer departamento.',
  'Decir te quiero primero.',
  'Rechazar una beca.',
  'Aprender otro idioma.',
  'Votar por primera vez.',
    ],
    actions: [
      'cambiar de carrera',
      'irse a vivir en pareja',
      'aceptar un trabajo que no le gustaba',
      'renunciar sin tener otro',
      'aprender un oficio',
      'quedarse en el país',
      'emigrar',
      'cortar con una relación',
      'tener un hijo',
      'no tener hijos',
      'empezar terapia',
      'presentarse a un concurso',
      'comprar un pasaje de ida',
      'dejar la banda',
      'anotarse en una carrera nocturna',
      'decir que no a una propuesta segura',
    ],
    when: [
      'a los veintitrés',
      'con poco dinero',
      'lejos de casa',
      'en una pensión compartida',
      'después de una fiesta',
      'en plena crisis',
      'con toda la vida por delante',
      'un lunes a la mañana',
    ],
  },
  adultez: {
    curated: [
  'Decir que sí.',
  'Decir que no.',
  'Tomar el otro tren.',
  'Llamar antes de que sea tarde.',
  'Aceptar el trabajo.',
  'Rechazarlo.',
  'Volver a empezar.',
  'Pedir un préstamo.',
  'Perdonar.',
  'No perdonar.',
  'Mudarse otra vez.',
  'Callar.',
  'Hablar primero.',
    ],
    actions: [
      'comprar la casa',
      'cambiar de trabajo',
      'abrir un negocio',
      'separarse',
      'casarse',
      'cuidar a un padre enfermo',
      'pedir un aumento',
      'volver a estudiar',
      'adoptar un perro',
      'mudarse al campo',
      'dejar de fumar',
      'empezar a correr',
      'vender el auto',
      'decir la verdad en una reunión',
      'quedarse un año más',
      'tomarse un año sabático',
      'perdonar una deuda',
      'renunciar a un ascenso',
      'aprender a cocinar en serio',
    ],
    when: [
      'a los cuarenta',
      'un martes cualquiera',
      'después de una mala noche',
      'con los chicos dormidos',
      'en la fila del banco',
      'entre dos reuniones',
      'sin tiempo para pensarlo',
      'mirando por la ventana',
    ],
  },
  madurez: {
    curated: [
  'Escribir el libro.',
  'No escribirlo nunca.',
  'Reencontrarse con un viejo amor.',
  'Aprender a pintar.',
  'Hacer las paces con un hermano.',
  'Vender la casa grande.',
  'Viajar al pueblo de los abuelos.',
  'Jubilarse antes de tiempo.',
  'Seguir trabajando.',
  'Ser abuelo por primera vez.',
    ],
    actions: [
      'cambiar de vida',
      'volver al país',
      'donar lo que sobraba',
      'aprender a decir que no',
      'cuidar a los nietos',
      'empezar un taller de escritura',
      'mudarse al mar',
      'retomar la música',
      'pedir perdón a un hijo',
      'aceptar un diagnóstico',
      'dejar el puesto a otro',
      'ordenar las fotos viejas',
      'cambiar de ciudad por última vez',
      'contar un secreto de familia',
      'dejar de esperar una llamada',
      'empezar a nadar',
    ],
    company: [' con su pareja', ' con un viejo amigo', ' con sus hijos', ' con un hermano', ' solo', ' sola'],
    when: [
      'a los cincuenta y tantos',
      'cuando los hijos ya se fueron',
      'después del primer susto',
      'con más tiempo que antes',
      'en el cumpleaños redondo',
      'una tarde de domingo',
      'frente al espejo',
      'casi sin fuerzas',
    ],
  },
  vejez: {
    curated: [
  'Contar la historia completa.',
  'Guardar el secreto.',
  'Regalar los libros.',
  'Volver a bailar.',
  'Escribir una carta a los nietos.',
  'Quedarse en la casa de siempre.',
  'Mudarse con una hija.',
  'Aprender a usar el teléfono.',
  'Plantar un árbol que no va a ver crecer.',
  'Despedirse a tiempo.',
    ],
    actions: [
      'repartir las cosas',
      'llamar a un amigo de la infancia',
      'dejar de manejar',
      'hacer un último viaje',
      'perdonar al hermano',
      'escribir sus memorias',
      'cuidar el jardín',
      'pedir ayuda',
      'contar la verdad',
      'reírse de todo',
      'enseñar una receta',
      'mirar el mar otra vez',
      'aprender un idioma nuevo',
      'volver a la casa de la infancia',
      'regalar el reloj del abuelo',
      'decir te quiero sin vergüenza',
    ],
    company: [' con sus nietos', ' con un viejo amigo', ' con su hija', ' con su hijo', ' solo', ' sola'],
    when: [
      'a los ochenta',
      'una tarde de lluvia',
      'sin apuro',
      'con la memoria intacta',
      'en el sillón de siempre',
      'cuando nadie lo esperaba',
      'en voz baja',
      'al final del verano',
    ],
  },
  despues: {
    curated: [
  'Alguien encuentra tus cartas.',
  'Una nieta lleva tu nombre.',
  'Un desconocido lee lo que escribiste.',
  'La casa se vende y otra familia la habita.',
  'Alguien repite una receta tuya.',
  'Tu árbol da sombra a otros chicos.',
  'Nadie recuerda tu nombre.',
  'Todos recuerdan una frase tuya.',
    ],
    actions: [
      'Tu nieta decide emigrar',
      'Alguien que todavía no nació elige un oficio',
      'Un bisnieto aprende tu idioma',
      'Una desconocida compra tu biblioteca',
      'Tus hijos venden la casa',
      'Alguien vuelve al pueblo de tu familia',
      'Un nieto escribe sobre vos',
      'Tus amigos se reúnen una vez más',
    ],
    when: [
      'dentro de cien años',
      'cuando ya no estés',
      'en una ciudad que todavía no existe',
      'una mañana cualquiera',
      'sin saber de dónde viene',
      'mucho después',
    ],
  },
}

/** Un poco de la trama del cuento, mezclada con baja probabilidad. */
const STORY = [
  'El desconocido llama a la puerta.',
  'Nadie abre la puerta.',
  'La carta llega a tiempo.',
  'Albert es su amigo.',
  'Albert es su enemigo.',
  'Yu Tsun pierde el tren.',
  'Madden llega tarde.',
  'Ts’ui Pên termina el laberinto.',
]

const pick = <T>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)]

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * La frase de una decisión: depende solo de su semilla y de su nivel, así que
 * cada decisión dice siempre lo mismo.
 */
export function lifeFragment(seed: number, level: number): string {
  const r = rng(hash32(seed, 0x11fe))
  const roll = r()
  if (roll < 0.05) return pick(r, STORY)
  const bank = BANKS[stageOf(level)]
  if (roll < 0.45) return pick(r, bank.curated)

  // Gramática: acción + entre 0 y 3 piezas opcionales (casi siempre 1 o 2), para
  // que las frases no se vuelvan largas: [apertura] acción [compañía]
  // [circunstancia] [cierre].
  const stage = stageOf(level)
  const subjectFirst = stage === 'antes' || stage === 'despues'
  const action = pick(r, bank.actions)
  if (subjectFirst) {
    const when = r() < 0.7 ? ` ${pick(r, bank.when)}` : ''
    return `${action}${when}.`
  }
  const k = r()
  const slots = k < 0.15 ? 0 : k < 0.55 ? 1 : k < 0.9 ? 2 : 3
  // Orden aleatorio de las cuatro piezas; se usan las primeras `slots`.
  const order = ['when', 'opener', 'company', 'coda'].sort(() => r() - 0.5)
  const use = new Set(order.slice(0, slots))
  const opener = use.has('opener') ? pick(r, OPENERS) : ''
  const company = use.has('company') ? pick(r, bank.company ?? COMPANY) : ''
  const when = use.has('when') ? ` ${pick(r, bank.when)}` : ''
  const coda = use.has('coda') ? pick(r, CODAS) : ''
  return capitalize(`${opener}${action}${company}${when}${coda}.`)
}

/** Cuántas frases distintas puede producir la base (para la documentación). */
export function lifeFragmentCount(): number {
  let total = STORY.length
  for (const stage of Object.keys(BANKS) as Stage[]) {
    const b = BANKS[stage]
    total += b.curated.length
    if (stage === 'antes' || stage === 'despues') {
      total += b.actions.length * (b.when.length + 1)
      continue
    }
    // Suma sobre los subconjuntos de hasta 3 de las 4 piezas opcionales.
    const sizes = [OPENERS.length, (b.company ?? COMPANY).length, b.when.length, CODAS.length]
    let combos = 0
    for (let mask = 0; mask < 16; mask++) {
      let bits = 0
      let prod = 1
      for (let i = 0; i < 4; i++) {
        if (mask & (1 << i)) {
          bits++
          prod *= sizes[i]
        }
      }
      if (bits <= 3) combos += prod
    }
    total += b.actions.length * combos
  }
  return total
}
