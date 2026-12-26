let maintenanceInProgress = false

export interface IdleTaskOptions {
  idleMs?: number
  maxWaitMs?: number
  shouldDefer?: () => boolean
}

/**
 * Runs optional maintenance only after real user inactivity. It never runs while
 * the window is hidden or while the caller reports an interaction-heavy route.
 */
export function scheduleIdleTask(task: () => void | Promise<void>, options: IdleTaskOptions = {}): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {}

  const idleMs = Math.max(1_000, options.idleMs ?? 15_000)
  const maxWaitMs = Math.max(idleMs, options.maxWaitMs ?? 180_000)
  const startedAt = performance.now()
  let lastActivityAt = startedAt
  let timer: ReturnType<typeof setTimeout> | null = null
  let cancelled = false

  const events = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const
  const onActivity = () => { lastActivityAt = performance.now() }

  function cleanup() {
    if (timer !== null) clearTimeout(timer)
    timer = null
    for (const event of events) window.removeEventListener(event, onActivity, true)
    document.removeEventListener("visibilitychange", schedule)
  }

  async function run() {
    cleanup()
    maintenanceInProgress = true
    try {
      await task()
    } catch (error) {
      console.warn("[moku] deferred maintenance failed:", error)
    } finally {
      maintenanceInProgress = false
    }
  }

  function schedule() {
    if (cancelled || timer !== null) return
    const now = performance.now()
    const idleFor = now - lastActivityAt
    const elapsed = now - startedAt
    const waitForIdle = Math.max(0, idleMs - idleFor)
    const waitForDeadline = Math.max(0, maxWaitMs - elapsed)
    timer = setTimeout(() => {
      timer = null
      if (cancelled) return
      if (maintenanceInProgress || document.visibilityState === "hidden" || options.shouldDefer?.()) {
        timer = setTimeout(() => { timer = null; schedule() }, 5_000)
        return
      }
      if (performance.now() - lastActivityAt >= idleMs || performance.now() - startedAt >= maxWaitMs) {
        void run()
        return
      }
      schedule()
    }, Math.max(250, Math.min(waitForIdle || 250, waitForDeadline || 250, 5_000)))
  }

  for (const event of events) window.addEventListener(event, onActivity, { capture: true, passive: true })
  document.addEventListener("visibilitychange", schedule)
  schedule()

  return () => {
    cancelled = true
    cleanup()
  }
}
