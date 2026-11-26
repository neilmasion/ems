import React from 'react'
import clsx from 'clsx'

export const Skeleton = ({ className = '' }) => (
  <div
    className={clsx(
      'animate-pulse rounded-lg bg-slate-200/75 dark:bg-slate-800',
      className
    )}
  />
)

export const PageSkeleton = () => (
  <div className="min-h-screen bg-[#f4f7fe] dark:bg-[#181818] p-4 sm:p-6 lg:p-8">
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Bar Skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <Skeleton className="h-6 w-36" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-24 rounded-xl hidden sm:block" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>

      {/* Hero / Summary Card Skeleton */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-2/3 max-w-md" />
        <div className="flex flex-wrap gap-4 pt-1">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>

      {/* Stat Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      {/* List / Table Skeleton */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-9 w-48 rounded-xl" />
        </div>
        <TableRowsSkeleton rows={5} />
      </div>
    </div>
  </div>
)

export const TableRowsSkeleton = ({ rows = 5 }) => (
  <div className="divide-y divide-slate-100 dark:divide-slate-800">
    {[...Array(rows)].map((_, i) => (
      <div key={i} className="py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
          <div className="space-y-2 flex-1 min-w-0">
            <Skeleton className="h-4 w-48 max-w-[70%]" />
            <Skeleton className="h-3 w-32 max-w-[50%]" />
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Skeleton className="h-6 w-20 rounded-full hidden sm:block" />
          <Skeleton className="h-8 w-20 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
)

export default Skeleton
