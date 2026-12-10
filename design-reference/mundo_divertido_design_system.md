---
name: "Mundo Divertido"
description: "Playful Soft UI / Brinquedo Tátil 3D design system for a Brazilian Portuguese early-childhood tablet learning app (landscape 1280x800) and its clean Parent Dashboard."
---

## Overview

**Mundo Divertido** is a tactile, joyful early-childhood educational app designed for 3-year-olds on landscape tablets (`1280x800`), paired with a calm, organized Parent Dashboard. Its visual language follows a **Brinquedo Tátil 3D / Playful Soft UI** aesthetic inspired by premium kids apps: pure white high-contrast game cards (`28px` radius), chunky pressable buttons with thick bottom ledges, generous `24px+` touch gutters, zero reading dependency for children, and expressive 3D-style illustrations. The Parent Dashboard shifts to a clean, breathable light-gray surface with adult-comfortable `Nunito` typography while preserving friendly rounded geometry.

## Colors

The palette pairs vibrant, toy-like primary accents with a soft sky-to-cream canvas gradient (`#E8F6FF` to `#FFFDF5`) for children's screens and a crisp `#F8F9FA` background for the Parent Dashboard.

- **User Brand Accents:** Amarelo Sol (`#FFD43B`), Azul Brilhante (`#339AF0`), Verde Alegria (`#51CF66`), Laranja/Coral (`#FF7B54`), and Roxo Festa (`#9775FA`) drive category cards, game feedback, and celebration states.
- **Accessible Interactive Roles:** Deepened foreground/background pairs ensure WCAG AA contrast for all text and parent controls, while bright toy accents pair with deep ink (`#181C21`) or sit behind white cards with dark-tinted 3D bottom borders.

```yaml
colors:
  sun-yellow: "#FFD43B"
  sun-yellow-shadow: "#E6B400"
  bright-blue: "#339AF0"
  bright-blue-shadow: "#1971C2"
  joy-green: "#51CF66"
  joy-green-shadow: "#2F9E44"
  coral-orange: "#FF7B54"
  coral-orange-shadow: "#D9480F"
  party-purple: "#9775FA"
  party-purple-shadow: "#6741D9"
  sky-top: "#E8F6FF"
  cream-bottom: "#FFFDF5"
  admin-bg: "#F8F9FA"
  primary: "#0062A1"
  on-primary: "#FFFFFF"
  primary-container: "#D1E4FF"
  on-primary-container: "#001D35"
  secondary: "#2F9E44"
  on-secondary: "#242424"
  secondary-container: "#D3F9D8"
  on-secondary-container: "#0B3D16"
  tertiary: "#D9480F"
  on-tertiary: "#0D0D0D"
  tertiary-container: "#FFE8CC"
  on-tertiary-container: "#4A1803"
  surface: "#FFFFFF"
  on-surface: "#181C21"
  surface-variant: "#EEF1F8"
  on-surface-variant: "#43474D"
  surface-container-low: "#F8F9FA"
  surface-container: "#F1F3F5"
  outline: "#C3C6CE"
  outline-variant: "#DFE2EA"
  success: "#2F9E44"
  on-success: "#242424"
  warning: "#E67700"
  on-warning: "#2E2E2E"
  error: "#DE3730"
  on-error: "#070707"
```

## Typography

**Fredoka** (rounded, friendly, chunky geometric) handles all display titles, numbers, and child-facing labels so shapes feel soft and approachable. **Nunito** handles body copy, parent dashboard metrics, and administrative controls with high legibility.

```yaml
typography:
  display-lg:
    fontFamily: "Fredoka"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 50px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Fredoka"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Fredoka"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Fredoka"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Fredoka"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Fredoka"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: 0px
  title-md:
    fontFamily: "Nunito"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Nunito"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Nunito"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Fredoka"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  label-md:
    fontFamily: "Nunito"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.2px
```

## Layout & Spacing

Designed for **1280x800 landscape tablets** (16:10) running fullscreen PWA. Child screens (Screens 1–4) lock to the viewport (`overflow-hidden`) with generous `24px`–`28px` gaps between interactive cards to prevent accidental taps by 3-year-olds. The Parent Dashboard (Screen 5) allows vertical scrolling on a clean 12-column grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 28px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Child-facing interactive cards and buttons use **Tactile 3D Depth**: a solid `6px` darker bottom border (`border-b-[6px]`) paired with a soft downward ambient shadow (`0 10px 24px rgba(24, 28, 33, 0.08)`). Pressing an element translates it down (`active:translate-y-1`) and reduces the bottom border to simulate a physical toy button. The Parent Dashboard uses subtle `1px` borders (`outline-variant`) and soft elevation without heavy 3D ledges.

## Shapes

Every interactive surface uses generous, child-safe rounded corners. Game cards use `28px` (`rounded-lg`), buttons use `20px` (`rounded-DEFAULT`) or full pills (`rounded-full`), and parent dashboard cards use `20px` (`rounded-DEFAULT`).

```yaml
rounded:
  sm: 12px
  DEFAULT: 20px
  md: 24px
  lg: 28px
  xl: 36px
  full: 9999px
```

## Motion & Micro-interaction

Motion feels bouncy and responsive like a physical toy. Button presses snap in `100ms`, celebratory elements bounce smoothly, and `prefers-reduced-motion` is respected.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.34, 1.56, 0.64, 1)
  surface-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-in
```

## Voice & Content Strategy

All copy is in **Brazilian Portuguese (PT-BR)**.
- **Child Screens (1–4):** Zero reading dependency. Labels are 1–3 words max (`Animais`, `Veículos`, `Comidas`, `Formas e Cores`, `5 ESTRELAS! HORA DA MÚSICA!`, `Jogar de Novo`).
- **Parent Dashboard (5):** Warm, encouraging, and clear (`Como Ele Está Indo`, `Dominado — pode subir nível`, `Evoluindo bem`, `Em descoberta`). Numbers use `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
