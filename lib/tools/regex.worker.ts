/// <reference lib="webworker" />
import { runRegex, type RegexRequest } from "./regex"

/**
 * Runs the regex tester off the main thread, so the page can stop a pattern
 * that backtracks for too long by terminating this worker.
 */
self.onmessage = (e: MessageEvent<{ id: number; request: RegexRequest }>) => {
  const { id, request } = e.data
  self.postMessage({ id, response: runRegex(request) })
}
