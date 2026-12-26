import type { Bottle } from '../../catalogue/bottle'
import { BottlePicture } from '../../catalogue/bottle-picture'
import { formatMoney } from '../../party-planner/model'
import { flavourLabel, sizeLabel } from '../bottles'
import { Save } from './save'
import styles from '../finder.module.css'

// One row per bottle: picture, name, brand (when the name doesn't already say it), flavour, size, alcohol %, price, save.
export function BottleCard({ bottle, quiet = false }: { bottle: Bottle; quiet?: boolean }) {
  const brand = bottle.name.toLowerCase().includes(bottle.brand.toLowerCase()) ? '' : bottle.brand + ' · '
  return <li className={`${styles.bottle} ${quiet ? styles.bottleQuiet : ''}`}>
    <BottlePicture bottle={bottle} className={styles.bottlePicture} />
    <span className={styles.bottleText}><strong>{bottle.name}</strong><span>{brand}{flavourLabel(bottle.flavour, bottle.kind)} · {sizeLabel(bottle.sizeMl)} · {bottle.abv}%<span className={styles.srOnly}> alcohol</span></span>
      <b className={styles.bottlePrice}>{formatMoney(bottle.pricePaise).replace(/\.00$/, '')}</b></span>
    <Save id={'bottle:' + bottle.id} name={`${bottle.name}, ${sizeLabel(bottle.sizeMl)}`} compact />
  </li>
}
