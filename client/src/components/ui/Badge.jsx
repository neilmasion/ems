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
    purple: 'bg-primary-50 text-primary-700 border-primary-200',
    success: 'bg-green-50 text-green-700 border-green-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-red-50 text-red-700 border-red-200',
    info: 'bg-blue-50 text-blue-700 border-blue-200',
    gray: 'bg-gray-100 text-gray-700 border-gray-200'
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
        'inline-flex items-center rounded-full border',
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
