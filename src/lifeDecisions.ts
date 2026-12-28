/**
 * Decisiones concretas para el recorrido de un nombre.
 *
 * Cada etapa de la vida tiene varios dilemas. Un dilema es una pregunta clara
 * con opciones que se excluyen entre sí: la persona toma una y las demás siguen
 * creciendo en las ramas vecinas. Las opciones están escritas en tercera
 * persona y sin marcas de género, para que funcionen con cualquier nombre:
 * «Ana estudia medicina», «Tomás estudia medicina».
 */

export type JourneyStage = 'infancia' | 'adolescencia' | 'juventud' | 'adultez' | 'madurez' | 'vejez'

export const JOURNEY_STAGES: readonly JourneyStage[] = [
  'infancia',
  'adolescencia',
  'juventud',
  'adultez',
  'madurez',
  'vejez',
]

export const JOURNEY_STAGE_LABEL: Record<JourneyStage, string> = {
  infancia: 'Infancia',
  adolescencia: 'Adolescencia',
  juventud: 'Juventud',
  adultez: 'Adultez',
  madurez: 'Madurez',
  vejez: 'Vejez',
}

export interface Dilemma {
  /** La pregunta que plantea la decisión. */
  question: string
  /** Opciones excluyentes, como predicado: «estudia medicina». */
  options: readonly string[]
}

const DILEMMAS: Record<JourneyStage, readonly Dilemma[]> = {
  infancia: [
    {
      question: '¿Qué hace en las tardes después de la escuela?',
      options: ['juega al fútbol en la plaza', 'aprende a tocar el piano', 'pasa horas dibujando', 'se queda leyendo cuentos', 'ayuda en el negocio de la familia'],
    },
    {
      question: '¿Dónde crece?',
      options: ['crece en el barrio donde nació', 'se muda con su familia a otra ciudad', 'se va a vivir con sus abuelos al campo', 'cambia de casa cada pocos años'],
    },
    {
      question: '¿Cómo enfrenta su primer gran miedo?',
      options: ['aprende a nadar aunque le da miedo el agua', 'no se anima y se queda en la orilla', 'le pide a un amigo que le enseñe', 'espera a juntar coraje para el próximo verano'],
    },
    {
      question: '¿Con quién comparte sus juegos?',
      options: ['juega todas las tardes con el vecino de al lado', 'comparte el banco con alguien que se vuelve inseparable', 'prefiere jugar con sus hermanos', 'pasa más tiempo con su perro que con otras personas'],
    },
  ],
  adolescencia: [
    {
      question: '¿Qué orientación elige en la secundaria?',
      options: ['elige la orientación en ciencias', 'elige la orientación en arte', 'elige una escuela técnica', 'elige humanidades', 'deja la escuela un tiempo para trabajar'],
    },
    {
      question: '¿En qué pone el corazón?',
      options: ['arma una banda con amigos', 'entra a un equipo de básquet', 'empieza a escribir un diario', 'se suma a un grupo de teatro', 'pasa las noches programando'],
    },
    {
      question: '¿Qué hace con un secreto importante?',
      options: ['se lo cuenta a su mejor amistad', 'se lo cuenta a su familia', 'lo guarda para siempre', 'lo escribe en una carta que nunca envía'],
    },
    {
      question: '¿Qué hace el verano de los dieciséis?',
      options: ['consigue su primer trabajo', 'viaja con amigos a la costa', 'se queda estudiando para un examen', 'pasa el verano en el pueblo de sus abuelos'],
    },
  ],
  juventud: [
    {
      question: '¿Qué estudia?',
      options: ['estudia medicina', 'estudia música', 'estudia ingeniería', 'estudia letras', 'aprende el oficio de carpintería', 'no estudia y empieza a trabajar'],
    },
    {
      question: '¿Dónde vive?',
      options: ['se queda en su ciudad', 'se muda a la capital', 'emigra a otro país', 'se va a vivir al campo'],
    },
    {
      question: '¿Qué hace con su primer amor?',
      options: ['se anima a confesarlo', 'nunca se lo dice', 'se va de viaje y se pierden de vista', 'se queda en una amistad'],
    },
    {
      question: '¿Qué hace con su primer sueldo?',
      options: ['lo ahorra entero', 'se compra una guitarra', 'viaja a conocer el mar', 'ayuda a su familia con las cuentas'],
    },
  ],
  adultez: [
    {
      question: '¿Qué hace con una oferta de trabajo lejos de casa?',
      options: ['acepta y se muda', 'la rechaza y se queda', 'negocia trabajar a distancia', 'renuncia a todo y abre su propio negocio'],
    },
    {
      question: '¿Cómo arma su familia?',
      options: ['tiene un hijo', 'adopta una hija', 'decide no tener hijos', 'cría a los hijos de su pareja'],
    },
    {
      question: '¿Dónde se instala?',
      options: ['compra una casa con patio', 'alquila un departamento en el centro', 'construye una casa en las afueras', 'vive en un barco durante un año'],
    },
    {
      question: '¿Qué hace cuando su trabajo deja de entusiasmarle?',
      options: ['cambia de profesión', 'pide un ascenso', 'se toma un año sabático', 'sigue igual y busca la alegría en otra parte'],
    },
  ],
  madurez: [
    {
      question: '¿Qué hace con un sueño postergado?',
      options: ['vuelve a estudiar', 'aprende a pintar', 'escribe la novela que siempre pensó', 'lo deja ir sin pena'],
    },
    {
      question: '¿Cómo acompaña a sus padres?',
      options: ['se muda cerca de ellos para cuidarlos', 'los lleva a vivir a su casa', 'los visita cada domingo', 'les escribe una carta larga'],
    },
    {
      question: '¿Qué hace con una pareja que se apaga?',
      options: ['se separa', 'empieza de nuevo con la misma persona', 'se va de viaje para pensar', 'decide quedarse y cuidar lo que queda'],
    },
    {
      question: '¿Qué hace con sus ahorros?',
      options: ['viaja por el mundo', 'abre un pequeño negocio', 'ayuda a sus hijos a comprar una casa', 'los guarda para la vejez'],
    },
  ],
  vejez: [
    {
      question: '¿Dónde pasa sus últimos años?',
      options: ['se queda en la casa de siempre', 'vuelve a su pueblo natal', 'se muda cerca de sus nietos', 'se va a vivir frente al mar'],
    },
    {
      question: '¿Qué deja escrito?',
      options: ['escribe sus memorias', 'deja cartas para cada nieto', 'no deja nada escrito', 'graba sus recetas en un cuaderno'],
    },
    {
      question: '¿Cómo usa el tiempo libre?',
      options: ['cuida un jardín', 'aprende un idioma nuevo', 'enseña lo que sabe en un taller', 'juega al ajedrez en la plaza'],
    },
    {
      question: '¿Qué hace con una vieja pelea?',
      options: ['busca a quien se fue y le pide perdón', 'perdona sin decirlo', 'la deja como está', 'escribe una carta y la envía'],
    },
  ],
}

export interface JourneyStep {
  stage: JourneyStage
  stageLabel: string
  question: string
  /** Todas las opciones de la decisión, como predicados: «estudia medicina». */
  options: readonly string[]
  /** Índice de la opción tomada. */
  chosen: number
}

/** FNV-1a de 32 bits: el mismo texto da siempre el mismo número. */
export function hashString(text: string): number {
  let h = 0x811c9dc5
  for (const ch of text) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Mezcla de enteros (la misma que usa el jardín para las semillas). */
function mix(a: number, b: number): number {
  let h = (a ^ Math.imul((b + 0x9e3779b9) | 0, 0x85ebca6b)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return (h ^ (h >>> 16)) >>> 0
}

/*
 * El jardín común.
 *
 * La pregunta pertenece a la decisión, no a la persona: cada abanico del jardín
 * (identificado por su semilla) plantea un dilema de la etapa que le toca, y
 * cada opción tiene su rama fija. Lo que cambia de un nombre a otro es la
 * respuesta. Así, dos nombres que responden lo mismo caminan literalmente por
 * la misma rama, y se separan en la primera decisión en que responden distinto.
 */

/** El dilema que plantea un abanico en una etapa. */
export function dilemmaFor(fanSeed: number, stage: JourneyStage): Dilemma {
  const list = DILEMMAS[stage]
  return list[mix(fanSeed, 0x51ed) % list.length]
}

/**
 * Las ramas de un abanico de `n` senderos donde caen las `count` opciones:
 * repartidas por la zona central y separadas, para que sus rótulos no se
 * pisen. El orden de las opciones sobre las ramas también depende del abanico.
 */
export function optionBranches(fanSeed: number, n: number, count: number): number[] {
  const slots: number[] = []
  for (let i = 0; i < count; i++) {
    const base = Math.round((n - 1) * (0.1 + (0.8 * (i + 0.5)) / count))
    const jitter = (mix(fanSeed, 0x3a + i) % 3) - 1
    let idx = Math.min(n - 1, Math.max(0, base + jitter))
    while (slots.includes(idx)) idx = (idx + 1) % n
    slots.push(idx)
  }
  // Mezclar qué opción va en qué rama (Fisher–Yates con la semilla del abanico).
  let h = mix(fanSeed, 0x77)
  for (let i = slots.length - 1; i > 0; i--) {
    h = mix(h, i)
    const j = h % (i + 1)
    ;[slots[i], slots[j]] = [slots[j], slots[i]]
  }
  return slots
}

/**
 * Qué responde una persona ante un dilema. Depende solo del nombre y de la
 * pregunta: ante la misma pregunta, el mismo nombre responde siempre lo mismo.
 */
export function pickFor(key: string, d: Dilemma): number {
  return hashString(`${key}|${d.question}`) % d.options.length
}

/** El paso de un recorrido, listo para mostrar. */
export function journeyStep(stage: JourneyStage, d: Dilemma, chosen: number): JourneyStep {
  return { stage, stageLabel: JOURNEY_STAGE_LABEL[stage], question: d.question, options: d.options, chosen }
}

export type NameCheck = { ok: true; name: string } | { ok: false; reason: string }

const MAX_WORDS = 3
const MIN_LEN = 2
const MAX_LEN = 40
/** Una palabra: letras (con tildes y ñ), y adentro guiones o apóstrofos sueltos. */
const WORD = /^\p{L}+(?:[-'’]\p{L}+)*$/u

/**
 * Acepta solo nombres: letras, espacios, guion y apóstrofo; de 2 a 40
 * caracteres y hasta tres palabras. Devuelve el nombre prolijo (espacios
 * simples, cada palabra con mayúscula inicial) o el motivo del rechazo.
 */
export function checkName(text: string): NameCheck {
  const clean = text.trim().replace(/\s+/g, ' ')
  if (clean.length === 0) return { ok: false, reason: 'Falta un nombre.' }
  if (/\d/.test(clean)) return { ok: false, reason: 'Un nombre no lleva números.' }
  if (clean.length < MIN_LEN) return { ok: false, reason: 'El nombre es demasiado corto.' }
  if (clean.length > MAX_LEN) return { ok: false, reason: `Hasta ${MAX_LEN} caracteres.` }
  const words = clean.split(' ')
  if (words.length > MAX_WORDS) return { ok: false, reason: 'Hasta tres palabras: nombre y apellido.' }
  if (!words.every((w) => WORD.test(w)))
    return { ok: false, reason: 'Solo letras, espacios, guiones y apóstrofos.' }
  const name = words
    .map((w) => w.replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase('es')))
    .join(' ')
  return { ok: true, name }
}

/** Forma de comparar nombres: sin tildes ni mayúsculas, para que «José» y «jose» sean el mismo. */
export function nameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
}
