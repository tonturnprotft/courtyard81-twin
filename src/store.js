import { useSyncExternalStore } from 'react'

export function createStore(initial) {
  let state = initial
  const listeners = new Set()
  return {
    get: () => state,
    set(patch) {
      const previous = state
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
      for (const listener of listeners) listener(state, previous)
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function useStore(store, selector) {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()))
}

export const twinStore = createStore({
  ready: false,
  camera: 'perspective',
  focus: null,
  selected: null,
  time: 16.5,
  wind: 0.25,
  walls: true,
  fans: {},
  lamps: {},
})
