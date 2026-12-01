# RTI Navigator — Design System & UI Tokens

> **RTI NAVIGATOR · DESIGN SYSTEM · DOC 02**  
> Exact Tailwind color ramps, typography scale, dark mode architecture, reusable component classes, and animations.

---

## 1. Civic-Service Visual Identity

RTI Navigator follows a restrained, high-trust civic design language inspired by modern digital public services: crisp white card panels over a cool `slate-50` canvas, an authoritative deep-navy hero band (`primary-900`), tight typographic hierarchy in Inter, generous whitespace, and clear semantic indicators (emerald for verified statutory checks, amber for grievance cautions, red for overdue statutory deadlines).

---

## 2. Color Palette & Tailwind Configuration

| Token | Hex Value | Primary Usage |
| --- | --- | --- |
| `primary-50` | `#EFF6FF` | Bottom callout banner background, subtle info highlights |
| `primary-100` | `#DBEAFE` | Callout borders, input focus rings |
| `primary-200` | `#BFDBFE` | Secondary subtle borders and tag outlines |
| `primary-300` | `#93C5FD` | Hero eyebrow text on `primary-900` background |
| `primary-400` | `#60A5FA` | Active walkthrough progress pill, dark-mode focus highlights |
| `primary-500` | `#3B82F6` | Interactive accent highlights |
| `primary-600` | `#2563EB` | Example prompt micro-titles, focused input borders |
| `primary-700` | `#1D4ED8` | Primary CTA buttons, step numbers (`01–05`), `DEMO` badge |
| `primary-800` | `#1E3A8A` | Top 4px institutional bar, brand lockup text, primary button hover |
| `primary-900` | `#172C6B` | Hero full-bleed background, primary banner headings |
| `slate-50` / `slate-950` | `#F8FAFC` / `#020617` | Page canvas background (light / dark) |
| `white` / `slate-900` | `#FFFFFF` / `#0F172A` | Card (`.panel`) and header background (light / dark) |
| `slate-200` / `slate-800` | `#E2E8F0` / `#1E293B` | Card, header, and divider hairline borders (light / dark) |
| `emerald-600` | `#059669` | Passed quality checks, confidence bar fill, Ready to file left border |
| `amber-500` | `#F59E0B` | Grievance warning alerts and incomplete validation banners |
| `red-600` | `#DC2626` | OVERDUE KPI heading, overdue badges, validation errors |

---

## 3. Typography Scale & Rules

- **Font Family:** Load Google Fonts `Inter` with weights `400`, `500`, `600`, `700`, and `800` in `frontend/index.html`.
- **Tabular Figures:** Apply Tailwind `tabular-nums` to all step numbers (`01–05`), KPI counts, live character counters (`0/1000`), dates, and walkthrough indices (`1 / 8`) to prevent horizontal jitter.
- **Headings:** Hero H1: `30px` mobile → `40px` sm → `44px` xl, `font-extrabold`, `tracking-tight`, `leading-[1.08]`. Inner page H1: `30px` (`text-3xl`), `font-extrabold`, `tracking-tight`.
- **Eyebrows & Body:** Section eyebrows: `11px`, uppercase, `font-semibold`, `tracking-[0.14em]`. Body copy: `14px–15px`, `leading-relaxed`.

---

## 4. Zero-Flash Dark Mode Architecture

Tailwind uses `darkMode: 'class'`. To prevent a bright light-mode flash before React mounts, place this blocking script inside `<head>` before stylesheets:

```html
<!-- index.html — Pre-Paint Theme Script -->
<script>
  try {
    var t = localStorage.getItem('rti_theme');
    if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
</script>
```

---

## 5. Reusable Tailwind Component Classes (`src/index.css`)

```css
/* src/index.css — @layer components & Keyframes */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  body {
    font-family: 'Inter', system-ui, -apple-system, sans-serif;
    @apply bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100;
  }
}

@layer components {
  .shell-wide {
    @apply max-w-7xl mx-auto px-4 sm:px-6 lg:px-8;
  }
  .shell {
    @apply max-w-6xl mx-auto px-4 sm:px-6 lg:px-8;
  }
  .panel {
    @apply bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl;
  }
  .eyebrow {
    @apply text-[11px] font-semibold uppercase tracking-[0.14em] text-primary-700 dark:text-primary-400;
  }
  .section-title {
    @apply text-[22px] sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100;
  }
  .section-label {
    @apply text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500;
  }
  .input-base {
    @apply w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950
           px-3.5 py-2.5 text-slate-900 dark:text-slate-100 placeholder:text-slate-400
           focus:outline-none focus:border-primary-600 focus:ring-4 focus:ring-primary-100
           dark:focus:ring-primary-900/40 transition;
  }
  .btn-primary {
    @apply inline-flex items-center justify-center rounded-lg bg-primary-700 hover:bg-primary-800
           text-white text-sm font-semibold px-4 py-2.5 transition-colors
           disabled:opacity-45 disabled:cursor-not-allowed;
  }
  .btn-secondary {
    @apply inline-flex items-center justify-center rounded-lg bg-white dark:bg-slate-900
           border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800
           text-slate-700 dark:text-slate-200 text-sm font-semibold px-4 py-2.5 transition-colors;
  }
}

@keyframes rti-slide-in {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: translateY(0); }
}

@keyframes slide-up {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}

.animate-slide-up {
  animation: slide-up 0.35s ease-out both;
}
```

---

## 6. Elevation, Spacing & Responsive Rhythm

- **Hero Intake Shadow:** Home intake card uses a dual-layer elevation shadow over the dark hero: `shadow-[0_1px_2px_rgba(15,23,42,0.06),0_24px_56px_-24px_rgba(2,6,23,0.55)]`.
- **Workflow Grid:** All workflow screens (`/suitability`, `/authority`, `/draft`, `/ready-to-file`, `/filing/:id/applicant`) wrap inside `.shell py-8` with a 2/3 + 1/3 desktop split: `grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start`.
- **Iconography:** Lucide icons (`lucide-react`) sized consistently: `15px` in header toggle, `13px` in walkthrough arrows, `12px` inline external link icon, `16px` in checkmarks and buttons.
