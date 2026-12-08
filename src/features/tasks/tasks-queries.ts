import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Profile, Task, TaskPriority, TaskStatus } from '@/types/database'

export interface TaskInput {
  title: string
  description: string
  assignee_id: string | null
  due_date: string
  priority: TaskPriority
}

function toRow(input: TaskInput) {
  return {
    title: input.title,
    description: input.description || null,
    assignee_id: input.assignee_id,
    due_date: input.due_date || null,
    priority: input.priority,
  }
}

export interface TaskRow extends Task {
  assignee: Profile | null
}

export function useTasks(businessId: string | undefined) {
  return useQuery({
    queryKey: ['tasks', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<TaskRow[]> => {
      const { data: tasks, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('business_id', businessId!)
        .order('due_date', { ascending: true, nullsFirst: false })
      if (error) throw error

      const assigneeIds = (tasks ?? []).map((t) => t.assignee_id).filter((id): id is string => !!id)
      let profiles: Profile[] = []
      if (assigneeIds.length > 0) {
        const { data, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', assigneeIds)
        if (profilesError) throw profilesError
        profiles = data ?? []
      }
      const profileById = new Map(profiles.map((p) => [p.id, p]))

      return (tasks ?? []).map((t) => ({
        ...t,
        assignee: t.assignee_id ? (profileById.get(t.assignee_id) ?? null) : null,
      })) as TaskRow[]
    },
  })
}

export function useCreateTask(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: TaskInput) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const { error } = await supabase
        .from('tasks')
        .insert({ business_id: businessId, created_by: user?.id ?? null, ...toRow(input) })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['tasks', businessId] }),
  })
}

export function useUpdateTask(businessId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: TaskInput) => {
      const { error } = await supabase.from('tasks').update(toRow(input)).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['tasks', businessId] }),
  })
}

export function useSetTaskStatus(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TaskStatus }) => {
      const { error } = await supabase.from('tasks').update({ status }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-alerts', businessId] })
    },
  })
}

export function useDeleteTask(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['tasks', businessId] }),
  })
}

export function useOverdueTaskCount(businessId: string | undefined) {
  return useQuery({
    queryKey: ['tasks-overdue-count', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<number> => {
      const today = new Date().toISOString().slice(0, 10)
      const { count, error } = await supabase
        .from('tasks')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', businessId!)
        .lt('due_date', today)
        .not('status', 'in', '(done,cancelled)')
      if (error) throw error
      return count ?? 0
    },
  })
}
