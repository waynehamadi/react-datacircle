// An API's best plans as a table, from an answer you have. No hook: server components render it too.
import type { ReactNode } from 'react'
import { DatacircleCredit } from './credit.js'
import type { DatacircleBest, DatacirclePlan } from './types.js'

export interface BestPlansTableProps {
  /** The answer of `best()` or `useDatacircleBest`. */
  best: DatacircleBest
  /** The table's caption: "Best <API> plans" when left out, none when null. */
  caption?: ReactNode
  /** A class of yours, beside `datacircle-best`. */
  className?: string
}

const DOLLARS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const CENTS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: 2 })

/** Dollars for 1,000: cents kept below $1, like $0.017. */
export function formatPerThousand(value: number | null | undefined): string {
  if (value === null || value === undefined) return '–'
  return value > 0 && value < 1 ? CENTS.format(value) : DOLLARS.format(value)
}

function key(plan: DatacirclePlan, index: number): string {
  return `${plan.page || `${plan.provider} ${plan.plan}`} ${index}`
}

/** The plans of `best`, best first: rank, provider, plan (a link to its page on datacircle.dev), score out of 100, $ per 1,000. */
export function BestPlansTable({ best, caption, className }: BestPlansTableProps) {
  return (
    <figure className={className ? `datacircle-best ${className}` : 'datacircle-best'}>
      <table>
        {caption !== null && <caption>{caption ?? `Best ${best.api} plans`}</caption>}
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col">Provider</th>
            <th scope="col">Plan</th>
            <th scope="col">Score /100</th>
            <th scope="col">$ per 1,000</th>
          </tr>
        </thead>
        <tbody>
          {best.plans.map((plan, index) => (
            <tr key={key(plan, index)}>
              <td>{plan.rank ?? '–'}</td>
              <td>{plan.provider}</td>
              <td>{plan.page ? <a href={plan.page}>{plan.plan}</a> : plan.plan}</td>
              <td>{plan.score ?? '–'}</td>
              <td>{formatPerThousand(plan.perThousand)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption>
        <DatacircleCredit href={best.bestPage} />
      </figcaption>
    </figure>
  )
}
