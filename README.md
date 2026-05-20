# HealthVis — Health Data Exploration and Visualization Platform

> An interactive, futuristic health analytics dashboard built for academic data visualization.

---

## Overview

**HealthVis** is a fully interactive, browser-based health data exploration platform developed as a university Data Visualization project. It visualizes healthcare datasets through multiple chart types, real-time filters, and a professional dark analytics UI inspired by Tableau and Power BI.

---

## Features

| Category | Details |
|---|---|
| **Visualizations** | Line chart, Doughnut/Pie chart, Area chart (filled), Coxcomb/Polar area (D3.js), Stacked bar, Scatter plot, Histogram |
| **Interactivity** | Dynamic filters (disease, region, gender, severity, age range, year), search, multi-metric toggles, sortable table, pagination |
| **KPI Cards** | Total patients, critical cases, recovery rate, mortality rate, average age, most affected region — animated on filter change |
| **Visual Encoding** | Color-coded severity (🔴 Critical → 🟡 Moderate → 🟢 Mild), size encoding, opacity gradients |
| **Dark / Light Mode** | Toggle with one click |
| **Export** | Download all charts as PNG |
| **Responsive** | Mobile-first layout with sidebar collapse |
| **Data** | 250 synthetic patient records + 36-month time series |

---

## Sections

1. **Overview** — KPI cards + line chart + disease pie + area chart + coxcomb
2. **Demographics** — Gender pie, age bar, disease-by-gender grouped bar, region doughnut
3. **Trends** — Multi-disease line chart, stacked recovery/mortality area, blood pressure trend
4. **Severity** — Large coxcomb polar chart, severity stacked bar, mortality risk histogram, BP vs HR scatter
5. **Explorer** — Filterable, sortable, paginated patient table

---

## Technologies

- **HTML5** — Semantic structure, responsive layout
- **CSS3** — Glassmorphism, CSS variables, animations, responsive grid
- **JavaScript (ES6+)** — Modular, well-commented, reusable chart functions
- **[Chart.js v4](https://www.chartjs.org/)** — Line, bar, pie, doughnut, scatter, area charts
- **[D3.js v7](https://d3js.org/)** — Custom Coxcomb / Polar Area charts
- **Google Fonts** — Syne (display) + JetBrains Mono (data labels)

---

## Setup

1. **Download** or clone the project folder
2. Open `index.html` in any modern browser (Chrome, Firefox, Edge, Safari)
3. No build step or server required — fully static

```
/health-dashboard
  ├── index.html      ← Main entry point
  ├── style.css       ← All styles
  ├── script.js       ← All logic + data + charts
  └── datasets/
      ├── health_data.json   ← 250 patient records
      └── timeseries.json    ← 36 monthly time points
```

---

## Visual Encoding Key

| Color | Meaning |
|---|---|
| 🔴 `#ff3b5c` | Critical severity / high risk |
| 🟠 `#ff8c00` | Severe severity |
| 🟡 `#ffd600` | Moderate severity |
| 🟢 `#00e676` | Mild / Stable / Recovered |

- **Size** → proportional to patient count or population
- **Opacity** → data density or risk intensity
- **Gradient fills** → area chart intensity over time

---

## Dataset Fields

| Field | Type | Description |
|---|---|---|
| patient_id | string | Unique patient identifier |
| age | int | Patient age (5–85) |
| gender | string | Male / Female / Other |
| disease | string | One of 10 disease types |
| severity | string | Mild / Moderate / Severe / Critical |
| blood_pressure_systolic | int | mmHg |
| blood_pressure_diastolic | int | mmHg |
| heart_rate | int | BPM |
| region | string | Geographic region |
| admission_date | date | YYYY-MM-DD |
| recovery_status | string | Recovered / Critical / Stable / Deceased / Under Treatment |
| mortality_risk | float | 0.01 – 0.95 |

---

## Future Improvements

- Connect to live public health APIs (WHO, CDC)
- AI-powered anomaly detection panel
- Patient record drill-down modals
- Map-based regional visualization (Leaflet.js)
- CSV file upload for custom datasets
- Dashboard sharing / PDF report export

---

## Academic Context

Built for **Data Visualization** coursework. Demonstrates:
- Pre-attentive visual attributes (color, size, position)
- Multi-dimensional data storytelling
- Interactive visual analytics workflows
- Responsive dashboard design patterns
