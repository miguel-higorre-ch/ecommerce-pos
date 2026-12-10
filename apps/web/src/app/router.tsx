import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequireCapability } from '@/features/auth/RequireCapability'
import { CashPage } from '@/features/cash/CashPage'
import { CashSessionDetailPage } from '@/features/cash/CashSessionDetailPage'
import { ProductDetailPage } from '@/features/catalog/ProductDetailPage'
import { ProductFormPage } from '@/features/catalog/ProductFormPage'
import { ProductsPage } from '@/features/catalog/ProductsPage'
import { ReferenceDataPage } from '@/features/catalog/ReferenceDataPage'
import { InventoryMovementsPage } from '@/features/inventory/InventoryMovementsPage'
import { InventoryPage } from '@/features/inventory/InventoryPage'
import { StockCountSheetPage } from '@/features/inventory/StockCountSheetPage'
import { StockCountsPage } from '@/features/inventory/StockCountsPage'
import { SuppliersPage } from '@/features/purchasing/SuppliersPage'
import { PosPage } from '@/features/sales/PosPage'
import { ReceiptPage } from '@/features/sales/ReceiptPage'
import { SalesPage } from '@/features/sales/SalesPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ForbiddenPage } from '@/pages/ForbiddenPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { PlaceholderPage } from '@/pages/PlaceholderPage'

const routes = [
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          {
            path: 'inventory',
            element: (
              <RequireCapability capability="inventory.view">
                <InventoryPage />
              </RequireCapability>
            ),
          },
          {
            path: 'inventory/counts',
            element: (
              <RequireCapability capability="inventory.count">
                <StockCountsPage />
              </RequireCapability>
            ),
          },
          {
            path: 'inventory/counts/:countId',
            element: (
              <RequireCapability capability="inventory.count">
                <StockCountSheetPage />
              </RequireCapability>
            ),
          },
          {
            path: 'inventory/:productId',
            element: (
              <RequireCapability capability="inventory.view">
                <InventoryMovementsPage />
              </RequireCapability>
            ),
          },
          {
            path: 'products',
            element: (
              <RequireCapability capability="products.view">
                <ProductsPage />
              </RequireCapability>
            ),
          },
          {
            path: 'products/new',
            element: (
              <RequireCapability capability="products.write">
                <ProductFormPage />
              </RequireCapability>
            ),
          },
          {
            path: 'products/reference',
            element: (
              <RequireCapability capability="catalog.reference">
                <ReferenceDataPage />
              </RequireCapability>
            ),
          },
          {
            path: 'products/:id',
            element: (
              <RequireCapability capability="products.view">
                <ProductDetailPage />
              </RequireCapability>
            ),
          },
          {
            path: 'products/:id/edit',
            element: (
              <RequireCapability capability="products.write">
                <ProductFormPage />
              </RequireCapability>
            ),
          },
          {
            path: 'pos',
            element: (
              <RequireCapability capability="pos.use">
                <PosPage />
              </RequireCapability>
            ),
          },
          {
            path: 'sales',
            element: (
              <RequireCapability capability="sales.view">
                <SalesPage />
              </RequireCapability>
            ),
          },
          { path: 'sales/:saleId', element: <ReceiptPage /> },
          {
            path: 'cash',
            element: (
              <RequireCapability capability="cash.openClose">
                <CashPage />
              </RequireCapability>
            ),
          },
          {
            path: 'cash/sessions/:sessionId',
            element: (
              <RequireCapability capability="cash.openClose">
                <CashSessionDetailPage />
              </RequireCapability>
            ),
          },
          {
            path: 'suppliers',
            element: (
              <RequireCapability capability="suppliers.view">
                <SuppliersPage />
              </RequireCapability>
            ),
          },
          {
            path: 'purchases',
            element: (
              <RequireCapability capability="purchases.view">
                <PlaceholderPage titleKey="nav.purchases" />
              </RequireCapability>
            ),
          },
          {
            path: 'customers',
            element: (
              <RequireCapability capability="customers.view">
                <PlaceholderPage titleKey="nav.customers" />
              </RequireCapability>
            ),
          },
          { path: 'reports', element: <PlaceholderPage titleKey="nav.reports" /> },
          {
            path: 'admin',
            element: (
              <RequireCapability capability="admin.users">
                <PlaceholderPage titleKey="nav.admin" />
              </RequireCapability>
            ),
          },
          { path: '403', element: <ForbiddenPage /> },
        ],
      },
    ],
  },
  { path: '/404', element: <NotFoundPage /> },
  { path: '*', element: <Navigate to="/404" replace /> },
]

export const router = createBrowserRouter(routes, {
  basename: undefined,
})
