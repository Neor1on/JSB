import type { Lang } from './i18n'
import { placesOf, type Place } from './places'

/**
 * Concrete decisions for a name's journey.
 *
 * Each life stage has several dilemmas. A dilemma is a clear question whose
 * options exclude each other: the person takes one and the rest keep growing
 * on the neighbouring branches. Options are written in the third person and,
 * in Spanish, without gender marks, so they work with any name:
 * «Ana estudia medicina», "Tomás studies medicine".
 *
 * Both languages share the same structure (same dilemmas, same order, same
 * number of options), so an index means the same decision in either one.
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

export const JOURNEY_STAGE_LABEL: Record<Lang, Record<JourneyStage, string>> = {
  es: {
    infancia: 'Infancia',
    adolescencia: 'Adolescencia',
    juventud: 'Juventud',
    adultez: 'Adultez',
    madurez: 'Madurez',
    vejez: 'Vejez',
  },
  en: {
    infancia: 'Childhood',
    adolescencia: 'Adolescence',
    juventud: 'Youth',
    adultez: 'Adulthood',
    madurez: 'Maturity',
    vejez: 'Old age',
  },
}

export interface Dilemma {
  /** The question the decision poses. */
  question: string
  /** Mutually exclusive options, as predicates: "studies medicine". */
  options: readonly string[]
}

const DILEMMAS: Record<Lang, Record<JourneyStage, readonly Dilemma[]>> = {
  es: {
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
  },
  en: {
    infancia: [
      {
        question: 'What do they do in the afternoons after school?',
        options: ['plays football in the square', 'learns to play the piano', 'spends hours drawing', 'stays in reading stories', 'helps out in the family shop'],
      },
      {
        question: 'Where do they grow up?',
        options: ['grows up in the neighbourhood where they were born', 'moves with the family to another city', 'goes to live with their grandparents in the country', 'changes houses every few years'],
      },
      {
        question: 'How do they face their first great fear?',
        options: ['learns to swim despite being afraid of the water', "doesn't dare and stays on the shore", 'asks a friend to teach them', 'waits to gather courage for next summer'],
      },
      {
        question: 'Who do they share their games with?',
        options: ['plays every afternoon with the kid next door', 'shares a desk with someone who becomes inseparable', 'prefers playing with their siblings', 'spends more time with their dog than with people'],
      },
    ],
    adolescencia: [
      {
        question: 'Which track do they choose in secondary school?',
        options: ['chooses the science track', 'chooses the arts track', 'chooses a technical school', 'chooses the humanities', 'leaves school for a while to work'],
      },
      {
        question: 'Where do they put their heart?',
        options: ['starts a band with friends', 'joins a basketball team', 'starts keeping a diary', 'joins a theatre group', 'spends the nights programming'],
      },
      {
        question: 'What do they do with an important secret?',
        options: ['tells their best friend', 'tells their family', 'keeps it forever', 'writes it in a letter they never send'],
      },
      {
        question: 'What do they do the summer they turn sixteen?',
        options: ['gets their first job', 'travels to the coast with friends', 'stays home studying for an exam', "spends the summer in their grandparents' village"],
      },
    ],
    juventud: [
      {
        question: 'What do they study?',
        options: ['studies medicine', 'studies music', 'studies engineering', 'studies literature', 'learns carpentry', "doesn't study and starts working"],
      },
      {
        question: 'Where do they live?',
        options: ['stays in their hometown', 'moves to the capital', 'emigrates to another country', 'goes to live in the countryside'],
      },
      {
        question: 'What do they do about their first love?',
        options: ['dares to confess it', 'never says a word', 'goes travelling and they lose touch', 'settles for a friendship'],
      },
      {
        question: 'What do they do with their first pay cheque?',
        options: ['saves all of it', 'buys a guitar', 'travels to see the sea', 'helps the family with the bills'],
      },
    ],
    adultez: [
      {
        question: 'What do they do with a job offer far from home?',
        options: ['accepts and moves', 'turns it down and stays', 'negotiates working remotely', 'quits everything and opens their own business'],
      },
      {
        question: 'How do they build a family?',
        options: ['has a son', 'adopts a daughter', 'decides not to have children', "raises their partner's children"],
      },
      {
        question: 'Where do they settle?',
        options: ['buys a house with a garden', 'rents a flat downtown', 'builds a house on the outskirts', 'lives on a boat for a year'],
      },
      {
        question: 'What do they do when their work stops exciting them?',
        options: ['changes profession', 'asks for a promotion', 'takes a sabbatical year', 'carries on and looks for joy elsewhere'],
      },
    ],
    madurez: [
      {
        question: 'What do they do with a postponed dream?',
        options: ['goes back to studying', 'learns to paint', 'writes the novel they always had in mind', 'lets it go without regret'],
      },
      {
        question: 'How do they stand by their parents?',
        options: ['moves close by to look after them', 'takes them in to live at home', 'visits them every Sunday', 'writes them a long letter'],
      },
      {
        question: 'What do they do with a relationship that is fading?',
        options: ['separates', 'starts over with the same person', 'goes on a trip to think', 'decides to stay and care for what is left'],
      },
      {
        question: 'What do they do with their savings?',
        options: ['travels the world', 'opens a small business', 'helps their children buy a house', 'keeps them for old age'],
      },
    ],
    vejez: [
      {
        question: 'Where do they spend their last years?',
        options: ['stays in the same old house', 'returns to their home village', 'moves close to their grandchildren', 'goes to live by the sea'],
      },
      {
        question: 'What do they leave in writing?',
        options: ['writes their memoirs', 'leaves a letter for each grandchild', 'leaves nothing in writing', 'copies their recipes into a notebook'],
      },
      {
        question: 'How do they spend their free time?',
        options: ['tends a garden', 'learns a new language', 'teaches what they know in a workshop', 'plays chess in the square'],
      },
      {
        question: 'What do they do about an old quarrel?',
        options: ['looks for the one who left and asks forgiveness', 'forgives without saying so', 'leaves it as it is', 'writes a letter and sends it'],
      },
    ],
  },
}

/** A journey step, independent of the language: which dilemma, which answer. */
export interface JourneyStep {
  stage: JourneyStage
  /** Index of the dilemma within its stage. */
  dilemma: number
  /** Index of the option taken. */
  chosen: number
}

/** The texts of a journey step, in one language. */
export interface StepText {
  stageLabel: string
  question: string
  /** All the options, as predicates: "studies medicine". */
  options: readonly string[]
}

export function dilemmaOf(stage: JourneyStage, index: number, lang: Lang): Dilemma {
  return DILEMMAS[lang][stage][index]
}

export function stepText(step: JourneyStep, lang: Lang): StepText {
  const d = dilemmaOf(step.stage, step.dilemma, lang)
  return { stageLabel: JOURNEY_STAGE_LABEL[lang][step.stage], question: d.question, options: d.options }
}

/** 32-bit FNV-1a: the same text always gives the same number. */
export function hashString(text: string): number {
  let h = 0x811c9dc5
  for (const ch of text) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Integer mixing (the same one the garden uses for its seeds). */
function mix(a: number, b: number): number {
  let h = (a ^ Math.imul((b + 0x9e3779b9) | 0, 0x85ebca6b)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return (h ^ (h >>> 16)) >>> 0
}

/*
 * The common garden.
 *
 * The question belongs to the decision, not to the person: each fan of the
 * garden (identified by its seed) poses a dilemma of its stage, and each option
 * has its fixed branch. What changes from one name to another is the answer.
 * So two names that answer the same literally walk the same branch, and part
 * at the first decision where they answer differently.
 */

/** Which dilemma (index within the stage) a fan poses. */
export function dilemmaFor(fanSeed: number, stage: JourneyStage): number {
  return mix(fanSeed, 0x51ed) % DILEMMAS.es[stage].length
}

/** How many options a dilemma has (the same in every language). */
export function optionCount(stage: JourneyStage, dilemma: number): number {
  return DILEMMAS.es[stage][dilemma].options.length
}

/**
 * The branches of a fan of `n` paths where its `count` options fall: spread
 * over the central area and apart, so their labels do not overlap. The order
 * of the options over the branches also depends on the fan.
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
  // Shuffle which option goes on which branch (Fisher–Yates with the fan seed).
  let h = mix(fanSeed, 0x77)
  for (let i = slots.length - 1; i > 0; i--) {
    h = mix(h, i)
    const j = h % (i + 1)
    ;[slots[i], slots[j]] = [slots[j], slots[i]]
  }
  return slots
}

/**
 * The last bits of FNV-1a are weak: taken alone, every name fell into one of
 * four groups that answered all the four-option questions alike. Mixing them
 * makes each name its own. Changing this value changes everyone's life.
 */
const ANSWER_SALT = 0x98676

/**
 * What a person answers to a dilemma. It depends only on the name and the
 * question (always the Spanish text, so the language never changes a life):
 * faced with the same question, the same name always answers the same.
 */
export function pickFor(key: string, stage: JourneyStage, dilemma: number): number {
  const d = DILEMMAS.es[stage][dilemma]
  return mix(hashString(`${key}|${d.question}`), ANSWER_SALT) % d.options.length
}

/** A place where two lives that had parted meet again. */
export interface Meeting {
  /** Step (1…6) at which the second of them gets there. */
  step: number
  /** The step of each life (red, blue) whose choice leads there. */
  at: readonly [number, number]
  place: Place
}

/**
 * Where two lives meet after parting: a place both arrive at because of what
 * they chose, together or one long before the other. Each choice brings them
 * together once at most. Only between different people: two lives of one person
 * do not meet.
 */
export function meetingsOf(
  a: { key: string; journey: JourneyStep[] },
  b: { key: string; journey: JourneyStep[] },
  split: number | null,
): Meeting[] {
  if (split === null || a.key === b.key) return []
  const out: Meeting[] = []
  const free = (life: 0 | 1, step: number) => step >= split && !out.some((m) => m.at[life] === step)
  for (let step = split + 1; step <= a.journey.length; step++) {
    // First the choices of this same stage, then one of them with the latest earlier one.
    const pairs: [number, number][] = [[step, step]]
    for (let back = 1; back <= step - split; back++) pairs.push([step, step - back], [step - back, step])
    for (const at of pairs) {
      if (!free(0, at[0]) || !free(1, at[1])) continue
      const theirs = placesOf(b.journey[at[1] - 1])
      const place = placesOf(a.journey[at[0] - 1]).find((p) => theirs.includes(p))
      if (!place) continue
      out.push({ step, at, place })
      break
    }
  }
  return out
}

/** Why a text is not accepted as a name. */
export type NameError = 'empty' | 'digits' | 'short' | 'long' | 'words' | 'chars'

export type NameCheck = { ok: true; name: string } | { ok: false; reason: NameError }

export const MAX_NAME_LEN = 40
const MAX_WORDS = 3
const MIN_LEN = 2
/** A word: letters (accents and ñ included), with single inner hyphens or apostrophes. */
const WORD = /^\p{L}+(?:[-'’]\p{L}+)*$/u

/**
 * Accepts only names: letters, spaces, hyphen and apostrophe; 2 to 40
 * characters and up to three words. Returns the tidy name (single spaces,
 * each word capitalised) or the reason for rejecting it.
 */
export function checkName(text: string): NameCheck {
  const clean = text.trim().replace(/\s+/g, ' ')
  if (clean.length === 0) return { ok: false, reason: 'empty' }
  if (/\d/.test(clean)) return { ok: false, reason: 'digits' }
  if (clean.length < MIN_LEN) return { ok: false, reason: 'short' }
  if (clean.length > MAX_NAME_LEN) return { ok: false, reason: 'long' }
  const words = clean.split(' ')
  if (words.length > MAX_WORDS) return { ok: false, reason: 'words' }
  if (!words.every((w) => WORD.test(w))) return { ok: false, reason: 'chars' }
  const name = words
    .map((w) => w.replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase('es')))
    .join(' ')
  return { ok: true, name }
}

/** How names are compared: no accents or capitals, so «José» and «jose» are the same. */
export function nameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
}
