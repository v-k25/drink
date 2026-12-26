'use client'

import { useState } from 'react'
import { imageFor, type RecipeRow } from '../recipe'

export default function RecipeImage({ row, className, width, height }: {
  row: Pick<RecipeRow, 'id' | 'imageUrl' | 'imageAlt' | 'baseSpirit' | 'name'>; className?: string; width: number; height: number
}) {
  const [failed, setFailed] = useState(false)
  const local = !failed && /^(dn|mm|od)-[a-z0-9-]+$/.test(row.id)
  const image = imageFor(failed ? null : row.imageUrl, row.imageAlt, row.baseSpirit, row.name)
  return <img src={local ? `/images/discover/${row.id}.webp` : image.src} alt={local ? "" : image.alt} width={width} height={height} className={className} draggable={false} loading={width >= 1200 ? "eager" : "lazy"} onError={() => setFailed(true)} />
}
