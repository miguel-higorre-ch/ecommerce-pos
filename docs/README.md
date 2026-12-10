# Small Hardware Store Management System — Documentation Pack

This package contains the planning and delivery documentation for a small hardware store management application.

## Recommended direction
Build an **internal-first responsive management application**. A customer-facing product catalog and online ordering can be added after the store's core operations are reliable.

## Proposed stack
- Frontend: React + TypeScript + Vite
- UI: Tailwind CSS + shadcn/ui
- Hosting: AWS Amplify Hosting
- Structured database: Supabase PostgreSQL
- Authentication: Supabase Auth
- Access control: PostgreSQL Row Level Security (RLS), plus application role checks
- Transactions: AWS Lambda behind API Gateway (HTTP API); simple CRUD via supabase-js with RLS
- File storage: Amazon S3 (private bucket) for product images and uploaded files (not as the database)
- Repository: GitHub monorepo
- CI: GitHub Actions; Amplify Hosting branch previews

## Documents
1. `requirements/SRS.md` — scope, requirements, use cases, user journeys, NFRs
2. `requirements/Project-Plan.md` — phases, schedule, estimates, roles, change control
3. `requirements/Current-State-and-Gap-Analysis.md` — assumptions and discovery checklist
4. `design/SDD-TDD.md` — architecture, database model, security, interfaces, deployment
5. `design/FDD.md` — functional workflows and rules
6. `testing/Test-Plan-and-Test-Cases.md` — testing strategy and test cases
7. `testing/UAT-and-Acceptance-Criteria.md` — acceptance criteria and sign-off template
8. `implementation/User-Manual.md` — initial end-user guide
9. `implementation/Technical-and-Administration-Manual.md` — setup and administration guide
10. `implementation/Deployment-and-Rollback-Plan.md` — release procedure and rollback
11. `training/Training-Plan.md` — employee training outline
12. `prompts/Project-Implementation-Prompt.md` — starter prompt for an AI coding agent
13. `phase-0/` — implementation backlog, UI route map, ERD and migration plan, permission matrix, ADR, open questions

## Important assumptions / decisions to validate
- One store location initially; multi-branch support is future scope.
- All user-facing UI text, messages, and receipts must be in Spanish. English translation is optional and not part of MVP.
- Currency is Bolivianos (Bs), but currency configuration should not be hard-coded.
- No official tax/invoice integration is assumed. Validate local invoicing obligations before production.
- Payment transactions are initially recorded, not processed by a payment gateway.
- Inventory uses product units and supports fractional quantities for products sold by length, weight, or volume.
- The application must work on desktop and tablet; mobile-responsive support is desirable.
- Supabase is the system of record; Amazon S3 stores files.
- Deployment targets **$0/month** on the AWS Free Tier (Amplify Hosting + Lambda/API Gateway + S3) and Supabase free plan. Most AWS allowances expire after 12 months; paid services (Route 53, NAT Gateway, WAF, provisioned concurrency) are excluded.
- MVP must not allow deleting posted sales or stock movements. Corrections use reversals/adjustments.
- Estimates are indicative and assume one developer with AI-assisted implementation and a stakeholder available for decisions and UAT.

## How to use
Treat these documents as a baseline, not final approval. Confirm assumptions with the store owner, revise scope and estimates, then approve the SRS and MVP acceptance criteria before implementation.
