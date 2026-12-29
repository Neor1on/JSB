import type { Lang } from './i18n'
import type { NameError } from './lifeDecisions'
import { roman } from './paper'

/** Why searching, crossing or branching a life failed. */
export type LifeError = NameError | 'noName' | 'noTrail'

/** The keyboard shortcuts (KeyboardPanel.tsx says which keys they are). */
export type ShortcutId =
  | 'pan'
  | 'zoomIn'
  | 'zoomOut'
  | 'pause'
  | 'speed'
  | 'present'
  | 'night'
  | 'steps'
  | 'endJourney'
  | 'focus'
  | 'activate'
  | 'closeMenu'

/**
 * Interface texts in both languages. Everything the reader sees outside the
 * long sections (content.ts) and the decision texts (lifeTexts, lifeDecisions).
 */
export interface Strings {
  title: string
  description: string
  canvasLabel: string
  speeds: Record<'muy-lenta' | 'lenta' | 'media' | 'rapida', string>
  present: string
  marginLevel: (level: number, stage: string) => string
  marginTrail: (name: string, stage: string) => string
  folio: string
  levelText: (level: number) => string
  hint: string
  scaleTitle: string
  errors: Record<LifeError, string>
  island: {
    open: string
    sections: string
    random: string
    randomSub: string
    searchPlaceholder: string
    searchLabel: string
    go: string
    speedLabel: string
    speedGroup: string
    langLabel: string
    pause: string
    resume: string
    sound: string
    silence: string
    toPresent: string
    /** The day / night switch (checked = night). */
    nightMode: string
    backToMenu: string
    close: string
  }
  keyboard: {
    groups: Record<'garden' | 'page' | 'journey' | 'menu', string>
    /** Names of the keys that change with the language. */
    caps: Record<string, string>
    actions: Record<ShortcutId, string>
  }
  journey: {
    trailOf: (name: string) => string
    lives: string
    anotherLife: string
    originalLife: string
    stepOf: (step: number, total: number) => string
    closeLabel: string
    altRelation: (name: string, stage: string) => string
    sameEverywhere: (a: string, b: string) => string
    splitFirst: (a: string, b: string, stage: string) => string
    splitAfter: (a: string, b: string, shared: number, stage: string) => string
    chosen: (name: string, option: string) => string
    whatIf: string
    whatIfTitle: (name: string, option: string) => string
    prev: string
    prevLabel: string
    next: string
    nextLabel: string
    finish: string
    finishLabel: string
    removeAlt: string
    removeName: (name: string) => string
    crossPlaceholder: string
    crossLabel: string
    cross: string
    cancel: string
    crossOpen: string
  }
  logic: {
    title: string
    intro: [string, string]
    yes: string
    no: string
    rows: {
      decision: (folio: string) => string
      forks: (k: number) => string
      present: string
      after: string
      before: string
      hasBefore: string
      alwaysBefore: string
      hasAfter: string
      alwaysAfter: string
      drift: string
      trailDest: string
      trailStep: (step: number, total: number) => string
      trailAny: string
      stage: string
      possible: string
      contradiction: string
      neverContradiction: string
    }
    pred: Record<'Decision' | 'Leaves' | 'Present' | 'Before' | 'Drift' | 'Marked' | 'Stage', string>
  }
}

export const STRINGS: Record<Lang, Strings> = {
  es: {
    title: 'Jardín de senderos',
    description: 'Una representación fractal del tiempo que se bifurca, a partir del cuento de Jorge Luis Borges.',
    canvasLabel:
      'Fractal de decisiones: cada punto se abre en muchos senderos curvos y cada sendero vuelve a abrirse, sin principio ni final.',
    speeds: { 'muy-lenta': 'Muy lenta', lenta: 'Lenta', media: 'Media', rapida: 'Rápida' },
    present: 'Presente',
    marginLevel: (level, stage) =>
      level === 0
        ? `Presente · ${stage}`
        : level > 0
          ? `Decisión ${roman(level)} · ${stage}`
          : `${roman(level)} antes del presente · ${stage}`,
    marginTrail: (name, stage) => `Sendero de ${name} · ${stage}`,
    folio: 'Folio',
    levelText: (level) => {
      if (level === 0) return 'Presente'
      const n = Math.abs(level)
      const word = n === 1 ? 'decisión' : 'decisiones'
      return level > 0 ? `${n} ${word} adelante` : `${n} ${word} atrás`
    },
    hint: 'Rueda o pellizco para acercarse o alejarse · arrastrar para recorrer',
    scaleTitle: 'Aumento respecto del presente',
    errors: {
      empty: 'Falta un nombre.',
      digits: 'Un nombre no lleva números.',
      short: 'El nombre es demasiado corto.',
      long: 'Hasta 40 caracteres.',
      words: 'Hasta tres palabras: nombre y apellido.',
      chars: 'Solo letras, espacios, guiones y apóstrofos.',
      noName: 'Primero hay que buscar un nombre.',
      noTrail: 'No hay un sendero marcado.',
    },
    island: {
      open: 'Abrir menú',
      sections: 'Secciones',
      random: 'Sendero al azar',
      randomSub: 'Saltar a cualquier rama',
      searchPlaceholder: 'Buscar tu sendero: un nombre',
      searchLabel: 'Buscar el sendero de un nombre',
      go: 'Ir',
      speedLabel: 'Velocidad',
      speedGroup: 'Velocidad de la deriva',
      langLabel: 'Idioma',
      pause: 'Pausar',
      resume: 'Reanudar',
      sound: 'Sonido',
      silence: 'Silencio',
      toPresent: 'Volver al presente',
      nightMode: 'Modo noche (N)',
      backToMenu: 'Volver al menú',
      close: 'Cerrar',
    },
    keyboard: {
      groups: { garden: 'En el jardín', page: 'En la página', journey: 'Con una vida marcada', menu: 'En el menú' },
      caps: { space: 'Espacio', home: 'Inicio', enter: 'Enter' },
      actions: {
        pan: 'Moverse por el jardín',
        zoomIn: 'Acercarse a las decisiones futuras',
        zoomOut: 'Alejarse hacia las decisiones pasadas',
        pause: 'Pausar o reanudar la deriva',
        speed: 'Deriva más lenta o más rápida',
        present: 'Volver al presente',
        night: 'Cambiar entre día y noche',
        steps: 'Ir a la decisión anterior o a la siguiente',
        endJourney: 'Terminar el recorrido y borrar los senderos',
        focus: 'Pasar de un control a otro',
        activate: 'Usar el control elegido o buscar el nombre escrito',
        closeMenu: 'Cerrar el menú o este panel',
      },
    },
    journey: {
      trailOf: (name) => `Sendero de ${name}`,
      lives: 'Vidas marcadas',
      anotherLife: 'otra vida',
      originalLife: 'vida original',
      stepOf: (step, total) => `${step} de ${total}`,
      closeLabel: 'Cerrar el recorrido y borrar los senderos',
      altRelation: (name, stage) => `Otra vida de ${name}: desde la ${stage} elige distinto.`,
      sameEverywhere: (a, b) => `${a} y ${b} eligen lo mismo en todo: comparten el sendero.`,
      splitFirst: (a, b, stage) => `${a} y ${b} se separan en la primera decisión, la ${stage}.`,
      splitAfter: (a, b, n, stage) =>
        `${a} y ${b} comparten ${n} ${n === 1 ? 'decisión' : 'decisiones'} y se separan en la ${stage}.`,
      chosen: (name, option) => `${name} ${option}.`,
      whatIf: '¿Y si…?',
      whatIfTitle: (name, option) => `Seguir la vida en la que ${name} ${option}`,
      prev: 'Anterior',
      prevLabel: 'Decisión anterior',
      next: 'Siguiente',
      nextLabel: 'Decisión siguiente',
      finish: 'Terminar',
      finishLabel: 'Terminar el recorrido',
      removeAlt: 'Quitar la otra vida',
      removeName: (name) => `Quitar el sendero de ${name}`,
      crossPlaceholder: 'Otro nombre',
      crossLabel: 'Otro nombre para cruzar',
      cross: 'Cruzar',
      cancel: 'Cancelar',
      crossOpen: '+ Cruzar con otro nombre',
    },
    logic: {
      title: 'Evaluación en vivo',
      intro: [
        'Estas fórmulas se interpretan sobre la decisión que se está mirando, ',
        '. Sus valores cambian mientras se recorre el jardín.',
      ],
      yes: 'V',
      no: 'F',
      rows: {
        decision: (folio) => `a es la decisión que se está mirando (folio ${folio}).`,
        forks: (k) => `a se abre en ${k} senderos distintos.`,
        present: 'a es el presente.',
        after: 'el presente p₀ ocurre antes que a.',
        before: 'a ocurre antes que el presente.',
        hasBefore: 'hay una decisión anterior a a.',
        alwaysBefore: 'Siempre: el pasado se inventa sin fin.',
        hasAfter: 'hay una decisión posterior a a.',
        alwaysAfter: 'Siempre: el futuro no termina.',
        drift: 'la cámara está recorriendo un sendero ahora.',
        trailDest: 'a es el destino del sendero buscado.',
        trailStep: (step, total) => `de a sale el sendero buscado (paso ${step} de ${total}).`,
        trailAny: 'de a sale el sendero buscado.',
        stage: 'la etapa de la vida a la que pertenecen las decisiones de este nivel.',
        possible: 'p («decir que sí») es posible en algún sendero que sale de a, y su negación en otro.',
        contradiction: 'p y su negación en el mismo sendero.',
        neverContradiction: 'Nunca: no hay contradicción.',
      },
      pred: {
        Decision: 'Decisión',
        Leaves: 'Sale',
        Present: 'Presente',
        Before: 'Antes',
        Drift: 'Deriva',
        Marked: 'Rubricado',
        Stage: 'Etapa',
      },
    },
  },
  en: {
    title: 'Garden of Paths',
    description: 'A fractal portrait of forking time, after the short story by Jorge Luis Borges.',
    canvasLabel:
      'Fractal of decisions: each point opens into many curved paths and each path opens again, with no beginning and no end.',
    speeds: { 'muy-lenta': 'Very slow', lenta: 'Slow', media: 'Medium', rapida: 'Fast' },
    present: 'Present',
    marginLevel: (level, stage) =>
      level === 0
        ? `Present · ${stage}`
        : level > 0
          ? `Decision ${roman(level)} · ${stage}`
          : `${roman(level)} before the present · ${stage}`,
    marginTrail: (name, stage) => `${name}'s path · ${stage}`,
    folio: 'Folio',
    levelText: (level) => {
      if (level === 0) return 'Present'
      const n = Math.abs(level)
      const word = n === 1 ? 'decision' : 'decisions'
      return level > 0 ? `${n} ${word} ahead` : `${n} ${word} back`
    },
    hint: 'Scroll or pinch to zoom in or out · drag to move around',
    scaleTitle: 'Magnification relative to the present',
    errors: {
      empty: 'A name is missing.',
      digits: 'A name has no numbers.',
      short: 'The name is too short.',
      long: 'Up to 40 characters.',
      words: 'Up to three words: first and last name.',
      chars: 'Only letters, spaces, hyphens and apostrophes.',
      noName: 'Look for a name first.',
      noTrail: 'There is no marked path.',
    },
    island: {
      open: 'Open menu',
      sections: 'Sections',
      random: 'Random path',
      randomSub: 'Jump to any branch',
      searchPlaceholder: 'Find your path: a name',
      searchLabel: 'Find the path of a name',
      go: 'Go',
      speedLabel: 'Speed',
      speedGroup: 'Drift speed',
      langLabel: 'Language',
      pause: 'Pause',
      resume: 'Resume',
      sound: 'Sound',
      silence: 'Silent',
      toPresent: 'Back to the present',
      nightMode: 'Night mode (N)',
      backToMenu: 'Back to the menu',
      close: 'Close',
    },
    keyboard: {
      groups: { garden: 'In the garden', page: 'On the page', journey: 'With a marked life', menu: 'In the menu' },
      caps: { space: 'Space', home: 'Home', enter: 'Enter' },
      actions: {
        pan: 'Move around the garden',
        zoomIn: 'Zoom in, towards future decisions',
        zoomOut: 'Zoom out, towards past decisions',
        pause: 'Pause or resume the drift',
        speed: 'Slower or faster drift',
        present: 'Back to the present',
        night: 'Switch between day and night',
        steps: 'Go to the previous or next decision',
        endJourney: 'End the journey and clear the paths',
        focus: 'Move from one control to the next',
        activate: 'Use the selected control, or search the typed name',
        closeMenu: 'Close the menu or this panel',
      },
    },
    journey: {
      trailOf: (name) => `${name}'s path`,
      lives: 'Marked lives',
      anotherLife: 'another life',
      originalLife: 'original life',
      stepOf: (step, total) => `${step} of ${total}`,
      closeLabel: 'Close the journey and clear the paths',
      altRelation: (name, stage) => `Another life of ${name}: from ${stage} on, a different choice.`,
      sameEverywhere: (a, b) => `${a} and ${b} choose alike in everything: they share the path.`,
      splitFirst: (a, b, stage) => `${a} and ${b} part at the very first decision, in ${stage}.`,
      splitAfter: (a, b, n, stage) =>
        `${a} and ${b} share ${n} ${n === 1 ? 'decision' : 'decisions'} and part in ${stage}.`,
      chosen: (name, option) => `${name} ${option}.`,
      whatIf: 'What if…?',
      whatIfTitle: (name, option) => `Follow the life in which ${name} ${option}`,
      prev: 'Previous',
      prevLabel: 'Previous decision',
      next: 'Next',
      nextLabel: 'Next decision',
      finish: 'Finish',
      finishLabel: 'Finish the journey',
      removeAlt: 'Remove the other life',
      removeName: (name) => `Remove ${name}'s path`,
      crossPlaceholder: 'Another name',
      crossLabel: 'Another name to cross with',
      cross: 'Cross',
      cancel: 'Cancel',
      crossOpen: '+ Cross with another name',
    },
    logic: {
      title: 'Live evaluation',
      intro: [
        'These formulas are interpreted on the decision being looked at, ',
        '. Their values change as you walk the garden.',
      ],
      yes: 'T',
      no: 'F',
      rows: {
        decision: (folio) => `a is the decision being looked at (folio ${folio}).`,
        forks: (k) => `a opens into ${k} different paths.`,
        present: 'a is the present.',
        after: 'the present p₀ happens before a.',
        before: 'a happens before the present.',
        hasBefore: 'there is a decision before a.',
        alwaysBefore: 'Always: the past is invented endlessly.',
        hasAfter: 'there is a decision after a.',
        alwaysAfter: 'Always: the future never ends.',
        drift: 'the camera is walking a path right now.',
        trailDest: 'a is the destination of the path searched for.',
        trailStep: (step, total) => `the path searched for leaves a (step ${step} of ${total}).`,
        trailAny: 'the path searched for leaves a.',
        stage: 'the life stage the decisions of this level belong to.',
        possible: 'p ("saying yes") is possible on some path leaving a, and its negation on another.',
        contradiction: 'p and its negation on the same path.',
        neverContradiction: 'Never: there is no contradiction.',
      },
      pred: {
        Decision: 'Decision',
        Leaves: 'Leaves',
        Present: 'Present',
        Before: 'Before',
        Drift: 'Drift',
        Marked: 'Marked',
        Stage: 'Stage',
      },
    },
  },
}
