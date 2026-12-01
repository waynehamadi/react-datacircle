'use client'
// React hooks on Datacircle's open API, https://api.datacircle.dev/v1: no key and no account. Components that ask for the
// same call share it, and its answer is kept: DatacircleProvider holds them, else one cache for the whole page.
import { createContext, createElement, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { DatacircleCache } from './cache.js'
import type { DatacircleEntry } from './cache.js'
import { DatacircleClient } from './client.js'
import type {
  DatacircleApi,
  DatacircleBest,
  DatacircleBestParams,
  DatacirclePlans,
  DatacirclePlansParams,
  DatacircleProvider as DatacircleProviderAnswer,
  DatacircleProviderParams,
} from './types.js'

const Context = createContext<DatacircleCache | null>(null)
let pageCache: DatacircleCache | undefined

export interface DatacircleProviderProps {
  /** A client of your own, like `new DatacircleClient({ baseUrl })`. */
  client?: DatacircleClient
  /** The API's address, to call it through a proxy of yours: https://api.datacircle.dev/v1 when left out. */
  baseUrl?: string
  children?: ReactNode
}

/** Gives the hooks below it their client and a cache of their own. The hooks work without it, on one cache for the page. */
export function DatacircleProvider({ client, baseUrl, children }: DatacircleProviderProps) {
  const [cache] = useState(() => new DatacircleCache(client ?? new DatacircleClient({ baseUrl })))
  return createElement(Context.Provider, { value: cache }, children)
}

function useCache(): DatacircleCache {
  return useContext(Context) ?? (pageCache ??= new DatacircleCache(new DatacircleClient()))
}

/** The client the hooks call: the provider's, else the page's. Use it in event handlers. */
export function useDatacircleClient(): DatacircleClient {
  return useCache().client
}

/** What each hook gives. */
export interface DatacircleResult<T> {
  /** The API's answer, once it came. Kept while `refetch` calls again. */
  data: T | undefined
  /** Why the last call failed: a `DatacircleError` holds the API's status and words. */
  error: Error | undefined
  /** Whether a call is under way. */
  isLoading: boolean
  /** Calls the API again. */
  refetch: () => Promise<void>
}

/** A hook's options. */
export interface DatacircleHookOptions<T> {
  /** An answer you already have, like one a server component got with `DatacircleClient`: the hook shows it and makes no call. */
  initialData?: T
}

const IDLE: DatacircleEntry = { isLoading: false }
const LOADING: DatacircleEntry = { isLoading: true }
const NO_CALL = () => () => {}

function useCall<T>(url: string | null, initialData: T | undefined): DatacircleResult<T> {
  const cache = useCache()
  // initialData is the answer of the first call alone: a call with other parameters is made.
  const firstUrl = useRef(url)
  const fallback = useMemo<DatacircleEntry>(
    () => url === null ? IDLE : url === firstUrl.current && initialData !== undefined ? { data: initialData, isLoading: false } : LOADING,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [url],
  )
  const subscribe = useCallback((listener: () => void) => {
    if (url === null) return NO_CALL()
    if (fallback.data !== undefined) cache.seed(url, fallback)
    return cache.subscribe(url, listener)
  }, [cache, url, fallback])
  const entry = useSyncExternalStore(
    url === null ? NO_CALL : subscribe,
    () => (url === null ? undefined : cache.get<T>(url)) ?? fallback,
    () => fallback,
  ) as DatacircleEntry<T>
  const refetch = useCallback(() => (url === null ? Promise.resolve() : cache.load(url)), [cache, url])
  return { data: entry.data, error: entry.error, isLoading: entry.isLoading, refetch }
}

function filled(slug: string | null | undefined): slug is string {
  return typeof slug === 'string' && slug.trim() !== ''
}

/**
 * Every API on Datacircle's sheet, with its slug, how many plans and providers it has, its best plan and its pages.
 * `GET /apis`
 */
export function useDatacircleApis(options: DatacircleHookOptions<DatacircleApi[]> = {}): DatacircleResult<DatacircleApi[]> {
  const client = useCache().client
  return useCall(client.apisUrl(), options.initialData)
}

/**
 * An API's plans, best first by their score out of 100, each with its rank. `GET /apis/{slug}/best`
 * @param slug The API's slug, like "email-finder". No call while it is empty.
 */
export function useDatacircleBest(
  slug: string | null | undefined,
  params: DatacircleBestParams = {},
  options: DatacircleHookOptions<DatacircleBest> = {},
): DatacircleResult<DatacircleBest> {
  const client = useCache().client
  return useCall(filled(slug) ? client.bestUrl(slug, params) : null, options.initialData)
}

/**
 * Every plan, or one API's, or those whose provider or plan name holds every word of `query`, sorted by score, provider
 * or price. `GET /plans`
 */
export function useDatacirclePlans(
  params: DatacirclePlansParams = {},
  options: DatacircleHookOptions<DatacirclePlans> = {},
): DatacircleResult<DatacirclePlans> {
  const client = useCache().client
  return useCall(client.plansUrl(params), options.initialData)
}

/**
 * One provider on every API it sells: its rank on each and its plans there. `GET /providers/{slug}`
 * @param slug The provider's slug, like "bright-data". No call while it is empty.
 */
export function useDatacircleProvider(
  slug: string | null | undefined,
  params: DatacircleProviderParams = {},
  options: DatacircleHookOptions<DatacircleProviderAnswer> = {},
): DatacircleResult<DatacircleProviderAnswer> {
  const client = useCache().client
  return useCall(filled(slug) ? client.providerUrl(slug, params) : null, options.initialData)
}
