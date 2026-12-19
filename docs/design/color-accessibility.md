# HandwerkFlow — Color Accessibility

## 1. Objective

Validate the semantic color palette against
WCAG 2.2 Level AA contrast requirements.

## 2. Contrast Requirements

| Element                           | Minimum Ratio |
| --------------------------------- | ------------- |
| Normal text                       | 4.5:1         |
| Large text                        | 3:1           |
| Applicable non-text UI components | 3:1           |

Contrast ratios are calculated using the
WCAG relative luminance formula.

## 3. Palette Corrections

The original light-theme muted text color
(#64748B) produced insufficient contrast
against some application backgrounds.

The updated color is #59697E.

| Background | Original Ratio | Updated Ratio |
| ---------- | -------------- | ------------- |
| #FFFFFF    | 4.76:1         | 5.60:1        |
| #F6F8FB    | 4.47:1         | 5.27:1        |
| #F1F5F9    | 4.34:1         | 5.12:1        |

The updated muted text color satisfies
normal text contrast requirements on
all three tested backgrounds.

## 4. Functional Control Borders

Decorative borders and functional control
boundaries serve different purposes.

The following semantic tokens are defined:

| Token                | Light   | Dark    |
| -------------------- | ------- | ------- |
| color-border         | #E2E8F0 | #273449 |
| color-border-control | #64748B | #94A3B8 |

The functional border color provides
at least 3:1 contrast against the
tested core application backgrounds.

Phase 6.4 raises the dark functional border minimum from 3.07:1 to 5.71:1
across the same core backgrounds, providing more contrast headroom.

Decorative borders must not be the only
visual indicator of an interactive control.

## 5. Primary Action Colors

| Theme | Background | Foreground | Ratio   |
| ----- | ---------- | ---------- | ------- |
| Light | #0F766E    | #FFFFFF    | 5.47:1  |
| Dark  | #2DD4BF    | #0B1120    | 10.12:1 |

These combinations are approved for
normal text contrast in primary accent actions.

## 6. Core Palette Verification

The following minimum ratios were calculated
across the core background, surface and
muted surface colors.

| Category          | Light Minimum | Dark Minimum |
| ----------------- | ------------- | ------------ |
| Primary text      | 14.85:1       | 13.35:1      |
| Secondary text    | 6.92:1        | 9.85:1       |
| Muted text        | 5.12:1        | 5.71:1       |
| Accent            | 5.00:1        | 7.86:1       |
| Success           | 4.58:1        | 8.40:1       |
| Warning           | 4.58:1        | 8.76:1       |
| Danger            | 5.91:1        | 5.29:1       |
| Information       | 6.12:1        | 5.75:1       |
| Functional border | 4.34:1        | 5.71:1       |

All tested combinations satisfy their
applicable minimum contrast requirements.

## 7. Additional Requirements

- Do not communicate status through color alone.
- Provide visible keyboard focus indicators.
- Validate hover and active states.
- Validate selected and invalid states.
- Validate status badge foregrounds and backgrounds.
- Validate chart labels and legends.
- Test both light and dark themes.
- Evaluate actual adjacent colors in UI components.

## 8. Verification Status

Completed:

- Core palette contrast calculations.
- Muted text color correction.
- Functional border color definition.
- Primary accent action contrast verification.

Pending:

- Component-level contrast testing.
- Interactive state verification.
- Status badge contrast verification.
- Chart accessibility testing.
- Automated accessibility testing.
- Manual accessibility review.

Palette verification alone does not establish
WCAG 2.2 AA compliance for the application.
