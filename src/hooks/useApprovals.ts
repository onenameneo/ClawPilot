import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'

interface ApprovalPolicyResponse {
  mode?: string
  rules?: Array<{
    id: string
    pattern: string
    action: string
    description?: string
  }>
}

export function useApprovalPolicy() {
  return useQuery({
    queryKey: ['approval-policy'],
    queryFn: () => api<ApprovalPolicyResponse>('/runtime/approvals/policy'),
  })
}

export function useApprovalPolicyUpdate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (policy: Record<string, unknown>) =>
      api('/runtime/approvals/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(policy),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['approval-policy'] }),
  })
}
