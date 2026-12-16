import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useSeoMetadata } from '../hooks/useSeoMetadata'

type JsonRecord = Record<string, unknown>
type OrderItem = { name: string; sku: string; quantity: number; unit_price: number; line_total: number }
type Order = {
  order_number: number; payment_status: string; fulfillment_status: string; delivery_method: string
  delivery_address: string | null; subtotal: number; discount_total: number; tax_total: number; total: number
  expires_at: string | null; is_expired: boolean; can_submit_proof: boolean; items: OrderItem[]
  payment: { status: string; provider: string; reject_reason: string | null } | null
  payment_instructions: { methods: unknown[]; bank_accounts: JsonRecord[]; qr_image_path: string; pickup_address: string; whatsapp_number: string }
}

function record(value: unknown): JsonRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as JsonRecord : null
}

function parseOrder(value: unknown): Order | null {
  const v = record(value)
  if (!v || typeof v.order_number !== 'number' || !Array.isArray(v.items)) return null
  const instructions = record(v.payment_instructions) ?? {}
  const payment = record(v.payment)
  const items = v.items.map((raw) => {
    const item = record(raw)
    return item && typeof item.name === 'string' && typeof item.sku === 'string'
      ? { name: item.name, sku: item.sku, quantity: Number(item.quantity), unit_price: Number(item.unit_price), line_total: Number(item.line_total) }
      : null
  }).filter((item): item is OrderItem => item !== null)
  const accounts = Array.isArray(instructions.bank_accounts) ? instructions.bank_accounts.map(record).filter((a): a is JsonRecord => a !== null) : []
  return {
    order_number: v.order_number, payment_status: String(v.payment_status ?? ''), fulfillment_status: String(v.fulfillment_status ?? ''),
    delivery_method: String(v.delivery_method ?? ''), delivery_address: typeof v.delivery_address === 'string' ? v.delivery_address : null,
    subtotal: Number(v.subtotal ?? 0), discount_total: Number(v.discount_total ?? 0), tax_total: Number(v.tax_total ?? 0), total: Number(v.total ?? 0),
    expires_at: typeof v.expires_at === 'string' ? v.expires_at : null, is_expired: v.is_expired === true, can_submit_proof: v.can_submit_proof === true,
    items, payment: payment ? { status: String(payment.status ?? ''), provider: String(payment.provider ?? ''), reject_reason: typeof payment.reject_reason === 'string' ? payment.reject_reason : null } : null,
    payment_instructions: {
      methods: Array.isArray(instructions.methods) ? instructions.methods : [], bank_accounts: accounts,
      qr_image_path: typeof instructions.qr_image_path === 'string' ? instructions.qr_image_path : '',
      pickup_address: typeof instructions.pickup_address === 'string' ? instructions.pickup_address : '',
      whatsapp_number: typeof instructions.whatsapp_number === 'string' ? instructions.whatsapp_number : '',
    },
  }
}

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const money = (amount: number) => new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' }).format(amount)
const labels: Record<string, string> = {
  pending: 'Pago pendiente', proof_submitted: 'Comprobante enviado', paid: 'Pagado', rejected: 'Pago rechazado', expired: 'Pedido vencido', cancelled: 'Pedido cancelado',
  new: 'Recibido', preparing: 'En preparación', ready_for_pickup: 'Listo para retirar', shipped: 'En camino', completed: 'Entregado',
}

export default function OrderPage() {
  useSeoMetadata('Estado de pedido | Ferro Norte', 'Consulta el estado y las instrucciones de pago de tu pedido en Ferro Norte.')
  const { token = '' } = useParams<{ token: string }>()
  const validToken = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [fileError, setFileError] = useState('')
  const [remaining, setRemaining] = useState('')
  const orderQuery = useQuery({
    queryKey: ['storefront-order', token], enabled: validToken, refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_order', { p_public_token: token })
      if (error) throw error
      return parseOrder(data)
    },
  })
  const uploadMutation = useMutation({
    mutationFn: async (selected: File) => {
      const { data: issued, error: issueError } = await supabase.rpc('create_proof_upload', { p_public_token: token })
      if (issueError) throw issueError
      const route = record(issued)
      if (!route || typeof route.bucket !== 'string' || typeof route.path !== 'string') throw new Error('No se pudo habilitar la subida. Actualiza el pedido e inténtalo de nuevo.')
      const { data: signed, error: signError } = await supabase.storage.from(route.bucket).createSignedUploadUrl(route.path)
      if (signError) throw signError
      const { error: storageError } = await supabase.storage.from(route.bucket).uploadToSignedUrl(route.path, signed.token, selected, { contentType: selected.type, upsert: false })
      if (storageError) throw storageError
      const { error: submitError } = await supabase.rpc('submit_payment_proof', { p_public_token: token, p_path: route.path })
      if (submitError) throw submitError
    },
    onSuccess: async () => { setFile(null); setPreview(null); setFileError(''); await orderQuery.refetch() },
  })
  const order = orderQuery.data

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.currentTarget.files?.[0] ?? null
    setFileError(''); setPreview(null); setFile(selected)
    if (!selected) return
    if (!ACCEPTED_TYPES.includes(selected.type) || selected.size > MAX_FILE_SIZE) {
      setFileError('Elige una imagen JPG, PNG o WebP, o un PDF de hasta 10 MB.')
      setFile(null); event.currentTarget.value = ''; return
    }
    if (selected.type.startsWith('image/')) setPreview(URL.createObjectURL(selected))
  }
  const submit = (event: FormEvent) => { event.preventDefault(); if (file && order?.can_submit_proof) uploadMutation.mutate(file) }

  // Update the displayed expiry countdown once per second.
  useEffect(() => {
    if (!order?.expires_at || order.is_expired) return
    const update = () => {
      const ms = Math.max(0, new Date(order.expires_at!).getTime() - Date.now())
      setRemaining(ms === 0 ? 'Vencido' : `${Math.floor(ms / 3_600_000)} h ${Math.floor((ms % 3_600_000) / 60_000)} min`)
    }
    update()
    const timer = window.setInterval(update, 1000)
    return () => window.clearInterval(timer)
  }, [order?.expires_at, order?.is_expired])

  if (!validToken || (!orderQuery.isLoading && !orderQuery.isError && !order)) return <Message title="Pedido no disponible" text="El enlace no es válido o el pedido no está disponible." />
  if (orderQuery.isLoading) return <Message title="Consultando pedido" text="Cargando el estado de tu pedido…" />
  if (orderQuery.isError) return <Message title="No pudimos consultar el pedido" text="Revisa tu conexión e inténtalo nuevamente." />
  if (!order) return null
  const expired = order.is_expired || order.payment_status === 'expired' || (remaining === 'Vencido')
  const cancelled = order.payment_status === 'cancelled' || order.fulfillment_status === 'cancelled'
  const method = order.payment?.provider

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12" aria-labelledby="order-title">
      <h1 id="order-title" className="text-2xl font-bold text-gray-900 sm:text-3xl">Seguimiento del pedido #{order.order_number}</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <StatusCard title="Pago" value={labels[order.payment_status] ?? order.payment_status} />
        <StatusCard title="Preparación y entrega" value={labels[order.fulfillment_status] ?? order.fulfillment_status} />
      </div>
      {order.expires_at && !expired && !cancelled && order.payment_status !== 'paid' && <p className="mt-4 rounded-lg bg-amber-50 p-4 text-amber-950">Tiempo restante para pagar: <strong>{remaining || 'Calculando…'}</strong></p>}
      {expired && <p role="status" className="mt-4 rounded-lg bg-gray-100 p-4">Este pedido venció y ya no acepta pagos ni comprobantes.</p>}
      {cancelled && <p role="status" className="mt-4 rounded-lg bg-gray-100 p-4">Este pedido fue cancelado.</p>}
      {order.payment_status === 'rejected' && order.payment?.reject_reason && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-4 text-red-900">Comprobante rechazado: {order.payment.reject_reason}. Puedes enviar otro comprobante.</p>}
      <div className="mt-8 rounded-xl border border-gray-200 p-4 sm:p-6">
        <h2 className="text-xl font-semibold">Resumen</h2>
        <ul className="mt-4 divide-y divide-gray-100">{order.items.map((item) => <li key={`${item.sku}-${item.name}`} className="flex flex-wrap justify-between gap-2 py-3"><span>{item.name} <span className="text-gray-600">× {item.quantity}</span></span><span>{money(item.line_total)}</span></li>)}</ul>
        <dl className="mt-4 space-y-2 border-t pt-4"><div className="flex justify-between"><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div>{order.discount_total > 0 && <div className="flex justify-between"><dt>Descuento</dt><dd>-{money(order.discount_total)}</dd></div>}<div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{money(order.total)}</dd></div></dl>
      </div>
      <div className="mt-6 rounded-xl border border-gray-200 p-4 sm:p-6">
        <h2 className="text-xl font-semibold">Instrucciones de pago</h2>
        {method === 'manual_qr' && order.payment_instructions.qr_image_path && <img className="mt-4 max-h-64 max-w-full object-contain" src={order.payment_instructions.qr_image_path} alt="Código QR para pagar" />}
        {method === 'manual_transfer' && <div className="mt-4 space-y-3">{order.payment_instructions.bank_accounts.map((account, index) => <dl key={index} className="rounded-lg bg-gray-50 p-4">{Object.entries(account).filter(([, value]) => typeof value === 'string').map(([key, value]) => <div key={key} className="flex flex-wrap gap-2"><dt className="font-medium">{key.replaceAll('_', ' ')}:</dt><dd>{String(value)}</dd></div>)}</dl>)}</div>}
        {order.delivery_method === 'pickup' && <p className="mt-3">Retiro en: <strong>{order.payment_instructions.pickup_address || 'La dirección se confirmará con la tienda.'}</strong></p>}
        {order.delivery_method === 'delivery' && order.delivery_address && <p className="mt-3">Entrega en: <strong>{order.delivery_address}</strong></p>}
        {method === 'pay_at_store' && <p className="mt-3">Paga en la tienda al retirar tu pedido.</p>}
      </div>
      {order.can_submit_proof && !expired && !cancelled && method !== 'pay_at_store' && <form onSubmit={submit} className="mt-6 rounded-xl border border-gray-200 p-4 sm:p-6">
        <h2 className="text-xl font-semibold">Enviar comprobante</h2><p className="mt-1 text-sm text-gray-600">JPG, PNG, WebP o PDF; máximo 10 MB.</p>
        <label className="mt-4 block font-medium" htmlFor="proof">Archivo del comprobante</label><input id="proof" className="mt-2 block w-full rounded-lg border p-3" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={chooseFile} aria-describedby="proof-error" />
        {fileError && <p id="proof-error" role="alert" className="mt-2 text-sm text-red-700">{fileError}</p>}
        {file && <p className="mt-3 text-sm text-gray-700">Archivo seleccionado: <strong>{file.name}</strong></p>}
        {uploadMutation.isError && <p role="alert" className="mt-3 text-red-700">No se pudo enviar el comprobante. {uploadMutation.error.message}</p>}
        {uploadMutation.isSuccess && <p role="status" className="mt-3 text-green-800">Comprobante enviado para revisión.</p>}
        <div className="sticky bottom-2 z-10 mt-4 rounded-lg bg-white/95 py-2 shadow-sm sm:static sm:bg-transparent sm:py-0 sm:shadow-none">
          <button disabled={!file || uploadMutation.isPending} className="min-h-12 w-full rounded-md bg-brand px-5 py-3 font-semibold text-brand-ink transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-ink-subtle sm:w-auto" type="submit">
            {uploadMutation.isPending ? 'Subiendo y enviando…' : 'Confirmar y enviar comprobante'}
          </button>
          {!file && !fileError && <p className="mt-2 text-sm text-gray-600">Selecciona un archivo válido para habilitar el envío.</p>}
        </div>
        {preview && <img className="mt-4 max-h-64 max-w-full rounded-lg object-contain" src={preview} alt="Vista previa del comprobante" />}
      </form>}
    </section>
  )
}

function StatusCard({ title, value }: { title: string; value: string }) {
  return <div className="rounded-xl bg-gray-50 p-4"><p className="text-sm text-gray-600">{title}</p><p className="mt-1 font-semibold" role="status">{value}</p></div>
}

function Message({ title, text }: { title: string; text: string }) {
  return <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6" role="status"><h1 className="text-2xl font-bold">{title}</h1><p className="mt-2 text-gray-700">{text}</p></section>
}
