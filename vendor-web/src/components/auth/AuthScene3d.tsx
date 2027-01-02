import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { motion, useReducedMotion, useSpring } from 'framer-motion'
import { Boxes, Globe, Landmark, ShoppingCart, UserCheck, Users, type LucideIcon } from 'lucide-react'
import { KitErpBrandMark } from '@/components/KitErpBrandMark'

/** Floor is a 3×3 grid: modules around the hub, bar charts on the left and right corners. */
const FLOOR = 448
const CELL = 104
const PITCH = 148
const INSET = 24
const cellStart = (i: number) => INSET + i * PITCH
const cellCenter = (i: number) => cellStart(i) + CELL / 2

/** Unscaled on-screen size of the tilted scene, used to fit it into the free space. */
const SCENE_WIDTH = 680
const SCENE_HEIGHT = 450
const TILT_X = 56
const TILT_Z = -45

const MODULES: { label: string; icon: LucideIcon; col: number; row: number }[] = [
  { label: 'Finance', icon: Landmark, col: 1, row: 0 },
  { label: 'CRM', icon: Users, col: 2, row: 0 },
  { label: 'Inventory', icon: Boxes, col: 0, row: 1 },
  { label: 'HR', icon: UserCheck, col: 2, row: 1 },
  { label: 'Sales', icon: ShoppingCart, col: 0, row: 2 },
  { label: 'Websites', icon: Globe, col: 1, row: 2 },
]

const CHARTS = [
  { col: 0, row: 0, heights: [52, 78, 108] },
  { col: 2, row: 2, heights: [44, 92, 66] },
]

type BlockProps = {
  width: number
  depth: number
  height: number
  tone: 'tile' | 'hub' | 'bar' | 'floor'
  children?: ReactNode
}

/** A solid box standing on the floor. Only the faces the camera can see are drawn. */
function Block({ width, depth, height, tone, children }: BlockProps) {
  return (
    <div className={`auth-3d auth-3d-block auth-3d-block--${tone}`} style={{ width, height: depth }}>
      <div className="auth-3d-face auth-3d-face--left" style={{ width: height, height: depth }} />
      <div className="auth-3d-face auth-3d-face--right" style={{ width, height }} />
      <div className="auth-3d-face auth-3d-face--top" style={{ transform: `translateZ(${height}px)` }}>
        {children}
      </div>
    </div>
  )
}

const at = (left: number, top: number, delay: number): CSSProperties =>
  ({ left, top, '--auth-3d-delay': `${delay}s` }) as CSSProperties

function Stage() {
  return (
    <>
      <div className="auth-3d absolute inset-0" style={{ transform: 'translateZ(-20px)' }}>
        <Block width={FLOOR} depth={FLOOR} height={20} tone="floor" />
      </div>

      {[0, 1, 2].map((i) => (
        <div key={i} className="auth-3d">
          <div className="auth-3d-track" style={{ left: cellCenter(0), top: cellCenter(i) - 1, width: PITCH * 2, height: 2 }} />
          <div className="auth-3d-track" style={{ left: cellCenter(i) - 1, top: cellCenter(0), width: 2, height: PITCH * 2 }} />
          <div className="auth-3d-pulse auth-3d-pulse--x" style={at(cellCenter(0), cellCenter(i) - 3, i * 0.9)} />
          <div className="auth-3d-pulse auth-3d-pulse--y" style={at(cellCenter(i) - 3, cellCenter(0), 0.5 + i * 0.9)} />
        </div>
      ))}

      {CHARTS.map(({ col, row, heights }, c) => (
        <div key={c} className="auth-3d">
          {heights.map((height, i) => {
            const delay = 0.7 + c * 0.2 + i * 0.12
            return (
              <div key={i} className="auth-3d auth-3d-grow absolute" style={at(cellStart(col) + i * 36, cellStart(row) + 36, delay)}>
                <div className="auth-3d auth-3d-bar" style={{ '--auth-3d-delay': `${c * 0.8 + i * 0.5}s` } as CSSProperties}>
                  <Block width={28} depth={32} height={height} tone="bar" />
                </div>
              </div>
            )
          })}
        </div>
      ))}

      <div className="auth-3d-shadow" style={{ left: cellStart(1), top: cellStart(1), width: CELL, height: CELL }} />
      <div className="auth-3d auth-3d-grow absolute" style={at(cellStart(1) - 6, cellStart(1) - 6, 0.3)}>
        <Block width={CELL + 12} depth={CELL + 12} height={56} tone="hub">
          <KitErpBrandMark tone="dark" className="h-16 w-16" />
        </Block>
      </div>

      {MODULES.map(({ label, icon: Icon, col, row }, i) => (
        <div key={label} className="auth-3d">
          <div className="auth-3d-shadow" style={{ left: cellStart(col), top: cellStart(row), width: CELL, height: CELL }} />
          <div className="auth-3d auth-3d-grow absolute" style={at(cellStart(col), cellStart(row), 0.5 + i * 0.09)}>
            <div className="auth-3d auth-3d-float" style={{ '--auth-3d-delay': `${(col + row) * -0.9}s` } as CSSProperties}>
              <Block width={CELL} depth={CELL} height={24} tone="tile">
                <Icon className="h-8 w-8" strokeWidth={1.75} />
                <span className="text-[0.9375rem] font-semibold leading-none">{label}</span>
              </Block>
            </div>
          </div>
        </div>
      ))}
    </>
  )
}

/** Decorative 3D scene for the auth hero. Plain CSS 3D, so the login page loads no extra library. */
export function AuthScene3d({ className }: { className?: string }) {
  const reduceMotion = useReducedMotion()
  const frameRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  const rotateX = useSpring(TILT_X, { stiffness: 60, damping: 16 })
  const rotateZ = useSpring(TILT_Z, { stiffness: 60, damping: 16 })

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return undefined
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setScale(Math.min(width / SCENE_WIDTH, height / SCENE_HEIGHT, 1.3))
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (reduceMotion) return undefined
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      rotateX.set(TILT_X - (e.clientY / window.innerHeight - 0.5) * 10)
      rotateZ.set(TILT_Z + (e.clientX / window.innerWidth - 0.5) * 20)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [reduceMotion, rotateX, rotateZ])

  return (
    <div ref={frameRef} aria-hidden className={className}>
      {scale > 0 && (
        <div className="auth-3d-camera" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
          <motion.div
            className="auth-3d auth-3d-stage"
            style={{ width: FLOOR, height: FLOOR, y: 14, rotateX, rotateZ }}
          >
            <Stage />
          </motion.div>
        </div>
      )}
    </div>
  )
}
