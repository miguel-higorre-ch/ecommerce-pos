import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabaseClient'

export interface CheckoutSettings {
  paymentMethods: string[]
  pickupAddress: string
}

export const CHECKOUT_SETTINGS_QUERY_KEY = ['storefront-checkout-settings'] as const

export function useCheckoutSettings() {
  return useQuery({
    queryKey: CHECKOUT_SETTINGS_QUERY_KEY,
    queryFn: async (): Promise<CheckoutSettings> => {
      const { data, error } = await supabase
        .from('storefront_checkout_settings')
        .select('*')
        .maybeSingle()

      if (error) throw error

      return {
        paymentMethods: Array.isArray(data?.payment_methods_enabled)
          ? data.payment_methods_enabled.filter(
              (method: unknown): method is string => typeof method === 'string',
            )
          : [],
        pickupAddress: data?.pickup_address ?? '',
      }
    },
    staleTime: 1000 * 60 * 5,
  })
}
