import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { SelectControl } from '../components/SelectControl'
import './sales-forms.css'

export function SalesFormPanel({ title, description, icon, children }: {
  title: string; description: string; icon: ReactNode; children: ReactNode
}) {
  return <details className="card sales-form-panel">
    <summary>
      <span className="sales-form-panel__icon" aria-hidden="true">{icon}</span>
      <span><strong>{title}</strong><small>{description}</small></span>
      <ChevronDown className="sales-form-panel__chevron" size={20} aria-hidden="true" />
    </summary>
    {children}
  </details>
}

export function SalesSelect({ label, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const id = useId()
  return <div className="field"><label htmlFor={id}>{label}</label><SelectControl {...props} id={id} /></div>
}

export const sexOptions = [['MACHO', 'Macho'], ['HEMBRA', 'Hembra']] as const
export const qualityOptions = [['A', 'A'], ['B', 'B'], ['C', 'C'], ['SIN_CLASIFICAR', 'Sin clasificar']] as const
