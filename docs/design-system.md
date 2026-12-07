# UI/UX Design System

## 1. Design Philosophy

The interface combines the warm editorial clarity of Reference A (authentication), the bright-white enterprise SaaS structure of Reference B (dashboard), and the deterministic transparency and data legibility of REVIVE—while keeping all branding clean and neutral.

- **Light-First Enterprise Clarity:** Pure white (`#FFFFFF`) primary canvas with soft peach/blush accents (`#FFF5F1`, `#F4E7E1`) and coral primary actions (`#FF8B7B`). No dark theme.
- **Deterministic Transparency:** Clear visual distinction between verified calculated numbers, generated SQL/Pandas code, and AI-authored explanations.
- **Zero Clutter:** Generous whitespace, crisp `1px` borders (`#EAEAEA`), minimal icons, and consistent card geometry.

---

## 2. Color Tokens

```css
:root {
  --bg-primary: #FFFFFF;
  --bg-secondary: #FFF5F1;
  --accent-primary: #FF8B7B;
  --accent-primary-hover: #F47463;
  --accent-peach: #F8C8BA;
  --accent-blush: #F4E7E1;

  --text-primary: #292929;
  --text-secondary: #777777;
  --border-default: #EAEAEA;

  --status-success: #10B981;
  --status-success-bg: #ECFDF5;
  --status-warning: #F59E0B;
  --status-warning-bg: #FFFBEB;
  --status-error: #EF4444;
  --status-error-bg: #FEF2F2;
}
```

---

## 3. Typography

- **Interface Font:** `Plus Jakarta Sans` / `Inter` (loaded via `next/font/google`).
- **Code & SQL Font:** `JetBrains Mono` for SQL queries, Pandas snippets, numeric KPIs, and column types.
- **Scale:**
  - Page Title (H1): `24px` (`1.5rem`), `font-semibold`, tracking `-0.02em`, `#292929`.
  - Section Title (H2): `18px` (`1.125rem`), `font-semibold`, `#292929`.
  - Card KPI Value: `28px` (`1.75rem`), `font-bold`, `tabular-nums`, `#292929`.
  - Body: `14px` (`0.875rem`), `line-height: 1.6`, `#292929`.
  - Caption / Helper: `12px` (`0.75rem`), `#777777`.

---

## 4. Layout & Navigation Architecture

### 4.1 Reference A — Authentication Split-Screen
- **Desktop (`lg:`):** 2-column split:
  - **Left Panel (~55%):** Warm peach/coral editorial backdrop (`#FFF5F1` / `#F8C8BA` with subtle curated SVG/photographic landscape illustration), concise headline, supporting analytical value proposition, generous whitespace.
  - **Right Panel (~45%):** Pure white `#FFFFFF` form container with email, password (show/hide toggle), remember me, forgot password link, primary `#FF8B7B` CTA button, and clean inline validation messages.
- **Mobile:** Stacks cleanly with compact editorial header above the form.

### 4.2 Reference B — Dashboard & Interior Workspace
- **Left Sidebar (`240px` fixed on desktop, collapsible drawer on mobile):**
  - Navigation items: Overview, Upload Dataset, Dataset Explorer, AI Workspace, Visualization Studio, Anomaly Detection, Code Viewer, Reports & Exports, Settings.
  - Active item highlighted with `#FFF5F1` background and `#FF8B7B` accent indicator.
- **Top Navigation Bar (`64px` height):**
  - Current page title / breadcrumb, active dataset quick-selector pill, user profile menu, and logout action.
- **Main Content Area:** Max-width `1440px`, `24px`–`32px` padding, 12-column responsive CSS grid.

---

## 5. Core Reusable Components

- **`KpiCard`:** White card (`rounded-xl border border-[#EAEAEA] p-5`), label in `#777777`, bold `tabular-nums` metric, optional coral/green status badge.
- **`DataTable`:** Clean header (`#FFF5F1`), `1px` `#EAEAEA` row dividers, hover state `#FFF5F1/50`, monospace numeric cells, pagination controls.
- **`StatusBadge`:** Pill badge (`Success` green, `Warning` amber, `Critical` red, `Info` coral/blush).
- **`CodeBlock`:** `JetBrains Mono` syntax-highlighted SQL/Pandas viewer with one-click Copy button and execution status badge.
- **`ChartContainer`:** White card wrapper for interactive Recharts/Plotly charts with title, subtitle, tooltip, legend, and PNG/CSV export trigger.
- **`EmptyState` / `LoadingSkeleton` / `ErrorBanner`:** Consistent, actionable states across all 10 pages.

---

## 6. Accessibility & Motion

- **WCAG 2.1 AA:** High-contrast `#292929` text on `#FFFFFF` and `#FFF5F1`. Primary coral buttons use dark/crisp accessible label contrast or `#E05A47` hover states with clear focus rings (`focus-visible:ring-2 focus-visible:ring-[#FF8B7B]`).
- **Motion:** Subtle Framer Motion transitions (`duration: 0.18s`, `easeOut`) for page/drawer/accordion reveals; respects `prefers-reduced-motion`.
