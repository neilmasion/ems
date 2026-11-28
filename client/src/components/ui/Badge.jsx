import React from 'react'
import clsx from 'clsx'

export const Badge = ({
  children,
  variant = 'purple',
  size = 'md',
  withDot = false,
  className,
  ...props
}) => {
  const variants = {
    purple: 'text-primary-700',
    success: 'text-green-700',
    warning: 'text-amber-700',
    danger: 'text-red-700',
    info: 'text-blue-700',
    gray: 'text-gray-700'
  }

  const dotColors = {
    purple: 'bg-primary-500',
    success: 'bg-green-500',
    warning: 'bg-amber-500',
    danger: 'bg-red-500',
    info: 'bg-blue-500',
    gray: 'bg-gray-500'
  }

  const sizes = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1 font-medium'
  }

  return (
    <span
      className={clsx(
        'inline-flex items-center',
        variants[variant] || variants.purple,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    >
      {withDot && (
        <span
          className={clsx(
            'w-1.5 h-1.5 rounded-full mr-1.5 shrink-0',
            dotColors[variant] || dotColors.purple
          )}
        />
      )}
      {children}
    </span>
  )
}

export default Badge
