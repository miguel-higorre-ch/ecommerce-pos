import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import OrderPage from '../OrderPage'

const { rpc, createSignedUploadUrl, uploadToSignedUrl } = vi.hoisted(() => ({
  rpc: vi.fn(), createSignedUploadUrl: vi.fn(), uploadToSignedUrl: vi.fn(),
}))
vi.mock('../../lib/supabaseClient', () => ({ supabase: { rpc, storage: { from: () => ({ createSignedUploadUrl, uploadToSignedUrl }) } } }))

const token = '11111111-1111-4111-8111-111111111111'
const sample = (payment_status = 'pending', fulfillment_status = 'new') => ({
  order_number: 42, payment_status, fulfillment_status, delivery_method: 'pickup', delivery_address: null,
  subtotal: 100, discount_total: 0, tax_total: 0, total: 100,
  expires_at: payment_status === 'pending' || payment_status === 'rejected' ? new Date(Date.now() + 3_600_000).toISOString() : null,
  is_expired: payment_status === 'expired', can_submit_proof: payment_status === 'pending' || payment_status === 'rejected',
  items: [{ sku: 'A-1', name: 'Martillo', quantity: 1, unit_price: 100, line_total: 100 }],
  payment: { status: payment_status, provider: 'manual_qr', reject_reason: payment_status === 'rejected' ? 'QR ilegible' : null },
  payment_instructions: { methods: ['manual_qr'], bank_accounts: [], qr_image_path: 'https://example.test/qr.png', pickup_address: 'Av. Central', whatsapp_number: '' },
})

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[`/pedido/${token}`]}><Routes><Route path="/pedido/:token" element={<OrderPage />} /></Routes></MemoryRouter></QueryClientProvider>)
}

describe('OrderPage', () => {
  beforeEach(() => { vi.clearAllMocks(); rpc.mockResolvedValue({ data: sample(), error: null }) })

  it.each([
    ['pending', 'new', 'Pago pendiente', 'Recibido'], ['proof_submitted', 'preparing', 'Comprobante enviado', 'En preparación'],
    ['paid', 'ready_for_pickup', 'Pagado', 'Listo para retirar'], ['rejected', 'shipped', 'Pago rechazado', 'En camino'],
    ['expired', 'completed', 'Pedido vencido', 'Entregado'], ['cancelled', 'cancelled', 'Pedido cancelado', 'Pedido cancelado'],
  ])('muestra estados %s / %s', async (payment, fulfillment, paymentLabel, fulfillmentLabel) => {
    rpc.mockResolvedValue({ data: sample(payment, fulfillment), error: null })
    renderPage()
    expect((await screen.findAllByText(paymentLabel)).length).toBeGreaterThan(0)
    expect(screen.getAllByText(fulfillmentLabel).length).toBeGreaterThan(0)
    expect(screen.getByText('Martillo')).toBeInTheDocument()
  })

  it('oculta el detalle si el token no tiene pedido asociado', async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    renderPage()
    expect(await screen.findByText('Pedido no disponible')).toBeInTheDocument()
    expect(screen.queryByText('Martillo')).not.toBeInTheDocument()
  })

  it('no consulta RPC con token inválido', async () => {
    const client = new QueryClient()
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/pedido/no-es-uuid']}><Routes><Route path="/pedido/:token" element={<OrderPage />} /></Routes></MemoryRouter></QueryClientProvider>)
    expect(await screen.findByText('Pedido no disponible')).toBeInTheDocument()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('bloquea tipo de archivo inválido antes de pedir ruta o subir', async () => {
    renderPage()
    const input = await screen.findByLabelText('Archivo del comprobante')
    fireEvent.change(input, { target: { files: [new File(['bad'], 'script.exe', { type: 'application/x-msdownload' })] } })
    expect(screen.getByRole('alert')).toHaveTextContent('JPG, PNG o WebP')
    expect(screen.getByRole('button', { name: 'Confirmar y enviar comprobante' })).toBeDisabled()
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('bloquea archivos mayores a 5 MB en el cliente', async () => {
    renderPage()
    const input = await screen.findByLabelText('Archivo del comprobante')
    fireEvent.change(input, { target: { files: [new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })] } })
    expect(screen.getByRole('alert')).toHaveTextContent('hasta 10 MB')
    expect(screen.getByRole('button', { name: 'Confirmar y enviar comprobante' })).toBeDisabled()
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('sube el comprobante solo a la ruta emitida para el mismo token', async () => {
    rpc.mockImplementation(async (name: string) => name === 'get_order'
      ? { data: sample(), error: null }
      : name === 'create_proof_upload' ? { data: { bucket: 'payment-proofs', path: 'orders/order-a/random' }, error: null }
        : { data: { payment_status: 'proof_submitted' }, error: null })
    createSignedUploadUrl.mockResolvedValue({ data: { token: 'signed' }, error: null })
    uploadToSignedUrl.mockResolvedValue({ error: null })
    renderPage()
    fireEvent.change(await screen.findByLabelText('Archivo del comprobante'), { target: { files: [new File(['img'], 'proof.png', { type: 'image/png' })] } })
    expect(screen.getByAltText('Vista previa del comprobante')).toBeInTheDocument()
    expect(screen.getByText('Archivo seleccionado:').parentElement).toHaveTextContent('proof.png')
    const submitButton = screen.getByRole('button', { name: 'Confirmar y enviar comprobante' })
    expect(submitButton).toBeEnabled()
    fireEvent.click(submitButton)
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('submit_payment_proof', { p_public_token: token, p_path: 'orders/order-a/random' }))
  })
})
