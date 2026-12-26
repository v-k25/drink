import type { Bottle } from '../../catalogue/bottle'
import { formatMoney } from '../../party-planner/model'
import { sizeLabel } from '../bottles'
import { Save } from './save'
import styles from '../finder.module.css'

// One line per bottle: name, brand (when the name doesn't already say it) and size, alcohol %, price, save.
export function BottleCard({ bottle, quiet = false }: { bottle: Bottle; quiet?: boolean }) {
  const brand = bottle.name.toLowerCase().includes(bottle.brand.toLowerCase()) ? '' : bottle.brand + ' · '
  return <li className={`${styles.bottle} ${quiet ? styles.bottleQuiet : ''}`}>
    <span className={styles.bottleText}><strong>{bottle.name}</strong><span>{brand}{sizeLabel(bottle.sizeMl)} · {bottle.abv}%<span className={styles.srOnly}> alcohol</span></span></span>
    <b className={styles.bottlePrice}>{formatMoney(bottle.pricePaise).replace(/\.00$/, '')}</b>
    <Save id={'bottle:' + bottle.id} name={`${bottle.name}, ${sizeLabel(bottle.sizeMl)}`} compact />
  </li>
}
