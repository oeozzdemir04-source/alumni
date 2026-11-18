# Design System Specification (`DESIGN.md`)

Design tokens, visual patterns, and component guidelines for the **Alumni Tracking System**, inspired by **[refero.design](https://refero.design)** and curated specifications from **[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)**.

Refer to [brand.md](brand.md) for overarching brand values, and [README.md](README.md) for project setup.

---

## 1. Visual Theme & Philosophy

- **Atmosphere:** Clean, editorial academic modernism. Minimalist surfaces with warm organic undertones, sharp typography, refined border treatments, and purposeful micro-interactions.
- **Elevation Philosophy:** Border-first depth (`1px solid var(--border)`) complemented by subtle ambient shadows rather than intense blurs.
- **Density:** Balanced density suitable for data-rich dashboards, directories, and reading views.

---

## 2. CSS Design Tokens

The following design tokens are globally defined in `:root` and enforced across all views:

```css
:root {
  /* Color Palette - Brand & Primary */
  --brand-primary: #8a1c2b;        /* IU Heritage Crimson */
  --brand-hover: #6d1522;          /* Deep Crimson */
  --brand-light: #fae8eb;          /* Soft Crimson tint */
  --brand-accent: #d97706;         /* Academic Gold */
  
  /* Color Palette - Neutrals & Surfaces */
  --bg-canvas: #faf8f5;            /* Warm alabaster canvas */
  --bg-surface: #ffffff;           /* Elevated pure white card surface */
  --bg-muted: #f3efe8;             /* Subtle sand backdrop */
  --bg-subtle: #f8fafc;            /* Code / tag backdrop */
  
  /* Text & Ink Tokens */
  --text-main: #0f172a;            /* Deep slate primary typography */
  --text-body: #334155;            /* Readable slate body */
  --text-muted: #64748b;           /* Metadata and secondary text */
  --text-inverse: #ffffff;         /* Inverted text on brand fills */
  
  /* Structural Borders */
  --border-light: #e8e2d6;         /* Organic warm border */
  --border-card: #e2e8f0;          /* Crisp card boundary */
  --border-focus: rgba(138, 28, 43, 0.4); /* Focus ring glow */
  
  /* Semantic Tokens */
  --success: #059669;              /* Verified / success emerald */
  --success-bg: #ecfdf5;           /* Success pill background */
  --danger: #dc2626;               /* Delete / danger coral */
  --danger-bg: #fef2f2;            /* Danger highlight */
  --warning: #d97706;              /* Notice / warning amber */
  --warning-bg: #fffbeb;           /* Warning pill background */
  
  /* Typography Tokens */
  --font-serif: Georgia, Cambria, "Times New Roman", Merriweather, serif;
  --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Consolas, monospace;
  
  /* Border Radius */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-pill: 9999px;
  
  /* Elevation Shadows */
  --shadow-sm: 0 1px 2px 0 rgba(15, 23, 42, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.04);
  --shadow-lg: 0 10px 15px -3px rgba(15, 23, 42, 0.08), 0 4px 6px -4px rgba(15, 23, 42, 0.04);
  --shadow-hover: 0 12px 24px -4px rgba(138, 28, 43, 0.12), 0 4px 8px -2px rgba(15, 23, 42, 0.06);

  /* Transitions */
  --transition-fast: 150ms cubic-bezier(0.4, 0, 0.2, 1);
  --transition-normal: 250ms cubic-bezier(0.4, 0, 0.2, 1);
}
```

---

## 3. Typography Scale & Hierarchy

| Role | Font Family | Size | Weight | Line Height | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hero Title** | Serif | 2.5rem (40px) | 700 | 1.15 | Homepage hero banner |
| **Page Heading (H1)** | Serif | 2rem (32px) | 700 | 1.25 | Directory headers, detail titles |
| **Section Title (H2)** | Serif | 1.5rem (24px) | 700 | 1.3 | Card headers, form titles |
| **Card Heading (H3)** | Sans-Serif | 1.125rem (18px)| 600 | 1.4 | Person names, job titles |
| **Body Text** | Sans-Serif | 0.95rem (15px) | 400 | 1.6 | Narrative paragraphs |
| **Eyebrow / Subhead**| Sans-Serif | 0.75rem (12px) | 700 | 1.0 | Uppercase section tags |
| **Small / Metadata** | Sans-Serif | 0.8125rem (13px)| 500| 1.4 | Timestamps, authors, IDs |

---

## 4. Component Standards

### 4.1. Navigation Topbar (`.topbar`)
- Fixed at the top with glassmorphic backdrop-filter (`rgba(138, 28, 43, 0.98)`).
- Clean university wordmark with departmental superscript.
- Navigation links with active indicator pills (`border-bottom: 2px solid #fff` or background pill highlight).

### 4.2. Cards (`.person`, `.box`, `.portal-card`)
- Built on `--bg-surface` with `--border-card` and `--radius-md`.
- Hover state features gentle translation (`transform: translateY(-2px)`) and `--shadow-hover`.
- Accent borders (e.g. left crimson line on graduate cards) reinforce visual structure.

### 4.3. Interactive Buttons (`.btn`)
- **Fill (`.btn-fill`):** Solid `--brand-primary` background, white text, subtle hover darkening.
- **Line (`.btn-line`):** Transparent background with `--brand-primary` border and text.
- **Ghost (`.btn-ghost`):** Borderless interactive button for secondary paths.
- **Danger (`.btn-danger`):** Red outline/fill for irreversible destructive operations.

### 4.4. Forms & Input Fields (`.formbox`, `input`, `textarea`, `select`)
- Clear stacked layout with prominent labels (`font-size: 13px; font-weight: 600`).
- Crisp 1px border (`#cbd5e1`), subtle focus ring with crimson glow (`box-shadow: 0 0 0 3px var(--border-focus)`).
- Error alert boxes (`.problem`) highlight server-side validation feedback in clean crimson boxes.

### 4.5. Data Fact Lists (`.facts`)
- Two-column definition list (`dl`) mapping keys to values with soft border dividers, ideal for profile and detail pages.

### 4.6. 404 & Error States (`.error-card`, `.countdown`)
- Centered typography, clear explanations of root causes, and visual feedback for auto-redirection.

---

## 5. Responsive Design Rules

- **Desktop (>= 900px):** 2 or 3 column grids for directories, stat cards, and portal entries.
- **Tablet (600px - 899px):** 2-column grids with adjusted banner padding.
- **Mobile (< 600px):** Single-column stack, horizontal scrolling navigation bar, full-width buttons.
