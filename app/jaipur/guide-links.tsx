import { guideLabel, guidePath, guides } from './guides'
import styles from './guide-links.module.css'

export default function GuideLinks({ kinds = guides }: { kinds?: readonly (typeof guides)[number][] }) {
  return <nav className={styles.links} aria-label="Jaipur price comparisons">
    {kinds.map(kind => <a key={kind} href={guidePath(kind)}>
      {kind === 'tequila' ? 'Tequila & agave' : guideLabel(kind)}
    </a>)}
  </nav>
}
