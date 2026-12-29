import type { Lang } from './i18n'

/**
 * Echoes: short sentences that appear when crossing certain depths. They are
 * original reflections inspired by the story, not quotations: Borges' text is
 * still under copyright and his heirs often enforce it.
 */
const ECHOES_ES: readonly string[] = [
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

export type SectionId = 'idea' | 'cuento' | 'fractal' | 'teoria' | 'logica' | 'borges' | 'teclado'

export interface Section {
  id: SectionId
  label: string
  subtitle: string
  title: string
  blocks: Array<{
    heading?: string
    text: string
    /** Formulas with their plain-language reading (shown highlighted). */
    formulas?: Array<{ f: string; reading: string }>
  }>
}

const SECTIONS_ES: Section[] = [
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
          'La cámara avanza sola por un camino elegido al azar. Con la rueda del mouse, o con dos dedos en una pantalla táctil, se puede acercar o alejar; arrastrando, recorrer. Tras unos segundos sin interacción, la deriva continúa desde donde se dejó. Desde la isla superior se puede cambiar la velocidad, activar el sonido, saltar a un sendero al azar, buscar el sendero que corresponde a un nombre (y cruzarlo con otro) o volver al presente desandando el camino.',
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
          'En el cuento, algunos senderos vuelven a encontrarse: Albert explica que en ciertos pasados Yu Tsun llega a su casa como amigo y en otros como enemigo. El gráfico solo muestra la divergencia; la convergencia queda a cargo de la imaginación de quien lo recorre. Solo las vidas marcadas de un nombre la muestran: dos nombres que responden lo mismo caminan por la misma rama.',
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
          'Ninguna computadora puede guardar un jardín infinito. Por eso cada decisión se genera a partir de una semilla numérica y se olvida cuando sale de la vista; al volver, la misma semilla la reconstruye idéntica. «Buscar tu sendero» usa el mismo principio: cada decisión del jardín plantea siempre la misma pregunta y el nombre, convertido en un número, elige la respuesta: etapa por etapa, una vida que siempre será la misma. La idea está inspirada en la versión digital de «La biblioteca de Babel» creada por Jonathan Basile, donde cada página de la biblioteca se calcula a partir de su dirección.',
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
          '«Buscar tu sendero» es una función f que a cada nombre le asigna una dirección: seis elecciones a partir del presente, una por etapa de la vida. Es determinista (el mismo nombre da siempre el mismo sendero), pero no es inyectiva: hay infinitos nombres posibles y solo una cantidad finita de senderos de seis decisiones, así que, por el principio del palomar, algunos nombres distintos comparten camino. Es, en pequeño, la misma intuición de la biblioteca de Babel.',
        formulas: [
          {
            f: 'f(nombre) = ⟨a₁, a₂, …, a₆⟩,  1 ≤ aᵢ ≤ mᵢ',
            reading: 'Un nombre, una dirección: seis elecciones, cada una entre las mᵢ opciones de su decisión. Siempre la misma.',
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
  {
    id: 'teclado',
    label: 'Teclado',
    subtitle: 'Todos los controles',
    title: 'Controles del teclado',
    blocks: [
      {
        text:
          'Todo el jardín se puede recorrer sin mouse. Los atajos del jardín también funcionan con este panel abierto: cada tecla se ilumina al apretarla.',
      },
    ],
  },
]

const ECHOES_EN: readonly string[] = [
  'Every decision opens all the others.',
  'Time is not a line: it is a garden.',
  'On some path, you have already arrived.',
  'Everything possible is happening.',
  'There is no first step; there was always another before.',
  'What you did not choose keeps growing elsewhere.',
  'Every crossroads is also a return.',
  'The labyrinth is not in space, but in time.',
  'No branch is more real than the others.',
  'Looking closer is also choosing.',
]

const SECTIONS_EN: Section[] = [
  {
    id: 'idea',
    label: 'The idea',
    subtitle: 'Endless choices',
    title: 'The idea',
    blocks: [
      {
        text:
          'Every day we make decisions. Some are small, like which way to walk home; others are huge, like where to live or who to share a life with. We usually think that each choice opens one path and closes all the rest.',
      },
      {
        heading: 'Every path',
        text:
          'This page offers another image. Each decision is a fork from which countless paths branch out, and each of them leads to new decisions that fork again. What we live is only one of those routes; the others remain drawn beside it.',
      },
      {
        heading: 'No beginning, no end',
        text:
          'Zooming in, the garden opens into future decisions that never end. Zooming out, the decisions that led here appear and, before them, more and more, without ever reaching an origin. That is why the starting point is not called "start", but simply "present".',
      },
      {
        heading: 'The other gardens',
        text:
          'Behind the main drawing, fainter, another garden moves. It stands for the lives of others, which fork at the same time as ours and sometimes cross it.',
      },
      {
        heading: 'How to explore it',
        text:
          'The camera drifts on its own along a path chosen at random. With the mouse wheel, or two fingers on a touch screen, you can zoom in or out; dragging moves you around. After a few seconds without interaction, the drift carries on from where you left it. From the island at the top you can change the speed, switch on the sound, jump to a random path, look for the path of a name (and cross it with another one) or return to the present by retracing the way.',
      },
    ],
  },
  {
    id: 'cuento',
    label: 'The story',
    subtitle: 'Borges, 1941',
    title: 'The story',
    blocks: [
      {
        text:
          'The idea of this page comes from "The Garden of Forking Paths", a short story by Jorge Luis Borges. Its plot is a spy tale, but at its centre lies a reflection on time and decisions.',
      },
      {
        heading: 'The plot',
        text:
          'England, 1916, in the middle of the First World War. Yu Tsun, a Chinese teacher working as a spy for Germany, knows that Captain Richard Madden is about to catch him. Before that happens he must send Berlin a single piece of information: the name of the place where the British have set up a new artillery park. To do so he travels to the house of a stranger, the sinologist Stephen Albert.',
      },
      {
        heading: 'The labyrinth',
        text:
          'Albert spent years studying the work of Ts’ui Pên, Yu Tsun’s great-grandfather, who gave up power to write a novel and build a labyrinth. Albert discovered that both were the same work: a labyrinth in time. In an ordinary fiction, faced with each alternative the character chooses one option and discards the others. In Ts’ui Pên’s, the character chooses all of them at once, and each choice opens new futures that fork in turn.',
      },
      {
        heading: 'The ending',
        text:
          'Yu Tsun kills Albert and is arrested. The news of the crime appears in the papers and Berlin understands the message: the town to be bombed was called Albert. The tale turns out to be only one of the possible paths of the labyrinth the story itself describes.',
      },
    ],
  },
  {
    id: 'fractal',
    label: 'Why a fractal',
    subtitle: 'Form and meaning',
    title: 'Why a fractal',
    blocks: [
      {
        text:
          'A fractal is a shape that repeats its structure at every scale: zoom into a part and the whole appears again. That property makes it possible to draw something that can otherwise only be described in words: a time that never stops dividing.',
      },
      {
        heading: 'The node and the curve',
        text:
          'Each decision is a point from which many paths are born. They leave together and part along a soft curve, because at first the alternatives look alike and only with time do they become different lives.',
      },
      {
        heading: 'Repetition',
        text:
          'Each path ends in another decision identical to the first, only smaller. No future is final and no past is the first: the drawing has neither a last nor a first level.',
      },
      {
        heading: 'All alike',
        text:
          'No branch is highlighted. The drawing does not favour the path being followed, because for Ts’ui Pên none is more real than the others.',
      },
      {
        heading: 'What appears up close',
        text:
          'Each decision opens into between 16 and 24 paths, and the closer you look, the more you can tell them apart. Infinity is never seen whole: it is only discovered by walking it. The sentences that surface next to some lines are the choices of an ordinary life, and they change with the distance from the present: forward, maturity and old age; backward, youth, childhood and, further back still, the decisions of those who came before.',
      },
      {
        heading: 'Distance',
        text:
          'Each path is traced like a brushstroke: thick at the decision node and thinner as it moves away. Distant paths are drawn in a lighter ink and near ones in a darker ink. The floating lights recall the fireflies Yu Tsun mentions while he walks to Albert’s house.',
      },
      {
        heading: 'Only what is seen',
        text:
          'An infinite garden cannot exist whole in a computer’s memory. So each decision is generated only when it comes into view and forgotten when it leaves. Since its shape depends on a fixed seed, coming back to the same place brings it back identical: the labyrinth is not stored, it is recomputed.',
      },
      {
        heading: 'Scale',
        text:
          'At the bottom, a counter shows how many decisions have been crossed since the present and how far the image has been magnified. Both numbers can grow or shrink without limit.',
      },
      {
        heading: 'Sound',
        text:
          'The optional sound uses an auditory illusion known as the Shepard tone: several notes an octave apart rising together; when the highest fades out, a low one reappears, and the ear perceives an ascent that never ends. Zooming in, the tone rises; zooming out, it falls. Each decision crossed leaves a distant note that fades into the echoes.',
      },
      {
        heading: 'A simplification',
        text:
          'In the story, some paths meet again: Albert explains that in certain pasts Yu Tsun arrives at his house as a friend and in others as an enemy. The drawing only shows divergence; convergence is left to the imagination of whoever walks it. Only the marked lives of a name show it: two names that answer alike walk the same branch.',
      },
    ],
  },
  {
    id: 'teoria',
    label: 'Theory',
    subtitle: 'Branching time',
    title: 'Theory',
    blocks: [
      {
        text:
          'This section gathers the ideas behind the page. You do not need to read it to walk the garden, but it helps to understand why it is made the way it is.',
      },
      {
        heading: 'Two ways of thinking about the future',
        text:
          'The most common intuition imagines time as a line: the past is behind, the future does not exist yet and each decision eliminates the alternatives. The other way, Ts’ui Pên’s in the story, imagines it as a tree: every alternative happens and each one begins its own history. The first describes what we live; the second, everything that could have been lived.',
      },
      {
        heading: 'Possible worlds',
        text:
          'The idea has a long history in philosophy. Gottfried Leibniz held that God considered infinitely many possible worlds before creating the real one. In his Theodicy (1710) he imagines them as the rooms of a palace arranged in a pyramid that has a top but no base, each holding a different version of the same person’s life. For Leibniz only one of those worlds comes to exist. Ts’ui Pên’s garden goes one step further: they all exist.',
      },
      {
        heading: 'Many worlds',
        text:
          'In 1957 the physicist Hugh Everett proposed a reading of quantum mechanics in which a measurement does not pick a single result; instead, reality branches into all of them. Years later, Bryce DeWitt popularised it as the "many-worlds interpretation". It is a debated hypothesis, but its image matches the story’s surprisingly well, published sixteen years earlier.',
      },
      {
        heading: 'Decision trees',
        text:
          'Mathematics, computer science and game theory use trees to represent decisions: each node is a choice and each branch an option. Even with few options per node, the number of paths grows exponentially. In this garden each decision opens into between 16 and 24 paths: by the tenth decision there are already more than a trillion different paths, and that is only the beginning.',
      },
      {
        heading: 'Potential and actual infinity',
        text:
          'Aristotle distinguished two kinds of infinity. The potential is a process that can always continue, like counting. The actual is an infinite whole given all at once. Ts’ui Pên’s garden is an actual infinity: every path exists at the same time. A screen, on the other hand, can only offer a potential infinity: you can always take one more step, but you never see everything at once.',
      },
      {
        heading: 'Fractals',
        text:
          'The mathematician Benoit Mandelbrot coined the word "fractal" in 1975 to name shapes that repeat their structure at every scale and have infinite detail. A fractal tree is the simplest way to draw a time that forks endlessly: each branch holds a copy of the whole tree.',
      },
      {
        heading: 'A labyrinth that is computed',
        text:
          'No computer can store an infinite garden. So each decision is generated from a numeric seed and forgotten when it leaves the view; on return, the same seed rebuilds it identically. "Find your path" uses the same principle: each decision of the garden always poses the same question, and the name, turned into a number, picks the answer; stage by stage, a life that will always be the same. The idea is inspired by Jonathan Basile’s digital version of "The Library of Babel", where each page of the library is computed from its address.',
      },
      {
        heading: 'The sound of infinity',
        text:
          'The music relies on an illusion the psychologist Roger Shepard described in 1964 and the composer Jean-Claude Risset turned into a continuous glide: several notes an octave apart rise together and, when the highest fades out, another appears in the bass. The ear perceives an ascent that never ends. When paused, the sound stays at the pitch it reached and slow notes of the pentatonic scale play over it.',
      },
      {
        heading: 'What the drawing cannot show',
        text:
          'Whoever lives a life does not see the tree: they walk a single path and feel the alternatives as losses. The drawing shows the other side, that of an observer who sees it all at once. Between the two views lies the question the story leaves open: if every choice happens, what does it mean to choose?',
      },
    ],
  },
  {
    id: 'logica',
    label: 'Logic',
    subtitle: 'Predicate calculus',
    title: 'The garden in predicate calculus',
    blocks: [
      {
        text:
          'Predicate calculus (also called first-order logic) is a language for stating precisely what is true in a world. It has objects, properties and relations among them, and two quantifiers: ∀ ("for all") and ∃ ("there exists"). This section writes the garden in that language. At the end, a panel evaluates some formulas on the decision being looked at.',
      },
      {
        heading: 'Propositions: the letter p',
        text:
          'The simplest unit is a proposition: a statement that is true or false, named with a letter. With the connectives ¬ (not), ∧ (and), ∨ (or) and → (if… then) compound statements are formed.',
        formulas: [
          { f: 'p', reading: 'p: "Yu Tsun takes the train".' },
          { f: 'p ∨ ¬p', reading: 'Either he takes the train or he does not: the excluded middle.' },
          { f: '¬(p ∧ ¬p)', reading: 'He cannot both take it and not take it: non-contradiction.' },
        ],
      },
      {
        heading: 'Predicates: the domain of the garden',
        text:
          'Propositional logic does not see inside statements. Predicate calculus does: it speaks of objects (the decisions and paths of the garden) and their properties and relations. These are the predicates this section uses:',
        formulas: [
          { f: 'Decision(x)', reading: 'x is a decision (a node of the garden).' },
          { f: 'Path(s)', reading: 's is a path.' },
          { f: 'Leaves(s, x)', reading: 'path s is born at decision x.' },
          { f: 'Reaches(s, y)', reading: 'path s leads into decision y.' },
          { f: 'Before(x, y)', reading: 'x happens before y on some route.' },
          { f: 'Takes(x, s)', reading: 'at decision x, path s is taken.' },
        ],
      },
      {
        heading: 'The axioms of the garden',
        text:
          'With those predicates, the shape of the drawing can be written in a few formulas. Each one describes a property the page really has:',
        formulas: [
          {
            f: '∀x (Decision(x) → ∃s ∃t (s ≠ t ∧ Leaves(s, x) ∧ Leaves(t, x)))',
            reading: 'Every decision opens into at least two different paths (here, between 16 and 24).',
          },
          { f: '∀s (Path(s) → ∃!y Reaches(s, y))', reading: 'Every path leads to exactly one new decision.' },
          { f: '∀x ∃y Before(y, x)', reading: 'There is no first decision: there was always another before.' },
          { f: '∀x ∃y Before(x, y)', reading: 'There is no last decision: there will always be another after.' },
          {
            f: '∀x ∀y ∀z (Before(x, y) ∧ Before(y, z) → Before(x, z))',
            reading: '"Before" is transitive: if x precedes y, and y precedes z, x precedes z.',
          },
          {
            f: '∀x ∀y ∀z (Before(y, x) ∧ Before(z, x) → Before(y, z) ∨ y = z ∨ Before(z, y))',
            reading: 'The past of each decision is a single line; what branches is the future. That is what makes the garden a tree.',
          },
        ],
      },
      {
        heading: 'A life and the garden',
        text:
          'The difference between living a life and Ts’ui Pên’s novel fits in a quantifier. In a life, at each decision exactly one path is taken (∃!, "there exists one and only one"). In the garden, every path happens (∀).',
        formulas: [
          { f: '∀x (Decision(x) → ∃!s Takes(x, s))', reading: 'A life: at each decision, a single path.' },
          { f: '∀x ∀s (Leaves(s, x) → Happens(s))', reading: 'Ts’ui Pên’s garden: every path happens.' },
        ],
      },
      {
        heading: 'Contradiction without contradiction',
        text:
          'If every outcome happens, on one path Yu Tsun takes the train and on another he does not. Is that not a contradiction? No, because they happen on different paths. Modal logic puts it like this: ◇p ("p is possible", that is, p holds on some path) is compatible with ◇¬p, even though p ∧ ¬p is impossible. Saul Kripke formalised this idea between the late fifties and early sixties with his possible-worlds semantics: each complete path works as a world.',
        formulas: [
          { f: '◇p ∧ ◇¬p', reading: 'p is true on some path and false on another: consistent.' },
          { f: 'p ∧ ¬p', reading: 'p true and false on the same path: impossible.' },
        ],
      },
      {
        heading: 'Branching time',
        text:
          'In the fifties and sixties Arthur Prior studied the logic of time and proposed models in which the future branches. Later, the temporal logic CTL (Clarke and Emerson, 1981) gave a precise notation: E ("in some future") and A ("in all futures"), combined with F ("at some point") and G ("always").',
        formulas: [
          { f: 'EF p', reading: 'There is some future in which p at some point: some branch reaches it.' },
          { f: 'AF p', reading: 'In every future, p at some point: it is inevitable.' },
          { f: 'AG EF p', reading: 'Always, in every future, p remains possible: it never fully closes.' },
        ],
      },
      {
        heading: 'Two infinities',
        text:
          'Kőnig’s lemma (1927) states that an infinite tree in which each node has finitely many children has at least one infinite branch: the automatic drift walks one of them. And although the decisions of the garden can be numbered, the infinite branches cannot: since each decision opens into at least two paths, Cantor’s diagonal argument shows that there are more possible lives than decisions.',
      },
      {
        heading: 'Find your path, as a function',
        text:
          '"Find your path" is a function f that assigns each name an address: six choices from the present, one per life stage. It is deterministic (the same name always gives the same path), but not injective: there are infinitely many possible names and only finitely many six-decision paths, so, by the pigeonhole principle, some different names share a route. It is, in miniature, the same intuition as the Library of Babel.',
        formulas: [
          {
            f: 'f(name) = ⟨a₁, a₂, …, a₆⟩,  1 ≤ aᵢ ≤ mᵢ',
            reading: 'A name, an address: six choices, each among the mᵢ options of its decision. Always the same.',
          },
        ],
      },
    ],
  },
  {
    id: 'borges',
    label: 'About Borges',
    subtitle: 'The author',
    title: 'About Borges',
    blocks: [
      {
        text:
          'Jorge Luis Borges (Buenos Aires, 1899 – Geneva, 1986) was an Argentine writer of short stories, essays and poems, and one of the central figures of twentieth-century literature.',
      },
      {
        heading: 'The book',
        text:
          '"The Garden of Forking Paths" gave its title to the collection of stories published in 1941 and later became part of Ficciones (1944), alongside texts such as "Tlön, Uqbar, Orbis Tertius", "The Lottery in Babylon" and "The Library of Babel".',
      },
      {
        heading: 'His themes',
        text:
          'Labyrinths, mirrors, libraries and infinity run through all his work. Borges liked to take a philosophical or mathematical idea and push it to its last consequences inside a short plot, often shaped like a detective story.',
      },
      {
        heading: 'The emblem',
        text:
          'The page’s logo reproduces only the edges of the paths of a garden maze engraved in 1709 by Antoine-Joseph Dezallier d’Argenville, in his treatise on the art of gardens. A real labyrinth, laid out in space, as a counterpoint to Ts’ui Pên’s labyrinth in time.',
      },
      {
        heading: 'An anticipation',
        text:
          'This story is often cited as a forerunner of the many-worlds interpretation of quantum mechanics, which the physicist Hugh Everett proposed in 1957: the idea that every possibility is realised in a different branch of the universe.',
      },
    ],
  },
  {
    id: 'teclado',
    label: 'Keyboard',
    subtitle: 'Every control',
    title: 'Keyboard controls',
    blocks: [
      {
        text:
          'The whole garden can be explored without a mouse. The garden shortcuts also work with this panel open: each key lights up when pressed.',
      },
    ],
  },
]

export const ECHOES: Record<Lang, readonly string[]> = { es: ECHOES_ES, en: ECHOES_EN }
export const SECTIONS: Record<Lang, Section[]> = { es: SECTIONS_ES, en: SECTIONS_EN }
