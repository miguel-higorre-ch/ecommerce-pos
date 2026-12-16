import ProductList from '../components/ProductList'
import { useSeoMetadata } from '../hooks/useSeoMetadata'

export default function HomePage() {
  useSeoMetadata('Ferro Norte | Ferretería', 'Herramientas y materiales para construir bien hecho. Compra en línea y coordina retiro o envío en Bolivia.')
  return (
    <div className="bg-canvas">
      <section className="relative isolate overflow-hidden bg-neutral-950 text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_75%_45%,rgba(255,103,32,.30),transparent_38%),linear-gradient(105deg,#101419_0%,#20262c_58%,#343a3f_100%)]" />
        <div className="mx-auto grid min-h-[300px] max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.1fr_.9fr] lg:px-8 lg:py-16">
          <div className="max-w-2xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[.14em] text-white/85">
              <span className="size-2 rounded-full bg-brand" /> Ferro Norte · Bolivia
            </p>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Todo para construir <span className="text-brand">bien hecho.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-white/75 sm:text-lg">
              Herramientas, materiales y soluciones para cada etapa de tu proyecto.
              Compra en línea y coordina el retiro o envío con nuestro equipo.
            </p>
            <a href="#catalogo" className="mt-7 inline-flex h-12 items-center justify-center rounded-md bg-brand px-6 text-sm font-bold text-brand-ink transition hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950">
              Explorar catálogo <span className="ml-2" aria-hidden="true">→</span>
            </a>
          </div>
          <div className="hidden justify-end md:flex" aria-hidden="true">
            <div className="relative flex aspect-square w-full max-w-[300px] items-center justify-center rounded-full border border-white/10 bg-white/[.04]">
              <div className="absolute inset-5 rounded-full border border-brand/30" />
              <div className="absolute inset-12 rounded-full border border-white/10" />
              <svg className="relative size-36 text-brand" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.3">
                <path strokeLinecap="round" strokeLinejoin="round" d="M29 6a12 12 0 00-14 15L6 30a5 5 0 007 7l9-9A12 12 0 0037 14l-8 8-7-7 7-9zM31 32l8 8" />
              </svg>
              <span className="absolute bottom-7 right-0 rounded-md border border-white/10 bg-neutral-900 px-4 py-2 text-sm font-semibold text-white">Calidad para tu obra</span>
            </div>
          </div>
        </div>
      </section>
      <ProductList />
    </div>
  )
}
