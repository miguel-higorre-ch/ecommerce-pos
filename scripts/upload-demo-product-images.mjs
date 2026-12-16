import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const assetDir = path.join(root, 'assets', 'demo-products')
const bucket = 'storefront-assets'
const maxBytes = 2 * 1024 * 1024
const mimeTypes = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }
const allowedLicenses = new Set(['CC0-1.0', 'CC0', 'Public domain'])

function requiredEnv(name) {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Falta la variable de entorno ${name}`)
  return value
}

async function main() {
  const url = requiredEnv('VITE_SUPABASE_URL')
  const anonKey = requiredEnv('VITE_SUPABASE_ANON_KEY')
  const email = requiredEnv('SUPABASE_ADMIN_EMAIL')
  const password = requiredEnv('SUPABASE_ADMIN_PASSWORD')
  const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })

  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
  if (signInError) throw new Error(`No se pudo iniciar sesión con el usuario ADMIN local: ${signInError.message}`)

  const attributionPath = path.join(assetDir, 'ATTRIBUTIONS.json')
  const attribution = JSON.parse(await readFile(attributionPath, 'utf8'))
  const entries = attribution.assets
  if (!Array.isArray(entries) || entries.length === 0) throw new Error('ATTRIBUTIONS.json no contiene assets para cargar')
  if (attribution.failures?.length) throw new Error(`Hay imágenes sin resolver: ${attribution.failures.join('; ')}`)
  const seenSkus = new Set()

  let completed = 0
  for (const entry of entries) {
    if (!entry.sku || seenSkus.has(entry.sku)) throw new Error(`SKU vacío o duplicado en ATTRIBUTIONS.json: ${entry.sku ?? '(vacío)'}`)
    seenSkus.add(entry.sku)
    if (!allowedLicenses.has(entry.license) || !entry.licenseUrl || !entry.source || !entry.author) {
      throw new Error(`${entry.sku}: falta una licencia abierta o su registro de origen/autor`)
    }
    const fileName = path.basename(entry.file)
    if (entry.file !== `assets/demo-products/${fileName}`) throw new Error(`${entry.sku}: la ruta debe apuntar a assets/demo-products/`)
    if (!/^[A-Z]{3}-\d{3}\.(jpg|jpeg|png|webp)$/i.test(fileName)) throw new Error(`Nombre de archivo inesperado: ${fileName}`)
    const filePath = path.join(assetDir, fileName)
    const fileStat = await stat(filePath)
    if (fileStat.size > maxBytes) throw new Error(`${fileName} supera el límite de 2 MB`)
    const ext = path.extname(fileName).toLowerCase()
    const storagePath = `products/${fileName}`
    const bytes = await readFile(filePath)

    const { error: uploadError } = await supabase.storage.from(bucket).upload(storagePath, bytes, {
      contentType: mimeTypes[ext],
      cacheControl: '3600',
      upsert: true,
    })
    if (uploadError) throw new Error(`Error subiendo ${storagePath}: ${uploadError.message}`)

    const { data: publicUrl } = supabase.storage.from(bucket).getPublicUrl(storagePath)
    const { data: product, error: updateError } = await supabase
      .from('products')
      .update({ image_blob_url: publicUrl.publicUrl })
      .eq('sku', entry.sku)
      .select('id')
      .maybeSingle()
    if (updateError) throw new Error(`Error asociando ${entry.sku}: ${updateError.message}`)
    if (!product) throw new Error(`No existe el producto ${entry.sku} en la base de datos conectada`)
    completed += 1
    console.log(`${entry.sku}: uploaded and linked (${completed}/${entries.length})`)
  }

  await supabase.auth.signOut()
  console.log(`Listo: ${completed} imágenes procesadas en ${bucket}.`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
