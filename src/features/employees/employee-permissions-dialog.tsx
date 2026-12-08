import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useBusiness } from '@/providers/business-provider'
import { useUpdateEmployeePermissions } from '@/features/employees/employees-queries'
import type { EmployeeRow } from '@/features/employees/employees-queries'

export function EmployeePermissionsDialog({
  open,
  onOpenChange,
  employee,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  employee: EmployeeRow | null
}) {
  const { currentBusiness } = useBusiness()
  const updatePermissions = useUpdateEmployeePermissions(currentBusiness?.id ?? '')
  const [hidden, setHidden] = useState<Set<string>>(new Set())

  const { data: modules } = useQuery({
    queryKey: ['module-catalog-full', currentBusiness?.business_type],
    enabled: !!currentBusiness,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('industry_modules')
        .select('*')
        .eq('business_type', currentBusiness!.business_type)
        .neq('key', 'dashboard')
        .order('sort_order')
      if (error) throw error
      return data ?? []
    },
  })

  useEffect(() => {
    if (!open || !employee) return
    const existing = (employee.permissions as { modules?: Record<string, boolean> } | null)?.modules ?? {}
    setHidden(new Set(Object.entries(existing).filter(([, visible]) => visible === false).map(([k]) => k)))
  }, [open, employee])

  function toggle(key: string) {
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function save() {
    if (!employee) return
    const modulesPayload: Record<string, boolean> = {}
    for (const m of modules ?? []) {
      modulesPayload[m.key] = !hidden.has(m.key)
    }
    await updatePermissions.mutateAsync({ id: employee.id, modules: modulesPayload })
    toast.success('Permissions saved')
    onOpenChange(false)
  }

  if (!employee) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Module access</DialogTitle>
          <DialogDescription>
            Choose which modules {employee.profile?.full_name ?? employee.invited_email} can see in the sidebar.
            This controls visibility only — their role ({employee.role}) still governs what they can actually do.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {(modules ?? []).map((m) => (
            <label key={m.key} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-muted/60">
              <Checkbox checked={!hidden.has(m.key)} onCheckedChange={() => toggle(m.key)} />
              <Label className="cursor-pointer font-normal">{m.label}</Label>
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button onClick={() => void save()} disabled={updatePermissions.isPending}>
            {updatePermissions.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
