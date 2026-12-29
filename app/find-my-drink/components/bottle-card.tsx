import Link from 'next/link'
import type { Bottle } from '../../catalogue/bottle'
import { BottlePicture } from '../../catalogue/bottle-picture'
import { formatMoney } from '../../party-planner/model'
import { CheckIcon, CloseIcon } from '../../icons'
import { flavourLabel, sizeLabel } from '../bottles'
import type { Tag } from '../sip'
import { Save } from './save'
import styles from '../finder.module.css'

// Why a drink was picked: a tick for what fits, a cross for what doesn't. The words say it too.
export const Tags = ({ tags }: { tags: readonly Tag[] }) => <span className={styles.reasons}>{tags.map(({ text, fits }) =>
  <span key={text} className={fits ? styles.why : styles.whyNot}>{fits ? <CheckIcon size={12} /> : <CloseIcon size={12} />}{text}</span>)}</span>

// One row per bottle: picture, name, brand (when the name doesn't already say it), flavour, size, alcohol %, price, save. The whole row opens the bottle's page.
export function BottleCard({ bottle, note, tags }: { bottle: Bottle; note?: string; tags?: readonly Tag[] }) {
  const brand = bottle.name.toLowerCase().includes(bottle.brand.toLowerCase()) ? '' : bottle.brand + ' · '
  return <li className={styles.bottle}>
    <BottlePicture bottle={bottle} className={styles.bottlePicture} />
    <span className={styles.bottleText}><strong><Link href={`/find-my-drink/bottle/${encodeURIComponent(bottle.id)}`} prefetch={false}>{bottle.name}</Link></strong><span>{brand}{flavourLabel(bottle.flavour, bottle.kind)} · {sizeLabel(bottle.sizeMl)} · {bottle.abv}%<span className={styles.srOnly}> alcohol</span></span>
      <b className={styles.bottlePrice}>{formatMoney(bottle.pricePaise).replace(/\.00$/, '')}</b>{note && <span className={styles.bottleNote}>{note}</span>}{tags && <Tags tags={tags} />}</span>
    <Save id={'bottle:' + bottle.id} name={`${bottle.name}, ${sizeLabel(bottle.sizeMl)}`} compact />
  </li>
}
