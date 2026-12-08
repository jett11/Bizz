import { useState } from 'react'
import { toast } from 'sonner'
import { TriangleAlert } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { supabase } from '@/lib/supabase'
import { getErrorMessage } from '@/lib/get-error-message'

export function DeleteAccountDialog({ ownedBusinessCount }: { ownedBusinessCount: number }) {
  const [open, setOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete() {
    setError(null)
    setIsDeleting(true)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('delete-account', {
        method: 'POST',
      })
      if (invokeError) throw invokeError
      if (data?.error) throw new Error(data.error)

      toast.success('Account deleted')
      // Not calling supabase.auth.signOut() here — it always calls the server
      // logout endpoint regardless of scope, which 403s because the account
      // (and its session) is already gone server-side. Clear the local session
      // directly instead, then hard-reload so every provider re-initializes clean.
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('sb-') && key.endsWith('-auth-token')) localStorage.removeItem(key)
      }
      window.location.href = '/login'
    } catch (err) {
      setError(getErrorMessage(err))
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">Delete my account</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p>This permanently deletes your login.</p>
              {ownedBusinessCount > 0 && (
                <p className="flex items-start gap-2 text-destructive">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  You own {ownedBusinessCount} business{ownedBusinessCount > 1 ? 'es' : ''} —{' '}
                  {ownedBusinessCount > 1 ? 'these' : 'it'} will be deleted too, including all
                  customers, orders and records in {ownedBusinessCount > 1 ? 'them' : 'it'}. This
                  can't be undone.
                </p>
              )}
              <p>Businesses you've been invited to (not owned by you) are not affected.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="confirm-delete">Type DELETE to confirm</Label>
          <Input
            id="confirm-delete"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoComplete="off"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={confirmText !== 'DELETE' || isDeleting}
            onClick={(e) => {
              e.preventDefault()
              void handleDelete()
            }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting ? 'Deleting…' : 'Delete my account'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
