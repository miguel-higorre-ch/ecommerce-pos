# @storeops/shared

Shared TypeScript types and helpers for StoreOps applications.

## Build

```bash
npm run build --workspace @storeops/shared
```

The build emits JavaScript and declarations to `dist/`.

## Generate Supabase types

With the local Supabase stack running:

```bash
npm run types:gen
```

This writes generated database types to `src/database.types.ts`.

## Use from an app

```ts
import type { Example } from '@storeops/shared'
```
