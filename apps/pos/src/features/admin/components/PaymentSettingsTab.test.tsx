import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StorefrontPaymentSettingsInput } from '@storeops/validation'
import { PaymentSettingsTab } from './PaymentSettingsTab'

const mocks = vi.hoisted(() => ({
  settings: {
    paymentMethodsEnabled: ['manual_qr', 'manual_transfer', 'pay_at_store'],
    bankAccounts: [
      {
        name: 'Banco Nacional de Bolivia',
        accountType: 'checking',
        accountNumber: '1234567890',
        holderName: 'Ferretería El Tornillo S.R.L.',
        holderCi: '1234567 LP',
      },
    ],
    qrImagePath: '',
    pickupAddress: 'Av. Principal #123, Zona Central, La Paz, Bolivia',
    whatsappNumber: '+59171234567',
  },
  save: vi.fn(),
  upload: vi.fn(),
}))

vi.mock('../queries', () => ({
  useStorefrontPaymentSettings: () => ({
    data: mocks.settings,
    isLoading: false,
    error: null,
  }),
  useSaveStorefrontPaymentSettings: () => ({
    mutateAsync: mocks.save,
    isPending: false,
  }),
}))

vi.mock('../api', () => ({
  uploadPaymentQrImage: mocks.upload,
}))

const baseSettings = {
  paymentMethodsEnabled: ['manual_qr', 'manual_transfer', 'pay_at_store'],
  bankAccounts: [
    {
      name: 'Banco Nacional de Bolivia',
      accountType: 'checking',
      accountNumber: '1234567890',
      holderName: 'Ferretería El Tornillo S.R.L.',
      holderCi: '1234567 LP',
    },
  ],
  qrImagePath: '',
  pickupAddress: 'Av. Principal #123, Zona Central, La Paz, Bolivia',
  whatsappNumber: '+59171234567',
} satisfies StorefrontPaymentSettingsInput

describe('PaymentSettingsTab', () => {
  beforeEach(() => {
    mocks.settings = { ...baseSettings, bankAccounts: [...baseSettings.bankAccounts] }
    mocks.save.mockReset()
    mocks.save.mockResolvedValue(undefined)
    mocks.upload.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders the stored payment methods, bank accounts and contact settings', async () => {
    render(<PaymentSettingsTab />)

    expect(await screen.findByDisplayValue('Banco Nacional de Bolivia')).toBeInTheDocument()
    expect(screen.getByDisplayValue('1234567890')).toBeInTheDocument()
    expect(screen.getByDisplayValue('1234567 LP')).toBeInTheDocument()
    expect(
      screen.getByDisplayValue('Av. Principal #123, Zona Central, La Paz, Bolivia'),
    ).toBeInTheDocument()
    expect(screen.getByDisplayValue('+59171234567')).toBeInTheDocument()
    expect(screen.getByText('Aún no hay una imagen QR configurada.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /QR bancario/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Transferencia bancaria/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Pago en tienda o al retirar/ })).toBeChecked()
  })

  it('blocks saving when QR payment is enabled without an image', async () => {
    render(<PaymentSettingsTab />)

    fireEvent.click(screen.getByRole('button', { name: 'Guardar métodos de pago' }))

    expect(
      await screen.findByText('Sube una imagen QR para habilitar el pago con QR'),
    ).toBeInTheDocument()
    expect(mocks.save).not.toHaveBeenCalled()
  })

  it('uploads a QR image to the public bucket and saves the returned URL', async () => {
    const publicUrl =
      'http://127.0.0.1:54321/storage/v1/object/public/storefront-assets/payment-qr/qr-1.png'
    mocks.upload.mockResolvedValue(publicUrl)
    render(<PaymentSettingsTab />)

    const file = new File(['png-bytes'], 'qr.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Imagen del QR'), {
      target: { files: [file] },
    })

    const preview = await screen.findByAltText('Vista previa del código QR de cobro')
    expect(preview).toHaveAttribute('src', publicUrl)
    expect(mocks.upload).toHaveBeenCalledWith(file)

    fireEvent.click(screen.getByRole('button', { name: 'Guardar métodos de pago' }))

    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1))
    expect(mocks.save).toHaveBeenCalledWith({
      paymentMethodsEnabled: ['manual_qr', 'manual_transfer', 'pay_at_store'],
      bankAccounts: [
        {
          name: 'Banco Nacional de Bolivia',
          accountType: 'checking',
          accountNumber: '1234567890',
          holderName: 'Ferretería El Tornillo S.R.L.',
          holderCi: '1234567 LP',
        },
      ],
      qrImagePath: publicUrl,
      pickupAddress: 'Av. Principal #123, Zona Central, La Paz, Bolivia',
      whatsappNumber: '+59171234567',
    })
    expect(
      await screen.findByText('Métodos de pago guardados correctamente.'),
    ).toBeInTheDocument()
  })

  it('rejects unsupported or oversized QR files before uploading', async () => {
    render(<PaymentSettingsTab />)

    fireEvent.change(screen.getByLabelText('Imagen del QR'), {
      target: { files: [new File(['text'], 'qr.txt', { type: 'text/plain' })] },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Formato no válido. Usa PNG, JPG o WebP.',
    )

    const oversized = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'qr.png', {
      type: 'image/png',
    })
    fireEvent.change(screen.getByLabelText('Imagen del QR'), {
      target: { files: [oversized] },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La imagen supera el máximo de 2 MB.',
    )
    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it('requires a bank account for transfers and saves an added account', async () => {
    mocks.settings = {
      ...baseSettings,
      paymentMethodsEnabled: ['manual_transfer'],
      bankAccounts: [],
      qrImagePath: 'http://127.0.0.1:54321/storage/v1/object/public/storefront-assets/qr.png',
    }
    render(<PaymentSettingsTab />)

    fireEvent.click(screen.getByRole('button', { name: 'Guardar métodos de pago' }))
    expect(
      await screen.findByText(
        'Agrega al menos una cuenta bancaria para habilitar transferencias',
      ),
    ).toBeInTheDocument()
    expect(mocks.save).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Agregar cuenta bancaria' }))
    fireEvent.change(screen.getByLabelText(/^Banco/), {
      target: { value: 'Banco Unión' },
    })
    fireEvent.change(screen.getByLabelText(/^Número de cuenta/), {
      target: { value: '0987654321' },
    })
    fireEvent.change(screen.getByLabelText(/^Titular/), {
      target: { value: 'Ferretería El Tornillo S.R.L.' },
    })
    fireEvent.change(screen.getByLabelText(/^CI \/ NIT del titular/), {
      target: { value: '1234567 LP' },
    })
    fireEvent.change(screen.getByLabelText(/^Tipo de cuenta/), {
      target: { value: 'savings' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Guardar métodos de pago' }))

    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1))
    expect(mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentMethodsEnabled: ['manual_transfer'],
        bankAccounts: [
          {
            name: 'Banco Unión',
            accountType: 'savings',
            accountNumber: '0987654321',
            holderName: 'Ferretería El Tornillo S.R.L.',
            holderCi: '1234567 LP',
          },
        ],
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Quitar cuenta' }))
    expect(screen.getByText('No hay cuentas bancarias configuradas.')).toBeInTheDocument()
  })
})
