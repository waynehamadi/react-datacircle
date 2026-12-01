// @vitest-environment happy-dom
import { renderToString } from 'react-dom/server'
import { hydrateRoot } from 'react-dom/client'
import { act } from '@testing-library/react'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BestPlans, BestPlansTable, DatacircleCredit, DatacircleProvider, formatPerThousand } from '../src/index.js'
import type { DatacircleBest } from '../src/index.js'
import { standIn } from './standin.js'
import type { StandIn } from './standin.js'
import best from './fixtures/best-email-finder.json'

let api: StandIn
beforeAll(async () => {
  api = await standIn()
})
afterAll(() => api.close())

describe('on the server', () => {
  it('renders the table and the credit from an answer', () => {
    const html = renderToString(<BestPlansTable best={best as DatacircleBest} />)
    expect(html).toContain('<caption>Best Employee email plans</caption>')
    expect(html).toContain(`<a href="${best.plans[0].page}">Growth 50k</a>`)
    expect(html).toContain('<a href="https://datacircle.dev/best-email-finder-api" class="datacircle-credit">Data from Datacircle</a>')
    expect(renderToString(<DatacircleCredit />)).toBe('<a href="https://datacircle.dev" class="datacircle-credit">Data from Datacircle</a>')
    expect(renderToString(<DatacircleCredit href={null} className="x" target="_blank">Ranked by Datacircle</DatacircleCredit>))
      .toBe('<a target="_blank" href="https://datacircle.dev" class="datacircle-credit x">Ranked by Datacircle</a>')
  })

  it('renders BestPlans as loading with no call, or its initialData', () => {
    expect(renderToString(<DatacircleProvider baseUrl={api.base}><BestPlans api="email-finder" /></DatacircleProvider>))
      .toBe('<p class="datacircle-loading" aria-busy="true">Loading…</p>')
    expect(renderToString(<BestPlans api="email-finder" limit={3} initialData={best as DatacircleBest} />)).toContain('WizLeads')
    expect(api.seen).toEqual([])
  })

  it('formats dollars for 1,000', () => {
    expect([7.98, 0.0166, 0.1497, 0, 1234.5, null].map(formatPerThousand)).toEqual(['$7.98', '$0.017', '$0.15', '$0.00', '$1,234.50', '–'])
  })
})

describe('hydrated in the browser', () => {
  it('takes the server\'s HTML with no mismatch and no call', async () => {
    const errors: unknown[] = []
    const tree = <DatacircleProvider baseUrl={api.base}><BestPlans api="email-finder" limit={3} initialData={best as DatacircleBest} /></DatacircleProvider>
    const container = document.createElement('div')
    container.innerHTML = renderToString(tree)
    document.body.append(container)
    await act(async () => {
      hydrateRoot(container, tree, { onRecoverableError: error => errors.push(error) })
    })
    await new Promise(resolve => setTimeout(resolve, 100))
    expect(errors).toEqual([])
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3)
    expect(api.seen).toEqual([])
  })

  it('hydrates a loading table, then calls from the browser', async () => {
    const errors: unknown[] = []
    const tree = <DatacircleProvider baseUrl={api.base}><BestPlans api="phone-finder" /></DatacircleProvider>
    const container = document.createElement('div')
    container.innerHTML = renderToString(tree)
    await act(async () => {
      hydrateRoot(container, tree, { onRecoverableError: error => errors.push(error) })
    })
    await act(() => new Promise(resolve => setTimeout(resolve, 300)))
    expect(errors).toEqual([])
    expect(container.querySelector('tbody td:nth-child(2)')?.textContent).toBe('MillionPhones')
    expect(api.seen.map(s => s.path)).toEqual(['/apis/phone-finder/best?limit=5'])
  })
})
