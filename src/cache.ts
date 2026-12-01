// The calls the hooks share: one call an address, however many components ask for it, its answer kept for the page's life.
// A call no component waits for any more is cancelled.
import type { DatacircleClient } from './client.js'

/** What the hooks read of one address. */
export interface DatacircleEntry<T = unknown> {
  /** The API's answer, once it came. Kept while the address is called again. */
  data?: T
  /** The last call's error: a DatacircleError for the API's refusals. */
  error?: Error
  /** Whether a call is under way. */
  isLoading: boolean
}

export class DatacircleCache {
  readonly client: DatacircleClient
  private readonly entries = new Map<string, DatacircleEntry>()
  private readonly listeners = new Map<string, Set<() => void>>()
  private readonly calls = new Map<string, { controller: AbortController, done: Promise<void> }>()

  constructor(client: DatacircleClient) {
    this.client = client
  }

  /** The entry of an address, the same object till it changes. */
  get<T>(url: string): DatacircleEntry<T> | undefined {
    return this.entries.get(url) as DatacircleEntry<T> | undefined
  }

  /** An answer given before any call (a hook's `initialData`): kept, and no call made for it, when the address has none yet. */
  seed<T>(url: string, entry: DatacircleEntry<T>): void {
    if (!this.entries.has(url)) this.entries.set(url, entry)
  }

  /** Listens to an address, and calls it when it has no answer yet or its last call failed. */
  subscribe(url: string, listener: () => void): () => void {
    let set = this.listeners.get(url)
    if (!set) this.listeners.set(url, (set = new Set()))
    set.add(listener)
    const entry = this.entries.get(url)
    if (!this.calls.has(url) && (!entry || (entry.error && entry.data === undefined))) void this.load(url)
    return () => {
      set.delete(listener)
      // Checked a moment after: React's StrictMode unsubscribes and subscribes again at once, and the call goes on.
      setTimeout(() => {
        if (set.size > 0) return
        const call = this.calls.get(url)
        if (call) call.controller.abort()
      }, 0)
    }
  }

  /** Calls an address, or joins its call under way. Never throws: an error is in the entry. */
  load(url: string): Promise<void> {
    const running = this.calls.get(url)
    if (running) return running.done
    const controller = new AbortController()
    const before = this.entries.get(url)
    this.set(url, { data: before?.data, error: undefined, isLoading: true })
    const done = this.client.get(url, { signal: controller.signal }).then(
      (data) => this.set(url, { data, error: undefined, isLoading: false }),
      (error: unknown) => {
        if (controller.signal.aborted) {
          // Cancelled: nobody waits for it; the next one to ask calls it again.
          if (before) this.set(url, before)
          else this.drop(url)
          return
        }
        this.set(url, { data: before?.data, error: error instanceof Error ? error : new Error(String(error)), isLoading: false })
      },
    ).finally(() => this.calls.delete(url))
    this.calls.set(url, { controller, done })
    return done
  }

  private set(url: string, entry: DatacircleEntry): void {
    this.entries.set(url, entry)
    this.listeners.get(url)?.forEach(listener => listener())
  }

  private drop(url: string): void {
    this.entries.delete(url)
    this.listeners.get(url)?.forEach(listener => listener())
  }
}
