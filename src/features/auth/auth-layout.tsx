import type { ReactNode } from 'react'
import { motion, useReducedMotion, type Variants } from 'motion/react'
import { Workflow } from 'lucide-react'
import { BUSINESS_TYPE_OPTIONS } from '@/features/onboarding/business-type-options'

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
}

const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
}

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  const reduceMotion = useReducedMotion()

  return (
    <div className="flex min-h-dvh">
      <div className="flex flex-1 flex-col justify-center px-6 py-12 sm:px-12 lg:w-[46%] lg:flex-none lg:px-20">
        <motion.div
          className="mx-auto w-full max-w-sm"
          variants={container}
          initial={reduceMotion ? 'show' : 'hidden'}
          animate="show"
        >
          <motion.div variants={item} className="mb-10 flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Workflow className="size-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">Bizloom</span>
          </motion.div>

          <motion.h1 variants={item} className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground">
            {title}
          </motion.h1>
          <motion.p variants={item} className="mt-2 text-sm text-muted-foreground">
            {subtitle}
          </motion.p>

          <motion.div
            variants={item}
            className="edge-card mt-8 rounded-2xl bg-card p-6 shadow-[0_1px_0_0_var(--highlight),0_20px_40px_-24px_rgb(0_0_0/60%)] sm:p-7"
          >
            {children}
          </motion.div>
        </motion.div>
      </div>

      <div className="dot-grid relative hidden flex-1 overflow-hidden bg-sidebar lg:block">
        {!reduceMotion && (
          <>
            <motion.div
              className="absolute -right-40 -top-40 size-[34rem] rounded-full opacity-25 blur-3xl"
              style={{ background: 'radial-gradient(circle, var(--primary), transparent 70%)' }}
              animate={{ x: [0, 26, 0], y: [0, 18, 0] }}
              transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className="absolute -bottom-48 -left-24 size-[30rem] rounded-full opacity-20 blur-3xl"
              style={{ background: 'radial-gradient(circle, var(--chart-3), transparent 70%)' }}
              animate={{ x: [0, -20, 0], y: [0, -14, 0] }}
              transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
            />
          </>
        )}
        {reduceMotion && (
          <>
            <div
              className="absolute -right-40 -top-40 size-[34rem] rounded-full opacity-25 blur-3xl"
              style={{ background: 'radial-gradient(circle, var(--primary), transparent 70%)' }}
            />
            <div
              className="absolute -bottom-48 -left-24 size-[30rem] rounded-full opacity-20 blur-3xl"
              style={{ background: 'radial-gradient(circle, var(--chart-3), transparent 70%)' }}
            />
          </>
        )}

        <div className="absolute inset-0 flex flex-col justify-center gap-8 p-16">
          <div>
            <p className="text-[2.25rem] font-semibold leading-[1.15] tracking-tight text-sidebar-foreground">
              Every business.
              <br />
              <span className="text-sidebar-foreground/50">One powerful platform.</span>
            </p>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-sidebar-foreground/60">
              Customers, inventory, orders, staff and finance — run any kind of business from a
              single dashboard built for it.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {BUSINESS_TYPE_OPTIONS.filter((o) => o.value !== 'other').map((option) => (
              <span
                key={option.value}
                className="edge-card flex items-center gap-1.5 rounded-full bg-sidebar-accent px-3 py-1.5 text-xs font-medium text-sidebar-foreground/80"
              >
                <option.icon className="size-3.5 text-sidebar-foreground/50" />
                {option.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
