import { useEffect, useRef, useState } from 'react'
import { Twin } from './engine/Twin.js'
import { twinStore } from './store.js'
import { SceneControls } from './ui/SceneControls.jsx'
import { Tag } from './ui/Tag.jsx'
import { InspectCard } from './ui/InspectCard.jsx'
import { PlanMap } from './ui/PlanMap.jsx'

export default function App() {
  const viewRef = useRef(null)
  const [twin, setTwin] = useState(null)

  useEffect(() => {
    const instance = new Twin(viewRef.current, twinStore)
    setTwin(instance)
    if (import.meta.env.DEV) window.twin = instance
    return () => {
      instance.dispose()
      setTwin(null)
    }
  }, [])

  return (
    <>
      <div className="view" ref={viewRef} />
      <div className="overlay">
        <div className="rail rail-left">
          <SceneControls twin={twin} />
        </div>
        <div className="rail rail-right">
          <PlanMap twin={twin} />
          <InspectCard twin={twin} />
        </div>
        <Tag twin={twin} />
      </div>
    </>
  )
}
