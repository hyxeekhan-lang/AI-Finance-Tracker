import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Keep data fresh for 10 min. The biggest dashboard perf killer was the
      // React Query default of refetching on every window focus — switching tabs
      // and back used to re-fire all ~22 queries at once (4 of them hit Gemini).
      staleTime: 1000 * 60 * 10,
      // Don't refire on focus or reconnect; only refetch on explicit invalidation.
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: 1,
    },
  },
})
