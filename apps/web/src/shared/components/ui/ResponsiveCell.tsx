import type { ReactNode } from 'react'

type ResponsiveCellProps = {
  label: string
  children: ReactNode
  className?: string
}

/** Keep table semantics while providing a visible, localized label for the card layout. */
export function ResponsiveCell({ label, children, className }: ResponsiveCellProps) {
  return (
    <td role="cell" className={className}>
      <span className="responsive-cell-label" aria-hidden="true">
        {label}
      </span>
      <div className="responsive-cell-value">{children}</div>
    </td>
  )
}
