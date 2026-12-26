'use client'

import { Save, useSaved } from './save'
import Link from 'next/link'
import type { Bottle } from '../../catalogue/bottle'
import type { RecipeRow } from '../recipe'
import { PRICE_LABEL } from '../../party-planner/model'
import { BottleCard } from './bottle-card'
import RecipeImage from './recipe-image'
import styles from '../finder.module.css'

export function Saved({ rows, bottles }: { rows: Pick<RecipeRow, 'id' | 'name' | 'imageUrl' | 'imageAlt' | 'baseSpirit'>[] | null; bottles: Bottle[] | null }) {
  const { saved, error } = useSaved()
  const recipes = rows?.filter(row => saved?.includes('recipe:' + row.id))
  const drinks = bottles?.filter(bottle => saved?.includes('bottle:' + bottle.id))
  return <section className={styles.finder}>
    <h1>Saved drinks</h1>
    <p>Saved on this browser only. Clearing site data removes your list.</p>
    {error ? <p role="alert">Can’t read saved drinks in this browser.</p> : saved && <>
      {!saved.length && <p>Tap the heart on a recipe or bottle to keep it here.</p>}
      {!rows && <p>Recipes are unavailable right now.</p>}
      {!bottles && <p>Bottles are unavailable right now.</p>}
      {recipes?.map(row => <div className={styles.savedRow} key={row.id}>
        <Link href={`/find-my-drink/${encodeURIComponent(row.id)}?from=%2Ffind-my-drink%3Fmode%3Dsaved`}><RecipeImage row={row} width={72} height={72} className={styles.savedPicture} />{row.name}</Link>
        <Save id={'recipe:' + row.id} name={row.name} />
      </div>)}
      {!!drinks?.length && <><h2>Bottles</h2><p>{PRICE_LABEL}. Shops may differ.</p>
        <ul className={styles.bottleGrid}>{drinks.map(bottle => <BottleCard key={bottle.id} bottle={bottle} />)}</ul></>}
      {recipes && drinks && saved.length > recipes.length + drinks.length && <p>Some saved items are no longer listed.</p>}
    </>}
    <div className={styles.guideChoices}><Link className={styles.secondary} href="/find-my-drink?mode=browse">Browse recipes</Link><Link className={styles.secondary} href="/find-my-drink?mode=bottles">Browse bottles</Link></div>
  </section>
}
