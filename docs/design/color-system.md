# HandwerkFlow — Color System

## 1. Design Objectives

The HandwerkFlow color system must provide:

- A calm and professional visual experience.
- Clear visual hierarchy.
- Consistent brand identity.
- Accessible color combinations.
- Equal support for light and dark themes.
- Centralized and maintainable color management.
- Future compatibility with mobile applications.
- Simple visual rebranding.

Neutral colors should dominate the application.

Accent and status colors should communicate meaningful
information rather than serve as unnecessary decoration.

## 2. Token Architecture

The color system follows three token levels.

### 2.1 Primitive Tokens

Primitive tokens represent raw color values.

Examples:

- navy-900
- teal-700
- slate-500
- white
- black

Primitive tokens should not be used directly inside
business feature components.

### 2.2 Semantic Tokens

Semantic tokens describe the purpose of a color
rather than its visual appearance.

Examples:

- color-background
- color-surface
- color-text-primary
- color-accent
- color-border
- color-success

Semantic tokens must resolve to appropriate values
for the active theme.

### 2.3 Component Tokens

Component tokens may be introduced when a component
requires additional customization.

Examples:

- button-primary-bg
- input-border-focus
- sidebar-item-active-bg

Component tokens should reference semantic tokens
where appropriate.

Avoid unnecessary component-specific tokens.

## 3. Brand Colors

| Token            | Value   |
| ---------------- | ------- |
| Brand Navy       | #172B4D |
| Brand Teal       | #0F766E |
| Brand Teal Light | #2DD4BF |

Brand colors represent the platform identity.

Semantic colors represent interface responsibilities.

These concepts must remain separate.

## 4. Core Semantic Colors

| Token                | Light   | Dark    |
| -------------------- | ------- | ------- |
| color-background     | #F6F8FB | #0B1120 |
| color-surface        | #FFFFFF | #111827 |
| color-surface-muted  | #F1F5F9 | #1E293B |
| color-sidebar        | #FFFFFF | #0F172A |
| color-primary        | #172B4D | #F1F5F9 |
| color-accent         | #0F766E | #2DD4BF |
| color-text-primary   | #172033 | #F1F5F9 |
| color-text-secondary | #475569 | #CBD5E1 |
| color-text-muted     | #59697E | #94A3B8 |
| color-border         | #E2E8F0 | #273449 |
| color-border-control | #64748B | #94A3B8 |

## 5. Semantic Status Colors

| Token         | Light   | Dark    |
| ------------- | ------- | ------- |
| color-success | #15803D | #4ADE80 |
| color-warning | #B45309 | #FBBF24 |
| color-danger  | #B91C1C | #F87171 |
| color-info    | #1D4ED8 | #60A5FA |
| color-neutral | #475569 | #CBD5E1 |

Status colors must communicate consistent meaning
throughout the application.

## 6. Business Status Mapping

| Status       | German Label   | Color Category |
| ------------ | -------------- | -------------- |
| new          | Neu            | Information    |
| pending      | Ausstehend     | Neutral        |
| under_review | In Prüfung     | Information    |
| accepted     | Angenommen     | Success        |
| assigned     | Zugewiesen     | Information    |
| scheduled    | Geplant        | Information    |
| in_progress  | In Bearbeitung | Accent         |
| on_hold      | Pausiert       | Warning        |
| resolved     | Gelöst         | Success        |
| completed    | Abgeschlossen  | Success        |
| closed       | Geschlossen    | Neutral        |
| rejected     | Abgelehnt      | Danger         |
| cancelled    | Storniert      | Danger         |

Status mappings must be centralized.

Individual feature components must not define
independent colors for the same business status.

Status labels must be maintained through
localization resources.

This table defines presentation mappings only.

Valid statuses and transitions remain the
responsibility of the relevant backend domain.

## 7. Interactive Color Requirements

Interactive components must support appropriate
visual states:

- Default
- Hover
- Active
- Focus
- Disabled
- Selected
- Loading
- Invalid

Dedicated semantic tokens should be introduced
for interactive states where necessary.

Foreground and background colors must be defined
and validated as compatible pairs.

Do not assume that a single foreground color
works across every theme and interaction state.

## 8. Status Badge Guidelines

Status badges should use:

- Readable foreground colors.
- Subtle background colors.
- Clear translated labels.
- Optional meaningful icons.
- Consistent visual treatment.

Avoid highly saturated backgrounds when
subtle alternatives provide sufficient contrast.

Status information must never depend
exclusively on color.

## 9. Data Visualization

Charts and analytical components should:

- Use a restrained color palette.
- Maintain readable labels and legends.
- Support light and dark themes.
- Avoid unnecessary gradients.
- Distinguish data through labels, shapes
  or patterns where appropriate.
- Preserve consistent meaning across charts.

A dedicated chart palette may be introduced
during dashboard implementation.

## 10. Accessibility Requirements

Target WCAG 2.2 Level AA.

Minimum contrast requirements include:

- Normal text: 4.5:1.
- Large text: 3:1.
- Applicable non-text UI components: 3:1.

Decorative borders and functional control
boundaries must be treated separately.

Interactive controls must remain identifiable
without relying exclusively on subtle borders.

Focus indicators must be clearly visible.

All actual foreground and background combinations
must be validated before implementation approval.

A color value alone does not guarantee accessibility.

## 11. Theme Architecture

The application must support:

- Light theme.
- Dark theme.
- System preference.

Semantic token names must remain consistent
across themes.

Theme changes should update token values
without requiring business components to
implement independent theme logic.

## 12. Planned Web Implementation

Central color definitions will be maintained in:

apps/web/src/styles/tokens.css

The token system will integrate with Tailwind CSS.

Business components should consume semantic
utility classes or CSS custom properties.

Avoid hardcoded hexadecimal color values
inside business feature components.

Brand SVG assets and other explicitly approved
static assets may contain fixed color values.

## 13. Mobile Compatibility

The future mobile application should reuse
the same semantic color vocabulary.

Platform-specific implementations may differ,
but visual meaning must remain consistent.

Web CSS variables must not be treated as
directly compatible with React Native.

A shared platform-independent token source
may be introduced when mobile development begins.

## 14. Rebranding Strategy

Visual rebranding should primarily require:

- Updating primitive brand colors.
- Updating semantic color mappings.
- Updating affected brand assets.
- Revalidating accessibility.
- Reviewing both supported themes.

Business logic and API contracts must remain
independent of visual color definitions.

## 15. Implementation Status

Approved:

- Brand color direction.
- Core light and dark palettes.
- Semantic status categories.
- Business status presentation mappings.
- Token architecture.

Pending:

- Component-level contrast verification.
- Interactive state color definitions.
- Status badge background tokens.
- Chart color palette.
- CSS token implementation.
- Tailwind CSS integration.
- Theme provider implementation.
- Component-level visual testing.

The approved palette remains subject to
accessibility verification and practical
interface testing.
