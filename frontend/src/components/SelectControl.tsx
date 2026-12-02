import { ChevronDown } from 'lucide-react'
import { useId, type SelectHTMLAttributes } from 'react'

export function SelectControl(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <div className="select-control">
    <select {...props} />
    <ChevronDown className="select-control__icon" size={18} aria-hidden="true" focusable="false" />
  </div>
}

export function SelectField({ id, label, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const generated = useId()
  const fieldId = id ?? generated
  return <div className="field">
    <label htmlFor={fieldId}>{label}</label>
    <SelectControl {...props} id={fieldId} />
  </div>
}
