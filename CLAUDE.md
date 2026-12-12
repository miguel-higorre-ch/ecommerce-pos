# Reglas del proyecto (obligatorias)

Proyecto: e-commerce para ferretería integrado a POS + Inventario (Supabase). Monorepo npm workspaces.
Stack: React 19, TypeScript 5.9, Vite 8, React Router 7, TanStack Query 5, Supabase (Postgres 17, Auth, RPC, Realtime, Storage), handler Lambda/API Gateway, Amplify.

1. Lee primero docs/plans/PLAN_ECOMMERCE_FERRETERIA.md: secciones 0, 2 (decisiones D-01..D-14) y la tarea asignada. No contradigas las decisiones; si crees que una debe cambiar, detente y propón el cambio.
2. No inventes tablas, columnas, rutas ni endpoints. Léelos de supabase/migrations y de los tipos generados. Si falta información, pregunta y detente.
3. Trabaja SOLO la tarea asignada. No refactorices ni "mejores" código fuera de alcance.
4. Seguridad: el storefront usa solo la anon key; nunca la service_role. anon no accede directo a tablas; solo vistas públicas y RPC. Precios y totales se recalculan siempre en servidor. Montos en numeric(12,2), nunca float.
5. Toda migración es nueva (nunca editar migraciones aplicadas), reversible y probada en limpio con `supabase db reset`.
6. TypeScript estricto, sin `any`. Usa tipos generados de Supabase y packages/shared.
7. Escribe pruebas para cada criterio de aceptación. Ejecuta lint, typecheck, build y pruebas antes de terminar; reporta resultados reales, no supuestos.
8. Commits pequeños y en inglés (Conventional Commits). Rama por tarea: feat/<ID>-<slug>.
9. Al terminar: marca la tarea en el plan (sección 13 y 14), y entrega un resumen con: qué hiciste, archivos tocados, cómo probarlo, riesgos y supuestos pendientes.
10. No ejecutes comandos contra producción ni uses credenciales reales.
