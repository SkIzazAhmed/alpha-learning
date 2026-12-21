// Runs the heavy simulations off the main thread.
import { buildCurves } from '@/sim/turnover'
import { casinoAverages } from '@/sim/overfit'

self.onmessage = (event) => {
  const { requestId, kind } = event.data
  switch (kind) {
    case 'curves':
      self.postMessage({ requestId, kind, curves: buildCurves(event.data.speedId) })
      break
    case 'casino':
      self.postMessage({ requestId, kind, averages: casinoAverages(event.data.n) })
      break
    default:
      break
  }
}
