

## Prompt

I want to overhaul the user interface across the Clique / CvSU Computer Science organization system. Work in the existing repository; do not scaffold a replacement app.

### Product areas in scope

Redesign these areas as one cohesive experience:

- Dashboard: `/dashboard`
- Timeline: `/timeline`
- Team workload: `/team`
- Events: `/events`
- Member roster: `/roster`
- Committees: `/committees/[slug]`
- Governance: the relevant finance, property, secretariat, bulletin, grievance, partner, wiki, and audit pages
- Admin: `/admin`, `/admin/terms`, `/admin/officers`, and `/admin/login-failures`

The shared navigation and responsive application frame are part of the work. Inspect `src/components/app-shell.tsx` before changing navigation or layout. Relevant page implementations are under `src/app/`.

### Repository context

- Next.js **16.5.1** App Router, React **19**, TypeScript, and Tailwind CSS **4**
- Existing shared styles and light/dark theme tokens are in `src/app/globals.css`
- Existing icons use `lucide-react`; motion is available through the installed `motion` package
- Shared application data and actions are provided by `src/components/csc-provider.tsx`
- Authentication, role permissions, route protection, and data access are already implemented

### First: inspect and propose

Before editing:

1. Inspect the shared shell, theme setup, and every in-scope page and its directly related components.
2. Identify existing reusable patterns, page-specific functionality, responsive behavior, and loading/empty/error states.
3. Give me a concise design direction and implementation plan. Keep the existing Clique/CvSU identity; do not invent a separate brand or replace the app’s content with mock data.
4. If a major visual choice cannot be reasonably inferred from the current product, ask me before making a sweeping change.

Then implement the approved direction across the scoped pages. Prefer a small set of reusable layout and visual primitives over separately styling every page.

### Design and behavior requirements

- Make the experience feel consistent across pages: shared page headers, spacing, typography, surfaces, borders, actions, navigation, and responsive behavior.
- Improve information hierarchy and scanability for dashboards, timeline items, workload, events, roster, committee details, governance records, and admin tools.
- Preserve the current meaning and functionality of all controls, data, filters, forms, links, actions, permissions, and route destinations.
- Use live data and existing provider/API actions. Do not add mock or hard-coded domain data to make a page look populated.
- Preserve both light and dark themes; use the existing CSS tokens and verify readability in each.
- Make mobile layouts usable, not merely scaled-down desktop layouts. Avoid horizontal overflow at narrow widths.
- Maintain accessible semantics, keyboard navigation, visible focus, sufficient contrast, and reduced-motion support.
- Keep authentication and authorization behavior unchanged. Do not alter Supabase configuration, `.env` files, schema, or database access as part of this visual redesign.
- Do not add a UI dependency unless the existing stack cannot reasonably support the required design.
- Keep changes focused, type-safe, and consistent with existing project patterns.

### Next.js compatibility

This repository uses a newer Next.js version with version-specific conventions. Before changing Next.js APIs or routing behavior, read the relevant guides under `node_modules/next/dist/docs/` and follow any deprecation notes. Do not assume APIs or conventions from older Next.js versions.

### Verification and completion

- Run the repository checks: `npm run lint`, `npx tsc --noEmit`, and `npm test`; run `npm run build` if the environment supports it.
- Test the affected routes at desktop and mobile widths, in light and dark themes, and in representative loading, empty, and populated states.
- Confirm role-restricted/admin routes still enforce the same access rules and that no controls were visually retained but made nonfunctional.
- Fix regressions introduced by the redesign; do not expand scope to unrelated issues.
- At completion, summarize the design system and pages changed, list checks run and their results, and call out any remaining gaps. Do not commit unless I ask.
