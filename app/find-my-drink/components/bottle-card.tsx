import type { Bottle } from '../../catalogue/bottle'
import { formatMoney } from '../../party-planner/model'
import { sizeLabel } from '../bottles'
import { Save } from './save'
import styles from '../finder.module.css'

export function BottleCard({ bottle, quiet = false }: { bottle: Bottle; quiet?: boolean }) {
  return <li className={`${styles.bottle} ${quiet ? styles.bottleQuiet : ''}`}>
    <span className={styles.bottleArt} aria-hidden="true"><img src={`/images/drinks/${bottle.kind}.svg`} alt="" width={48} height={48} /></span>
    <span className={styles.bottleText}>
      <span className={styles.bottleBrand}>{bottle.brand}</span>
      <strong>{bottle.name}</strong>
      <span className={styles.bottleSize}>{sizeLabel(bottle.sizeMl)}</span>
      <b className={styles.bottlePrice}>{formatMoney(bottle.pricePaise).replace(/\.00$/, '')}</b>
      <Save id={'bottle:' + bottle.id} name={bottle.name} />
    </span>
  </li>
}
