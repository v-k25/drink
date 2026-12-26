import type { ReactNode } from 'react'
import { ToolFooter, ToolHeader, toolRoot } from './tool-shell'
import styles from './info-page.module.css'

// The plain text pages: About, Privacy, Terms.
export default function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return <div className={toolRoot} data-theme="tools">
    <a href="#main" className="skip-link">Skip to content</a>
    <ToolHeader />
    <main id="main" tabIndex={-1} className={styles.page}>
      <h1>{title}</h1>
      {children}
    </main>
    <ToolFooter />
  </div>
}
