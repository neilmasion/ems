import React from 'react'
import clsx from 'clsx'

export const Input = React.forwardRef(
  (
    {
      label,
      error,
      helperText,
      id,
      name,
      type = 'text',
      className,
      inputClassName,
      required = false,
      disabled = false,
      icon: Icon,
      ...props
    },
    ref
  ) => {
    const inputId = id || name || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined)

    return (
      <div className={clsx('w-full', className)}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-gray-700 mb-1.5"
          >
            {label}
            {required && <span className="text-red-500 ml-1">*</span>}
          </label>
        )}

        <div className="relative rounded-lg shadow-sm">
          {Icon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <Icon className="w-5 h-5" />
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            name={name}
            type={type}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
            className={clsx(
              'block w-full rounded-lg text-sm transition-colors duration-150',
              'placeholder:text-gray-400 focus:outline-none',
              Icon ? 'pl-10' : 'pl-3.5',
              'pr-3.5 py-2.5',
              error
                ? 'border-red-300 text-red-900 focus:ring-2 focus:ring-red-500 focus:border-red-500 border bg-red-50/20'
                : 'border-gray-300 text-gray-900 focus:ring-2 focus:ring-primary-500 focus:border-primary-500 border bg-white',
              disabled && 'bg-gray-100 text-gray-500 cursor-not-allowed border-gray-200',
              inputClassName
            )}
            {...props}
          />
        </div>

        {error && (
          <p id={`${inputId}-error`} className="mt-1.5 text-xs text-red-600 font-medium">
            {error}
          </p>
        )}

        {!error && helperText && (
          <p id={`${inputId}-helper`} className="mt-1.5 text-xs text-gray-500">
            {helperText}
          </p>
        )}
      </div>
    )
  }
)

Input.displayName = 'Input'

export default Input
