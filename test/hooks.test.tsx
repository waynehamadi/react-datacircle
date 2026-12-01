// @vitest-environment happy-dom
import { StrictMode, useState } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  BestPlans,
  DatacircleClient,
  DatacircleError,
  DatacircleProvider,
  useDatacircleApis,
  useDatacircleBest,
  useDatacircleClient,
  useDatacirclePlans,
  useDatacircleProvider,
} from '../src/index.js'
import type { DatacircleBest } from '../src/index.js'
import { standIn } from './standin.js'
import type { StandIn } from './standin.js'
import best from './fixtures/best-email-finder.json'

let api: StandIn
const problems: string[] = []
const consoleError = console.error

beforeAll(async () => {
  api = await standIn()
  console.error = (...args: unknown[]) => {
    problems.push(args.map(String).join(' '))
    consoleError(...args)
  }
})
afterAll(async () => {
  console.error = consoleError
  await api.close()
})
beforeEach(() => {
  api.seen.length = 0
  api.delay = 0
  problems.length = 0
})
afterEach(() => {
  cleanup()
  expect(problems).toEqual([])
})

// Each test its own provider, so its own cache.
function Wrap({ children, strict = false }: { children: React.ReactNode, strict?: boolean }) {
  const tree = <DatacircleProvider baseUrl={api.base}>{children}</DatacircleProvider>
  return strict ? <StrictMode>{tree}</StrictMode> : tree
}

function Best({ slug, limit, id = 'best', initialData }: { slug: string | null, limit?: number, id?: string, initialData?: DatacircleBest }) {
  const { data, error, isLoading } = useDatacircleBest(slug, { limit }, { initialData })
  return (
    <p data-testid={id}>
      {isLoading ? 'loading ' : ''}
      {data ? `${data.api}: ${data.plans[0].provider}` : ''}
      {error ? `error ${(error as DatacircleError).status} ${error.message}` : ''}
    </p>
  )
}

const paths = () => api.seen.map(s => s.path)

describe('the hooks', () => {
  it('give an API\'s best plans after one call', async () => {
    render(<Wrap><Best slug="email-finder" limit={3} /></Wrap>)
    expect(screen.getByTestId('best').textContent).toBe('loading ')
    await waitFor(() => expect(screen.getByTestId('best').textContent).toBe('Employee email: GetProspect'))
    expect(paths()).toEqual(['/apis/email-finder/best?limit=3'])
  })

  it('share one call between components, and make one under StrictMode', async () => {
    render(<Wrap strict><Best slug="email-finder" id="a" /><Best slug="email-finder" id="b" /></Wrap>)
    await waitFor(() => expect(screen.getByTestId('b').textContent).toBe('Employee email: GetProspect'))
    expect(screen.getByTestId('a').textContent).toBe('Employee email: GetProspect')
    expect(paths()).toEqual(['/apis/email-finder/best'])
  })

  it('call again when a parameter changes, and keep each answer', async () => {
    function Pick() {
      const [slug, setSlug] = useState('email-finder')
      return <><Best slug={slug} /><button onClick={() => setSlug(slug === 'email-finder' ? 'phone-finder' : 'email-finder')}>swap</button></>
    }
    render(<Wrap><Pick /></Wrap>)
    await waitFor(() => expect(screen.getByTestId('best').textContent).toBe('Employee email: GetProspect'))
    act(() => screen.getByText('swap').click())
    await waitFor(() => expect(screen.getByTestId('best').textContent).toBe('Employee phone: MillionPhones'))
    act(() => screen.getByText('swap').click())
    expect(screen.getByTestId('best').textContent).toBe('Employee email: GetProspect')
    expect(paths()).toEqual(['/apis/email-finder/best', '/apis/phone-finder/best'])
  })

  it('make no call for an empty slug', async () => {
    render(<Wrap><Best slug="" id="a" /><Best slug={null} id="b" /></Wrap>)
    await new Promise(resolve => setTimeout(resolve, 100))
    expect([screen.getByTestId('a').textContent, screen.getByTestId('b').textContent]).toEqual(['', ''])
    expect(paths()).toEqual([])
  })

  it('show initialData with no call, and call for other parameters', async () => {
    function Pick() {
      const [limit, setLimit] = useState(3)
      return <><Best slug="email-finder" limit={limit} initialData={best as DatacircleBest} /><button onClick={() => setLimit(5)}>more</button></>
    }
    render(<Wrap><Pick /></Wrap>)
    expect(screen.getByTestId('best').textContent).toBe('Employee email: GetProspect')
    await new Promise(resolve => setTimeout(resolve, 100))
    expect(paths()).toEqual([])
    act(() => screen.getByText('more').click())
    expect(screen.getByTestId('best').textContent).toBe('loading ')
    await waitFor(() => expect(screen.getByTestId('best').textContent).toBe('Employee email: GetProspect'))
    expect(paths()).toEqual(['/apis/email-finder/best?limit=5'])
  })

  it('give the API\'s status and words on an error', async () => {
    render(<Wrap><Best slug="nope" /></Wrap>)
    await waitFor(() => expect(screen.getByTestId('best').textContent).toBe('error 404 no API has the slug nope'))
  })

  it('cancel a call no component waits for any more', async () => {
    api.delay = 400
    const { unmount } = render(<Wrap><Best slug="email-finder" /></Wrap>)
    await waitFor(() => expect(api.seen).toHaveLength(1))
    unmount()
    await new Promise(resolve => setTimeout(resolve, 600))
    expect(api.seen[0].closed).toBe(true)
  })

  it('call again on refetch, keeping the answer meanwhile', async () => {
    let refetch: () => Promise<void> = async () => {}
    const states: string[] = []
    function Apis() {
      const result = useDatacircleApis()
      refetch = result.refetch
      states.push(`${result.isLoading} ${result.data?.length ?? '-'}`)
      return null
    }
    render(<Wrap><Apis /></Wrap>)
    await waitFor(() => expect(states.at(-1)).toBe('false 4'))
    await act(() => refetch())
    expect(paths()).toEqual(['/apis', '/apis'])
    expect(states).toContain('true 4')
    expect(states.at(-1)).toBe('false 4')
  })

  it('wait for a 429 once', async () => {
    api.limited.set('/apis', 1)
    function Apis() {
      const { data } = useDatacircleApis()
      return <p data-testid="apis">{data?.map(a => a.slug).join(' ')}</p>
    }
    render(<Wrap><Apis /></Wrap>)
    await waitFor(() => expect(screen.getByTestId('apis').textContent).toMatch(/^linkedin-profile /), { timeout: 3000 })
    expect(paths()).toEqual(['/apis', '/apis'])
  })

  it('make the plans and provider calls with their parameters', async () => {
    function Calls() {
      const plans = useDatacirclePlans({ api: 'email-finder', sort: 'price', limit: 2 })
      const provider = useDatacircleProvider('bright-data', { plans: 'best' })
      const none = useDatacircleProvider('nope')
      return (
        <p data-testid="calls">
          {plans.data ? `${plans.data.total} ` : ''}{provider.data ? `${provider.data.provider} ` : ''}{none.error ? none.error.message.slice(0, 30) : ''}
        </p>
      )
    }
    render(<Wrap><Calls /></Wrap>)
    await waitFor(() => expect(screen.getByTestId('calls').textContent).toMatch(/^\d+ Bright Data no provider has the slug nope:$/))
    expect(paths().sort()).toEqual(['/plans?api=email-finder&sort=price&limit=2', '/providers/bright-data?plans=best', '/providers/nope'])
  })

  it('call through the provider\'s client, which useDatacircleClient gives', async () => {
    const own = new DatacircleClient({ baseUrl: api.base })
    let given: DatacircleClient | undefined
    function Read() {
      given = useDatacircleClient()
      return null
    }
    render(<DatacircleProvider client={own}><Read /></DatacircleProvider>)
    expect(given).toBe(own)
    render(<Read />)
    expect(given?.baseUrl).toBe('https://api.datacircle.dev/v1')
  })
})

describe('BestPlans', () => {
  it('shows the table, each plan linking its page, and the credit', async () => {
    const { container } = render(<Wrap><BestPlans api="email-finder" limit={3} className="mine" /></Wrap>)
    expect(container.textContent).toBe('Loading…')
    await waitFor(() => expect(container.querySelector('table')).not.toBeNull())
    expect(container.querySelector('figure')?.className).toBe('datacircle-best mine')
    expect(container.querySelector('caption')?.textContent).toBe('Best Employee email plans')
    const rows = [...container.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent))
    expect(rows).toEqual([
      ['1', 'GetProspect', 'Growth 50k', '84.1', '$7.98'],
      ['2', 'GetProspect', 'Growth 20k', '82.2', '$9.95'],
      ['3', 'WizLeads', 'Kingpin', '78.2', '$4.99'],
    ])
    expect(container.querySelector('tbody a')?.getAttribute('href')).toBe(best.plans[0].page)
    const credit = container.querySelector('a.datacircle-credit')
    expect([credit?.getAttribute('href'), credit?.textContent]).toEqual(['https://datacircle.dev/best-email-finder-api', 'Data from Datacircle'])
    expect(paths()).toEqual(['/apis/email-finder/best?limit=3'])
  })

  it('shows the API\'s words on an error, and a fallback of yours', async () => {
    const { container } = render(<Wrap><BestPlans api="nope" fallback={<span>wait</span>} caption={null} /></Wrap>)
    expect(container.textContent).toBe('wait')
    await waitFor(() => expect(container.querySelector('[role=alert]')?.textContent).toBe('no API has the slug nope'))
  })
})
