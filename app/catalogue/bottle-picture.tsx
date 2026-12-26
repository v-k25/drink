import type { Bottle } from './bottle'

// The bottle's picture, or a drawing of its kind when we have no correct picture. Decorative: the name is always beside it.
export function BottlePicture({ bottle, className }: { bottle: Pick<Bottle, 'kind' | 'image'>; className: string }) {
  return <span className={className} data-drawing={bottle.image ? undefined : ''}>
    {bottle.image
      ? <img src={bottle.image} alt="" width={300} height={400} loading="lazy" decoding="async" />
      : <img src={`/images/drinks/${bottle.kind}.svg`} alt="" width={36} height={36} loading="lazy" />}
  </span>
}
