import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { motion, useMotionTemplate, useReducedMotion, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { Boxes, Globe, Landmark, ShoppingCart, UserCheck, Users, type LucideIcon } from 'lucide-react'
import { KitErpBrandMark } from '@/components/KitErpBrandMark'

/** Floor is a 3×3 grid: modules around the hub, a chart in front, the back corner left clear behind the logo. */
const FLOOR = 448
const CELL = 116
const PITCH = 150
const INSET = 16
const cellStart = (i: number) => INSET + i * PITCH

/** Unscaled on-screen size of the tilted scene, used to fit it into the free space. */
const SCENE_WIDTH = 680
const SCENE_HEIGHT = 450
const TILT_X = 56
const TILT_Z = -45

/** Listed in the order the spotlight visits them. */
const MODULES: { label: string; icon: LucideIcon; col: number; row: number }[] = [
  { label: 'Sales', icon: ShoppingCart, col: 2, row: 2 },
  { label: 'Inventory', icon: Boxes, col: 0, row: 1 },
  { label: 'Finance', icon: Landmark, col: 1, row: 0 },
  { label: 'HR', icon: UserCheck, col: 2, row: 1 },
  { label: 'CRM', icon: Users, col: 0, row: 0 },
  { label: 'Websites', icon: Globe, col: 1, row: 2 },
]
/** Seconds each module stays lit. The CSS keyframes assume six equal turns per loop. */
const TURN_SECONDS = 2

const CHART = { col: 0, row: 2, heights: [34, 50, 42, 66] }
const HUB_HEIGHT = 56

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

/** Line on the floor from the hub to a module or the chart, drawn outward from the hub. */
function Spoke({ col, row, children }: { col: number; row: number; children?: ReactNode }) {
  const dx = (col - 1) * PITCH
  const dy = (row - 1) * PITCH
  return (
    <div
      className="auth-3d-spoke"
      style={{
        left: FLOOR / 2,
        top: FLOOR / 2 - 2,
        width: Math.hypot(dx, dy),
        transform: `translateZ(1px) rotate(${Math.atan2(dy, dx)}rad)`,
      }}
    >
      {children}
    </div>
  )
}

/** KIT ERP logo above the hub. It undoes the stage rotation, so it always faces the viewer straight on. */
function FacingLogo({ rotateX, rotateZ }: { rotateX: MotionValue<number>; rotateZ: MotionValue<number> }) {
  const undoX = useTransform(rotateX, (v) => -v)
  const undoZ = useTransform(rotateZ, (v) => -v)
  const transform = useMotionTemplate`translateZ(${HUB_HEIGHT + 4}px) rotateZ(${undoZ}deg) rotateX(${undoX}deg)`

  return (
    <motion.div className="absolute h-0 w-0" style={{ left: FLOOR / 2, top: FLOOR / 2, transformOrigin: '0 0', transform }}>
      <div className="auth-3d-logo-drop">
        <div className="auth-3d-logo-hover">
          <KitErpBrandMark tone="dark" className="h-20 w-[6.25rem] max-w-none" />
        </div>
      </div>
    </motion.div>
  )
}

function Stage({ rotateX, rotateZ }: { rotateX: MotionValue<number>; rotateZ: MotionValue<number> }) {
  return (
    <>
      <div className="auth-3d absolute inset-0" style={{ transform: 'translateZ(-20px)' }}>
        <Block width={FLOOR} depth={FLOOR} height={20} tone="floor" />
      </div>

      <Spoke col={CHART.col} row={CHART.row} />

      <div className="auth-3d-ring" />
      <div className="auth-3d-ring auth-3d-ring--late" />

      {CHART.heights.map((height, i) => (
        <div
          key={i}
          className="auth-3d auth-3d-grow absolute"
          style={at(cellStart(CHART.col) + 6 + i * 27, cellStart(CHART.row) + 44, 0.7 + i * 0.12)}
        >
          <div className="auth-3d auth-3d-bar" style={{ '--auth-3d-delay': `${i * 0.5}s` } as CSSProperties}>
            <Block width={20} depth={28} height={height} tone="bar" />
          </div>
        </div>
      ))}

      <div className="auth-3d-shadow" style={{ left: cellStart(1), top: cellStart(1), width: CELL, height: CELL }} />
      <div className="auth-3d auth-3d-grow absolute" style={at(cellStart(1), cellStart(1), 0.3)}>
        <Block width={CELL} depth={CELL} height={HUB_HEIGHT} tone="hub">
          <div className="auth-3d-pad" />
        </Block>
      </div>
      <FacingLogo rotateX={rotateX} rotateZ={rotateZ} />

      {MODULES.map(({ label, icon: Icon, col, row }, i) => (
        <div key={label} className="auth-3d" style={{ '--auth-3d-turn': `${i * TURN_SECONDS}s` } as CSSProperties}>
          <Spoke col={col} row={row}>
            <div className="auth-3d-beam" />
          </Spoke>
          <div className="auth-3d-shadow" style={{ left: cellStart(col), top: cellStart(row), width: CELL, height: CELL }} />
          <div className="auth-3d auth-3d-grow absolute" style={at(cellStart(col), cellStart(row), 0.5 + i * 0.09)}>
            <div className="auth-3d auth-3d-lift">
              <Block width={CELL} depth={CELL} height={24} tone="tile">
                <Icon className="h-9 w-9" strokeWidth={2} />
                <span className="text-xl font-bold leading-none tracking-tight">{label}</span>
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
            <Stage rotateX={rotateX} rotateZ={rotateZ} />
          </motion.div>
        </div>
      )}
    </div>
  )
}
