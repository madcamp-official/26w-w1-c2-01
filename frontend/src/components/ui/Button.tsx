import type { ButtonHTMLAttributes } from 'react'

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary'
}

export default function Button({
  children,
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const styles = {
    primary: 'bg-gray-900 text-white hover:bg-gray-700',
    secondary: 'bg-white border border-gray-300 hover:bg-gray-100',
  }

  return (
    <button
      type={type}
      className={`
        rounded-lg px-5 py-3 font-medium
        transition-colors
        focus-visible:outline-2 focus-visible:outline-offset-2
        disabled:opacity-50
        ${styles[variant]} ${className}
      `}
      {...props}
    >
      {children}
    </button>
  )
}