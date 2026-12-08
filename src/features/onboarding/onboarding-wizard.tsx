import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Workflow } from 'lucide-react'
import { cn } from 'cn'
import { BusinessTypeStep } from '@/features/onboarding/steps/business-type-step'
import { BusinessDetailsStep } from '@/features/onboarding/steps/business-details-step'
import { ModulesStep } from '@/features/onboarding/steps/modules-step'
import { ReviewStep } from '@/features/onboarding/steps/review-step'
import { DEFAULT_ONBOARDING_DATA, type OnboardingData } from '@/features/onboarding/types'

const STEPS = ['Business type', 'Business details', 'Modules', 'Review']

export function OnboardingWizard() {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [data, setData] = useState<OnboardingData>(DEFAULT_ONBOARDING_DATA)

  function patch(update: Partial<OnboardingData>) {
    setData((prev) => ({ ...prev, ...update }))
  }

  function goTo(next: number) {
    setDirection(next > step ? 1 : -1)
    setStep(next)
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-6 py-4">
          <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Workflow className="size-4" />
          </div>
          <span className="font-semibold tracking-tight">Bizloom</span>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-6 py-10">
        <ol className="mb-10 flex items-center">
          {STEPS.map((label, i) => {
            const completed = i < step
            const current = i === step
            return (
              <li key={label} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-2">
                  <motion.div
                    animate={{
                      backgroundColor: completed || current ? 'var(--primary)' : 'var(--muted)',
                      color: completed || current ? 'var(--primary-foreground)' : 'var(--muted-foreground)',
                    }}
                    transition={{ duration: 0.3 }}
                    className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                  >
                    {completed ? <Check className="size-4" /> : i + 1}
                  </motion.div>
                  <span
                    className={cn(
                      'whitespace-nowrap text-xs font-medium transition-colors',
                      current ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="relative mx-3 h-px flex-1 bg-border">
                    <motion.div
                      className="absolute inset-y-0 left-0 bg-primary"
                      initial={false}
                      animate={{ width: completed ? '100%' : '0%' }}
                      transition={{ duration: 0.35, ease: 'easeInOut' }}
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ol>

        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            initial={{ opacity: 0, x: direction * 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -16 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {step === 0 && (
              <BusinessTypeStep
                value={data.businessType}
                onSelect={(businessType) => patch({ businessType })}
                onNext={() => goTo(1)}
              />
            )}
            {step === 1 && (
              <BusinessDetailsStep
                data={data}
                onChange={patch}
                onNext={() => goTo(2)}
                onBack={() => goTo(0)}
              />
            )}
            {step === 2 && data.businessType && (
              <ModulesStep
                businessType={data.businessType}
                enabledModules={data.enabledModules}
                onChange={(enabledModules) => patch({ enabledModules })}
                onNext={() => goTo(3)}
                onBack={() => goTo(1)}
              />
            )}
            {step === 3 && (
              <ReviewStep
                data={data}
                onBack={() => goTo(2)}
                onCreated={() => navigate('/app', { replace: true })}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
