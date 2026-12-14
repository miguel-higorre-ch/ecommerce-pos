import type { ReactNode } from 'react'
import { act, cleanup, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useOnlineOrdersRealtime } from './queries'

interface ChannelEntry {
  channel: {
    on: ReturnType<typeof vi.fn>
    subscribe: ReturnType<typeof vi.fn>
  }
  statusCallback?: (status: string) => void
  changeCallback?: () => void
}

const mockSupabase = vi.hoisted(() => ({
  channel: vi.fn(),
  removeChannel: vi.fn(),
  channels: [] as ChannelEntry[],
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    channel: mockSupabase.channel,
    removeChannel: mockSupabase.removeChannel,
  },
}))

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

describe('useOnlineOrdersRealtime', () => {
  beforeEach(() => {
    mockSupabase.channels.length = 0
    mockSupabase.channel.mockReset()
    mockSupabase.removeChannel.mockReset()
    mockSupabase.channel.mockImplementation(() => {
      const channel = {
        on: vi.fn(),
        subscribe: vi.fn(),
      }
      const entry: ChannelEntry = { channel }
      channel.on.mockImplementation((_event: string, _config: unknown, callback: () => void) => {
        entry.changeCallback = callback
        return channel
      })
      channel.subscribe.mockImplementation((callback: (status: string) => void) => {
        entry.statusCallback = callback
        return channel
      })
      mockSupabase.channels.push(entry)
      return channel
    })
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('invalidates the orders query when a change arrives', () => {
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined)
    const customWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )

    renderHook(() => useOnlineOrdersRealtime(), { wrapper: customWrapper })

    act(() => {
      mockSupabase.channels[0]?.changeCallback?.()
    })

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['orders'] })
  })

  it('reconnects after an error and removes the channel on unmount', () => {
    vi.useFakeTimers()
    const { unmount } = renderHook(() => useOnlineOrdersRealtime(), { wrapper })

    const firstChannel = mockSupabase.channels[0]?.channel
    act(() => {
      mockSupabase.channels[0]?.statusCallback?.('CHANNEL_ERROR')
      vi.advanceTimersByTime(1500)
    })

    expect(mockSupabase.channel).toHaveBeenCalledTimes(2)
    expect(mockSupabase.removeChannel).toHaveBeenCalledWith(firstChannel)

    const secondChannel = mockSupabase.channels[1]?.channel
    unmount()
    expect(mockSupabase.removeChannel).toHaveBeenCalledWith(secondChannel)
  })
})
