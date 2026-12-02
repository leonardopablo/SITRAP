import type { ReactNode } from 'react'
import './module-hero.css'

export function ModuleHero({ area, title, description, icon }: {
  area: string; title: string; description: string; icon: ReactNode
}) {
  return <div className="card module-hero">
    <span className="module-hero__icon" aria-hidden="true">{icon}</span>
    <div><p>{area}</p><h1>{title}</h1><span>{description}</span></div>
  </div>
}
