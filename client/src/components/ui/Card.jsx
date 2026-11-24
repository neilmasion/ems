import React from 'react'
import clsx from 'clsx'

export const Card = ({
  children,
  className,
  image,
  imageAlt = '',
  imageClassName,
  hoverable = false,
  padding = 'md',
  onClick,
  ...props
}) => {
  const paddings = {
    none: 'p-0',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8'
  }

  return (
    <div
      onClick={onClick}
      className={clsx(
        'bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm transition-all duration-200',
        hoverable && 'hover:shadow-md hover:border-gray-300 cursor-pointer',
        className
      )}
      {...props}
    >
      {image && (
        <div className={clsx('w-full overflow-hidden bg-gray-100', imageClassName || 'h-48')}>
          {typeof image === 'string' ? (
            <img
              src={image}
              alt={imageAlt}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            image
          )}
        </div>
      )}
      <div className={paddings[padding] || paddings.md}>{children}</div>
    </div>
  )
}

export const CardHeader = ({ children, className, ...props }) => (
  <div className={clsx('mb-4 flex items-center justify-between', className)} {...props}>
    {children}
  </div>
)

export const CardTitle = ({ children, className, ...props }) => (
  <h3 className={clsx('text-lg font-semibold text-gray-900', className)} {...props}>
    {children}
  </h3>
)

export const CardDescription = ({ children, className, ...props }) => (
  <p className={clsx('text-sm text-gray-500 mt-1', className)} {...props}>
    {children}
  </p>
)

export const CardContent = ({ children, className, ...props }) => (
  <div className={clsx('space-y-4', className)} {...props}>
    {children}
  </div>
)

export const CardFooter = ({ children, className, ...props }) => (
  <div
    className={clsx('mt-6 pt-4 border-t border-gray-100 flex items-center justify-between', className)}
    {...props}
  >
    {children}
  </div>
)

export default Card
