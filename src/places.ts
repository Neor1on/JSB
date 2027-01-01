import type { Lang } from './i18n'
import type { JourneyStage, JourneyStep } from './lifeDecisions'

/**
 * Where each choice leads.
 *
 * Two lives that have parted meet again only if what each person chose takes
 * both to the same place: whoever studies music and whoever buys a guitar
 * arrive at music. A place is a spot (the sea, the square) or a world (music,
 * science). An option that leads nowhere in particular has none, and brings
 * nobody together.
 */
export type Place =
  | 'sea'
  | 'country'
  | 'city'
  | 'neighbourhood'
  | 'square'
  | 'road'
  | 'garden'
  | 'music'
  | 'art'
  | 'books'
  | 'letters'
  | 'science'
  | 'classroom'
  | 'workshop'
  | 'shop'
  | 'work'
  | 'family'
  | 'children'

export const PLACE_LABEL: Record<Lang, Record<Place, string>> = {
  es: {
    sea: 'el mar',
    country: 'el campo',
    city: 'la gran ciudad',
    neighbourhood: 'el barrio',
    square: 'la plaza',
    road: 'los viajes',
    garden: 'el jardín',
    music: 'la música',
    art: 'el arte',
    books: 'los libros',
    letters: 'las cartas',
    science: 'la ciencia',
    classroom: 'las aulas',
    workshop: 'el taller',
    shop: 'el negocio',
    work: 'el trabajo',
    family: 'la familia',
    children: 'la crianza',
  },
  en: {
    sea: 'the sea',
    country: 'the country',
    city: 'the big city',
    neighbourhood: 'the neighbourhood',
    square: 'the square',
    road: 'the open road',
    garden: 'the garden',
    music: 'music',
    art: 'art',
    books: 'books',
    letters: 'letters',
    science: 'science',
    classroom: 'the classroom',
    workshop: 'the workshop',
    shop: 'the shop',
    work: 'work',
    family: 'family',
    children: 'raising children',
  },
}

type Leads = Place | readonly Place[] | null

/** Same shape and order as the dilemma bank: stage → dilemma → option. */
const LEADS: Record<JourneyStage, readonly (readonly Leads[])[]> = {
  infancia: [
    ['square', 'music', 'art', 'books', 'shop'], // afternoons
    ['neighbourhood', 'city', 'country', 'road'], // where they grow up
    ['sea', 'sea', null, null], // first great fear: the water
    ['neighbourhood', 'classroom', 'family', null], // games
  ],
  adolescencia: [
    ['science', 'art', 'workshop', 'books', 'work'], // school track
    ['music', null, 'books', 'art', 'science'], // where the heart goes
    [null, 'family', null, 'letters'], // a secret
    ['work', ['sea', 'road'], 'classroom', 'country'], // summer at sixteen
  ],
  juventud: [
    ['science', 'music', 'science', 'books', 'workshop', 'work'], // studies
    ['neighbourhood', 'city', 'road', 'country'], // where they live
    [null, null, 'road', null], // first love
    [null, 'music', ['sea', 'road'], 'family'], // first pay
  ],
  adultez: [
    [null, 'neighbourhood', null, 'shop'], // offer far from home
    ['children', 'children', null, 'children'], // a family
    ['garden', 'city', null, 'sea'], // where they settle
    [null, 'work', null, null], // work that no longer excites
  ],
  madurez: [
    ['classroom', 'art', 'books', null], // postponed dream
    ['family', 'family', 'family', ['letters', 'family']], // the parents
    [null, null, 'road', null], // a fading relationship
    ['road', 'shop', 'children', null], // savings
  ],
  vejez: [
    ['neighbourhood', 'country', 'children', 'sea'], // last years
    ['books', 'letters', null, null], // what they leave in writing
    ['garden', 'classroom', ['workshop', 'classroom'], 'square'], // free time
    [null, null, null, 'letters'], // an old quarrel
  ],
}

/** The places a choice leads to (none: nowhere in particular). */
export function placesOf(step: JourneyStep): readonly Place[] {
  const leads = LEADS[step.stage][step.dilemma][step.chosen]
  return leads === null ? [] : typeof leads === 'string' ? [leads] : leads
}
