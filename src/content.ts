/**
 * Elecciones posibles que aparecen, muy tenues, junto a algunos senderos al
 * acercarse. Mezclan decisiones cotidianas con desenlaces alternativos del cuento
 * (paráfrasis propias, no citas textuales).
 */
export const FRAGMENTS: readonly string[] = [
  'Decir que sí.',
  'Decir que no.',
  'Quedarse un día más.',
  'Tomar el otro tren.',
  'No abrir la carta.',
  'Llamar antes de que sea tarde.',
  'Mudarse a otra ciudad.',
  'Volver a casa.',
  'Aceptar el trabajo.',
  'Rechazarlo.',
  'Escribir el libro.',
  'No escribirlo nunca.',
  'Doblar a la izquierda.',
  'Doblar a la derecha.',
  'Esperar.',
  'Perdonar.',
  'No perdonar.',
  'Conocerse en otra fiesta.',
  'No conocerse nunca.',
  'Aprender otro idioma.',
  'Callar.',
  'Hablar primero.',
  'Seguir caminando.',
  'Detenerse a mirar.',
  'Empezar de nuevo.',
  'Quedarse.',
  'Irse.',
  'El desconocido llama a la puerta.',
  'Nadie abre la puerta.',
  'La carta llega a tiempo.',
  'Albert es su amigo.',
  'Albert es su enemigo.',
  'Yu Tsun pierde el tren.',
  'Madden llega tarde.',
  'Ts’ui Pên termina el laberinto.',
]

/**
 * Ecos: frases breves que aparecen al cruzar ciertas profundidades. Son
 * reflexiones propias inspiradas en el cuento, no citas: el texto de Borges
 * sigue protegido por derechos de autor y sus herederos suelen reclamarlo.
 */
export const ECHOES: readonly string[] = [
  'Cada decisión abre todas las demás.',
  'El tiempo no es una línea: es un jardín.',
  'En algún sendero, ya llegaste.',
  'Todo lo posible está ocurriendo.',
  'No hay un primer paso; siempre hubo otro antes.',
  'Lo que no elegiste sigue creciendo en otra parte.',
  'Cada encrucijada es también un regreso.',
  'El laberinto no está en el espacio, sino en el tiempo.',
  'Ninguna rama es más real que las otras.',
  'Mirar más de cerca también es elegir.',
]

export type SectionId = 'idea' | 'cuento' | 'fractal' | 'teoria' | 'logica' | 'borges'

export interface Section {
  id: SectionId
  label: string
  subtitle: string
  title: string
  blocks: Array<{
    heading?: string
    text: string
    /** Fórmulas con su lectura en castellano (se muestran destacadas). */
    formulas?: Array<{ f: string; reading: string }>
  }>
}

export const SECTIONS: Section[] = [
  {
    id: 'idea',
    label: 'La idea',
    subtitle: 'Infinitas elecciones',
    title: 'La idea',
    blocks: [
      {
        text:
          'Todos los días tomamos decisiones. Algunas son pequeñas, como qué camino seguir de vuelta a casa; otras son enormes, como dónde vivir o con quién compartir la vida. Solemos pensar que cada elección abre un camino y cierra todos los demás.',
      },
      {
        heading: 'Todos los caminos',
        text:
          'Esta página propone otra imagen. Cada decisión es una bifurcación de la que salen innumerables senderos, y cada uno de ellos conduce a nuevas decisiones que vuelven a bifurcarse. Lo que vivimos es solo uno de esos recorridos; los demás siguen dibujados a su lado.',
      },
      {
        heading: 'Sin principio ni final',
        text:
          'Al acercarse, el jardín se abre en decisiones futuras que no terminan nunca. Al alejarse, aparecen las decisiones que llevaron hasta aquí y, antes de ellas, otras más, sin que se llegue jamás a un origen. Por eso el punto de partida no se llama «inicio», sino simplemente «presente».',
      },
      {
        heading: 'Los otros jardines',
        text:
          'Detrás del dibujo principal se mueve, más tenue, otro jardín. Representa las vidas de los demás, que se bifurcan al mismo tiempo que la nuestra y a veces se cruzan con ella.',
      },
      {
        heading: 'Cómo recorrerlo',
        text:
          'La cámara avanza sola por un camino elegido al azar. Con la rueda del mouse, o con dos dedos en una pantalla táctil, se puede acercar o alejar; arrastrando, recorrer. Tras unos segundos sin interacción, la deriva continúa desde donde se dejó. Desde la isla superior se puede cambiar la velocidad, activar el sonido, saltar a un sendero al azar, buscar el sendero que corresponde a una palabra o volver al presente desandando el camino.',
      },
    ],
  },
  {
    id: 'cuento',
    label: 'El cuento',
    subtitle: 'Borges, 1941',
    title: 'El cuento',
    blocks: [
      {
        text:
          'La idea de esta página nace de «El jardín de senderos que se bifurcan», un cuento de Jorge Luis Borges. Su trama es un relato de espionaje, pero en su centro hay una reflexión sobre el tiempo y las decisiones.',
      },
      {
        heading: 'La trama',
        text:
          'Inglaterra, 1916, en plena Primera Guerra Mundial. Yu Tsun, un profesor chino que trabaja como espía para Alemania, sabe que el capitán Richard Madden está a punto de capturarlo. Antes de que eso ocurra necesita enviar a Berlín un único dato: el nombre del lugar donde los británicos instalaron un nuevo parque de artillería. Para lograrlo viaja a la casa de un desconocido, el sinólogo Stephen Albert.',
      },
      {
        heading: 'El laberinto',
        text:
          'Albert dedicó años a estudiar la obra de Ts’ui Pên, bisabuelo de Yu Tsun, que abandonó el poder para escribir una novela y construir un laberinto. Albert descubrió que ambos eran la misma obra: un laberinto en el tiempo. En una ficción común, ante cada alternativa el personaje elige una opción y descarta las demás. En la de Ts’ui Pên las elige todas a la vez, y cada elección abre nuevos porvenires que también se bifurcan.',
      },
      {
        heading: 'Desenlace',
        text:
          'Yu Tsun mata a Albert y es arrestado. La noticia del crimen aparece en los diarios y en Berlín entienden el mensaje: la ciudad que debía ser bombardeada se llamaba Albert. El relato resulta ser solo uno de los senderos posibles del laberinto que el propio cuento describe.',
      },
    ],
  },
  {
    id: 'fractal',
    label: 'Por qué un fractal',
    subtitle: 'Forma y sentido',
    title: 'Por qué un fractal',
    blocks: [
      {
        text:
          'Un fractal es una forma que repite su estructura en todas las escalas: si se amplía una parte, vuelve a aparecer el todo. Esa propiedad permite dibujar algo que solo puede describirse con palabras: un tiempo que nunca termina de dividirse.',
      },
      {
        heading: 'El nodo y la curva',
        text:
          'Cada decisión es un punto del que nacen muchos senderos. Salen juntos y se separan con una curva suave, porque al principio las alternativas se parecen y solo con el tiempo se convierten en vidas distintas.',
      },
      {
        heading: 'La repetición',
        text:
          'Cada sendero termina en otra decisión idéntica a la primera, más pequeña. Ningún futuro es definitivo y ningún pasado es el primero: el dibujo no tiene último ni primer nivel.',
      },
      {
        heading: 'Todos por igual',
        text:
          'Ninguna rama está destacada. El gráfico no privilegia el camino que se está recorriendo, porque para Ts’ui Pên ninguno es más real que los otros.',
      },
      {
        heading: 'Lo que aparece al acercarse',
        text:
          'Cada decisión se abre en entre 16 y 24 senderos, y cuanto más cerca se mira, más se distinguen. El infinito nunca se ve completo: solo se descubre al recorrerlo. Las frases que surgen junto a algunas líneas son elecciones de una vida cualquiera, y cambian según cuán lejos del presente se esté: hacia adelante, la madurez y la vejez; hacia atrás, la juventud, la infancia y, más atrás todavía, las decisiones de quienes vinieron antes.',
      },
      {
        heading: 'La distancia',
        text:
          'Cada sendero se traza como una pincelada: nace grueso en el nodo de la decisión y se afina a medida que se aleja de ella. Los senderos lejanos se dibujan con una tinta más clara y los cercanos con una más oscura. Las luces que flotan aluden a las luciérnagas que Yu Tsun menciona mientras camina hacia la casa de Albert.',
      },
      {
        heading: 'Solo lo que se mira',
        text:
          'Un jardín infinito no puede existir completo en la memoria de una computadora. Por eso cada decisión se genera recién cuando entra en la vista y se olvida cuando sale de ella. Como su forma depende de una semilla fija, al volver a un mismo lugar reaparece idéntica: el laberinto no se guarda, se recalcula.',
      },
      {
        heading: 'La escala',
        text:
          'Abajo, un contador indica cuántas decisiones se recorrieron desde el presente y cuánto se amplió la imagen. Ambos números pueden crecer o decrecer sin límite.',
      },
      {
        heading: 'El sonido',
        text:
          'El sonido opcional usa una ilusión auditiva conocida como tono de Shepard: varias notas separadas por octavas que suben juntas; cuando la más aguda se desvanece, reaparece una grave, y el oído percibe un ascenso que no termina nunca. Al acercarse, el tono sube; al alejarse, baja. Cada decisión cruzada deja una nota lejana que se pierde en los ecos.',
      },
      {
        heading: 'Una simplificación',
        text:
          'En el cuento, algunos senderos vuelven a encontrarse: Albert explica que en ciertos pasados Yu Tsun llega a su casa como amigo y en otros como enemigo. El gráfico solo muestra la divergencia; la convergencia queda a cargo de la imaginación de quien lo recorre.',
      },
    ],
  },
  {
    id: 'teoria',
    label: 'Teoría',
    subtitle: 'El tiempo ramificado',
    title: 'Teoría',
    blocks: [
      {
        text:
          'Esta sección reúne las ideas que sostienen la página. No hace falta leerla para recorrer el jardín, pero ayuda a entender por qué está hecho como está.',
      },
      {
        heading: 'Dos maneras de pensar el futuro',
        text:
          'La intuición más común imagina el tiempo como una línea: el pasado quedó atrás, el futuro todavía no existe y cada decisión elimina las alternativas. La otra manera, la de Ts’ui Pên en el cuento, lo imagina como un árbol: todas las alternativas ocurren y cada una inaugura su propia historia. La primera describe lo que vivimos; la segunda, todo lo que podría haberse vivido.',
      },
      {
        heading: 'Los mundos posibles',
        text:
          'La idea tiene una larga historia en la filosofía. Gottfried Leibniz sostuvo que Dios consideró infinitos mundos posibles antes de crear el real. En su Teodicea (1710) los imagina como las salas de un palacio dispuestas en una pirámide que tiene cima pero no base, cada una con una versión distinta de la vida de una misma persona. Para Leibniz solo uno de esos mundos llega a existir. El jardín de Ts’ui Pên da un paso más: todos existen.',
      },
      {
        heading: 'Los muchos mundos',
        text:
          'En 1957 el físico Hugh Everett propuso una lectura de la mecánica cuántica en la que una medición no elige un único resultado, sino que la realidad se ramifica en todos ellos. Años después, Bryce DeWitt la difundió con el nombre de «interpretación de los muchos mundos». Es una hipótesis discutida, pero su imagen coincide de manera sorprendente con la del cuento, publicado dieciséis años antes.',
      },
      {
        heading: 'Árboles de decisión',
        text:
          'En matemática, en informática y en la teoría de juegos se usan árboles para representar decisiones: cada nodo es una elección y cada rama, una opción. Aunque haya pocas opciones por nodo, la cantidad de caminos crece de forma exponencial. En este jardín cada decisión se abre en entre 16 y 24 senderos: a la décima decisión ya hay más de un billón de caminos distintos, y eso es apenas el comienzo.',
      },
      {
        heading: 'Infinito potencial e infinito actual',
        text:
          'Aristóteles distinguió dos clases de infinito. El potencial es un proceso que siempre puede continuar, como contar. El actual es una totalidad infinita dada de una sola vez. El jardín de Ts’ui Pên es un infinito actual: todos los senderos existen al mismo tiempo. Una pantalla, en cambio, solo puede ofrecer un infinito potencial: siempre se puede dar un paso más, pero nunca se ve todo a la vez.',
      },
      {
        heading: 'Fractales',
        text:
          'El matemático Benoit Mandelbrot acuñó la palabra «fractal» en 1975 para nombrar formas que repiten su estructura en todas las escalas y tienen detalle infinito. Un árbol fractal es la manera más simple de dibujar un tiempo que se bifurca sin fin: cada rama contiene una copia del árbol entero.',
      },
      {
        heading: 'Un laberinto que se calcula',
        text:
          'Ninguna computadora puede guardar un jardín infinito. Por eso cada decisión se genera a partir de una semilla numérica y se olvida cuando sale de la vista; al volver, la misma semilla la reconstruye idéntica. «Buscar tu sendero» usa el mismo principio: el texto se convierte en un número y ese número elige, decisión por decisión, un camino que siempre será el mismo. La idea está inspirada en la versión digital de «La biblioteca de Babel» creada por Jonathan Basile, donde cada página de la biblioteca se calcula a partir de su dirección.',
      },
      {
        heading: 'El sonido del infinito',
        text:
          'La música se basa en una ilusión que el psicólogo Roger Shepard describió en 1964 y que el compositor Jean-Claude Risset convirtió en un deslizamiento continuo: varias notas separadas por octavas suben juntas y, cuando la más aguda se desvanece, aparece otra en el grave. El oído percibe un ascenso que no termina nunca. En pausa, el sonido se detiene en la altura alcanzada y sobre ella suenan notas lentas de la escala pentatónica.',
      },
      {
        heading: 'Lo que el gráfico no puede mostrar',
        text:
          'Quien vive una vida no ve el árbol: recorre un solo sendero y percibe las alternativas como pérdidas. El gráfico muestra la otra cara, la de un observador que lo ve todo a la vez. Entre ambas miradas queda la pregunta que el cuento deja abierta: si todas las elecciones ocurren, qué significa elegir.',
      },
    ],
  },
  {
    id: 'logica',
    label: 'Lógica',
    subtitle: 'Cálculo de predicados',
    title: 'El jardín en cálculo de predicados',
    blocks: [
      {
        text:
          'El cálculo de predicados (también llamado lógica de primer orden) es un lenguaje para decir con precisión qué es verdad en un mundo. Tiene objetos, propiedades y relaciones entre ellos, y dos cuantificadores: ∀ («para todo») y ∃ («existe»). Esta sección escribe el jardín en ese lenguaje. Al final, un panel evalúa algunas fórmulas sobre la decisión que se está mirando.',
      },
      {
        heading: 'Proposiciones: la letra p',
        text:
          'La unidad más simple es una proposición: una afirmación que es verdadera o falsa, que se nombra con una letra. Con los conectivos ¬ (no), ∧ (y), ∨ (o) y → (si… entonces) se forman afirmaciones compuestas.',
        formulas: [
          { f: 'p', reading: 'p: «Yu Tsun toma el tren».' },
          { f: 'p ∨ ¬p', reading: 'O toma el tren o no lo toma: el tercero excluido.' },
          { f: '¬(p ∧ ¬p)', reading: 'No puede tomarlo y no tomarlo a la vez: la no contradicción.' },
        ],
      },
      {
        heading: 'Predicados: el dominio del jardín',
        text:
          'La lógica de proposiciones no ve el interior de las afirmaciones. El cálculo de predicados sí: habla de objetos (las decisiones y los senderos del jardín) y de sus propiedades y relaciones. Estos son los predicados que usa esta sección:',
        formulas: [
          { f: 'Decisión(x)', reading: 'x es una decisión (un nodo del jardín).' },
          { f: 'Sendero(s)', reading: 's es un sendero.' },
          { f: 'Sale(s, x)', reading: 'el sendero s nace en la decisión x.' },
          { f: 'Llega(s, y)', reading: 'el sendero s desemboca en la decisión y.' },
          { f: 'Antes(x, y)', reading: 'x ocurre antes que y en algún camino.' },
          { f: 'Elige(x, s)', reading: 'en la decisión x se toma el sendero s.' },
        ],
      },
      {
        heading: 'Los axiomas del jardín',
        text:
          'Con esos predicados, la forma del dibujo se escribe en pocas fórmulas. Cada una describe una propiedad que la página cumple de verdad:',
        formulas: [
          {
            f: '∀x (Decisión(x) → ∃s ∃t (s ≠ t ∧ Sale(s, x) ∧ Sale(t, x)))',
            reading: 'Toda decisión se abre en al menos dos senderos distintos (aquí, entre 16 y 24).',
          },
          { f: '∀s (Sendero(s) → ∃!y Llega(s, y))', reading: 'Todo sendero lleva exactamente a una nueva decisión.' },
          { f: '∀x ∃y Antes(y, x)', reading: 'No hay una primera decisión: siempre hubo otra antes.' },
          { f: '∀x ∃y Antes(x, y)', reading: 'No hay una última decisión: siempre habrá otra después.' },
          {
            f: '∀x ∀y ∀z (Antes(x, y) ∧ Antes(y, z) → Antes(x, z))',
            reading: '«Antes» es transitiva: si x precede a y, e y precede a z, x precede a z.',
          },
          {
            f: '∀x ∀y ∀z (Antes(y, x) ∧ Antes(z, x) → Antes(y, z) ∨ y = z ∨ Antes(z, y))',
            reading:
              'El pasado de cada decisión es una sola línea; lo que se ramifica es el futuro. Es lo que hace del jardín un árbol.',
          },
        ],
      },
      {
        heading: 'Una vida y el jardín',
        text:
          'La diferencia entre vivir una vida y la novela de Ts’ui Pên cabe en un cuantificador. En una vida, en cada decisión se toma exactamente un sendero (∃!, «existe uno y solo uno»). En el jardín, todos los senderos ocurren (∀).',
        formulas: [
          { f: '∀x (Decisión(x) → ∃!s Elige(x, s))', reading: 'Una vida: en cada decisión, un único sendero.' },
          { f: '∀x ∀s (Sale(s, x) → Ocurre(s))', reading: 'El jardín de Ts’ui Pên: todos los senderos ocurren.' },
        ],
      },
      {
        heading: 'Contradicción sin contradicción',
        text:
          'Si todos los desenlaces ocurren, en un sendero Yu Tsun toma el tren y en otro no lo toma. ¿No es eso una contradicción? No, porque ocurren en senderos distintos. La lógica modal lo expresa así: ◇p («es posible p», es decir, p vale en algún sendero) es compatible con ◇¬p, aunque p ∧ ¬p sea imposible. Saul Kripke formalizó esta idea entre fines de los años cincuenta y comienzos de los sesenta con su semántica de mundos posibles: cada sendero completo funciona como un mundo.',
        formulas: [
          { f: '◇p ∧ ◇¬p', reading: 'p es verdadera en algún sendero y falsa en otro: consistente.' },
          { f: 'p ∧ ¬p', reading: 'p verdadera y falsa en el mismo sendero: imposible.' },
        ],
      },
      {
        heading: 'Tiempo ramificado',
        text:
          'Arthur Prior estudió en los años cincuenta y sesenta la lógica del tiempo y propuso modelos en los que el futuro se ramifica. Más tarde, la lógica temporal CTL (Clarke y Emerson, 1981) dio una notación precisa: E («en algún futuro») y A («en todos los futuros»), combinados con F («alguna vez») y G («siempre»).',
        formulas: [
          { f: 'EF p', reading: 'Hay algún futuro en el que alguna vez p: alguna rama lo alcanza.' },
          { f: 'AF p', reading: 'En todos los futuros, alguna vez p: es inevitable.' },
          { f: 'AG EF p', reading: 'Siempre, en todo futuro, p sigue siendo posible: nunca se cierra del todo.' },
        ],
      },
      {
        heading: 'Dos infinitos',
        text:
          'El lema de Kőnig (1927) afirma que un árbol infinito en el que cada nodo tiene una cantidad finita de hijos tiene al menos una rama infinita: la deriva automática recorre una de ellas. Y aunque las decisiones del jardín se pueden numerar, las ramas infinitas no: como cada decisión se abre en al menos dos senderos, el argumento diagonal de Cantor muestra que hay más vidas posibles que decisiones.',
      },
      {
        heading: 'Buscar tu sendero, como función',
        text:
          '«Buscar tu sendero» es una función f que a cada texto le asigna una dirección: una sucesión finita de elecciones a partir del presente. Es determinista (el mismo texto da siempre el mismo sendero), pero no es inyectiva: hay infinitos textos posibles y solo una cantidad finita de senderos de hasta nueve decisiones, así que, por el principio del palomar, algunos textos distintos comparten camino. Es, en pequeño, la misma intuición de la biblioteca de Babel.',
        formulas: [
          {
            f: 'f(t) = ⟨a₁, a₂, …, aₖ⟩,  5 ≤ k ≤ 9,  1 ≤ aᵢ ≤ nᵢ',
            reading: 'Un texto, una dirección: k elecciones, cada una entre los nᵢ senderos de su decisión. Siempre la misma.',
          },
        ],
      },
    ],
  },
  {
    id: 'borges',
    label: 'Sobre Borges',
    subtitle: 'El autor',
    title: 'Sobre Borges',
    blocks: [
      {
        text:
          'Jorge Luis Borges (Buenos Aires, 1899 – Ginebra, 1986) fue un escritor argentino, autor de cuentos, ensayos y poemas, y una de las figuras centrales de la literatura del siglo XX.',
      },
      {
        heading: 'El libro',
        text:
          '«El jardín de senderos que se bifurcan» dio título al libro de cuentos publicado en 1941 y luego pasó a formar parte de Ficciones (1944), junto a textos como «Tlön, Uqbar, Orbis Tertius», «La lotería en Babilonia» y «La biblioteca de Babel».',
      },
      {
        heading: 'Sus temas',
        text:
          'Los laberintos, los espejos, las bibliotecas y el infinito atraviesan toda su obra. Borges solía tomar una idea filosófica o matemática y llevarla hasta sus últimas consecuencias dentro de una trama breve, a menudo con forma de relato policial.',
      },
      {
        heading: 'El emblema',
        text:
          'El logotipo de la página reproduce solo los bordes de los senderos de un laberinto de jardín grabado en 1709 por Antoine-Joseph Dezallier d’Argenville, en su tratado sobre el arte de los jardines. Un laberinto real, trazado en el espacio, como contrapunto al laberinto en el tiempo de Ts’ui Pên.',
      },
      {
        heading: 'Una anticipación',
        text:
          'Este cuento suele citarse como un anticipo de la interpretación de los muchos mundos de la mecánica cuántica, que el físico Hugh Everett propuso en 1957: la idea de que cada posibilidad se realiza en una rama distinta del universo.',
      },
    ],
  },
]

/**
 * Elecciones asociadas a lo que se buscó en «Buscar tu sendero». Aparecen junto a
 * las decisiones del sendero de ese texto, para que se note que esas ramas le
 * pertenecen. La forma depende de qué se escribió: un nombre, una fecha o una
 * pregunta.
 */
const NAME_TEMPLATES = [
  '{q} dice que sí.',
  '{q} toma el otro tren.',
  '{q} se queda un día más.',
  '{q} vuelve a casa.',
  '{q} no abre la carta.',
  '{q} dobla a la izquierda.',
  'Aquí, {q} empieza de nuevo.',
  'En esta rama, {q} espera.',
  '{q} habla primero.',
  '{q} sigue caminando.',
  '{q} cambia de ciudad.',
  'En otro tiempo, {q} dice que no.',
]

const DATE_TEMPLATES = [
  '{En} {q}, alguien dice que sí.',
  '{En} {q}, alguien se queda.',
  '{En} {q}, una puerta se abre.',
  '{En} {q}, nadie toma el tren.',
  '{En} {q}, empieza otra historia.',
  '{En} {q}, una carta llega a tiempo.',
  '{En} {q}, todo pudo ser distinto.',
  '{En} {q}, alguien vuelve.',
]

const QUESTION_TEMPLATES = [
  'Una respuesta: sí.',
  'Una respuesta: no.',
  'Una respuesta: todavía no.',
  'Una respuesta: en otra vida.',
  'Una respuesta: ya ocurrió.',
  'Una respuesta: depende del sendero.',
  'Una respuesta: nunca se sabrá.',
  'Una respuesta: siempre.',
]

export type QueryKind = 'nombre' | 'fecha' | 'pregunta'

export function queryKind(text: string): QueryKind {
  if (text.includes('?')) return 'pregunta'
  // Una fecha o un año: hay dígitos y casi nada más que números y separadores.
  const letters = (text.match(/\p{L}/gu) ?? []).length
  const digits = (text.match(/\d/g) ?? []).length
  if (digits > 0 && letters <= digits) return 'fecha'
  // …o con el mes en palabras: «12 de marzo de 1990», «marzo 1990».
  const months = /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|se(p)?tiembre|octubre|noviembre|diciembre)\b/i
  if (digits > 0 && months.test(text.normalize('NFD').replace(/[̀-ͯ]/g, ''))) return 'fecha'
  return 'nombre'
}

export function trailFragments(text: string): string[] {
  const kind = queryKind(text)
  const templates =
    kind === 'pregunta' ? QUESTION_TEMPLATES : kind === 'fecha' ? DATE_TEMPLATES : NAME_TEMPLATES
  // «El 12 de marzo de 1990», «El 12/3/1990», pero «En 1941» o «En marzo de 1990».
  const article = /^\d{1,2}(\s+de\s|[\/.-]\d)/i.test(text.trim()) ? 'El' : 'En'
  return templates.map((t) => t.replace('{En}', article).replace('{q}', text))
}
