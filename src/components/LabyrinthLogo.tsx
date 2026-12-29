import labyrinth from '../assets/labyrinth.svg?raw'

/**
 * Logo: the path edges of the "Dessein d'un Labirinte avec des cabinets et
 * Fontaines", engraved by Dezallier d'Argenville (1709), vectorised from the
 * original plate. Drawn with `currentColor`.
 */
export function LabyrinthLogo({ className }: { className?: string }) {
  return <span className={`labyrinth-logo ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: labyrinth }} />
}
