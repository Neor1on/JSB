import labyrinth from '../assets/labyrinth.svg?raw'

/**
 * Logotipo: los bordes de los senderos del «Dessein d'un Labirinte avec des
 * cabinets et Fontaines», grabado de Dezallier d'Argenville (1709), vectorizados
 * a partir de la lámina original. Se dibuja con `currentColor`.
 */
export function LabyrinthLogo({ className }: { className?: string }) {
  return <span className={`labyrinth-logo ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: labyrinth }} />
}
