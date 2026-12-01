# Datacircle for React

Find the best GTM APIs. We benchmark all the GTM APIs and we put the results on our website.

Our website: https://datacircle.dev

This package gives your React app four hooks and a few components. They call Datacircle's open API, https://api.datacircle.dev/v1. You need no key and no account.

| Hook | What you get | Call |
| --- | --- | --- |
| `useDatacircleApis()` | Every GTM API on Datacircle, with the API's slug, number of plans, number of providers and best plan | `GET /apis` |
| `useDatacircleBest(slug, { limit })` | One API's plans, sorted by score out of 100, best first. Each plan comes with a rank | `GET /apis/{slug}/best` |
| `useDatacirclePlans({ api, query, sort, limit, offset })` | Search plans by API, provider name or plan name. You can sort them by score, provider or price | `GET /plans` |
| `useDatacircleProvider(slug, { plans })` | The APIs a provider sells, and the provider's rank and plans on each API | `GET /providers/{slug}` |

## Install

```bash
npm install @datacircle/react
```

The package works with React 18 and React 19.

## Show the best plans

`BestPlans` shows an API's best plans as a table:

```tsx
import { BestPlans } from '@datacircle/react'

export function EmailFinders() {
  return <BestPlans api="email-finder" limit={5} />
}
```

The table shows each plan's rank, provider, name, score and price for 1,000 results. Each plan name links to the plan's page on datacircle.dev. A credit line under the table links to the page of the API's best plans.

## Use the hooks

```tsx
import { useDatacircleBest } from '@datacircle/react'

export function Best() {
  const { data, error, isLoading } = useDatacircleBest('email-finder', { limit: 5 })
  if (isLoading) return <p>Loading…</p>
  if (error) return <p>{error.message}</p>
  return (
    <ol>
      {data?.plans.map((plan, index) => (
        <li key={index}>
          <a href={plan.page}>{plan.provider} {plan.plan}</a>: {plan.score}/100, ${plan.perThousand} per 1,000
        </li>
      ))}
    </ol>
  )
}
```

Each hook returns `data`, `error`, `isLoading` and `refetch`.

- **useDatacircleApis()** lists every API on our sheet, with the best plan for each.
- **useDatacircleBest(slug, { limit })** gives one API's plans, best first. Set `slug` to an API's slug, like `email-finder`. Set `limit` from 1 to 50 plans. Leave `limit` out and you get 10.
- **useDatacirclePlans({ api, query, sort, limit, offset })** searches every plan. Set `api` to an API's slug or name. Set `query` to words that must all be in the provider name or the plan name, like `bright data`. Sort by `score`, `provider` or `price`. Set `limit` from 1 to 50. Leave `limit` out and you get 10. Set `offset` to the number of plans to skip.
- **useDatacircleProvider(slug, { plans })** gives one provider, like `bright-data`, with the provider's rank on each API. Set `plans` to `all` for every plan on each API. Set `plans` to `best` for the best plan alone. Set `plans` to `none` for no plans.

Change a parameter and the hook calls the API again. The hook makes no call for an empty slug.

Components that ask for the same call share one call. The hook keeps the answer in memory until the page closes. Ask again from another component and the hook shows the answer at once. `refetch()` calls the API again. A call stops when no component waits for the answer any more.

## Server components and server code

`DatacircleClient` has four methods, one for each API call. The client works in server components, route handlers and other server code:

```tsx
import { BestPlansTable, DatacircleClient } from '@datacircle/react'

const datacircle = new DatacircleClient()

export default async function Page() {
  const best = await datacircle.best('email-finder', { limit: 5 }, { next: { revalidate: 3600 } })
  return <BestPlansTable best={best} />
}
```

The client's methods are `apis()`, `best(slug, { limit })`, `plans({ api, query, sort, limit, offset })` and `provider(slug, { plans })`. The last argument takes the options of `fetch`, like `signal`, `cache` or the `next` options of Next.js.

`BestPlansTable` and `DatacircleCredit` use no hooks, so server components can render them.

To skip a call in the browser, give the server's answer to a hook as `initialData`:

```tsx
'use client'
import { useDatacirclePlans } from '@datacircle/react'
import type { DatacirclePlans } from '@datacircle/react'

export function Cheapest({ initial }: { initial: DatacirclePlans }) {
  const { data } = useDatacirclePlans({ api: 'email-finder', sort: 'price', limit: 5 }, { initialData: initial })
  return <p>{data?.plans[0]?.provider}</p>
}
```

The hook shows `initialData` and makes no call. The hook calls the API again on each change to the parameters.

## Credit

The API's data is under the CC BY 4.0 license. `<DatacircleCredit />` gives the credit: a link to https://datacircle.dev that says "Data from Datacircle". Set `href` to the data's source page, like `best.bestPage`. To change the link text, put your words between the tags.

## Types

Each answer from the API has a TypeScript type. You can import the types:

```ts
import type { DatacircleApi, DatacirclePlan, DatacircleProvider } from '@datacircle/react'
```

Each plan comes with `provider`, `plan`, `rank`, `score` and `perThousand`, the price of 1,000 results in dollars. Plans hold `pay`, the price of the plan, and `currency`, the currency of `pay`. The `page` field holds the link to the plan's page on datacircle.dev. The `pricingPage` and `docs` fields link the provider's pages. Read what each key means at https://datacircle.dev/fields.

## Errors

On a refused call, the hook's `error` is a `DatacircleError`. `error.status` holds the status, like 404. `error.message` holds the API's words, like `no API has the slug nope`. The client's methods throw the same error. On a failed connection to the API, `error.status` is 0.

## Network

Each call is one HTTPS GET request to https://api.datacircle.dev/v1. The request holds only the call's parameters, and no key. The API takes up to 60 calls a minute from one IP address. After a 429, the client waits for the delay in the API's answer. The client waits 30 seconds at most. Then the client calls again once. A call fails after 30 seconds without an answer. The package stores nothing outside the page's memory.

To call the API through a proxy, wrap your app in `<DatacircleProvider baseUrl="https://your-proxy.example/v1">`. To use your own client, pass your client to the provider as the `client` prop. For calls in event handlers, get the provider's client from `useDatacircleClient()`.

## Links

- Datacircle: https://datacircle.dev
- The API: https://datacircle.dev/api
- The API's spec: https://api.datacircle.dev/v1/openapi.json
- What each key means: https://datacircle.dev/fields

MIT license.
