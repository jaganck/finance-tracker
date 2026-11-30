import { useEffect, useState } from 'react'
import { motion, useDragControls, useReducedMotion } from 'motion/react'

// Bottom sheet on phones, centred card on wider screens (FT-37).
// Follows Apple's fluid interface rules from emilkowalski/skills apple-design:
// drag 1:1 from where you grabbed, flick to close using momentum projection,
// rubber band at the top, springs with no bounce unless a flick came first,
// enter and exit along the same path, and gentle fades with Reduce Motion.

const SPRING = { type: 'spring', bounce: 0, duration: 0.4 }
const SHEET_SPRING = { type: 'spring', bounce: 0, duration: 0.35 }

// Apple's projection: where would a flick at this speed come to rest? (px/s in, px out)
const project = (velocity, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate)

function useIsPhone() {
  const query = '(max-width: 640px)'
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return phone
}

export default function Sheet({ label, onClose, children, as = 'div', onSubmit }) {
  const reduce = useReducedMotion()
  const phone = useIsPhone()
  const controls = useDragControls()
  const Panel = as === 'form' ? motion.form : motion.div

  // Lock the page behind the sheet, and close on Escape.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  function onDragEnd(_, info) {
    // Close if the flick would carry it past a third of its height, otherwise spring home.
    const el = document.querySelector('.sheet')
    const h = el?.offsetHeight || 400
    const restingAt = info.offset.y + project(info.velocity.y)
    if (restingAt > h / 3) onClose()
  }

  const phoneMotion = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } }
    : { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' }, transition: SHEET_SPRING }
  const cardMotion = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } }
    : { initial: { opacity: 0, scale: 0.96, y: 8 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.96, y: 8 }, transition: SPRING }

  return (
    <motion.div
      className="overlay"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.15 : 0.25, ease: 'easeOut' }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <Panel
        className="sheet"
        role="dialog" aria-modal="true" aria-label={label}
        onSubmit={onSubmit}
        {...(phone ? phoneMotion : cardMotion)}
        {...(phone && !reduce ? {
          drag: 'y',
          dragListener: false,
          dragControls: controls,
          dragConstraints: { top: 0, bottom: 0 },
          dragElastic: { top: 0.08, bottom: 1 }, // soft resistance at the top, follows the finger going down
          dragTransition: { bounceStiffness: 500, bounceDamping: 40 },
          onDragEnd,
        } : {})}
      >
        {phone && (
          <div className="grabber" onPointerDown={(e) => !reduce && controls.start(e)} aria-hidden="true">
            <span />
          </div>
        )}
        {children({ startDrag: (e) => phone && !reduce && controls.start(e) })}
      </Panel>
    </motion.div>
  )
}
