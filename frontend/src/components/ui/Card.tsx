import type { ReactNode } from 'react'

interface CardProps {
  children: ReactNode
  className?: string
}

export default function Card({
  children,
  className = '',
}: CardProps) {
  return (
    <div
      className={`
        rounded border border-gold/60
        bg-paper p-5 sm:p-6 ${className}
      `}
    >
      {children}
    </div>
  )
}