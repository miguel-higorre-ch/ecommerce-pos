import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { t } from '@/lib/i18n'
import {
  useCreateBrand,
  useCreateCategory,
  useCreateUnit,
  useDeleteBrand,
  useDeleteCategory,
  useDeleteUnit,
  useReferenceData,
  useRenameBrand,
  useRenameCategory,
  useUpdateUnit,
} from './queries'
import type { Brand, Category, Unit } from './types'

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null
  return <p className="text-[12px] font-medium text-danger-text">{message}</p>
}

function CategoriesSection({ categories }: { categories: Category[] }) {
  const create = useCreateCategory()
  const rename = useRenameCategory()
  const remove = useDeleteCategory()
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const error = create.error?.message ?? rename.error?.message ?? remove.error?.message ?? null

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('catalog.reference.categories')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const value = name.trim()
            if (!value) return
            create.mutate({ name: value }, { onSuccess: () => setName('') })
          }}
        >
          <div className="min-w-48 flex-1 space-y-1">
            <Label htmlFor="new-category">{t('catalog.reference.name')}</Label>
            <Input
              id="new-category"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={create.isPending}>
            {t('catalog.reference.add')}
          </Button>
        </form>

        <ErrorLine message={error} />

        {categories.length === 0 ? (
          <p className="text-[13px] text-ink-secondary">{t('catalog.reference.empty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {categories.map((category) => (
              <li key={category.id} className="flex items-center justify-between gap-2 py-2">
                {editingId === category.id ? (
                  <div className="flex flex-1 gap-2">
                    <Input
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                    />
                    <Button
                      size="sm"
                      disabled={rename.isPending}
                      onClick={() => {
                        const value = editingName.trim()
                        if (!value) return
                        rename.mutate(
                          { id: category.id, name: value },
                          { onSuccess: () => setEditingId(null) },
                        )
                      }}
                    >
                      {t('catalog.reference.save')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      {t('catalog.form.cancel')}
                    </Button>
                  </div>
                ) : (
                  <>
                    <span className="text-[13px] font-medium text-ink">{category.name}</span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(category.id)
                          setEditingName(category.name)
                        }}
                      >
                        {t('catalog.products.edit')}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={remove.isPending}
                        onClick={() => {
                          if (!window.confirm(t('catalog.reference.deleteConfirm'))) return
                          remove.mutate(category.id)
                        }}
                      >
                        {t('catalog.reference.delete')}
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function BrandsSection({ brands }: { brands: Brand[] }) {
  const create = useCreateBrand()
  const rename = useRenameBrand()
  const remove = useDeleteBrand()
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const error = create.error?.message ?? rename.error?.message ?? remove.error?.message ?? null

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('catalog.reference.brands')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const value = name.trim()
            if (!value) return
            create.mutate({ name: value }, { onSuccess: () => setName('') })
          }}
        >
          <div className="min-w-48 flex-1 space-y-1">
            <Label htmlFor="new-brand">{t('catalog.reference.name')}</Label>
            <Input id="new-brand" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <Button type="submit" disabled={create.isPending}>
            {t('catalog.reference.add')}
          </Button>
        </form>

        <ErrorLine message={error} />

        {brands.length === 0 ? (
          <p className="text-[13px] text-ink-secondary">{t('catalog.reference.empty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {brands.map((brand) => (
              <li key={brand.id} className="flex items-center justify-between gap-2 py-2">
                {editingId === brand.id ? (
                  <div className="flex flex-1 gap-2">
                    <Input
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                    />
                    <Button
                      size="sm"
                      disabled={rename.isPending}
                      onClick={() => {
                        const value = editingName.trim()
                        if (!value) return
                        rename.mutate(
                          { id: brand.id, name: value },
                          { onSuccess: () => setEditingId(null) },
                        )
                      }}
                    >
                      {t('catalog.reference.save')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      {t('catalog.form.cancel')}
                    </Button>
                  </div>
                ) : (
                  <>
                    <span className="text-[13px] font-medium text-ink">{brand.name}</span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(brand.id)
                          setEditingName(brand.name)
                        }}
                      >
                        {t('catalog.products.edit')}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={remove.isPending}
                        onClick={() => {
                          if (!window.confirm(t('catalog.reference.deleteConfirm'))) return
                          remove.mutate(brand.id)
                        }}
                      >
                        {t('catalog.reference.delete')}
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

interface UnitDraft {
  name: string
  abbreviation: string
  allows_fraction: boolean
}

const emptyUnitDraft: UnitDraft = { name: '', abbreviation: '', allows_fraction: false }

function UnitsSection({ units }: { units: Unit[] }) {
  const create = useCreateUnit()
  const update = useUpdateUnit()
  const remove = useDeleteUnit()
  const [draft, setDraft] = useState<UnitDraft>(emptyUnitDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingDraft, setEditingDraft] = useState<UnitDraft>(emptyUnitDraft)

  const error = create.error?.message ?? update.error?.message ?? remove.error?.message ?? null

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('catalog.reference.units')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const name = draft.name.trim()
            const abbreviation = draft.abbreviation.trim()
            if (!name || !abbreviation) return
            create.mutate(
              { name, abbreviation, allows_fraction: draft.allows_fraction },
              { onSuccess: () => setDraft(emptyUnitDraft) },
            )
          }}
        >
          <div className="min-w-40 flex-1 space-y-1">
            <Label htmlFor="new-unit-name">{t('catalog.reference.name')}</Label>
            <Input
              id="new-unit-name"
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
          </div>
          <div className="w-32 space-y-1">
            <Label htmlFor="new-unit-abbr">{t('catalog.reference.abbreviation')}</Label>
            <Input
              id="new-unit-abbr"
              value={draft.abbreviation}
              onChange={(event) => setDraft({ ...draft, abbreviation: event.target.value })}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 pb-2 text-[12px] font-medium text-ink-tertiary">
            <input
              type="checkbox"
              className="size-4 rounded border-line-control accent-brand"
              checked={draft.allows_fraction}
              onChange={(event) => setDraft({ ...draft, allows_fraction: event.target.checked })}
            />
            {t('catalog.reference.allowsFraction')}
          </label>
          <Button type="submit" disabled={create.isPending}>
            {t('catalog.reference.add')}
          </Button>
        </form>

        <ErrorLine message={error} />

        {units.length === 0 ? (
          <p className="text-[13px] text-ink-secondary">{t('catalog.reference.empty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {units.map((unit) => (
              <li key={unit.id} className="flex items-center justify-between gap-2 py-2">
                {editingId === unit.id ? (
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <Input
                      className="max-w-40"
                      value={editingDraft.name}
                      onChange={(event) =>
                        setEditingDraft({ ...editingDraft, name: event.target.value })
                      }
                    />
                    <Input
                      className="w-24"
                      value={editingDraft.abbreviation}
                      onChange={(event) =>
                        setEditingDraft({ ...editingDraft, abbreviation: event.target.value })
                      }
                    />
                    <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-ink-tertiary">
                      <input
                        type="checkbox"
                        className="size-4 rounded border-line-control accent-brand"
                        checked={editingDraft.allows_fraction}
                        onChange={(event) =>
                          setEditingDraft({
                            ...editingDraft,
                            allows_fraction: event.target.checked,
                          })
                        }
                      />
                      {t('catalog.reference.allowsFraction')}
                    </label>
                    <Button
                      size="sm"
                      disabled={update.isPending}
                      onClick={() => {
                        const name = editingDraft.name.trim()
                        const abbreviation = editingDraft.abbreviation.trim()
                        if (!name || !abbreviation) return
                        update.mutate(
                          {
                            id: unit.id,
                            input: {
                              name,
                              abbreviation,
                              allows_fraction: editingDraft.allows_fraction,
                            },
                          },
                          { onSuccess: () => setEditingId(null) },
                        )
                      }}
                    >
                      {t('catalog.reference.save')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      {t('catalog.form.cancel')}
                    </Button>
                  </div>
                ) : (
                  <>
                    <span className="text-[13px] font-medium text-ink">
                      {unit.name} ({unit.abbreviation}){unit.allows_fraction ? ' · fracciones' : ''}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(unit.id)
                          setEditingDraft({
                            name: unit.name,
                            abbreviation: unit.abbreviation,
                            allows_fraction: unit.allows_fraction,
                          })
                        }}
                      >
                        {t('catalog.products.edit')}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={remove.isPending}
                        onClick={() => {
                          if (!window.confirm(t('catalog.reference.deleteConfirm'))) return
                          remove.mutate(unit.id)
                        }}
                      >
                        {t('catalog.reference.delete')}
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export function ReferenceDataPage() {
  const reference = useReferenceData()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">CATÁLOGO / CONFIGURACIÓN</p>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink md:text-[34px]">
            {t('catalog.reference.title')}
          </h1>
          <p className="text-[13px] text-ink-secondary">{t('catalog.reference.subtitle')}</p>
        </div>
        <Link to="/products">
          <Button variant="outline">{t('catalog.detail.back')}</Button>
        </Link>
      </div>

      {reference.isLoading ? (
        <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
      ) : reference.error ? (
        <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
      ) : (
        <div className="space-y-6">
          <CategoriesSection categories={reference.data?.categories ?? []} />
          <BrandsSection brands={reference.data?.brands ?? []} />
          <UnitsSection units={reference.data?.units ?? []} />
        </div>
      )}
    </div>
  )
}
