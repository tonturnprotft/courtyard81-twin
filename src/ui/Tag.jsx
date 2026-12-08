import { useEffect, useRef } from 'react'
import { twinStore, useStore } from '../store.js'
import { isOn, statusOf, titleOf } from '../catalog.js'

export function Tag({ twin }) {
  const ref = useRef(null)
  const selected = useStore(twinStore, (state) => state.selected)
  const status = useStore(twinStore, (state) => (state.selected ? statusOf(state, state.selected) : ''))
  const on = useStore(twinStore, (state) => (state.selected ? isOn(state, state.selected) : false))

  useEffect(() => {
    if (!twin) return
    twin.tag = ref.current
    return () => {
      twin.tag = null
    }
  }, [twin])

  return (
    <div className="tag" ref={ref} hidden={!selected}>
      {on && <span className="pilot" aria-hidden="true" />}
      <span className="tag-title">{selected && titleOf(selected)}</span>
      {status && <span className="tag-status">{status}</span>}
    </div>
  )
}
