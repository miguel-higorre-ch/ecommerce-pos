# SIAT Bolivia - Technical Specification for Electronic Invoicing

**Document Version:** 1.0  
**Date:** 2026-12-11  
**Project:** Ferretería Store Ops  
**Status:** Planning Phase - Ready for Implementation

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Current Codebase Analysis](#2-current-codebase-analysis)
3. [SIAT Bolivia Requirements Overview](#3-siat-bolivia-requirements-overview)
4. [Architecture Design](#4-architecture-design)
5. [Mock SIAT Service Specification](#5-mock-siat-service-specification)
6. [Database Schema Extensions](#6-database-schema-extensions)
7. [Backend Services (Emission Adapter)](#7-backend-services-emission-adapter)
8. [Frontend Integration](#8-frontend-integration)
9. [CUF Generation Algorithm](#9-cuf-generation-algorithm)
10. [XML Invoice Structure](#10-xml-invoice-structure)
11. [Digital Signature & Certificate Management](#11-digital-signature--certificate-management)
12. [QR Code Specification](#12-qr-code-specification)
13. [SIN Web Service Integration](#13-sin-web-service-integration)
14. [CUFD Management](#14-cufd-management)
15. [Contingency & Offline Mode](#15-contingency--offline-mode)
16. [Daily Report Generation](#16-daily-report-generation)
17. [Testing Strategy](#17-testing-strategy)
18. [Implementation Phases](#18-implementation-phases)
19. [Security Considerations](#19-security-considerations)
20. [Deployment & Production Readiness](#20-deployment--production-readiness)

---

## 1. Executive Summary

### 1.1 Objective
Implement a complete SIAT (Sistema de Impuestos Nacionales) Bolivia compliant electronic invoicing system for the Ferretería Store Ops application, including a **mock SIAT service** for development/testing without a real NIT, and a production-ready emission adapter for when the NIT is obtained.

### 1.2 Current State
- ✅ Database schema for SIAT (migrations 000001-000005)
- ✅ Admin UI for SIAT configuration (`StoreSettingsTab.tsx`)
- ✅ Sales system with fiscal columns (monto_neto, monto_iva, monto_total, iva_rate, sin_product_code)
- ❌ `post_sale` function blocks SIAT mode (intentional guard)
- ❌ No CUF generation, digital signing, QR codes, SIN integration
- ❌ No emission adapter / backend service

### 1.3 Key Design Decision
**Separate the emission adapter as a standalone microservice** (Node.js/TypeScript) that:
- Runs server-side (private keys never leave server)
- Communicates with Supabase via webhooks or database triggers
- Can be developed/tested with Mock SIAT Service
- Swappable for real SIN integration when NIT is available

---

## 2. Current Codebase Analysis

### 2.1 Database Migrations (Supabase)

| Migration | Purpose | Key Tables/Enums |
|-----------|---------|------------------|
| `20261210000001_fiscal_foundation.sql` | Base enums & store_settings | `billing_mode`, `comprobante_type`, `siat_environment`, `store_settings` |
| `20261210000002_sales_purchases_fiscal.sql` | Fiscal columns on sales/purchases | `sales.*`, `sale_items.*`, `purchase_orders`, `goods_receipts` |
| `20261210000003_siat.sql` | **SIAT core schema** | `siat_settings`, `siat_cufd`, `siat_catalog_mappings`, `siat_invoices`, `siat_contingency_events`, `siat_daily_reports` |
| `20261210000004_fiscal_rls.sql` | Row Level Security policies | RLS on all SIAT tables |
| `20261210000005_cpp_and_billing_functions.sql` | Business logic functions | `post_sale`, `receive_purchase_order`, `record_opening_stock` |

### 2.2 Key Database Objects

#### `siat_settings` (singleton)
```sql
nit, business_name, economic_activity_code, branch_code, pos_code,
modality (ELECTRONIC_ONLINE | COMPUTERIZED_ONLINE),
environment (TEST | PRODUCTION),
resolution_number, legend, certificate_ref
```

#### `siat_cufd`
```sql
code, pos_code, modality, environment, valid_from, valid_to,
status (ACTIVE | EXHAUSTED | EXPIRED | UNUSED_REPORTED),
max_invoices, issued_count, raw_response
```

#### `siat_catalog_mappings`
```sql
entity_type (PRODUCT | UNIT | PAYMENT_METHOD | ID_DOCUMENT | ECONOMIC_ACTIVITY),
entity_id (nullable), internal_code, sin_code, description
```

#### `siat_invoices`
```sql
sale_id (unique), cuf, cufd_id, invoice_number, invoice_number_text,
issued_at, environment, customer_doc_type/number/name,
monto_neto, monto_iva, monto_total,
status (ISSUED | VOIDED | CONTINGENCY | REJECTED),
qr_data, xml_payload, siat_response
```

### 2.3 Frontend Components

| File | Purpose |
|------|---------|
| `apps/web/src/features/admin/components/StoreSettingsTab.tsx` | SIAT configuration UI |
| `apps/web/src/features/sales/PosPage.tsx` | POS with "Recibo interno" badge |
| `apps/web/src/features/sales/PaymentDialog.tsx` | Payment collection, calls `postSale` |
| `apps/web/src/features/sales/ReceiptPage.tsx` | Printable receipt (internal) |
| `apps/web/src/features/sales/queries.ts` | TanStack Query hooks |
| `apps/web/src/features/sales/api.ts` | `postSale` RPC call |

### 2.4 Blocking Code (Migration 000005, lines 200-203)
```sql
if settings_billing = 'SIAT' then
  raise exception 'La facturación SIAT está configurada pero el emisor aún no está instalado.
    Cambie billing_mode a INTERNAL_ONLY o complete el módulo de facturación.'
```

---

## 3. SIAT Bolivia Requirements Overview

### 3.1 Core Concepts (from wiki-siat-bolivia.pages.dev)

| Concept | Description |
|---------|-------------|
| **CUF** | Código Único de Facturación - SHA256 hash identifying each invoice |
| **CUFD** | Código Único de Facturación Diaria - Daily authorization code from SIN |
| **Emisor** | Invoice issuer (the store) - requires NIT, business name, activity code, address |
| **Receptor** | Invoice receiver (customer) - requires doc type (CI/NIT), number, name |
| **Modalidad** | ELECTRONIC_ONLINE (real-time) or COMPUTERIZED_ONLINE (batch) |
| **Ambiente** | TEST (certification) or PRODUCTION |
| **Evento Significativo** | Contingency events (offline, power loss, internet loss) |
| **Reporte Diario** | End-of-day reconciliation sent to SIN |

### 3.2 Required Invoice Fields

**Emisor (Issuer):**
- NIT, Razón Social, Nombre Comercial
- Código de Actividad Económica (CAE)
- Dirección (departamento, provincia, municipio, zona, calle, número)
- Teléfono, Email
- Modalidad, Sucursal, Punto de Venta

**Receptor (Receiver):**
- Tipo Documento (CI=1, NIT=2, Pasaporte=3, etc.)
- Número de Documento
- Razón Social / Nombres y Apellidos
- Dirección (opcional para CI)
- Email (para envío de factura)

**Factura (Invoice):**
- CUF, CUFD
- Número de Factura (consecutivo por sucursal/POS)
- Fecha y Hora de Emisión
- Tipo de Factura (1=Factura, 2=Nota Crédito, 3=Nota Débito)
- Moneda (BOB/USD), Tipo de Cambio
- Detalle: Código Producto SIN, Descripción, Cantidad, Precio Unitario, Descuento, Subtotal, IVA, Total
- Totales: Neto, IVA, Total
- Formas de Pago (código SIN)
- Leyenda (texto legal obligatorio)
- QR Code con URL de verificación SIN

### 3.3 Event Types

| Event | SIN Operation | Description |
|-------|---------------|-------------|
| **Emisión** | `RecepcionFactura` | Send signed invoice XML to SIN |
| **Anulación** | `AnulacionFactura` | Void invoice (within 72 hours) |
| **Corrección** | `RecepcionFactura` + `AnulacionFactura` | Credit/Debit notes |
| **Contingencia** | `RecepcionEventoSignificativo` | Report offline emission window |
| **Reporte Diario** | `EnvioReporteDiario` | Daily summary by payment method |

### 3.4 SIN Web Service Endpoints

| Environment | Base URL | Key Operations |
|-------------|----------|----------------|
| **TEST** | `https://siat.impuestos.gob.bo/ws/servicioFacturacion` | All operations |
| **PRODUCTION** | `https://siat.impuestos.gob.bo/ws/servicioFacturacion` | All operations |

Operations: `RecepcionFactura`, `AnulacionFactura`, `ConsultaCUFD`, `RecepcionEventoSignificativo`, `EnvioReporteDiario`, `VerificacionComunicacion`

---

## 4. Architecture Design

### 4.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           FERRETERÍA STORE OPS                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────────────────┐   │
│  │   Frontend   │────▶│  Supabase    │────▶│   Emission Adapter       │   │
│  │  (React)     │     │  (PostgreSQL)│     │   (Node.js/TypeScript)   │   │
│  └──────────────┘     └──────────────┘     └───────────┬──────────────┘   │
│        │                        │                       │                  │
│        │                        │                       ▼                  │
│        │                        │              ┌────────────────────┐      │
│        │                        │              │  Mock SIAT Service │      │
│        │                        │              │  (Dev/Test only)   │      │
│        │                        │              └─────────┬──────────┘      │
│        │                        │                       │                  │
│        │                        │              ┌────────▼────────┐        │
│        │                        │              │   Real SIN WS   │        │
│        │                        │              │  (Production)   │        │
│        │                        │              └─────────────────┘        │
│        └────────────────────────┴────────────────────────────────────────┘
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Data Flow

**Sale with SIAT Mode (Production):**
1. User completes sale in POS → `PaymentDialog` collects payment
2. Frontend calls `postSale` RPC with `billing_mode: 'SIAT'`
3. `post_sale` function creates sale record with `billing_mode='SIAT'`, `con_factura=true`
4. Database trigger/webhook notifies Emission Adapter
5. Emission Adapter:
   - Fetches sale + items + SIAT settings + active CUFD
   - Generates CUF, builds XML, signs with certificate
   - Calls SIN `RecepcionFactura`
   - On success: updates `siat_invoices` with CUF, QR, XML, SIN response
   - On failure: marks as `CONTINGENCY` or `REJECTED`, triggers retry
6. Frontend polls for `siat_invoices` status → shows CUF/QR on receipt

**Sale with Mock SIAT (Development):**
- Same flow, but Emission Adapter calls Mock SIAT Service
- Mock returns simulated CUF, QR, success response
- No real certificates needed

### 4.3 Technology Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, TypeScript, TanStack Query, React Router v6 |
| **Backend (Adapter)** | Node.js 20+, TypeScript, Fastify/Express |
| **Database** | Supabase (PostgreSQL 15+) |
| **Crypto** | `node:crypto`, `xml-crypto`, `xmldsigjs` |
| **XML** | `xmlbuilder2`, `fast-xml-parser` |
| **QR Code** | `qrcode` |
| **SIN Client** | SOAP (`strong-soap`) or REST (`axios`) |
| **Scheduling** | `node-cron` or `bullmq` |
| **Testing** | Vitest, MSW (Mock Service Worker) |

---

## 5. Mock SIAT Service Specification

### 5.1 Purpose
Enable full development/testing of the emission workflow **without a real NIT or SIN connection**. Simulates all SIN web service operations with configurable responses.

### 5.2 Service Interface (REST API)

```typescript
// Base URL: http://localhost:3001/mock-siat (configurable)
interface MockSiatService {
  // CUFD Management
  POST   /cufd/solicitar          // Request new CUFD
  GET    /cufd/:cufdCode          // Get CUFD details
  POST   /cufd/:cufdCode/renovar  // Renew CUFD
  
  // Invoice Emission
  POST   /factura/emitir          // RecepcionFactura
  POST   /factura/anular          // AnulacionFactura
  GET    /factura/:cuf            // Consult invoice status
  
  // Contingency Events
  POST   /evento-significativo    // RecepcionEventoSignificativo
  
  // Daily Reports
  POST   /reporte-diario          // EnvioReporteDiario
  
  // Health/Config
  GET    /health                  // Service health
  POST   /config                  // Configure mock behavior
  GET    /config                  // Get current config
}
```

### 5.3 Request/Response Schemas

#### 5.3.1 Solicitar CUFD
```typescript
// Request
interface SolicitarCufdRequest {
  nit: string;
  sucursal: number;
  puntoVenta: number;
  modalidad: 'ELECTRONICA_EN_LINEA' | 'INFORMATICA_EN_LINEA';
  ambiente: 'PRUEBA' | 'PRODUCCION';
  fechaSolicitud: string; // YYYY-MM-DD
}

// Response (simulates SIN response)
interface SolicitarCufdResponse {
  codigoEstado: number; // 200 = success
  mensaje: string;
  cufd: {
    codigo: string;           // The CUFD code
    fechaVigencia: string;    // YYYY-MM-DD
    horaVigencia: string;     // HH:mm:ss
    numeroFacturas: number;   // Max invoices
  };
  // For testing: include simulated errors
  transaccion: boolean;
}
```

#### 5.3.2 Emitir Factura (RecepcionFactura)
```typescript
// Request (signed XML payload)
interface EmitirFacturaRequest {
  nit: string;
  cufd: string;
  facturaXml: string; // Base64 encoded signed XML
  // For testing: allow unsigned XML in mock mode
  mockMode?: boolean;
}

// Response
interface EmitirFacturaResponse {
  codigoEstado: number; // 200 = success, 400/500 = error
  mensaje: string;
  cuf: string;              // Generated CUF
  fechaRecepcion: string;   // YYYY-MM-DD
  horaRecepcion: string;    // HH:mm:ss
  factura: {
    numero: number;
    texto: string;          // Formatted number
  };
  // Mock-only fields
  mockCufGenerated?: string;
  mockQrData?: string;
}
```

#### 5.3.3 Anular Factura
```typescript
interface AnularFacturaRequest {
  nit: string;
  cuf: string;
  motivo: string;           // Anulation reason
  solicitaAnulacion: boolean;
}

interface AnularFacturaResponse {
  codigoEstado: number;
  mensaje: string;
  cufAnulado: string;
  fechaAnulacion: string;
  horaAnulacion: string;
}
```

#### 5.3.4 Evento Significativo
```typescript
interface EventoSignificativoRequest {
  nit: string;
  cufd: string;
  codigoEvento: string;     // 1=Inicio contingencia, 2=Fin contingencia
  fechaInicio: string;
  horaInicio: string;
  fechaFin?: string;
  horaFin?: string;
  descripcion: string;
}

interface EventoSignificativoResponse {
  codigoEstado: number;
  mensaje: string;
  eventoId: string;
}
```

#### 5.3.5 Reporte Diario
```typescript
interface ReporteDiarioRequest {
  nit: string;
  cufd: string;
  fecha: string;            // YYYY-MM-DD
  facturasEmitidas: number;
  facturasAnuladas: number;
  montoTotal: number;
  montosPorFormaPago: {
    codigoFormaPago: number;
    monto: number;
  }[];
  contingencia?: {
    facturasContingencia: number;
    montoContingencia: number;
  };
}

interface ReporteDiarioResponse {
  codigoEstado: number;
  mensaje: string;
  reporteId: string;
  fechaRecepcion: string;
}
```

### 5.4 Mock Service Configuration

```typescript
interface MockSiatConfig {
  // Simulate network latency (ms)
  latency: { min: number; max: number };
  
  // Error injection
  errorRate: number;           // 0-1 probability of error
  errorCodes: number[];        // HTTP codes to return randomly
  
  // CUFD behavior
  cufd: {
    autoExpire: boolean;       // Auto-expire after valid_to
    maxInvoices: number;       // Default max invoices per CUFD
    validDays: number;         // Days CUFD is valid
  };
  
  // Invoice behavior
  factura: {
    autoReject: string[];      // CUF patterns to auto-reject
    requireSignedXml: boolean; // Enforce XML signature validation
  };
  
  // Persistence
  storage: 'memory' | 'file' | 'sqlite';
  dataDir?: string;
}
```

### 5.5 Mock Service Implementation (Node.js/TypeScript)

**File Structure:**
```
mock-siat-service/
├── src/
│   ├── index.ts              # Fastify server entry
│   ├── routes/
│   │   ├── cufd.ts
│   │   ├── factura.ts
│   │   ├── evento.ts
│   │   ├── reporte.ts
│   │   └── config.ts
│   ├── services/
│   │   ├── cufdStore.ts      # In-memory/file CUFD storage
│   │   ├── facturaStore.ts   # Invoice storage
│   │   ├── cufGenerator.ts   # Mock CUF generator
│   │   └── xmlValidator.ts   # Optional XML validation
│   ├── types/
│   │   └── index.ts
│   └── utils/
│       ├── date.ts
│       └── crypto.ts         # Mock crypto helpers
├── package.json
├── tsconfig.json
└── README.md
```

**Key Implementation Details:**

```typescript
// src/services/cufGenerator.ts
export function generateMockCuf(params: {
  nit: string;
  fecha: string;      // YYYYMMDD
  hora: string;       // HHMMSS
  cufd: string;
  sucursal: number;
  puntoVenta: number;
  tipoDocumento: number; // 1=Factura
  numeroFactura: number;
  montoTotal: number;
  llaveDosificacion: string; // Mock "dosification key"
}): string {
  // SIAT CUF format: SHA256(NIT + FECHA + HORA + CUFD + SUCURSAL + POS + TIPO_DOC + NRO_FACTURA + MONTO_TOTAL + LLAVE_DOSIFICACION)
  const concat = `${params.nit}${params.fecha}${params.hora}${params.cufd}${params.sucursal.toString().padStart(4,'0')}${params.puntoVenta.toString().padStart(4,'0')}${params.tipoDocumento}${params.numeroFactura.toString().padStart(10,'0')}${params.montoTotal.toFixed(2).replace('.','').padStart(14,'0')}${params.llaveDosificacion}`;
  
  return createHash('sha256').update(concat).digest('hex').toUpperCase();
}
```

### 5.6 Integration with Emission Adapter

The Emission Adapter should use an **environment variable** to switch between Mock and Real SIN:

```typescript
// Emission Adapter config
interface EmissionAdapterConfig {
  siat: {
    mode: 'mock' | 'real';
    mockBaseUrl: string;      // e.g., 'http://localhost:3001/mock-siat'
    realBaseUrl: string;      // SIN production URL
    certificatePath: string;  // Path to .pfx certificate (real mode only)
    certificatePassword: string;
  };
}

// Usage in adapter
const siatClient = config.siat.mode === 'mock' 
  ? new MockSiatClient(config.siat.mockBaseUrl)
  : new RealSiatClient(config.siat.realBaseUrl, cert);
```

---

## 6. Database Schema Extensions

### 6.1 New Tables Required

#### 6.1.1 `siat_certificates` - Certificate Management
```sql
create table if not exists public.siat_certificates (
  id uuid primary key default gen_random_uuid(),
  environment public.siat_environment not null,
  certificate_pem text not null,        -- Public certificate (PEM)
  private_key_encrypted text not null,  -- AES-256 encrypted private key
  password_hash text not null,          -- Argon2 hash of certificate password
  issued_by text,                       -- CA name
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  is_active boolean not null default true,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  constraint siat_certificates_env_unique unique (environment, is_active) 
    where (is_active = true)
);

create index if not exists siat_certificates_expires_idx 
  on public.siat_certificates (expires_at);
```

#### 6.1.2 `siat_emission_queue` - Async Emission Queue
```sql
create table if not exists public.siat_emission_queue (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  event_type text not null 
    check (event_type in ('EMISION', 'ANULACION', 'NOTA_CREDITO', 'NOTA_DEBITO')),
  payload jsonb not null,               -- Full emission payload
  status text not null default 'PENDING'
    check (status in ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'RETRYING')),
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  last_error text,
  scheduled_at timestamptz not null default now(),
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists siat_emission_queue_status_idx 
  on public.siat_emission_queue (status, scheduled_at);
create index if not exists siat_emission_queue_sale_idx 
  on public.siat_emission_queue (sale_id);
```

#### 6.1.3 `siat_retry_log` - Retry Audit Trail
```sql
create table if not exists public.siat_retry_log (
  id uuid primary key default gen_random_uuid(),
  queue_id uuid not null references public.siat_emission_queue(id) on delete cascade,
  attempt_number integer not null,
  error_code text,
  error_message text,
  sin_response jsonb,
  duration_ms integer,
  created_at timestamptz not null default now()
);
```

### 6.2 Modifications to Existing Tables

#### 6.2.1 Add `siat_invoice_id` to `sales` (for quick lookup)
```sql
alter table public.sales 
  add column if not exists siat_invoice_id uuid 
  references public.siat_invoices(id) on delete set null;

create index if not exists sales_siat_invoice_idx 
  on public.sales (siat_invoice_id);
```

#### 6.2.2 Add `contingency_number` to `siat_invoices`
```sql
alter table public.siat_invoices 
  add column if not exists contingency_number text,
  add column if not exists is_contingency boolean not null default false;
```

### 6.3 New Database Functions

#### 6.3.1 `enqueue_siat_emission()` - Trigger Function
```sql
create or replace function public.enqueue_siat_emission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only enqueue for SIAT mode sales
  if new.billing_mode = 'SIAT' and new.con_factura then
    insert into public.siat_emission_queue (sale_id, event_type, payload)
    values (
      new.id,
      'EMISION',
      jsonb_build_object(
        'sale_id', new.id,
        'idempotency_key', new.idempotency_key,
        'retry_count', 0
      )
    );
  end if;
  return new;
end;
$$;

-- Attach to sales insert
drop trigger if exists trigger_enqueue_siat_emission on public.sales;
create trigger trigger_enqueue_siat_emission
  after insert on public.sales
  for each row execute function public.enqueue_siat_emission();
```

#### 6.3.2 `get_active_cufd()` - Helper Function
```sql
create or replace function public.get_active_cufd(p_environment public.siat_environment)
returns public.siat_cufd
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.siat_cufd;
begin
  select * into result
  from public.siat_cufd
  where environment = p_environment
    and status = 'ACTIVE'
    and valid_to > now()
    and (max_invoices is null or issued_count < max_invoices)
  order by valid_to desc
  limit 1;
  
  if not found then
    raise exception 'No hay CUFD vigente para el ambiente %', p_environment
      using errcode = '22023';
  end if;
  
  return result;
end;
$$;
```

---

## 7. Backend Services (Emission Adapter)

### 7.1 Service Overview

**Name:** `siat-emission-adapter`  
**Type:** Long-running Node.js process (systemd/Docker)  
**Communication:** Polls `siat_emission_queue` or uses Supabase Realtime  
**Responsibilities:**
1. Process emission queue (EMISION, ANULACION, NOTA_CREDITO, NOTA_DEBITO)
2. Generate CUF, build XML, sign digitally
3. Call SIN (Mock or Real) web services
4. Update `siat_invoices` with results
5. Handle retries with exponential backoff
6. Manage CUFD lifecycle (request/renew)
7. Submit daily reports
8. Report contingency events

### 7.2 Core Modules

```
siat-emission-adapter/
├── src/
│   ├── index.ts                 # Entry point, graceful shutdown
│   ├── config/
│   │   └── index.ts             # Configuration (env-based)
│   ├── queue/
│   │   ├── processor.ts         # Main queue processor
│   │   ├── retryPolicy.ts       # Exponential backoff
│   │   └── deadLetter.ts        # Failed after max retries
│   ├── emission/
│   │   ├── cufGenerator.ts      # CUF generation (shared with mock)
│   │   ├── xmlBuilder.ts        # SIAT XML construction
│   │   ├── signer.ts            # XML digital signature
│   │   ├── qrGenerator.ts       # QR code generation
│   │   └── invoiceEmitter.ts    # Orchestrates emission flow
│   ├── sin/
│   │   ├── client.ts            # SIN SOAP/REST client
│   │   ├── mockClient.ts        # Mock SIAT client
│   │   ├── realClient.ts        # Real SIN client
│   │   └── types.ts             # SIN request/response types
│   ├── cufd/
│   │   ├── manager.ts           # CUFD request/renewal
│   │   ├── scheduler.ts         # Cron for CUFD monitoring
│   │   └── store.ts             # Supabase CUFD operations
│   ├── dailyReport/
│   │   ├── generator.ts         # Build daily report
│   │   ├── scheduler.ts         # End-of-day cron
│   │   └── sender.ts            # Send to SIN
│   ├── contingency/
│   │   ├── detector.ts          # Detect offline conditions
│   │   ├── reporter.ts          # Report to SIN
│   │   └── sync.ts              # Sync contingency invoices
│   ├── database/
│   │   ├── supabase.ts          # Supabase client
│   │   ├── queries.ts           # DB operations
│   │   └── migrations.ts        # Run pending migrations
│   └── utils/
│       ├── crypto.ts            # Crypto helpers
│       ├── date.ts              # Bolivia timezone handling
│       └── logger.ts            # Structured logging
├── package.json
├── tsconfig.json
├── .env.example
├── Dockerfile
└── README.md
```

### 7.3 Configuration (Environment Variables)

```bash
# .env
# Application
NODE_ENV=development
LOG_LEVEL=info
TZ=America/La_Paz

# Supabase
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# SIAT Mode
SIAT_MODE=mock                    # 'mock' | 'real'
SIAT_MOCK_BASE_URL=http://localhost:3001/mock-siat
SIAT_REAL_BASE_URL=https://siat.impuestos.gob.bo/ws/servicioFacturacion

# Certificate (REAL mode only)
SIAT_CERT_PATH=/certs/siat-cert.pfx
SIAT_CERT_PASSWORD=changeme

# Queue Processing
QUEUE_POLL_INTERVAL_MS=5000
QUEUE_MAX_CONCURRENT=3
QUEUE_MAX_RETRIES=5
QUEUE_RETRY_BASE_DELAY_MS=30000

# CUFD Management
CUFD_CHECK_INTERVAL_MINUTES=30
CUFD_RENEW_BEFORE_EXPIRY_HOURS=24
CUFD_REQUEST_ON_STARTUP=true

# Daily Report
DAILY_REPORT_TIME=23:50           # Local time (America/La_Paz)
DAILY_REPORT_TIMEZONE=America/La_Paz

# Contingency
CONTINGENCY_CHECK_INTERVAL_MS=60000
CONTINGENCY_OFFLINE_THRESHOLD_MS=300000
```

### 7.4 Queue Processor Logic

```typescript
// src/queue/processor.ts
export class QueueProcessor {
  private isRunning = false;
  private supabase: SupabaseClient;
  
  async start(): Promise<void> {
    this.isRunning = true;
    while (this.isRunning) {
      try {
        await this.processBatch();
      } catch (error) {
        logger.error('Queue processor error', { error });
      }
      await sleep(config.queue.pollIntervalMs);
    }
  }
  
  private async processBatch(): Promise<void> {
    // Fetch pending items (with FOR UPDATE SKIP LOCKED for concurrency)
    const { data: items } = await this.supabase
      .rpc('claim_emission_jobs', { 
        p_limit: config.queue.maxConcurrent,
        p_worker_id: this.workerId 
      });
    
    for (const item of items ?? []) {
      await this.processItem(item);
    }
  }
  
  private async processItem(item: EmissionQueueItem): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Update status to PROCESSING
      await this.updateStatus(item.id, 'PROCESSING');
      
      switch (item.event_type) {
        case 'EMISION':
          await this.emitInvoice(item);
          break;
        case 'ANULACION':
          await this.voidInvoice(item);
          break;
        case 'NOTA_CREDITO':
        case 'NOTA_DEBITO':
          await this.emitCorrection(item);
          break;
      }
      
      await this.updateStatus(item.id, 'COMPLETED', { processed_at: new Date() });
      
    } catch (error) {
      await this.handleFailure(item, error, Date.now() - startTime);
    }
  }
  
  private async emitInvoice(item: EmissionQueueItem): Promise<void> {
    // 1. Fetch sale with items, customer, settings
    const sale = await this.fetchSaleForEmission(item.sale_id);
    
    // 2. Get active CUFD
    const cufd = await this.cufdManager.getActiveCufd(sale.environment);
    
    // 3. Generate next invoice number
    const invoiceNumber = await this.getNextInvoiceNumber(sale.environment);
    
    // 4. Build XML payload
    const xmlPayload = this.xmlBuilder.buildFacturaXml({
      sale,
      cufd: cufd.code,
      invoiceNumber,
      environment: sale.environment,
    });
    
    // 5. Sign XML
    const signedXml = await this.signer.sign(xmlPayload);
    
    // 6. Generate CUF
    const cuf = this.cufGenerator.generate({
      nit: sale.nit,
      fecha: sale.fechaEmision,
      hora: sale.horaEmision,
      cufd: cufd.code,
      sucursal: sale.sucursal,
      puntoVenta: sale.puntoVenta,
      tipoDocumento: 1, // Factura
      numeroFactura: invoiceNumber,
      montoTotal: sale.montoTotal,
      llaveDosificacion: cufd.llaveDosificacion, // From CUFD response
    });
    
    // 7. Generate QR
    const qrData = this.qrGenerator.generate({
      cuf,
      nit: sale.nit,
      fecha: sale.fechaEmision,
    });
    
    // 8. Call SIN (Mock or Real)
    const sinResponse = await this.siatClient.emitirFactura({
      nit: sale.nit,
      cufd: cufd.code,
      facturaXml: signedXml,
    });
    
    // 9. Save to siat_invoices
    await this.saveInvoice({
      saleId: sale.id,
      cuf,
      cufdId: cufd.id,
      invoiceNumber,
      invoiceNumberText: this.formatInvoiceNumber(sale.sucursal, sale.puntoVenta, invoiceNumber),
      qrData,
      xmlPayload: signedXml,
      siatResponse: sinResponse,
      status: sinResponse.codigoEstado === 200 ? 'ISSUED' : 'REJECTED',
      // ... fiscal amounts
    });
    
    // 10. Update sale with siat_invoice_id
    await this.linkInvoiceToSale(sale.id, invoiceId);
    
    // 11. Increment CUFD issued_count
    await this.cufdManager.incrementIssuedCount(cufd.id);
  }
}
```

### 7.5 Database RPC for Queue Claiming

```sql
-- In migration file
create or replace function public.claim_emission_jobs(
  p_limit integer default 10,
  p_worker_id text
)
returns setof public.siat_emission_queue
language plpgsql
security definer
set search_path = public
as $$
declare
  job_record public.siat_emission_queue;
begin
  for job_record in
    update public.siat_emission_queue
    set status = 'PROCESSING',
        attempts = attempts + 1
    where id in (
      select id from public.siat_emission_queue
      where status in ('PENDING', 'RETRYING')
        and scheduled_at <= now()
        and attempts < max_attempts
      order by scheduled_at
      limit p_limit
      for update skip locked
    )
    returning *
  loop
    return next job_record;
  end loop;
end;
$$;
```

---

## 8. Frontend Integration

### 8.1 Modifications to `post_sale` Function

**File:** `supabase/migrations/20261210000005_cpp_and_billing_functions.sql`

**Current blocking code (lines 200-203):**
```sql
if settings_billing = 'SIAT' then
  raise exception 'La facturación SIAT está configurada pero el emisor aún no está instalado...'
```

**Replace with:**
```sql
-- Allow SIAT mode - emission happens asynchronously via queue
if settings_billing = 'SIAT' then
  -- Validate required SIAT settings exist
  if not exists (select 1 from public.siat_settings where nit is not null and business_name is not null) then
    raise exception 'Configuración SIAT incompleta: falta NIT o Razón Social'
      using errcode = '22023';
  end if;
  
  -- Validate active CUFD exists (warning, not blocking - queue will handle)
  -- The emission adapter will fail gracefully if no CUFD
end if;
```

### 8.2 Sales API Update

**File:** `apps/web/src/features/sales/api.ts`

```typescript
export async function postSale(input: CheckoutInput & { customer_id?: string }): Promise<string> {
  // Add customer_id to RPC call for SIAT emission
  const { data, error } = await supabase.rpc('post_sale', {
    p_idempotency_key: input.idempotencyKey,
    p_items: input.items,
    p_payments: input.payments,
    p_discount_total: input.discountTotal,
    p_notes: input.notes ?? null,
    p_customer_id: input.customerId ?? null,  // NEW: Required for SIAT
  });
  // ...
}
```

### 8.3 PaymentDialog - Customer Selection for SIAT

**File:** `apps/web/src/features/sales/PaymentDialog.tsx`

Add customer selection when `billing_mode === 'SIAT'`:

```typescript
// In PaymentDialog component
const settingsQuery = useStoreSettings(); // New hook

// Before payment, if SIAT mode, require customer with NIT/CI
if (settingsQuery.data?.billing_mode === 'SIAT') {
  // Show customer selector (search existing or create walk-in with CI)
  // Validate: doc_type, doc_number, name are required
}
```

### 8.4 ReceiptPage - Show SIAT Data

**File:** `apps/web/src/features/sales/ReceiptPage.tsx`

```typescript
// Fetch SIAT invoice data
const siatInvoiceQuery = useSiatInvoice(saleId);

// In receipt render:
{siatInvoiceQuery.data && (
  <div className="space-y-2 border-t border-line pt-3">
    <p className="font-bold text-[10px] uppercase text-ink-secondary">FACTURA SIAT</p>
    <p className="font-code text-[11px] font-mono">CUF: {siatInvoiceQuery.data.cuf}</p>
    <p className="font-code text-[11px] font-mono">Nº: {siatInvoiceQuery.data.invoice_number_text}</p>
    {siatInvoiceQuery.data.qr_data && (
      <div className="text-center">
        <QRCode value={siatInvoiceQuery.data.qr_data} size={80} />
        <p className="text-[8px] text-ink-secondary">Verificar en siat.impuestos.gob.bo</p>
      </div>
    )}
    <p className="text-[10px] text-ink-secondary">
      Estado: {t(`siat.status.${siatInvoiceQuery.data.status.toLowerCase()}`)}
    </p>
  </div>
)}
```

### 8.5 New Frontend Hooks

**File:** `apps/web/src/features/sales/queries.ts` (additions)

```typescript
export function useSiatInvoice(saleId: string | undefined) {
  return useQuery({
    queryKey: ['siat-invoice', saleId],
    queryFn: () => getSiatInvoiceBySale(saleId as string),
    enabled: Boolean(saleId),
  });
}

export function useStoreSettings() {
  return useQuery({
    queryKey: ['store-settings'],
    queryFn: getStoreSettings,
    staleTime: 5 * 60 * 1000, // 5 min cache
  });
}
```

### 8.6 New API Functions

**File:** `apps/web/src/features/sales/api.ts` (additions)

```typescript
export async function getSiatInvoiceBySale(saleId: string): Promise<SiatInvoice | null> {
  const { data, error } = await supabase
    .from('siat_invoices')
    .select('*')
    .eq('sale_id', saleId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const { data, error } = await supabase
    .from('store_settings')
    .select('*')
    .eq('id', true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
```

### 8.7 Types

**File:** `apps/web/src/features/sales/types.ts` (additions)

```typescript
export interface SiatInvoice {
  id: string;
  sale_id: string;
  cuf: string;
  cufd_id: string;
  invoice_number: number;
  invoice_number_text: string;
  issued_at: string;
  environment: 'TEST' | 'PRODUCTION';
  customer_doc_type: string | null;
  customer_doc_number: string | null;
  customer_name: string | null;
  monto_neto: number;
  monto_iva: number;
  monto_total: number;
  status: 'ISSUED' | 'VOIDED' | 'CONTINGENCY' | 'REJECTED';
  qr_data: string | null;
  xml_payload: string | null;
  siat_response: Json | null;
}

export interface StoreSettings {
  billing_mode: 'INTERNAL_ONLY' | 'SIAT';
  siat_environment: 'TEST' | 'PRODUCTION';
  // ... other fields
}
```

---

## 9. CUF Generation Algorithm

### 9.1 Official SIAT CUF Formula

According to SIAT Bolivia specifications:

```
CUF = SHA256(
  NIT + 
  FECHA (YYYYMMDD) + 
  HORA (HHMMSS) + 
  CUFD + 
  SUCURSAL (4 digits, zero-padded) + 
  PUNTO_VENTA (4 digits, zero-padded) + 
  TIPO_DOCUMENTO (1 digit: 1=Factura, 2=Nota Crédito, 3=Nota Débito) + 
  NUMERO_FACTURA (10 digits, zero-padded) + 
  MONTO_TOTAL (14 digits, zero-padded, no decimal point, 2 decimals implied) + 
  LLAVE_DOSIFICACION
)
```

### 9.2 Implementation (Shared Library)

**File:** `packages/siat-core/src/cuf.ts` (new shared package)

```typescript
// packages/siat-core/src/cuf.ts
export interface CufParams {
  nit: string;                    // Emisor NIT (no dashes)
  fecha: string;                  // YYYYMMDD
  hora: string;                   // HHMMSS (24hr, Bolivia time)
  cufd: string;                   // CUFD code from SIN
  sucursal: number;               // 0-9999
  puntoVenta: number;             // 0-9999
  tipoDocumento: 1 | 2 | 3;       // 1=Factura, 2=Nota Crédito, 3=Nota Débito
  numeroFactura: number;          // Sequential per sucursal+pos
  montoTotal: number;             // Total amount (e.g., 123.45)
  llaveDosificacion: string;      // From CUFD response
}

export function generateCuf(params: CufParams): string {
  // Validate inputs
  if (!/^\d+$/.test(params.nit)) throw new Error('NIT must be numeric');
  if (!/^\d{8}$/.test(params.fecha)) throw new Error('Fecha must be YYYYMMDD');
  if (!/^\d{6}$/.test(params.hora)) throw new Error('Hora must be HHMMSS');
  
  // Format components
  const sucursal = params.sucursal.toString().padStart(4, '0');
  const puntoVenta = params.puntoVenta.toString().padStart(4, '0');
  const numeroFactura = params.numeroFactura.toString().padStart(10, '0');
  
  // Monto total: 14 digits, 2 implied decimals (e.g., 123.45 → "00000000012345")
  const montoTotalStr = Math.round(params.montoTotal * 100)
    .toString()
    .padStart(14, '0');
  
  // Concatenate
  const concatenated = 
    params.nit +
    params.fecha +
    params.hora +
    params.cufd +
    sucursal +
    puntoVenta +
    params.tipoDocumento +
    numeroFactura +
    montoTotalStr +
    params.llaveDosificacion;
  
  // SHA256 → uppercase hex
  return createHash('sha256').update(concatenated).digest('hex').toUpperCase();
}

// Validation function
export function validateCuf(cuf: string, params: CufParams): boolean {
  const generated = generateCuf(params);
  return generated === cuf.toUpperCase();
}
```

### 9.3 Unit Tests

```typescript
// packages/siat-core/src/cuf.test.ts
import { describe, it, expect } from 'vitest';
import { generateCuf, validateCuf } from './cuf';

describe('CUF Generation', () => {
  const baseParams: CufParams = {
    nit: '123456789',
    fecha: '20261211',
    hora: '143025',
    cufd: 'ABCD1234EFGH5678',
    sucursal: 0,
    puntoVenta: 1,
    tipoDocumento: 1,
    numeroFactura: 1,
    montoTotal: 100.50,
    llaveDosificacion: 'LLAVE123',
  };

  it('generates deterministic CUF', () => {
    const cuf1 = generateCuf(baseParams);
    const cuf2 = generateCuf(baseParams);
    expect(cuf1).toBe(cuf2);
    expect(cuf1).toHaveLength(64); // SHA256 hex = 64 chars
  });

  it('validates correct CUF', () => {
    const cuf = generateCuf(baseParams);
    expect(validateCuf(cuf, baseParams)).toBe(true);
  });

  it('rejects tampered CUF', () => {
    const cuf = generateCuf(baseParams);
    const tampered = cuf.slice(0, -1) + (cuf.endsWith('A') ? 'B' : 'A');
    expect(validateCuf(tampered, baseParams)).toBe(false);
  });

  it('produces different CUF for different amounts', () => {
    const cuf1 = generateCuf({ ...baseParams, montoTotal: 100.00 });
    const cuf2 = generateCuf({ ...baseParams, montoTotal: 100.01 });
    expect(cuf1).not.toBe(cuf2);
  });
});
```

---

## 10. XML Invoice Structure

### 10.1 SIAT Factura XML Schema (Simplified)

```xml
<?xml version="1.0" encoding="UTF-8"?>
<FacturaElectronica xmlns="https://siat.impuestos.gob.bo/facturacion">
  <Cabecera>
    <NitEmisor>123456789</NitEmisor>
    <RazonSocialEmisor>FERRETERIA NORTE SRL</RazonSocialEmisor>
    <NombreComercial>FERRETERIA NORTE</NombreComercial>
    <CodigoActividadEconomica>475210</CodigoActividadEconomica>
    <DireccionEmisor>
      <Departamento>03</Departamento>
      <Provincia>0301</Provincia>
      <Municipio>030101</Municipio>
      <Zona>ZONA CENTRAL</Zona>
      <Calle>AV. PRINCIPAL</Calle>
      <Numero>123</Numero>
    </DireccionEmisor>
    <TelefonoEmisor>2123456</TelefonoEmisor>
    <EmailEmisor>facturacion@ferreterianorte.bo</EmailEmisor>
    <Modalidad>1</Modalidad>                    <!-- 1=Electrónica en línea -->
    <TipoFactura>1</TipoFactura>                <!-- 1=Factura -->
    <TipoEmision>1</TipoEmision>                <!-- 1=Normal -->
    <PuntoVenta>1</PuntoVenta>
    <Sucursal>0</Sucursal>
    <NumeroFactura>1</NumeroFactura>
    <Cufd>ABCD1234EFGH5678</Cufd>
    <FechaEmision>2026-12-11</FechaEmision>
    <HoraEmision>14:30:25</HoraEmision>
    <Moneda>1</Moneda>                          <!-- 1=BOB -->
    <TipoCambio>1.0000</TipoCambio>
    <Leyenda>FACTURA VÁLIDA COMO TÍTULO DE CRÉDITO...</Leyenda>
    <NitReceptor>987654321</NitReceptor>
    <TipoDocumentoIdentidad>2</TipoDocumentoIdentidad>  <!-- 1=CI, 2=NIT -->
    <NumeroDocumento>987654321</NumeroDocumento>
    <RazonSocialReceptor>CLIENTE EJEMPLO SRL</RazonSocialReceptor>
    <DireccionReceptor>CALLE FALSA 123, LA PAZ</DireccionReceptor>
    <EmailReceptor>cliente@ejemplo.bo</EmailReceptor>
  </Cabecera>
  <Detalle>
    <DetalleItem>
      <NumeroLinea>1</NumeroLinea>
      <CodigoProductoSin>12345678</CodigoProductoSin>
      <CodigoProducto>SKU-001</CodigoProducto>
      <Descripcion>MARTILLO 500G</Descripcion>
      <UnidadMedida>58</UnidadMedida>           <!-- UN/ECE code -->
      <Cantidad>2.000</Cantidad>
      <PrecioUnitario>50.00</PrecioUnitario>
      <MontoDescuento>0.00</MontoDescuento>
      <Subtotal>100.00</Subtotal>
      <Iva>13.00</Iva>                          <!-- 13% -->
      <Total>113.00</Total>
    </DetalleItem>
  </Detalle>
  <Totales>
    <TotalNeto>100.00</TotalNeto>
    <TotalIva>13.00</TotalIva>
    <TotalDescuento>0.00</TotalDescuento>
    <TotalFactura>113.00</TotalFactura>
    <TotalGravado>100.00</TotalGravado>
    <TotalExento>0.00</TotalExento>
  </Totales>
  <FormasPago>
    <FormaPago>
      <CodigoFormaPago>1</CodigoFormaPago>      <!-- 1=Efectivo -->
      <Monto>113.00</Monto>
    </FormaPago>
  </FormasPago>
  <Complemento>
    <Cuf>SHA256_HASH_HERE</Cuf>
    <QrCode>https://siat.impuestos.gob.bo/consulta?cuf=...&amp;nit=...&amp;fecha=...</QrCode>
  </Complemento>
</FacturaElectronica>
```

### 10.2 XML Builder Implementation

**File:** `siat-emission-adapter/src/emission/xmlBuilder.ts`

```typescript
import { create } from 'xmlbuilder2';
import type { SaleForEmission, SiatSettings, CufdRecord } from '../types';

export class XmlBuilder {
  buildFacturaXml(params: {
    sale: SaleForEmission;
    settings: SiatSettings;
    cufd: CufdRecord;
    invoiceNumber: number;
    cuf: string;
    qrData: string;
    environment: 'TEST' | 'PRODUCTION';
  }): string {
    const { sale, settings, cufd, invoiceNumber, cuf, qrData, environment } = params;
    const fecha = this.formatDate(sale.created_at); // YYYY-MM-DD
    const hora = this.formatTime(sale.created_at);  // HH:mm:ss
    const fechaCuf = fecha.replace(/-/g, '');       // YYYYMMDD
    const horaCuf = hora.replace(/:/g, '');         // HHMMSS

    const root = create({ version: '1.0', encoding: 'UTF-8' })
      .ele('FacturaElectronica', { 
        xmlns: 'https://siat.impuestos.gob.bo/facturacion' 
      });

    // Cabecera
    const cabecera = root.ele('Cabecera');
    cabecera.ele('NitEmisor', settings.nit).up();
    cabecera.ele('RazonSocialEmisor', this.escapeXml(settings.business_name)).up();
    cabecera.ele('NombreComercial', this.escapeXml(settings.store_name ?? settings.business_name)).up();
    cabecera.ele('CodigoActividadEconomica', settings.economic_activity_code).up();
    
    const dirEmisor = cabecera.ele('DireccionEmisor');
    dirEmisor.ele('Departamento', settings.department_code ?? '03').up();
    dirEmisor.ele('Provincia', settings.province_code ?? '0301').up();
    dirEmisor.ele('Municipio', settings.municipality_code ?? '030101').up();
    dirEmisor.ele('Zona', this.escapeXml(settings.zone ?? '')).up();
    dirEmisor.ele('Calle', this.escapeXml(settings.street ?? '')).up();
    dirEmisor.ele('Numero', this.escapeXml(settings.number ?? 'S/N')).up();
    
    cabecera.ele('TelefonoEmisor', settings.phone ?? '').up();
    cabecera.ele('EmailEmisor', settings.email ?? '').up();
    cabecera.ele('Modalidad', cufd.modality === 'ELECTRONIC_ONLINE' ? '1' : '2').up();
    cabecera.ele('TipoFactura', '1').up(); // 1=Factura
    cabecera.ele('TipoEmision', sale.is_contingency ? '2' : '1').up(); // 2=Contingencia
    cabecera.ele('PuntoVenta', settings.pos_code.toString()).up();
    cabecera.ele('Sucursal', settings.branch_code.toString()).up();
    cabecera.ele('NumeroFactura', invoiceNumber.toString()).up();
    cabecera.ele('Cufd', cufd.code).up();
    cabecera.ele('FechaEmision', fecha).up();
    cabecera.ele('HoraEmision', hora).up();
    cabecera.ele('Moneda', '1').up(); // 1=BOB
    cabecera.ele('TipoCambio', '1.0000').up();
    cabecera.ele('Leyenda', this.escapeXml(settings.legend ?? '')).up();
    
    // Receptor
    cabecera.ele('NitReceptor', sale.customer_doc_type === 'NIT' ? sale.customer_doc_number : '0').up();
    cabecera.ele('TipoDocumentoIdentidad', this.mapDocType(sale.customer_doc_type)).up();
    cabecera.ele('NumeroDocumento', sale.customer_doc_number ?? '0').up();
    cabecera.ele('RazonSocialReceptor', this.escapeXml(sale.customer_name)).up();
    cabecera.ele('DireccionReceptor', this.escapeXml(sale.customer_address ?? '')).up();
    cabecera.ele('EmailReceptor', sale.customer_email ?? '').up();

    // Detalle
    const detalle = root.ele('Detalle');
    sale.items.forEach((item, index) => {
      const itemEl = detalle.ele('DetalleItem');
      itemEl.ele('NumeroLinea', (index + 1).toString()).up();
      itemEl.ele('CodigoProductoSin', item.sin_product_code ?? '').up();
      itemEl.ele('CodigoProducto', this.escapeXml(item.sku)).up();
      itemEl.ele('Descripcion', this.escapeXml(item.name)).up();
      itemEl.ele('UnidadMedida', this.mapUnitCode(item.unit_sin_code)).up();
      itemEl.ele('Cantidad', item.quantity.toFixed(3)).up();
      itemEl.ele('PrecioUnitario', item.unit_price.toFixed(2)).up();
      itemEl.ele('MontoDescuento', '0.00').up(); // Per-item discount not supported yet
      itemEl.ele('Subtotal', item.line_subtotal.toFixed(2)).up();
      itemEl.ele('Iva', item.line_iva.toFixed(2)).up();
      itemEl.ele('Total', item.line_total.toFixed(2)).up();
    });

    // Totales
    const totales = root.ele('Totales');
    totales.ele('TotalNeto', sale.monto_neto.toFixed(2)).up();
    totales.ele('TotalIva', sale.monto_iva.toFixed(2)).up();
    totales.ele('TotalDescuento', sale.discount_total.toFixed(2)).up();
    totales.ele('TotalFactura', sale.monto_total.toFixed(2)).up();
    totales.ele('TotalGravado', sale.monto_neto.toFixed(2)).up();
    totales.ele('TotalExento', '0.00').up();

    // Formas de Pago
    const formasPago = root.ele('FormasPago');
    sale.payments.forEach(payment => {
      const fp = formasPago.ele('FormaPago');
      fp.ele('CodigoFormaPago', this.mapPaymentMethod(payment.method)).up();
      fp.ele('Monto', payment.amount.toFixed(2)).up();
    });

    // Complemento (CUF + QR)
    const complemento = root.ele('Complemento');
    complemento.ele('Cuf', cuf).up();
    complemento.ele('QrCode', qrData).up();

    return root.end({ prettyPrint: true });
  }

  private mapDocType(docType: string): string {
    const map: Record<string, string> = {
      'CI': '1',
      'NIT': '2',
      'PASSPORT': '3',
      'FOREIGN_ID': '4',
      'OTHER': '5',
    };
    return map[docType] ?? '1';
  }

  private mapPaymentMethod(method: string): string {
    const map: Record<string, string> = {
      'CASH': '1',      // Efectivo
      'CARD': '2',      // Tarjeta
      'QR': '3',        // QR
      'TRANSFER': '4',  // Transferencia
    };
    return map[method] ?? '1';
  }

  private mapUnitCode(unitId?: string): string {
    // Map internal unit to UN/ECE code (stored in siat_catalog_mappings)
    return unitId ?? '58'; // 58 = UNIDAD (default)
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  private formatDate(dateStr: string): string {
    return dateStr.substring(0, 10); // YYYY-MM-DD
  }

  private formatTime(dateStr: string): string {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('es-BO', { 
      hour12: false, 
      timeZone: 'America/La_Paz' 
    });
  }
}
```

---

## 11. Digital Signature & Certificate Management

### 11.1 Certificate Requirements (SIAT)

- **Format:** PKCS#12 (.pfx/.p12) containing X.509 certificate + private key
- **Algorithm:** RSA 2048-bit minimum, SHA256
- **Issued by:** Authorized CA in Bolivia (e.g., AC Raíz Bolivia, AC SIN)
- **Validity:** Typically 1-2 years
- **Usage:** Signing invoice XML (enveloped signature)

### 11.2 Storage Strategy

**NEVER store private keys in database or client bundle.**

```
Production:
├── /certs/
│   ├── siat-test.pfx       # TEST environment certificate
│   └── siat-prod.pfx       # PRODUCTION environment certificate
└── .env                    # Certificate passwords (or use secret manager)
```

**Database stores only:**
- Public certificate (PEM) for reference
- Encrypted private key (AES-256-GCM) with password hash
- Metadata: issuer, issued_at, expires_at, environment

### 11.3 Signer Implementation

**File:** `siat-emission-adapter/src/emission/signer.ts`

```typescript
import { Signer as XmlSigner } from 'xml-crypto';
import { readFileSync } from 'fs';
import { pkcs12 } from 'node-forge';
import type { CertificateRecord } from '../database/queries';

export class XmlSignerService {
  private certificates: Map<string, ForgeCertificate> = new Map();
  
  async loadCertificate(record: CertificateRecord): Promise<void> {
    if (this.certificates.has(record.environment)) return;
    
    const pfxBuffer = readFileSync(record.certificate_path);
    const p12 = pkcs12.pkcs12FromAsn1(
      pkcs12.pkcs12FromAsn1(
        forge.asn1.fromDer(pfxBuffer.toString('binary'))
      )
    );
    
    // Decrypt with password (from secure env/secret manager)
    const password = process.env[`SIAT_CERT_PASSWORD_${record.environment}`];
    const bags = p12.getBags({ friendlyName: '', bagType: forge.pki.oids.pkcs8ShroudedKeyBag, password });
    
    const keyBag = bags[forge.pki.oids.pkcs8ShroudedKeyBag]?.[0];
    const certBag = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag]?.[0];
    
    if (!keyBag || !certBag) {
      throw new Error('Invalid PFX: missing key or certificate');
    }
    
    this.certificates.set(record.environment, {
      privateKey: keyBag.key,
      certificate: certBag.cert,
      expiresAt: record.expires_at,
    });
  }
  
  async sign(xml: string, environment: 'TEST' | 'PRODUCTION'): Promise<string> {
    const cert = this.certificates.get(environment);
    if (!cert) throw new Error(`Certificate not loaded for ${environment}`);
    if (new Date() > cert.expiresAt) throw new Error('Certificate expired');
    
    const signer = new XmlSigner({
      prefix: 'ds',
      attrs: { Id: 'Signature' },
      location: { reference: '//*[local-name()="FacturaElectronica"]', action: 'append' },
      existingPrefixes: { 'ds': 'http://www.w3.org/2000/09/xmldsig#' },
    });
    
    signer.keyInfoProvider = () => {
      const certPem = forge.pki.certificateToPem(cert.certificate);
      return `<X509Data><X509Certificate>${certPem.replace(/-----(BEGIN|END) CERTIFICATE-----/g, '').replace(/\n/g, '')}</X509Certificate></X509Data>`;
    };
    
    signer.signingKey = forge.pki.privateKeyToPem(cert.privateKey);
    signer.signatureAlgorithm = 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256';
    signer.digestAlgorithm = 'http://www.w3.org/2001/04/xmlenc#sha256';
    
    return signer.sign(xml);
  }
  
  async verify(xml: string): Promise<boolean> {
    // For testing: verify signature on signed XML
    const verify = new XmlSigner();
    return verify.checkSignature(xml);
  }
}

interface ForgeCertificate {
  privateKey: forge.pki.PrivateKey;
  certificate: forge.pki.Certificate;
  expiresAt: Date;
}
```

### 11.4 Certificate Management UI (Admin)

Add to `StoreSettingsTab.tsx` or new `SiatCertificateTab.tsx`:

- Upload .pfx file (client-side only, send to secure backend endpoint)
- Show certificate info: subject, issuer, valid from/to, environment
- Warn 30 days before expiry
- Separate TEST and PRODUCTION certificates

---

## 12. QR Code Specification

### 12.1 SIAT QR Code Format

```
https://siat.impuestos.gob.bo/consulta?cuf={CUF}&nit={NIT}&fecha={YYYYMMDD}
```

**Parameters:**
- `cuf`: 64-character uppercase hex SHA256
- `nit`: Emisor NIT (numeric)
- `fecha`: Emission date YYYYMMDD

### 12.2 QR Generator Implementation

**File:** `siat-emission-adapter/src/emission/qrGenerator.ts`

```typescript
import QRCode from 'qrcode';

export interface QrParams {
  cuf: string;
  nit: string;
  fecha: string; // YYYY-MM-DD or YYYYMMDD
}

export class QrGenerator {
  private baseUrl = 'https://siat.impuestos.gob.bo/consulta';
  
  generate(params: QrParams): string {
    const fecha = params.fecha.replace(/-/g, ''); // Ensure YYYYMMDD
    const url = `${this.baseUrl}?cuf=${params.cuf}&nit=${params.nit}&fecha=${fecha}`;
    return url;
  }
  
  async generateImage(params: QrParams, options: QRCode.QRCodeToDataURLOptions = {}): Promise<string> {
    const url = this.generate(params);
    return QRCode.toDataURL(url, {
      width: 200,
      margin: 2,
      color: { dark: '#000000', light: '#FFFFFF' },
      ...options,
    });
  }
  
  async generateSvg(params: QrParams, options: QRCode.QRCodeToStringOptions = {}): Promise<string> {
    const url = this.generate(params);
    return QRCode.toString(url, { type: 'svg', ...options });
  }
}
```

### 12.3 Frontend QR Display

**File:** `apps/web/src/components/ui/qr-code.tsx` (new component)

```typescript
import { QRCodeSVG } from 'qrcode.react';

interface QrCodeProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrCode({ value, size = 120, label }: QrCodeProps) {
  return (
    <div className="flex flex-col items-center gap-2">
      <QRCodeSVG value={value} size={size} level="M" includeMargin={true} />
      {label && <p className="text-[10px] text-center text-ink-secondary">{label}</p>}
    </div>
  );
}
```

---

## 13. SIN Web Service Integration

### 13.1 Service Contract (SOAP)

Based on SIN WSDL, the main operations are:

```typescript
// siat-emission-adapter/src/sin/types.ts

interface RecepcionFacturaRequest {
  nit: string;
  cufd: string;
  facturaXml: string; // Base64 encoded signed XML
}

interface RecepcionFacturaResponse {
  codigoEstado: number;
  mensaje: string;
  cuf: string;
  fechaRecepcion: string; // YYYY-MM-DD
  horaRecepcion: string;  // HH:MM:SS
  factura: {
    numero: number;
    texto: string;
  };
}

interface AnulacionFacturaRequest {
  nit: string;
  cuf: string;
  motivo: string;
  solicitaAnulacion: boolean;
}

interface ConsultaCufdRequest {
  nit: string;
  cufd: string;
}

interface RecepcionEventoSignificativoRequest {
  nit: string;
  cufd: string;
  codigoEvento: string; // '1'=Inicio, '2'=Fin
  fechaInicio: string;
  horaInicio: string;
  fechaFin?: string;
  horaFin?: string;
  descripcion: string;
}

interface EnvioReporteDiarioRequest {
  nit: string;
  cufd: string;
  fecha: string; // YYYY-MM-DD
  facturasEmitidas: number;
  facturasAnuladas: number;
  montoTotal: number;
  montosPorFormaPago: { codigoFormaPago: number; monto: number }[];
  contingencia?: {
    facturasContingencia: number;
    montoContingencia: number;
  };
}
```

### 13.2 Real SIN Client Implementation

**File:** `siat-emission-adapter/src/sin/realClient.ts`

```typescript
import soap from 'strong-soap';
import { readFileSync } from 'fs';
import type { SINClient } from './types';

export class RealSiatClient implements SINClient {
  private client: soap.Client | null = null;
  private wsdlUrl: string;
  
  constructor(private config: { baseUrl: string; certPath: string; certPassword: string }) {
    this.wsdlUrl = `${config.baseUrl}?wsdl`;
  }
  
  async initialize(): Promise<void> {
    // Load certificate for mutual TLS
    const cert = readFileSync(this.config.certPath);
    const password = this.config.certPassword;
    
    this.client = await soap.createClientAsync(this.wsdlUrl, {
      wsdl_options: {
        cert: cert,
        key: cert,
        passphrase: password,
        rejectUnauthorized: process.env.NODE_ENV === 'production',
      },
    });
    
    // Add security headers if needed
    this.client.addSoapHeader({ /* WS-Security if required */ });
  }
  
  async emitirFactura(params: EmitirFacturaParams): Promise<EmitirFacturaResponse> {
    if (!this.client) await this.initialize();
    
    const args = {
      SolicitudServicioRecepcionFactura: {
        nit: params.nit,
        cufd: params.cufd,
        facturaXml: Buffer.from(params.facturaXml).toString('base64'),
      },
    };
    
    const [result] = await this.client.RecepcionFacturaAsync(args);
    return this.parseResponse(result.RespuestaServicioRecepcionFactura);
  }
  
  async anularFactura(params: AnulacionFacturaParams): Promise<AnulacionFacturaResponse> {
    if (!this.client) await this.initialize();
    
    const args = {
      SolicitudServicioAnulacionFactura: {
        nit: params.nit,
        cuf: params.cuf,
        motivo: params.motivo,
        solicitaAnulacion: params.solicitaAnulacion,
      },
    };
    
    const [result] = await this.client.AnuacionFacturaAsync(args);
    return this.parseAnulacionResponse(result.RespuestaServicioAnulacionFactura);
  }
  
  // ... other methods
  
  private parseResponse(response: any): EmitirFacturaResponse {
    return {
      codigoEstado: parseInt(response.codigoEstado),
      mensaje: response.mensaje,
      cuf: response.cuf,
      fechaRecepcion: response.fechaRecepcion,
      horaRecepcion: response.horaRecepcion,
      factura: {
        numero: parseInt(response.factura.numero),
        texto: response.factura.texto,
      },
    };
  }
}
```

### 13.3 Mock Client (for testing)

**File:** `siat-emission-adapter/src/sin/mockClient.ts`

```typescript
import axios from 'axios';
import type { SINClient } from './types';

export class MockSiatClient implements SINClient {
  constructor(private baseUrl: string) {}
  
  async emitirFactura(params: EmitirFacturaParams): Promise<EmitirFacturaResponse> {
    const response = await axios.post(`${this.baseUrl}/factura/emitir`, {
      nit: params.nit,
      cufd: params.cufd,
      facturaXml: Buffer.from(params.facturaXml).toString('base64'),
      mockMode: true,
    });
    return response.data;
  }
  
  // ... other methods delegate to mock service
}
```

---

## 14. CUFD Management

### 14.1 CUFD Lifecycle

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐     ┌──────────────┐
│  REQUEST    │────▶│    ACTIVE    │────▶│  EXHAUSTED  │     │   EXPIRED    │
│  (Solicitar)│     │  (Vigente)   │     │ (Max fact.) │     │ (Fecha pas.) │
└─────────────┘     └──────────────┘     └─────────────┘     └──────────────┘
                           │                    │                    │
                           ▼                    ▼                    ▼
                    ┌──────────────┐     ┌─────────────┐     ┌──────────────┐
                    │   USING      │     │  REQUEST    │     │  REQUEST NEW │
                    │  (Emitiendo) │     │  NEW CUFD   │     │  CUFD        │
                    └──────────────┘     └─────────────┘     └──────────────┘
```

### 14.2 CUFD Manager Implementation

**File:** `siat-emission-adapter/src/cufd/manager.ts`

```typescript
export class CufdManager {
  private supabase: SupabaseClient;
  private siatClient: SINClient;
  
  async getActiveCufd(environment: 'TEST' | 'PRODUCTION'): Promise<CufdRecord> {
    // 1. Check database for active CUFD
    const { data: cufd } = await this.supabase
      .from('siat_cufd')
      .select('*')
      .eq('environment', environment)
      .eq('status', 'ACTIVE')
      .gt('valid_to', new Date().toISOString())
      .order('valid_to', { ascending: false })
      .limit(1)
      .maybeSingle();
    
    if (cufd && (cufd.max_invoices === null || cufd.issued_count < cufd.max_invoices)) {
      return cufd;
    }
    
    // 2. No valid CUFD - request new one
    return this.requestNewCufd(environment);
  }
  
  async requestNewCufd(environment: 'TEST' | 'PRODUCTION'): Promise<CufdRecord> {
    const settings = await this.getSiatSettings();
    
    const response = await this.siatClient.solicitarCufd({
      nit: settings.nit!,
      sucursal: settings.branch_code,
      puntoVenta: settings.pos_code,
      modalidad: settings.modality === 'ELECTRONIC_ONLINE' ? 'ELECTRONICA_EN_LINEA' : 'INFORMATICA_EN_LINEA',
      ambiente: environment,
      fechaSolicitud: new Date().toISOString().split('T')[0],
    });
    
    if (response.codigoEstado !== 200) {
      throw new Error(`Failed to obtain CUFD: ${response.mensaje}`);
    }
    
    // Mark previous CUFDs as UNUSED_REPORTED
    await this.supabase
      .from('siat_cufd')
      .update({ status: 'UNUSED_REPORTED' })
      .eq('environment', environment)
      .eq('status', 'ACTIVE');
    
    // Insert new CUFD
    const { data: newCufd } = await this.supabase
      .from('siat_cufd')
      .insert({
        code: response.cufd.codigo,
        pos_code: settings.pos_code,
        modality: settings.modality,
        environment,
        valid_from: new Date().toISOString(),
        valid_to: this.parseCufdExpiry(response.cufd.fechaVigencia, response.cufd.horaVigencia),
        max_invoices: response.cufd.numeroFacturas,
        issued_count: 0,
        status: 'ACTIVE',
        raw_response: response,
      })
      .select()
      .single();
    
    return newCufd;
  }
  
  async incrementIssuedCount(cufdId: string): Promise<void> {
    const { data: cufd } = await this.supabase
      .from('siat_cufd')
      .update({ issued_count: this.supabase.raw('issued_count + 1') })
      .eq('id', cufdId)
      .select('issued_count, max_invoices')
      .single();
    
    // Check if exhausted
    if (cufd.max_invoices && cufd.issued_count >= cufd.max_invoices) {
      await this.supabase
        .from('siat_cufd')
        .update({ status: 'EXHAUSTED' })
        .eq('id', cufdId);
    }
  }
  
  // Scheduled job: check CUFD expiry daily
  async checkAndRenewExpiring(): Promise<void> {
    const environments: ('TEST' | 'PRODUCTION')[] = ['TEST', 'PRODUCTION'];
    
    for (const env of environments) {
      const { data: cufd } = await this.supabase
        .from('siat_cufd')
        .select('*')
        .eq('environment', env)
        .eq('status', 'ACTIVE')
        .lt('valid_to', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()) // Expiring in 24h
        .maybeSingle();
      
      if (cufd) {
        console.log(`CUFD ${cufd.code} expiring soon, requesting renewal...`);
        await this.requestNewCufd(env);
      }
    }
  }
}
```

---

## 15. Contingency & Offline Mode

### 15.1 Contingency Triggers

| Condition | Event Code | Description |
|-----------|------------|-------------|
| No internet | 1 | Start contingency |
| SIN service unavailable | 1 | Start contingency |
| Power outage | 1 | Start contingency |
| Internet restored | 2 | End contingency |
| SIN service restored | 2 | End contingency |

### 15.2 Contingency Implementation

**File:** `siat-emission-adapter/src/contingency/detector.ts`

```typescript
export class ContingencyDetector {
  private isOffline = false;
  private lastCheck = Date.now();
  
  async checkConnectivity(): Promise<boolean> {
    try {
      // Ping SIN health endpoint or DNS
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      
      await fetch('https://siat.impuestos.gob.bo/ws/servicioFacturacion?wsdl', {
        method: 'HEAD',
        signal: controller.signal,
      });
      
      clearTimeout(timeout);
      return true;
    } catch {
      return false;
    }
  }
  
  async monitor(): Promise<void> {
    const online = await this.checkConnectivity();
    
    if (!online && !this.isOffline) {
      // Transition to offline
      this.isOffline = true;
      await this.reportContingencyStart();
    } else if (online && this.isOffline) {
      // Transition to online
      this.isOffline = false;
      await this.reportContingencyEnd();
      await this.syncContingencyInvoices();
    }
    
    this.lastCheck = Date.now();
  }
  
  private async reportContingencyStart(): Promise<void> {
    const settings = await this.getSiatSettings();
    const cufd = await this.getActiveCufd(settings.environment);
    
    await this.siatClient.recepcionEventoSignificativo({
      nit: settings.nit!,
      cufd: cufd.code,
      codigoEvento: '1', // Inicio contingencia
      fechaInicio: new Date().toISOString().split('T')[0],
      horaInicio: new Date().toLocaleTimeString('es-BO', { hour12: false, timeZone: 'America/La_Paz' }),
      descripcion: 'Pérdida de conectividad con SIN',
    });
    
    // Log in database
    await this.supabase.from('siat_contingency_events').insert({
      event_code: '1',
      description: 'Pérdida de conectividad con SIN',
      started_at: new Date().toISOString(),
      status: 'OPEN',
    });
  }
  
  private async syncContingencyInvoices(): Promise<void> {
    // Find all invoices emitted during contingency
    const { data: invoices } = await this.supabase
      .from('siat_invoices')
      .select('*')
      .eq('status', 'CONTINGENCY')
      .eq('environment', this.currentEnvironment);
    
    for (const invoice of invoices ?? []) {
      // Re-emit to SIN
      await this.reemitContingencyInvoice(invoice);
    }
  }
}
```

### 15.3 Frontend Offline Indicator

**File:** `apps/web/src/components/ui/connection-status.tsx`

```typescript
export function ConnectionStatus() {
  const [isOnline, setIsOnline] = useState(true);
  
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Periodic SIN connectivity check
    const interval = setInterval(async () => {
      try {
        await fetch('/api/health/siat', { method: 'HEAD' });
        setIsOnline(true);
      } catch {
        setIsOnline(false);
      }
    }, 60000);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);
  
  return (
    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold ${
      isOnline ? 'bg-success-bg text-success-text' : 'bg-danger-bg text-danger-text'
    }`}>
      <span className="size-[6px] rounded-full bg-current" />
      {isOnline ? 'SIN Conectado' : 'Modo Contingencia'}
    </div>
  );
}
```

---

## 16. Daily Report Generation

### 16.1 Report Structure

```typescript
interface DailyReportData {
  fecha: string;                    // YYYY-MM-DD
  environment: 'TEST' | 'PRODUCTION';
  cufdId: string;
  facturasEmitidas: number;
  facturasAnuladas: number;
  montoTotal: number;
  montosPorFormaPago: {
    codigoFormaPago: number;        // 1=Efectivo, 2=Tarjeta, etc.
    monto: number;
  }[];
  contingencia?: {
    facturasContingencia: number;
    montoContingencia: number;
  };
}
```

### 16.2 Generator Implementation

**File:** `siat-emission-adapter/src/dailyReport/generator.ts`

```typescript
export class DailyReportGenerator {
  async generateReport(date: Date, environment: 'TEST' | 'PRODUCTION'): Promise<DailyReportData> {
    const fecha = date.toISOString().split('T')[0];
    const startOfDay = `${fecha}T00:00:00.000Z`;
    const endOfDay = `${fecha}T23:59:59.999Z`;
    
    // Get active CUFD for the day
    const { data: cufd } = await this.supabase
      .from('siat_cufd')
      .select('id')
      .eq('environment', environment)
      .lte('valid_from', endOfDay)
      .gte('valid_to', startOfDay)
      .order('valid_from', { ascending: false })
      .limit(1)
      .maybeSingle();
    
    // Get invoices for the day
    const { data: invoices } = await this.supabase
      .from('siat_invoices')
      .select('*, sale_payments(method, amount)')
      .eq('environment', environment)
      .gte('issued_at', startOfDay)
      .lte('issued_at', endOfDay);
    
    const facturasEmitidas = invoices?.filter(i => i.status === 'ISSUED').length ?? 0;
    const facturasAnuladas = invoices?.filter(i => i.status === 'VOIDED').length ?? 0;
    const facturasContingencia = invoices?.filter(i => i.status === 'CONTINGENCY').length ?? 0;
    
    const montoTotal = invoices
      ?.filter(i => i.status === 'ISSUED')
      .reduce((sum, i) => sum + Number(i.monto_total), 0) ?? 0;
    
    const montoContingencia = invoices
      ?.filter(i => i.status === 'CONTINGENCY')
      .reduce((sum, i) => sum + Number(i.monto_total), 0) ?? 0;
    
    // Aggregate by payment method
    const paymentMap = new Map<number, number>();
    invoices?.filter(i => i.status === 'ISSUED').forEach(invoice => {
      invoice.sale_payments?.forEach((p: any) => {
        const code = this.mapPaymentMethod(p.method);
        paymentMap.set(code, (paymentMap.get(code) ?? 0) + Number(p.amount));
      });
    });
    
    return {
      fecha,
      environment,
      cufdId: cufd?.id ?? '',
      facturasEmitidas,
      facturasAnuladas,
      montoTotal,
      montosPorFormaPago: Array.from(paymentMap.entries()).map(([codigo, monto]) => ({
        codigoFormaPago: codigo,
        monto,
      })),
      contingencia: facturasContingencia > 0 ? {
        facturasContingencia,
        montoContingencia,
      } : undefined,
    };
  }
  
  private mapPaymentMethod(method: string): number {
    const map: Record<string, number> = { CASH: 1, CARD: 2, QR: 3, TRANSFER: 4 };
    return map[method] ?? 1;
  }
}
```

### 16.3 Scheduler

```typescript
// Runs at 23:50 Bolivia time daily
cron.schedule('50 23 * * *', async () => {
  const report = await generator.generateReport(new Date(), 'PRODUCTION');
  await sender.sendReport(report);
  
  // Save to database
  await supabase.from('siat_daily_reports').upsert({
    report_date: report.fecha,
    environment: report.environment,
    cufd_id: report.cufdId,
    invoices_issued: report.facturasEmitidas,
    invoices_not_issued: report.facturasAnuladas,
    total_amount: report.montoTotal,
    amounts_by_payment_method: report.montosPorFormaPago,
    contingency_summary: report.contingencia ?? {},
    submitted_at: new Date().toISOString(),
  });
}, { timezone: 'America/La_Paz' });
```

---

## 17. Testing Strategy

### 17.1 Test Pyramid

```
                    ┌─────────────┐
                    │   E2E       │  ← 5-10 tests (full workflow)
                    │   (Playwright)│
                 ┌──┴─────────────┴──┐
              ┌──┴───────────────────┴──┐
           ┌──┴─────────────────────────┴──┐
           │     Integration Tests         │  ← 20-30 tests (components)
           │   (Vitest + MSW + Testcont.)  │
        ┌──┴────────────────────────────────┴──┐
     ┌──┴────────────────────────────────────────┴──┐
     │           Unit Tests                          │  ← 100+ tests (functions)
     │      (Vitest, isolated functions)             │
     └────────────────────────────────────────────────┘
```

### 17.2 Key Test Scenarios

#### Unit Tests (packages/siat-core, siat-emission-adapter)
- CUF generation with various inputs
- XML building with edge cases (special chars, empty fields)
- QR code URL generation
- Payment method mapping
- Document type mapping
- Unit code mapping
- Certificate loading/expiry
- Retry policy (exponential backoff)

#### Integration Tests (siat-emission-adapter)
- Queue processor: claim → process → complete
- Queue processor: failure → retry → dead letter
- CUFD request → store → retrieve
- CUFD auto-renewal before expiry
- Mock SIAT service: emit → response → store
- Daily report generation with various invoice states
- Contingency detection → reporting → sync

#### E2E Tests (Playwright)
- Complete sale flow: POS → Payment → SIAT emission → Receipt with CUF/QR
- SIAT mode toggle in admin → subsequent sales use SIAT
- CUFD expiry warning in admin
- Contingency mode: offline sale → online sync
- Certificate expiry warning
- Anulación flow: void invoice → SIN anulación

### 17.3 Test Infrastructure

```yaml
# docker-compose.test.yml
services:
  mock-siat:
    build: ./mock-siat-service
    ports:
      - "3001:3001"
    environment:
      - MOCK_CONFIG={"latency":{"min":10,"max":50},"errorRate":0}
  
  siat-adapter:
    build: ./siat-emission-adapter
    environment:
      - SIAT_MODE=mock
      - SIAT_MOCK_BASE_URL=http://mock-siat:3001/mock-siat
      - SUPABASE_URL=http://supabase:54321
    depends_on:
      - mock-siat
      - supabase
  
  supabase:
    image: supabase/postgres:15
    # ... local Supabase setup
```

---

## 18. Implementation Phases

### Phase 1: Foundation & Mock Service (Week 1-2)
**Goal:** Working mock SIAT service + shared CUF/XML/QR libraries

| Task | Description | Deliverable |
|------|-------------|-------------|
| 1.1 | Create `packages/siat-core` with CUF, XML types, QR | NPM package |
| 1.2 | Build Mock SIAT Service (REST API) | `mock-siat-service/` running on :3001 |
| 1.3 | Unit tests for CUF generation | 100% coverage |
| 1.4 | Unit tests for XML builder | Valid SIAT XML output |
| 1.5 | Integration test: Mock service responds to all endpoints | Postman collection |

### Phase 2: Emission Adapter Core (Week 2-3)
**Goal:** Process emission queue with mock SIAT

| Task | Description | Deliverable |
|------|-------------|-------------|
| 2.1 | Create `siat-emission-adapter` project structure | Repo with TypeScript config |
| 2.2 | Implement queue processor (claim → process → complete) | Working processor |
| 2.3 | Implement CUF generator (shared from siat-core) | `cufGenerator.ts` |
| 2.4 | Implement XML builder for Factura | `xmlBuilder.ts` |
| 2.5 | Implement Mock SIAT client | `mockClient.ts` |
| 2.6 | Implement QR generator | `qrGenerator.ts` |
| 2.7 | End-to-end test: Sale → Queue → Mock SIAT → siat_invoices | Integration test |

### Phase 3: Database Integration (Week 3)
**Goal:** Connect adapter to Supabase, enable SIAT mode

| Task | Description | Deliverable |
|------|-------------|-------------|
| 3.1 | Create migration for new tables (certificates, queue, retry_log) | Migration file |
| 3.2 | Modify `post_sale` to allow SIAT mode (remove block) | Updated migration 000005 |
| 3.3 | Add trigger to enqueue emission on SIAT sale | `enqueue_siat_emission()` |
| 3.4 | Add `get_active_cufd()` and `claim_emission_jobs()` RPCs | Database functions |
| 3.5 | Implement CUFD manager (request, store, renew) | `cufd/manager.ts` |
| 3.6 | Implement certificate loading (file-based for now) | `signer.ts` with test cert |

### Phase 4: Frontend Integration (Week 4)
**Goal:** POS works in SIAT mode, receipt shows CUF/QR

| Task | Description | Deliverable |
|------|-------------|-------------|
| 4.1 | Add customer selection in PaymentDialog for SIAT mode | Updated `PaymentDialog.tsx` |
| 4.2 | Validate customer has doc_type/number for SIAT | Client-side validation |
| 4.3 | Update ReceiptPage to show CUF, QR, invoice number | Updated `ReceiptPage.tsx` |
| 4.4 | Add SIAT status badge (ISSUED/CONTINGENCY/REJECTED) | New badge component |
| 4.5 | Add connection status indicator (SIN online/offline) | `ConnectionStatus` component |
| 4.6 | Admin: CUFD monitoring dashboard | New admin tab |

### Phase 5: Advanced Features (Week 5)
**Goal:** Production readiness

| Task | Description | Deliverable |
|------|-------------|-------------|
| 5.1 | Implement digital signature (xml-crypto) | `signer.ts` with real cert |
| 5.2 | Implement Real SIN client (SOAP) | `realClient.ts` |
| 5.3 | Contingency detection & reporting | `contingency/detector.ts` |
| 5.4 | Contingency invoice sync on reconnect | `contingency/sync.ts` |
| 5.5 | Daily report generation & submission | `dailyReport/*` |
| 5.6 | Anulación flow (void invoice) | `voidInvoice` in processor |
| 5.7 | Nota de Crédito/Débito (corrección) | `emitCorrection` in processor |

### Phase 6: Testing & Documentation (Week 6)
**Goal:** Production-ready with full test coverage

| Task | Description | Deliverable |
|------|-------------|-------------|
| 6.1 | E2E tests for all critical flows | Playwright test suite |
| 6.2 | Load test: 100 concurrent emissions | k6/Gatling script |
| 6.3 | Security audit: cert handling, queue security | Audit report |
| 6.4 | Documentation: API, deployment, operations | `docs/operations/` |
| 6.5 | Runbook: common issues, troubleshooting | `RUNBOOK.md` |

---

## 19. Security Considerations

### 19.1 Certificate Management
- ✅ Private keys **never** in database, repo, or client bundle
- ✅ Store .pfx files on server filesystem with restricted permissions (600)
- ✅ Passwords in environment variables or secret manager (AWS Secrets Manager, Vault)
- ✅ Separate certificates for TEST and PRODUCTION
- ✅ Monitor expiry (alert at 30, 14, 7 days)

### 19.2 Queue Security
- ✅ Use `FOR UPDATE SKIP LOCKED` for concurrent workers
- ✅ Service role key only in adapter (not frontend)
- ✅ Idempotency via `idempotency_key` on sales
- ✅ Max retry limits to prevent infinite loops

### 19.3 Data Validation
- ✅ Validate all SIAT settings before emission
- ✅ Sanitize XML output (escape special chars)
- ✅ Verify CUF matches generated value before saving
- ✅ Verify QR URL format

### 19.4 Network Security
- ✅ mTLS for SIN communication (mutual authentication)
- ✅ Mock service only binds to localhost in dev
- ✅ Adapter only outbound connections (no inbound ports)

---

## 20. Deployment & Production Readiness

### 20.1 Docker Deployment

```dockerfile
# siat-emission-adapter/Dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/package.json ./

# Certificates mounted at runtime
VOLUME ["/certs"]

USER nodejs
CMD ["node", "dist/index.js"]
```

```yaml
# docker-compose.prod.yml
services:
  siat-emission-adapter:
    image: ferreteria/siat-emission-adapter:latest
    restart: unless-stopped
    environment:
      - NODE_ENV=production
      - SIAT_MODE=real
      - SIAT_REAL_BASE_URL=https://siat.impuestos.gob.bo/ws/servicioFacturacion
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
      - SIAT_CERT_PASSWORD_TEST=${SIAT_CERT_PASSWORD_TEST}
      - SIAT_CERT_PASSWORD_PROD=${SIAT_CERT_PASSWORD_PROD}
    volumes:
      - ./certs:/certs:ro
    deploy:
      resources:
        limits:
          memory: 512M
        reservations:
          memory: 256M
```

### 20.2 Systemd Service (Alternative)

```ini
# /etc/systemd/system/siat-emission-adapter.service
[Unit]
Description=SIAT Emission Adapter
After=network.target

[Service]
Type=simple
User=siat-adapter
WorkingDirectory=/opt/siat-emission-adapter
ExecStart=/usr/bin/node dist/index.js
Restart=on-failure
RestartSec=10
EnvironmentFile=/opt/siat-emission-adapter/.env
# Certificates
Environment=SIAT_CERT_PATH=/etc/siat/certs
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

### 20.3 Monitoring & Alerting

| Metric | Alert Threshold | Action |
|--------|-----------------|--------|
| Queue depth > 100 | Warning | Scale adapter workers |
| Queue processing time > 30s | Warning | Check SIN latency |
| CUFD expires in < 24h | Critical | Manual renewal or check auto-renew |
| Certificate expires in < 7d | Critical | Renew certificate |
| Failed emissions > 5/min | Critical | Check SIN status, check logs |
| Contingency active > 1h | Warning | Investigate connectivity |

### 20.4 Runbook: Common Operations

| Operation | Command |
|-----------|---------|
| View adapter logs | `journalctl -u siat-emission-adapter -f` |
| Check queue status | `psql -c "SELECT status, count(*) FROM siat_emission_queue GROUP BY status;"` |
| Manually request CUFD | `curl -X POST http://localhost:3001/mock-siat/cufd/solicitar ...` |
| Re-process failed queue items | `psql -c "UPDATE siat_emission_queue SET status='PENDING', attempts=0 WHERE status='FAILED';"` |
| View daily report | `psql -c "SELECT * FROM siat_daily_reports ORDER BY report_date DESC LIMIT 7;"` |
| Check certificate expiry | `openssl pkcs12 -in /certs/siat-prod.pfx -nokeys -clcerts \| openssl x509 -noout -dates` |

---

## Appendix A: SIAT Code Mappings (Reference)

### Payment Methods (Código Forma de Pago)
| Código | Descripción |
|--------|-------------|
| 1 | Efectivo |
| 2 | Tarjeta de Crédito/Débito |
| 3 | QR |
| 4 | Transferencia Bancaria |
| 5 | Cheque |
| 6 | Tarjeta de Crédito |
| 7 | Tarjeta de Débito |
| 8 | Otros |

### Document Types (Tipo Documento Identidad)
| Código | Descripción |
|--------|-------------|
| 1 | Carné de Identidad (CI) |
| 2 | NIT |
| 3 | Pasaporte |
| 4 | Carné de Extranjería |
| 5 | Otro |

### Invoice Types (Tipo Factura)
| Código | Descripción |
|--------|-------------|
| 1 | Factura |
| 2 | Nota de Crédito |
| 3 | Nota de Débito |

### Modalidad
| Código | Descripción |
|--------|-------------|
| 1 | Electrónica en Línea |
| 2 | Computarizada en Línea |

### Event Types (Evento Significativo)
| Código | Descripción |
|--------|-------------|
| 1 | Inicio de Contingencia |
| 2 | Fin de Contingencia |

### Monedas
| Código | Descripción |
|--------|-------------|
| 1 | Boliviano (BOB) |
| 2 | Dólar Americano (USD) |

---

## Appendix B: File Checklist for Implementation

### New Files to Create
```
packages/
├── siat-core/
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts
│   │   ├── cuf.ts
│   │   ├── cuf.test.ts
│   │   ├── xml-types.ts
│   │   ├── qr.ts
│   │   └── mappings.ts
│   └── README.md

mock-siat-service/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts
│   ├── routes/
│   ├── services/
│   ├── types/
│   └── utils/
└── README.md

siat-emission-adapter/
├── package.json
├── tsconfig.json
├── .env.example
├── Dockerfile
├── src/
│   ├── index.ts
│   ├── config/
│   ├── queue/
│   ├── emission/
│   ├── sin/
│   ├── cufd/
│   ├── dailyReport/
│   ├── contingency/
│   ├── database/
│   └── utils/
└── README.md

supabase/migrations/
├── 20261211000001_siat_certificates.sql
├── 20261211000002_siat_emission_queue.sql
├── 20261211000003_siat_post_sale_allow.sql
└── 20261211000004_siat_rpc_functions.sql

apps/web/src/
├── features/sales/
│   ├── components/
│   │   ├── CustomerSelector.tsx (new)
│   │   ├── SiatStatusBadge.tsx (new)
│   │   └── QrCode.tsx (new)
│   ├── hooks/
│   │   └── useSiatInvoice.ts (new)
│   ├── api.ts (modified)
│   ├── queries.ts (modified)
│   ├── types.ts (modified)
│   ├── PaymentDialog.tsx (modified)
│   └── ReceiptPage.tsx (modified)
├── components/ui/
│   ├── connection-status.tsx (new)
│   └── qr-code.tsx (new)
└── features/admin/
    └── components/
        └── SiatCertificateTab.tsx (new)
```

### Modified Files
```
supabase/migrations/20261210000005_cpp_and_billing_functions.sql (remove SIAT block)
apps/web/src/features/sales/PaymentDialog.tsx (customer selection for SIAT)
apps/web/src/features/sales/ReceiptPage.tsx (show CUF/QR)
apps/web/src/features/admin/components/StoreSettingsTab.tsx (add certificate tab link)
apps/web/src/lib/i18n.ts (add SIAT translation keys)
```

---

## Appendix C: Environment Variables Reference

### Mock SIAT Service
```bash
PORT=3001
MOCK_CONFIG='{"latency":{"min":10,"max":50},"errorRate":0,"cufd":{"validDays":30,"maxInvoices":1000}}'
STORAGE=memory
```

### Emission Adapter
```bash
NODE_ENV=development
LOG_LEVEL=debug
TZ=America/La_Paz

SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...

SIAT_MODE=mock
SIAT_MOCK_BASE_URL=http://localhost:3001/mock-siat
SIAT_REAL_BASE_URL=https://siat.impuestos.gob.bo/ws/servicioFacturacion

# Certificates (REAL mode)
SIAT_CERT_PATH_TEST=/certs/siat-test.pfx
SIAT_CERT_PASSWORD_TEST=testpass
SIAT_CERT_PATH_PROD=/certs/siat-prod.pfx
SIAT_CERT_PASSWORD_PROD=prodpass

QUEUE_POLL_INTERVAL_MS=5000
QUEUE_MAX_CONCURRENT=3
QUEUE_MAX_RETRIES=5
QUEUE_RETRY_BASE_DELAY_MS=30000

CUFD_CHECK_INTERVAL_MINUTES=30
CUFD_RENEW_BEFORE_EXPIRY_HOURS=24

DAILY_REPORT_TIME=23:50
DAILY_REPORT_TIMEZONE=America/La_Paz
```

---

## Summary

This specification provides a **complete, implementable plan** for SIAT Bolivia electronic invoicing. Key highlights:

1. **Mock-first approach**: Develop/test everything without a real NIT
2. **Separation of concerns**: Emission adapter is a standalone service
3. **Security by design**: Private keys never leave server, certificates managed properly
4. **Production-ready**: Contingency, retries, monitoring, daily reports all specified
5. **Phased implementation**: 6 weeks to production, each phase delivers value

The mock service enables immediate development. When the NIT is obtained, only the SIN client and certificate configuration change—the core logic remains identical.

**Next Step:** Begin Phase 1 by creating the `packages/siat-core` shared library and `mock-siat-service`.