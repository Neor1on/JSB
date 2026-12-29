import type { Lang } from './i18n'
import { hash32, rng } from './engine/random'

/**
 * The decision texts: anyone's life.
 *
 * Walking the garden is walking a life. Near the present, decisions belong to
 * adulthood; going forward, to maturity and old age, and beyond that, to those
 * who come after. Going back, to youth, adolescence, childhood and, further
 * back still, to those who came before.
 *
 * Each decision always shows the same sentence (it comes from its seed). There
 * are two sources, mixed:
 *  - hand-written sentences, by stage and theme;
 *  - a grammar that combines opener + action + company + circumstance + coda,
 *    with pieces specific to each stage (hundreds of thousands of combinations;
 *    see lifeFragmentCount).
 *
 * Spanish and English banks are parallel (same lists, same lengths), so the
 * same seed picks the same sentence in both languages.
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

export const STAGE_LABEL: Record<Lang, Record<Stage, string>> = {
  es: {
    antes: 'Antes de nacer',
    infancia: 'Infancia',
    adolescencia: 'Adolescencia',
    juventud: 'Juventud',
    adultez: 'Adultez',
    madurez: 'Madurez',
    vejez: 'Vejez',
    despues: 'Después',
  },
  en: {
    antes: 'Before birth',
    infancia: 'Childhood',
    adolescencia: 'Adolescence',
    juventud: 'Youth',
    adultez: 'Adulthood',
    madurez: 'Maturity',
    vejez: 'Old age',
    despues: 'Afterwards',
  },
}

/** The life stage of a level (decisions away from the present). */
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
  /** Complete hand-written sentences. */
  curated: string[]
  /** Actions in the infinitive (or, for "before" and "after", subject + predicate). */
  actions: string[]
  /** Circumstances typical of the stage. */
  when: string[]
  /** Who with (if missing, the general list is used). */
  company?: string[]
}

const OPENERS_ES = [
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

/** Who with (general list, for adult life). */
const COMPANY_ES = [' solo', ' sola', ' con un amigo', ' con una amiga', ' con su pareja', ' con un hermano', ' con su madre']

const CODAS_ES = [', y no volver atrás', ', por primera vez', ', por última vez', ', otra vez', ', a medias']

const BANKS_ES: Record<Stage, StageBank> = {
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

/** A little of the story's plot, mixed in with low probability. */
const STORY_ES = [
  'El desconocido llama a la puerta.',
  'Nadie abre la puerta.',
  'La carta llega a tiempo.',
  'Albert es su amigo.',
  'Albert es su enemigo.',
  'Yu Tsun pierde el tren.',
  'Madden llega tarde.',
  'Ts’ui Pên termina el laberinto.',
]

const OPENERS_EN = [
  'Almost without thinking, ',
  'Out of fear, ',
  'Out of love, ',
  'Against all advice, ',
  'After much hesitation, ',
  'Without telling anyone, ',
  'Out of pride, ',
  'Out of weariness, ',
  'With relief, ',
]

const COMPANY_EN = [' alone', ' on their own', ' with a friend', ' with a close friend', ' with their partner', ' with a brother', ' with their mother']

const CODAS_EN = [', and never look back', ', for the first time', ', for the last time', ', once again', ', halfway']

const BANKS_EN: Record<Stage, StageBank> = {
  antes: {
    curated: [
      'Your great-grandmother decides to board the ship.',
      'A grandfather you never met stays in the village.',
      'Your parents meet at a different party.',
      'Your parents never meet.',
      'Someone in your family learns to read late in life.',
      'A great-aunt refuses an arranged marriage.',
      'Your grandfather misses the train that was taking him to war.',
      'Your mother chooses your name at the last minute.',
      'A letter arrives late and a family splits up.',
      'Someone plants the tree you will climb.',
    ],
    actions: [
      'Your great-grandmother decides to emigrate',
      'Your grandfather keeps the farm',
      'A grandmother opens a corner shop',
      'Your parents move to the city',
      'Your mother keeps studying',
      'Your father takes a job far away',
      'A great-grandfather changes his surname',
      'Your grandmother learns a trade',
      'Someone in your family refuses to keep quiet',
      'Your grandparents get married',
      'A relative sells the family house',
      'Your mother goes back to her country',
    ],
    when: [
      'a century ago',
      'long before you were born',
      'in another country',
      'before the war',
      'in a village that no longer exists',
      'with nothing but the clothes on their back',
      'one winter night',
      'without knowing you would come',
    ],
  },
  infancia: {
    curated: [
      'Learn to swim.',
      'Be afraid of the dark.',
      'Choose a best friend forever.',
      'Break a window and tell the truth.',
      'Hide under the table.',
      'Lose the first tooth at school.',
      'Ask where babies come from.',
      'Refuse to leave the birthday party.',
      'Read a whole book in secret.',
      'Bury a bird in the garden.',
    ],
    actions: [
      'learn to ride a bike',
      'say sorry',
      'share the last sweet',
      'cry at the school gate',
      'climb the tallest tree',
      'invent a friend',
      'lie about the homework',
      'look after a stray dog',
      'stay with grandma',
      'draw on the wall',
      'get lost in the supermarket',
      'learn to tell the time',
      'say the first swear word',
      'give away the favourite toy',
      'dare to jump off the diving board',
      'keep quiet in class',
    ],
    company: [' with grandma', ' with mum', ' with dad', ' with a brother', ' with a friend', ' alone', ' on their own'],
    when: [
      'at six years old',
      'at break time',
      "one Sunday at grandma's house",
      'in the summer holidays',
      'before bedtime',
      'on the first day of school',
      'with scraped knees',
      'while the grown-ups talked',
    ],
  },
  adolescencia: {
    curated: [
      'Write a letter and never send it.',
      'Quit the football team.',
      'Sneak out one night.',
      'Say no to the first cigarette.',
      'Choose a degree because of a teacher.',
      'Dye their hair green.',
      'Fall out with their best friend.',
      'Listen to the same record a hundred times.',
      'Confess a crush at the last break.',
      'Repeat a school year.',
    ],
    actions: [
      'kiss for the first time',
      'stop going to church',
      'learn to play the guitar',
      'stand up for a classmate',
      'skip class',
      'change groups of friends',
      'look for a first job',
      'speak their mind at home',
      'start a diary',
      'go on a trip with friends',
      'give up the piano',
      'start studying seriously',
      'get a tattoo',
      "spend a night away from their parents' house",
      'win their first argument',
      'choose an instrument',
    ],
    company: [' with their best friend', ' with their closest friend', ' with a brother', ' with their first girlfriend', ' with their first boyfriend', ' alone', ' on their own'],
    when: [
      'at fifteen',
      'before the exam',
      'in the last year of school',
      'on the graduation trip',
      'outside the school gates',
      'at dawn one Saturday',
      'while everyone watched',
      'without permission',
    ],
  },
  juventud: {
    curated: [
      'Move to another city.',
      'Drop out halfway through the degree.',
      'Accept the first pay cheque.',
      "Move back to their parents' house.",
      'Travel with a backpack and little money.',
      'Rent their first flat.',
      'Say "I love you" first.',
      'Turn down a scholarship.',
      'Learn another language.',
      'Vote for the first time.',
    ],
    actions: [
      'change degrees',
      'move in with a partner',
      'take a job they did not like',
      'quit without another lined up',
      'learn a trade',
      'stay in the country',
      'emigrate',
      'end a relationship',
      'have a child',
      'not have children',
      'start therapy',
      'enter a competition',
      'buy a one-way ticket',
      'leave the band',
      'sign up for an evening degree',
      'say no to a safe offer',
    ],
    when: [
      'at twenty-three',
      'with little money',
      'far from home',
      'in a shared boarding house',
      'after a party',
      'in the middle of a crisis',
      'with their whole life ahead',
      'on a Monday morning',
    ],
  },
  adultez: {
    curated: [
      'Say yes.',
      'Say no.',
      'Take the other train.',
      'Call before it is too late.',
      'Accept the job.',
      'Turn it down.',
      'Start over.',
      'Ask for a loan.',
      'Forgive.',
      'Not forgive.',
      'Move house again.',
      'Keep quiet.',
      'Speak first.',
    ],
    actions: [
      'buy the house',
      'change jobs',
      'open a business',
      'separate',
      'get married',
      'care for a sick parent',
      'ask for a raise',
      'go back to studying',
      'adopt a dog',
      'move to the countryside',
      'quit smoking',
      'take up running',
      'sell the car',
      'tell the truth in a meeting',
      'stay one more year',
      'take a year off',
      'forgive a debt',
      'turn down a promotion',
      'learn to cook properly',
    ],
    when: [
      'at forty',
      'on an ordinary Tuesday',
      'after a bad night',
      'with the children asleep',
      'in the queue at the bank',
      'between two meetings',
      'with no time to think',
      'looking out of the window',
    ],
  },
  madurez: {
    curated: [
      'Write the book.',
      'Never write it.',
      'Meet an old love again.',
      'Learn to paint.',
      'Make peace with a brother.',
      'Sell the big house.',
      "Travel to the grandparents' village.",
      'Retire early.',
      'Keep working.',
      'Become a grandparent for the first time.',
    ],
    actions: [
      'change their life',
      'return to their country',
      'give away what was left over',
      'learn to say no',
      'look after the grandchildren',
      'join a writing workshop',
      'move to the seaside',
      'take up music again',
      'ask a child for forgiveness',
      'accept a diagnosis',
      'hand the job over to someone else',
      'sort the old photographs',
      'change cities one last time',
      'tell a family secret',
      'stop waiting for a call',
      'take up swimming',
    ],
    company: [' with their partner', ' with an old friend', ' with their children', ' with a brother', ' alone', ' on their own'],
    when: [
      'in their fifties',
      'once the children have left',
      'after the first scare',
      'with more time than before',
      'on a milestone birthday',
      'one Sunday afternoon',
      'in front of the mirror',
      'almost out of strength',
    ],
  },
  vejez: {
    curated: [
      'Tell the whole story.',
      'Keep the secret.',
      'Give away the books.',
      'Dance again.',
      'Write a letter to the grandchildren.',
      'Stay in the same old house.',
      'Move in with a daughter.',
      'Learn to use the phone.',
      'Plant a tree they will not see grow.',
      'Say goodbye in time.',
    ],
    actions: [
      'share out their belongings',
      'call a childhood friend',
      'stop driving',
      'take one last trip',
      'forgive their brother',
      'write their memoirs',
      'tend the garden',
      'ask for help',
      'tell the truth',
      'laugh at everything',
      'teach a recipe',
      'look at the sea once more',
      'learn a new language',
      'go back to the childhood home',
      "give away grandfather's watch",
      'say "I love you" without shame',
    ],
    company: [' with their grandchildren', ' with an old friend', ' with their daughter', ' with their son', ' alone', ' on their own'],
    when: [
      'at eighty',
      'one rainy afternoon',
      'in no hurry',
      'with their memory intact',
      'in the usual armchair',
      'when nobody expected it',
      'in a low voice',
      'at the end of summer',
    ],
  },
  despues: {
    curated: [
      'Someone finds your letters.',
      'A granddaughter carries your name.',
      'A stranger reads what you wrote.',
      'The house is sold and another family lives in it.',
      'Someone repeats one of your recipes.',
      'Your tree gives shade to other children.',
      'Nobody remembers your name.',
      'Everyone remembers something you said.',
    ],
    actions: [
      'Your granddaughter decides to emigrate',
      'Someone not yet born chooses a trade',
      'A great-grandson learns your language',
      'A stranger buys your library',
      'Your children sell the house',
      "Someone returns to your family's village",
      'A grandson writes about you',
      'Your friends gather once more',
    ],
    when: [
      'a hundred years from now',
      'when you are gone',
      'in a city that does not exist yet',
      'one ordinary morning',
      'without knowing where it comes from',
      'long after',
    ],
  },
}

/** A little of the story's plot, mixed in with low probability. */
const STORY_EN = [
  'The stranger knocks at the door.',
  'Nobody opens the door.',
  'The letter arrives in time.',
  'Albert is his friend.',
  'Albert is his enemy.',
  'Yu Tsun misses the train.',
  'Madden arrives late.',
  'Ts’ui Pên finishes the labyrinth.',
]

interface Grammar {
  openers: readonly string[]
  company: readonly string[]
  codas: readonly string[]
  banks: Record<Stage, StageBank>
  story: readonly string[]
}

const GRAMMAR: Record<Lang, Grammar> = {
  es: { openers: OPENERS_ES, company: COMPANY_ES, codas: CODAS_ES, banks: BANKS_ES, story: STORY_ES },
  en: { openers: OPENERS_EN, company: COMPANY_EN, codas: CODAS_EN, banks: BANKS_EN, story: STORY_EN },
}

const pick = <T>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)]

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * The sentence of a decision: it depends only on its seed and level, so each
 * decision always says the same thing (and the same thing in both languages).
 */
export function lifeFragment(seed: number, level: number, lang: Lang = 'es'): string {
  const g = GRAMMAR[lang]
  const r = rng(hash32(seed, 0x11fe))
  const roll = r()
  if (roll < 0.05) return pick(r, g.story)
  const stage = stageOf(level)
  const bank = g.banks[stage]
  if (roll < 0.45) return pick(r, bank.curated)

  // Grammar: action + between 0 and 3 optional pieces (usually 1 or 2), so the
  // sentences do not grow long: [opener] action [company] [circumstance] [coda].
  const subjectFirst = stage === 'antes' || stage === 'despues'
  const action = pick(r, bank.actions)
  if (subjectFirst) {
    const when = r() < 0.7 ? ` ${pick(r, bank.when)}` : ''
    return `${action}${when}.`
  }
  const k = r()
  const slots = k < 0.15 ? 0 : k < 0.55 ? 1 : k < 0.9 ? 2 : 3
  // Random order of the four pieces; the first `slots` are used.
  const order = ['when', 'opener', 'company', 'coda'].sort(() => r() - 0.5)
  const use = new Set(order.slice(0, slots))
  const opener = use.has('opener') ? pick(r, g.openers) : ''
  const company = use.has('company') ? pick(r, bank.company ?? g.company) : ''
  const when = use.has('when') ? ` ${pick(r, bank.when)}` : ''
  const coda = use.has('coda') ? pick(r, g.codas) : ''
  return capitalize(`${opener}${action}${company}${when}${coda}.`)
}

/** How many different sentences the bank can produce (for the documentation). */
export function lifeFragmentCount(): number {
  const g = GRAMMAR.es
  let total = g.story.length
  for (const stage of Object.keys(g.banks) as Stage[]) {
    const b = g.banks[stage]
    total += b.curated.length
    if (stage === 'antes' || stage === 'despues') {
      total += b.actions.length * (b.when.length + 1)
      continue
    }
    // Sum over the subsets of up to 3 of the 4 optional pieces.
    const sizes = [g.openers.length, (b.company ?? g.company).length, b.when.length, g.codas.length]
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

/** Development check: both languages must have lists of the same length. */
export function parallelMismatches(): string[] {
  const out: string[] = []
  const { es, en } = GRAMMAR
  const same = (what: string, a: readonly unknown[] | undefined, b: readonly unknown[] | undefined) => {
    if ((a?.length ?? -1) !== (b?.length ?? -1)) out.push(what)
  }
  same('openers', es.openers, en.openers)
  same('company', es.company, en.company)
  same('codas', es.codas, en.codas)
  same('story', es.story, en.story)
  for (const st of Object.keys(es.banks) as Stage[]) {
    for (const key of ['curated', 'actions', 'when', 'company'] as const) same(`${st}.${key}`, es.banks[st][key], en.banks[st][key])
  }
  return out
}
