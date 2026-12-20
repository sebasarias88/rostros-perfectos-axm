import { AnimatePresence, motion } from 'motion/react'
import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'

/** Global "no connection" notice + registers the service worker in production. */
export function ConnectionStatus() {
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return (
    <AnimatePresence>
      {offline && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-full bg-wine px-5 py-3.5 text-[15px] text-white shadow-lg lg:bottom-6"
        >
          <WifiOff size={18} /> Sin conexión. Algunas acciones no funcionarán hasta que vuelva el internet.
        </motion.div>
      )}
    </AnimatePresence>
  )
}
