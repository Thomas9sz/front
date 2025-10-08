import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Poliza } from "../api"

interface PolizasCacheState {
  // State
  polizas: Poliza[]
  lastFetched: number | null
  cacheExpiry: number // milliseconds

  // Actions
  setPolizas: (polizas: Poliza[]) => void
  clearCache: () => void
  isCacheValid: () => boolean
  shouldRefetch: () => boolean
}

// Cache expires after 30 minutes
const CACHE_EXPIRY_MS = 30 * 60 * 1000

export const usePolizasCacheStore = create<PolizasCacheState>()(
  persist(
    (set, get) => ({
      // Initial state
      polizas: [],
      lastFetched: null,
      cacheExpiry: CACHE_EXPIRY_MS,

      setPolizas: (polizas: Poliza[]) => {
        set({
          polizas,
          lastFetched: Date.now(),
        })
      },

      clearCache: () => {
        set({
          polizas: [],
          lastFetched: null,
        })
      },

      isCacheValid: () => {
        const state = get()
        if (!state.lastFetched || state.polizas.length === 0) {
          return false
        }
        const now = Date.now()
        const elapsed = now - state.lastFetched
        return elapsed < state.cacheExpiry
      },

      shouldRefetch: () => {
        const state = get()
        return !state.isCacheValid()
      },
    }),
    {
      name: "polizas-cache-storage",
    },
  ),
)
