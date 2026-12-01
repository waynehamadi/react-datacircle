'use client'
// An API's best plans as a table, called from the browser.
import type { ReactNode } from 'react'
import { useDatacircleBest } from './hooks.js'
import { BestPlansTable } from './table.js'
import type { DatacircleBest } from './types.js'

export interface BestPlansProps {
  /** The API's slug, like "email-finder". */
  api: string
  /** How many plans to show, 1 to 50: 5 when left out. */
  limit?: number
  /** An answer you already have for the same API and limit: shown at once, no call made. */
  initialData?: DatacircleBest
  /** The table's caption: "Best <API> plans" when left out, none when null. */
  caption?: ReactNode
  /** A class of yours, beside `datacircle-best`. */
  className?: string
  /** What shows while the call is under way: "Loading…" when left out. */
  fallback?: ReactNode
}

/** An API's best plans, called with `useDatacircleBest`, shown as `BestPlansTable`. A failed call shows the API's words. */
export function BestPlans({ api, limit = 5, initialData, caption, className, fallback }: BestPlansProps) {
  const { data, error } = useDatacircleBest(api, { limit }, { initialData })
  if (data) return <BestPlansTable best={data} caption={caption} className={className} />
  if (error) return <p className="datacircle-error" role="alert">{error.message}</p>
  return <>{fallback ?? <p className="datacircle-loading" aria-busy="true">Loading…</p>}</>
}
