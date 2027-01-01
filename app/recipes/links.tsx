import styles from '../jaipur/guide-links.module.css'

export default function RecipeLinks() {
  return <nav className={styles.links} aria-label="Recipe collections">
    <a href="/recipes/cocktails">Easy cocktails</a>
    <a href="/recipes/mocktails">Easy mocktails</a>
  </nav>
}
