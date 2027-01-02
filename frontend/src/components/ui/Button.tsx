import type { ButtonHTMLAttributes } from 'react'

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger'
}

export default function Button({
  children,
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const styles = {
    primary: 'decision-primary',
    secondary: 'decision-secondary',
    danger: 'decision-secondary is-danger',
  }

  return (
    <button
      type={type}
      className={`
        rounded px-5 py-3 font-medium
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