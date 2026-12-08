import { motion } from 'motion/react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { BUSINESS_TYPE_OPTIONS } from '@/features/onboarding/business-type-options'
import type { BusinessType } from '@/types/database'

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
}
const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
}

export function BusinessTypeStep({
  value,
  onSelect,
  onNext,
}: {
  value: BusinessType | null
  onSelect: (type: BusinessType) => void
  onNext: () => void
}) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight">What kind of business do you run?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        This decides which modules and dashboard we set up for you.
      </p>
      <motion.div
        className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2"
        variants={container}
        initial="hidden"
        animate="show"
      >
        {BUSINESS_TYPE_OPTIONS.map((option) => {
          const Icon = option.icon
          const selected = value === option.value
          return (
            <motion.button
              key={option.value}
              variants={item}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => onSelect(option.value)}
              className={cn(
                'edge-card flex items-start gap-3 rounded-xl border p-4 text-left transition-colors',
                selected
                  ? 'border-primary bg-accent ring-1 ring-primary'
                  : 'border-border hover:bg-muted/50',
              )}
            >
              <div
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors',
                  selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                )}
              >
                <Icon className="size-5" />
              </div>
              <div>
                <p className="text-sm font-medium">{option.label}</p>
                <p className="text-xs text-muted-foreground">{option.description}</p>
              </div>
            </motion.button>
          )
        })}
      </motion.div>
      <div className="mt-8 flex justify-end">
        <Button disabled={!value} onClick={onNext}>
          Continue
        </Button>
      </div>
    </div>
  )
}
