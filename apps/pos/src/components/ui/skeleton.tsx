import { cn } from '@/lib/utils'

const ROW_WIDTHS = ['w-[140px]', 'w-[115px]', 'w-[155px]', 'w-[134px]']

export interface TableSkeletonProps {
  headerLabel?: string
  rows?: number
  className?: string
}

/** Height-preserving table skeleton matching Figma frame 07 · Carga del catálogo. */
export function TableSkeleton({
  headerLabel = 'CARGANDO',
  rows = 4,
  className,
}: TableSkeletonProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-[8px] border border-line bg-surface',
        className,
      )}
    >
      <div className="flex h-[38px] items-center bg-surface-skeleton-head px-3">
        <p className="text-[10px] font-bold uppercase text-ink-secondary">{headerLabel}</p>
      </div>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex h-[50px] items-center gap-2.5 border-t border-line px-3"
        >
          <div className="size-[32px] shrink-0 animate-pulse rounded-[6px] bg-surface-skeleton" />
          <div className="flex min-w-0 flex-1 flex-col gap-[5px]">
            <div
              className={cn(
                'h-[9px] animate-pulse rounded-[4px] bg-surface-skeleton-bar',
                ROW_WIDTHS[index % ROW_WIDTHS.length],
              )}
            />
            <div className="h-[7px] w-[70px] animate-pulse rounded-[4px] bg-surface-muted" />
          </div>
          <div className="hidden h-[9px] w-[98px] animate-pulse rounded-[4px] bg-surface-skeleton sm:block" />
          <div className="hidden h-[9px] w-[54px] animate-pulse rounded-[4px] bg-surface-skeleton md:block" />
          <div className="h-[9px] w-[72px] animate-pulse rounded-[4px] bg-surface-skeleton" />
          <div className="h-[9px] w-[30px] animate-pulse rounded-[4px] bg-surface-skeleton" />
        </div>
      ))}
    </div>
  )
}
