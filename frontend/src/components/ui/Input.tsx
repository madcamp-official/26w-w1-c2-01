import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'

interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label: string
}

export default function Input({
  label,
  id,
  className = '',
  ...props
}: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>

      <input
        id={inputId}
        className={`
          w-full rounded-lg border border-brown/60
          bg-white px-4 py-3
          focus:outline-2 focus:outline-gray-700
          ${className}
        `}
        {...props}
      />
    </div>
  )
}