// A link to datacircle.dev, the credit the API's data asks for (CC BY 4.0). No hook: server components render it too.
import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { HOME } from './constants.js'

export interface DatacircleCreditProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** The page the link opens, like an answer's `bestPage`: https://datacircle.dev when left out or null. */
  href?: string | null
  /** The link's words: "Data from Datacircle" when left out. */
  children?: ReactNode
}

/** A link to https://datacircle.dev that says "Data from Datacircle". */
export function DatacircleCredit({ href, children, className, ...rest }: DatacircleCreditProps) {
  return (
    <a {...rest} href={href || HOME} className={className ? `datacircle-credit ${className}` : 'datacircle-credit'}>
      {children ?? 'Data from Datacircle'}
    </a>
  )
}
