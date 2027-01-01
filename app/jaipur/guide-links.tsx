import { guideLabel, guidePath, guides } from './guides'
import styles from './guide-links.module.css'

export default function GuideLinks() {
  return <nav className={styles.links} aria-label="Jaipur price comparisons">
    {guides.map(kind => <a key={kind} href={guidePath(kind)}>
      {kind === 'tequila' ? 'Tequila & agave' : guideLabel(kind)}
    </a>)}
  </nav>
}
