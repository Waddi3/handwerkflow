# HandwerkFlow — Design Foundations

## 1. Objectives

The design foundations establish a consistent,
accessible and maintainable visual language
across HandwerkFlow applications.

The system must support:

- Consistent visual hierarchy.
- Responsive layouts.
- Accessible interactions.
- Light and dark themes.
- Internationalization.
- Centralized design configuration.
- Future mobile application development.
- Simple visual rebranding.

Visual consistency must not result in repetitive
or identical page layouts.

## 2. Typography

### 2.1 Font Family

Primary font: Inter.

The web application should use self-hosted
font assets to reduce external dependencies
and support privacy and performance.

System fonts should provide appropriate fallbacks.

Additional language-specific fonts may be
introduced when required.

Font licensing information must be preserved.

### 2.2 Typography Scale

| Token     | Size | Weight | Line Height |
| --------- | ---- | ------ | ----------- |
| display   | 36px | 700    | 44px        |
| heading-1 | 28px | 700    | 36px        |
| heading-2 | 22px | 600    | 30px        |
| heading-3 | 18px | 600    | 26px        |
| body-lg   | 16px | 400    | 24px        |
| body      | 14px | 400    | 22px        |
| body-sm   | 13px | 400    | 20px        |
| caption   | 12px | 400    | 18px        |
| label     | 14px | 500    | 20px        |
| metric    | 32px | 700    | 40px        |

These values represent reference design sizes.

Web implementation should use rem units
and appropriate unitless line heights.

### 2.3 Font Weights

| Weight | Usage                                  |
| ------ | -------------------------------------- |
| 400    | Regular content                        |
| 500    | Labels and interactive controls        |
| 600    | Section and component headings         |
| 700    | Primary headings and important metrics |

### 2.4 Typography Guidelines

- Maintain a clear visual hierarchy.
- Avoid excessive use of bold text.
- Support German text expansion.
- Support text resizing up to 200%.
- Use tabular numerals where appropriate.
- Avoid unnecessary text truncation.
- Adapt heading sizes to available space.
- Preserve semantic HTML heading structure.
- Provide suitable font fallbacks for future languages.

Visual heading styles must remain independent
of semantic document heading levels.

### 2.5 Typography Tokens

Planned semantic tokens include:

- font-family-base
- font-family-heading
- font-size-display
- font-size-heading-1
- font-size-heading-2
- font-size-heading-3
- font-size-body
- font-size-body-sm
- font-weight-regular
- font-weight-medium
- font-weight-semibold
- font-weight-bold

Typography must be centrally configurable.

## 3. Spacing System

The spacing system uses a 4px base grid,
with multiples of 8px preferred where appropriate.

| Token    | Value |
| -------- | ----- |
| space-0  | 0px   |
| space-1  | 4px   |
| space-2  | 8px   |
| space-3  | 12px  |
| space-4  | 16px  |
| space-5  | 20px  |
| space-6  | 24px  |
| space-8  | 32px  |
| space-10 | 40px  |
| space-12 | 48px  |
| space-16 | 64px  |
| space-20 | 80px  |
| space-24 | 96px  |

Spacing should communicate relationships
between interface elements.

Related elements should remain visually closer
than unrelated sections.

Avoid arbitrary spacing values unless justified
by a specific design requirement.

## 4. Component Sizing

| Component             | Reference Size |
| --------------------- | -------------- |
| Small button          | 32px           |
| Default button        | 40px           |
| Large button          | 48px           |
| Input field           | 44px           |
| Select field          | 44px           |
| Mobile touch target   | 48 x 48px      |
| Compact table row     | 40px           |
| Default table row     | 48px           |
| Comfortable table row | 56px           |
| Header                | 64px           |
| Expanded sidebar      | 256px          |
| Collapsed sidebar     | 72px           |

These values are reference dimensions,
not mandatory fixed heights.

Components must accommodate text expansion,
content growth and accessibility requirements.

Field technician interfaces should prioritize
comfortable touch targets and fast interactions.

Compact desktop controls must satisfy applicable
WCAG target size requirements.

## 5. Border Radius

| Token       | Value  | Usage                     |
| ----------- | ------ | ------------------------- |
| radius-none | 0px    | Flat elements             |
| radius-sm   | 4px    | Small indicators          |
| radius-md   | 8px    | Buttons and inputs        |
| radius-lg   | 12px   | Cards                     |
| radius-xl   | 16px   | Dialogs                   |
| radius-2xl  | 24px   | Selected landing sections |
| radius-full | 9999px | Avatars and pills         |

Rounded corners should remain restrained
and consistent with the professional brand identity.

## 6. Elevation and Shadows

| Token       | Usage                    |
| ----------- | ------------------------ |
| shadow-none | Tables and flat sections |
| shadow-sm   | Selected cards           |
| shadow-md   | Dropdowns and popovers   |
| shadow-lg   | Dialogs and overlays     |

Shadows should communicate meaningful elevation.

Dark theme interfaces should rely primarily
on surface differentiation and appropriate borders.

Exact shadow values will be defined during
design token implementation.

## 7. Responsive Spacing

| Element      | Mobile | Tablet | Desktop |
| ------------ | ------ | ------ | ------- |
| Page padding | 16px   | 24px   | 32px    |
| Card padding | 16px   | 20px   | 24px    |
| Grid gap     | 12px   | 16px   | 24px    |
| Section gap  | 24px   | 32px   | 40px    |

Layouts must adapt to available space.

Large displays should use additional space
according to the purpose of each page.

Avoid unnecessary content stretching
and excessive empty areas.

Use CSS logical properties where appropriate
to prepare for future RTL support.

## 8. Iconography

### 8.1 Icon Library

Approved icon family: Lucide.

Planned packages:

- lucide-react
- lucide-react-native

Use a consistent outline icon style
across web and mobile applications.

The reference stroke width is 1.75
in the standard icon coordinate system.

### 8.2 Icon Sizes

| Token    | Size | Usage                  |
| -------- | ---- | ---------------------- |
| icon-xs  | 12px | Small indicators       |
| icon-sm  | 16px | Tables and badges      |
| icon-md  | 20px | Buttons and navigation |
| icon-lg  | 24px | Primary actions        |
| icon-xl  | 32px | Empty states           |
| icon-2xl | 48px | Illustrative elements  |

Icon dimensions must remain independent
of interactive target dimensions.

### 8.3 Navigation Icons

| Module           | Icon            |
| ---------------- | --------------- |
| Dashboard        | LayoutDashboard |
| Service Requests | Inbox           |
| Work Orders      | ClipboardList   |
| Scheduling       | CalendarDays    |
| Customers        | Users           |
| Technicians      | HardHat         |
| Work Reports     | FileText        |
| Notifications    | Bell            |
| Companies        | Building2       |
| User Management  | UserCog         |
| Settings         | Settings        |
| Download App     | Smartphone      |

### 8.4 Action Icons

| Action       | Icon       |
| ------------ | ---------- |
| Create       | Plus       |
| Edit         | Pencil     |
| Delete       | Trash2     |
| Search       | Search     |
| Filter       | ListFilter |
| Save         | Save       |
| Upload       | Upload     |
| Download     | Download   |
| Attachments  | Paperclip  |
| Photos       | Camera     |
| Light Mode   | Sun        |
| Dark Mode    | Moon       |
| System Theme | Monitor    |
| Language     | Globe      |
| Logout       | LogOut     |

### 8.5 Status Icons

| Category    | Icon          |
| ----------- | ------------- |
| Success     | CircleCheck   |
| Warning     | TriangleAlert |
| Danger      | CircleX       |
| Information | Info          |
| Pending     | Clock         |
| In Progress | LoaderCircle  |
| On Hold     | PauseCircle   |

Icon export names must be verified against
the installed library version.

### 8.6 Icon Accessibility

- Provide accessible names for icon-only controls.
- Hide decorative icons from assistive technologies.
- Do not communicate status through icons alone.
- Use semantic color tokens.
- Maintain appropriate touch target dimensions.
- Respect reduced motion preferences.
- Mirror directional icons for RTL where appropriate.
- Avoid mixing unrelated icon libraries.

## 9. Centralized Implementation

Planned web implementation locations:

- src/styles/tokens.css
- src/shared/config/icons.ts
- src/shared/components/ui/Icon.tsx

Shared icon mappings should be centralized
where they improve consistency.

Direct icon imports remain acceptable
when centralized mappings provide no benefit.

Avoid unnecessary abstraction layers
and preserve tree-shaking capabilities.

The final implementation structure may be
refined during frontend development.

## 10. Mobile Compatibility

The future mobile application should reuse:

- Typography scale.
- Semantic spacing vocabulary.
- Border radius conventions.
- Icon family.
- Visual hierarchy.
- Accessibility principles.

Platform-specific dimensions and interaction
patterns may differ where appropriate.

Web CSS units must not be copied directly
into native application styles.

## 11. Implementation Status

Approved:

- Typography direction and scale.
- Font weight conventions.
- Spacing scale.
- Component reference dimensions.
- Border radius system.
- Elevation hierarchy.
- Responsive spacing.
- Iconography direction and mappings.

Pending:

- Self-hosted font installation.
- CSS design token implementation.
- Exact shadow definitions.
- Icon library installation.
- Shared component implementation.
- Responsive visual testing.
- Accessibility verification.
- Mobile design token implementation.

These foundations define design requirements,
not completed application components.
