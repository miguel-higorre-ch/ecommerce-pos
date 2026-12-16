import { Link } from 'react-router-dom'
import { useCheckoutSettings } from '../../features/checkout/useCheckoutSettings'

export default function Footer() {
  const checkoutSettings = useCheckoutSettings()
  const env = import.meta.env as ImportMetaEnv & {
    VITE_STORE_ADDRESS?: string
    VITE_STORE_HOURS?: string
    VITE_STORE_WHATSAPP?: string
  }
  const whatsapp = env.VITE_STORE_WHATSAPP?.replace(/\D/g, '')
  const address = env.VITE_STORE_ADDRESS
  const hours = env.VITE_STORE_HOURS
  const paymentLabels: Record<string, string> = {
    manual_qr: 'QR',
    manual_transfer: 'Transferencia',
    pay_at_store: 'Pago en tienda',
  }
  const paymentMethods = (checkoutSettings.data?.paymentMethods ?? [])
    .map((method) => paymentLabels[method])
    .filter((method): method is string => Boolean(method))

  return (
    <footer id="contacto" className="bg-neutral-950 text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Link to="/" className="inline-flex items-center gap-2" aria-label="Ferro Norte, inicio">
            <span className="flex size-10 items-center justify-center rounded-md bg-brand text-xl font-black text-brand-ink">F</span>
            <span className="text-lg font-extrabold tracking-tight">FERRO NORTE</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-white/65">
            Herramientas y materiales para acompañar tus proyectos. Elige tus productos y coordina la entrega con nuestro equipo.
          </p>
          {paymentMethods.length > 0 && <div className="mt-5 flex flex-wrap gap-2" aria-label="Métodos de pago disponibles">
            {paymentMethods.map((method) => <span key={method} className="rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80">{method}</span>)}
          </div>}
        </div>

        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">Enlaces</h2>
          <ul className="mt-4 space-y-3 text-sm text-white/65">
            <li><Link to="/" className="transition hover:text-brand">Inicio</Link></li>
            <li><Link to="/#catalogo" className="transition hover:text-brand">Catálogo</Link></li>
            <li><Link to="/carrito" className="transition hover:text-brand">Mi carrito</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">Visítanos o escríbenos</h2>
          <ul className="mt-4 space-y-3 text-sm text-white/65">
            {address && <li>{address}</li>}
            {hours && <li>Atención: {hours}</li>}
            {address && <li><a href={`https://maps.google.com/?q=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">Ver ubicación en el mapa</a></li>}
            {whatsapp && <li><a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">Contactar por WhatsApp</a></li>}
            {!address && !hours && !whatsapp && <li>Los datos de atención estarán disponibles próximamente.</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Ferro Norte. Todos los derechos reservados.</p>
          <p>Precios en bolivianos · Bs</p>
        </div>
      </div>
    </footer>
  )
}
