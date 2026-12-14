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
import { SupplierDetailPage } from '@/features/purchasing/SupplierDetailPage'
import { SupplierFormPage } from '@/features/purchasing/SupplierFormPage'
import { CustomersPage } from '@/features/purchasing/CustomersPage'
import { CustomerDetailPage } from '@/features/purchasing/CustomerDetailPage'
import { CustomerFormPage } from '@/features/purchasing/CustomerFormPage'
import { PurchasesPage } from '@/features/purchasing/PurchasesPage'
import { PurchaseOrderFormPage } from '@/features/purchasing/PurchaseOrderFormPage'
import { PurchaseOrderDetailPage } from '@/features/purchasing/PurchaseOrderDetailPage'
import { PurchaseOrderReceivePage } from '@/features/purchasing/PurchaseOrderReceivePage'
import { PosPage } from '@/features/sales/PosPage'
import { ReceiptPage } from '@/features/sales/ReceiptPage'
import { SalesPage } from '@/features/sales/SalesPage'
import { ReportsPage } from '@/features/reports/ReportsPage'
import { AdminPage } from '@/features/admin/AdminPage'
import { OnlineOrdersPage } from '@/features/orders/OnlineOrdersPage'
import { OrderDetailPage } from '@/features/orders/OrderDetailPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ForbiddenPage } from '@/pages/ForbiddenPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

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
          {
            path: 'orders',
            element: (
              <RequireCapability capability="orders.view">
                <OnlineOrdersPage />
              </RequireCapability>
            ),
          },
          {
            path: 'orders/:orderId',
            element: (
              <RequireCapability capability="orders.view">
                <OrderDetailPage />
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
            path: 'suppliers/new',
            element: (
              <RequireCapability capability="suppliers.write">
                <SupplierFormPage />
              </RequireCapability>
            ),
          },
          {
            path: 'suppliers/:id',
            element: (
              <RequireCapability capability="suppliers.view">
                <SupplierDetailPage />
              </RequireCapability>
            ),
          },
          {
            path: 'suppliers/:id/edit',
            element: (
              <RequireCapability capability="suppliers.write">
                <SupplierFormPage />
              </RequireCapability>
            ),
          },
          {
            path: 'purchases',
            element: (
              <RequireCapability capability="purchases.view">
                <PurchasesPage />
              </RequireCapability>
            ),
          },
          {
            path: 'purchases/new',
            element: (
              <RequireCapability capability="purchases.write">
                <PurchaseOrderFormPage />
              </RequireCapability>
            ),
          },
          {
            path: 'purchases/:id',
            element: (
              <RequireCapability capability="purchases.view">
                <PurchaseOrderDetailPage />
              </RequireCapability>
            ),
          },
          {
            path: 'purchases/:id/edit',
            element: (
              <RequireCapability capability="purchases.write">
                <PurchaseOrderFormPage />
              </RequireCapability>
            ),
          },
          {
            path: 'purchases/:id/receive',
            element: (
              <RequireCapability capability="purchases.receive">
                <PurchaseOrderReceivePage />
              </RequireCapability>
            ),
          },
          {
            path: 'customers',
            element: (
              <RequireCapability capability="customers.view">
                <CustomersPage />
              </RequireCapability>
            ),
          },
          {
            path: 'customers/new',
            element: (
              <RequireCapability capability="customers.write">
                <CustomerFormPage />
              </RequireCapability>
            ),
          },
          {
            path: 'customers/:id',
            element: (
              <RequireCapability capability="customers.view">
                <CustomerDetailPage />
              </RequireCapability>
            ),
          },
          {
            path: 'customers/:id/edit',
            element: (
              <RequireCapability capability="customers.write">
                <CustomerFormPage />
              </RequireCapability>
            ),
          },
          {
            path: 'reports',
            element: (
              <RequireCapability
                anyOf={['reports.sales', 'reports.inventory', 'reports.purchases', 'reports.cash']}
              >
                <ReportsPage />
              </RequireCapability>
            ),
          },
          {
            path: 'reports/:tab',
            element: (
              <RequireCapability
                anyOf={['reports.sales', 'reports.inventory', 'reports.purchases', 'reports.cash']}
              >
                <ReportsPage />
              </RequireCapability>
            ),
          },
          {
            path: 'admin',
            element: (
              <RequireCapability anyOf={['admin.users', 'admin.settings', 'admin.audit']}>
                <AdminPage />
              </RequireCapability>
            ),
          },
          {
            path: 'admin/:tab',
            element: (
              <RequireCapability anyOf={['admin.users', 'admin.settings', 'admin.audit']}>
                <AdminPage />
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
