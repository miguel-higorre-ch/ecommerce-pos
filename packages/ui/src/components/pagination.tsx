import { cn } from '../lib/cn'
import { Button } from './button'
import { ChevronLeftIcon, ChevronRightIcon } from './icons'

type PageItem = number | `ellipsis-${number}`

function buildPageItems(page: number, totalPages: number, siblingCount: number): PageItem[] {
  const visible = new Set<number>([1, totalPages, page])
  for (let candidate = page - siblingCount; candidate <= page + siblingCount; candidate += 1) {
    if (candidate >= 1 && candidate <= totalPages) visible.add(candidate)
  }

  const sorted = [...visible].sort((a, b) => a - b)
  const items: PageItem[] = []

  sorted.forEach((value, index) => {
    if (index > 0) {
      const previous = sorted[index - 1]
      const gap = value - previous
      if (gap === 2) items.push(previous + 1)
      else if (gap > 2) items.push(`ellipsis-${previous}`)
    }
    items.push(value)
  })

  return items
}

export interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  siblingCount?: number
  className?: string
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  siblingCount = 1,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null

  const current = Math.min(Math.max(page, 1), totalPages)
  const items = buildPageItems(current, totalPages, siblingCount)

  return (
    <nav
      aria-label="Paginación"
      className={cn('flex items-center justify-center gap-1', className)}
    >
      <Button
        variant="outline"
        size="icon"
        onClick={() => onPageChange(current - 1)}
        disabled={current <= 1}
        aria-label="Página anterior"
      >
        <ChevronLeftIcon />
      </Button>

      {items.map((item) =>
        typeof item === 'number' ? (
          <Button
            key={item}
            variant={item === current ? 'primary' : 'ghost'}
            size="sm"
            className="min-w-11 px-0 font-numeric"
            onClick={() => onPageChange(item)}
            aria-current={item === current ? 'page' : undefined}
            aria-label={`Página ${item}`}
          >
            {item}
          </Button>
        ) : (
          <span
            key={item}
            className="inline-flex size-11 items-center justify-center text-ink-subtle"
            aria-hidden="true"
          >
            …
          </span>
        ),
      )}

      <Button
        variant="outline"
        size="icon"
        onClick={() => onPageChange(current + 1)}
        disabled={current >= totalPages}
        aria-label="Página siguiente"
      >
        <ChevronRightIcon />
      </Button>
    </nav>
  )
}
