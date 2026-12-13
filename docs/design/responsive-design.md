# HandwerkFlow — Responsive Design Strategy

## 1. Objectives

HandwerkFlow must provide a consistent and
functional experience across different screen
sizes, orientations and input methods.

The responsive design strategy must support:

- Small smartphones.
- Large smartphones.
- Tablets.
- Laptops.
- Desktop monitors.
- Ultrawide displays.
- 4K displays.
- Portrait and landscape orientations.
- Browser zoom and text resizing.
- Touch, mouse and keyboard interactions.

Responsive design must preserve functionality,
not merely reduce visual dimensions.

## 2. Responsive Architecture

### 2.1 Mobile First

Layouts should begin with the smallest supported
viewport and progressively enhance the experience
as additional space becomes available.

Essential functionality must remain available
on smaller screens.

### 2.2 Fluid Layouts

Layouts should use flexible dimensions,
CSS Grid and Flexbox where appropriate.

Avoid unnecessary fixed widths and heights.

Content must adapt to available space
without unnecessary horizontal overflow.

### 2.3 Adaptive Components

Components may change their presentation
according to available space.

Examples:

- Tables may use mobile-friendly card layouts.
- Navigation may become a drawer.
- Calendar views may become agenda views.
- Filters may move into dedicated panels.

Alternative presentations must preserve
access to essential information and actions.

### 2.4 Container Queries

Container queries should be used when
component behavior depends on available
container space rather than viewport width.

Avoid introducing container queries where
standard responsive utilities are sufficient.

## 3. Breakpoint System

| Breakpoint | Minimum Width | Reference Usage     |
| ---------- | ------------- | ------------------- |
| Base       | 320px         | Small smartphones   |
| sm         | 640px         | Large smartphones   |
| md         | 768px         | Tablets             |
| lg         | 1024px        | Tablets and laptops |
| xl         | 1280px        | Laptops             |
| 2xl        | 1536px        | Desktop monitors    |
| 3xl        | 1920px        | Full HD and larger  |
| 4xl        | 2560px        | QHD and ultrawide   |

The standard Tailwind CSS breakpoints
should be used where appropriate.

Additional breakpoints may be introduced
for large-screen layouts.

Breakpoint values should be implemented
using consistent rem units.

The base layout must remain usable without
requiring a minimum-width media query.

Device categories are reference examples,
not device detection rules.

## 4. Application Layout Behavior

| Element   | Mobile                  | Tablet        | Desktop       | Ultrawide         |
| --------- | ----------------------- | ------------- | ------------- | ----------------- |
| Sidebar   | Drawer                  | Collapsible   | Expanded      | Expanded          |
| Header    | Compact                 | Adaptive      | Full          | Full              |
| Dashboard | Single column           | Adaptive grid | Multi-column  | Extended grid     |
| Forms     | Single column           | 1-2 columns   | Context-based | Context-based     |
| Tables    | Cards or scroll         | Adaptive      | Full table    | Extended table    |
| Calendar  | Agenda                  | Day or week   | Full calendar | Extended calendar |
| Dialogs   | Full screen when needed | Centered      | Centered      | Centered          |
| Filters   | Drawer                  | Popover       | Inline        | Inline            |

Layout behavior should be determined
by available space and user needs.

## 5. Page-Specific Strategies

### 5.1 Dashboard

The dashboard should:

- Prioritize important operational information.
- Use purposeful asymmetric layouts.
- Provide responsive charts.
- Adapt grid columns to available space.
- Preserve meaningful content order.
- Avoid identical card dimensions by default.
- Avoid excessive empty space.

Visual importance should determine
the size and placement of dashboard elements.

### 5.2 Service Requests and Work Orders

Data-heavy pages should support:

- Full table layouts on larger screens.
- Compact presentations on smaller screens.
- Mobile-friendly cards where appropriate.
- Accessible filtering and sorting.
- Clear primary actions.
- Access to complete record details.

Responsive presentation must not change
business rules or available permissions.

### 5.3 Scheduling

Scheduling interfaces should support:

- Agenda views on small screens.
- Day and week views on tablets.
- Extended calendar views on desktops.
- Multi-technician scheduling on larger screens.
- Accessible alternatives to drag-and-drop.

Users must be able to access scheduling
functionality without relying exclusively
on pointer-based interactions.

### 5.4 Technician Interfaces

Field technician interfaces should prioritize:

- Immediate access to assigned work.
- Clear current task information.
- Large interactive targets.
- Simple status updates.
- Fast access to customer information.
- Easy photo capture and attachment uploads.
- Minimal unnecessary typing.
- Clear loading and error feedback.

Field workflows must remain usable
under practical mobile working conditions.

### 5.5 Forms

Responsive forms should:

- Use single-column layouts on small screens.
- Group logically related fields.
- Introduce additional columns when useful.
- Preserve readable input widths.
- Display validation errors near their fields.
- Support mobile virtual keyboards.
- Keep primary actions accessible.
- Preserve entered values during layout changes.

Avoid unnecessary multi-column forms.

### 5.6 Detail Pages

Detail pages may use supporting panels
on larger screens.

Examples include:

- Status history.
- Customer information.
- Assigned technicians.
- Related work orders.
- Appointments.
- Attachments.

Supporting panels should move into a
logical content sequence on smaller screens.

### 5.7 Authentication and Settings

Authentication and settings pages should
maintain readable and constrained content widths.

Additional screen space should not result
in unnecessarily wide forms or text blocks.

## 6. Large-Screen Strategy

| Page Type      | Large-Screen Behavior              |
| -------------- | ---------------------------------- |
| Dashboard      | Additional useful columns          |
| Data tables    | Expanded data workspace            |
| Calendar       | Extended scheduling workspace      |
| Forms          | Constrained content width          |
| Settings       | Readable content width             |
| Detail pages   | Main content and supporting panels |
| Authentication | Centered constrained layout        |

Large-screen support must provide
meaningful improvements in productivity.

Avoid scaling every component proportionally
or stretching content without functional benefit.

## 7. Responsive Spacing

| Element      | Mobile | Tablet | Desktop |
| ------------ | ------ | ------ | ------- |
| Page padding | 16px   | 24px   | 32px    |
| Card padding | 16px   | 20px   | 24px    |
| Grid gap     | 12px   | 16px   | 24px    |
| Section gap  | 24px   | 32px   | 40px    |

These values follow the approved
design foundations.

Spacing may adapt further when required
by specific components or page layouts.

## 8. Overflow Management

The application should avoid
unnecessary page-level horizontal scrolling.

Components that genuinely require
two-dimensional layouts may provide
localized horizontal scrolling.

Examples:

- Complex data tables.
- Scheduling calendars.
- Specialized data visualizations.

Scrollable regions must remain accessible
and usable with relevant input methods.

Text and important actions must not
be clipped or permanently hidden.

## 9. Touch and Input Methods

The application must support:

- Touch interactions.
- Mouse interactions.
- Keyboard navigation.
- Assistive technologies.

Mobile interactive targets should generally
provide at least 48 x 48 CSS pixels.

Hover must not be required to access
essential information or functionality.

Device capabilities should not be inferred
from viewport width alone.

Pointer and hover media queries may be
used when appropriate.

## 10. Orientation and Viewport Behavior

Layouts must support portrait and
landscape orientations.

The application should not unnecessarily
restrict device orientation.

Mobile layouts should account for:

- Dynamic browser toolbars.
- Safe-area insets.
- Virtual keyboards.
- Limited vertical space.
- Scrollable content regions.

Modern viewport units may be used
where appropriate.

Avoid fixed viewport-height assumptions
that could hide content or actions.

## 11. Internationalization

Responsive layouts must support
German and English content.

German text expansion must be considered
when designing:

- Navigation labels.
- Buttons.
- Table headers.
- Status badges.
- Form labels.
- Dialogs.
- Notifications.

Avoid unnecessary truncation.

Use CSS logical properties where appropriate
to prepare for future RTL support.

## 12. Accessibility and Reflow

Responsive layouts must support
the WCAG 2.2 Level AA accessibility target.

Requirements include:

- Text resizing up to 200%.
- Reflow at 320 CSS pixels where applicable.
- Visible keyboard focus.
- Logical keyboard navigation.
- Accessible scrollable regions.
- Appropriate interactive target sizes.
- No unnecessary loss of functionality.
- Accessible alternatives to drag-and-drop.

Visual layout changes must preserve
meaningful reading and focus order.

Content that legitimately requires
two-dimensional presentation may qualify
for applicable reflow exceptions.

## 13. Responsive Testing Matrix

All dimensions represent CSS viewport pixels.

| Viewport    | Scenario             |
| ----------- | -------------------- |
| 320 x 568   | Minimum mobile width |
| 360 x 800   | Android smartphone   |
| 390 x 844   | Modern smartphone    |
| 844 x 390   | Mobile landscape     |
| 768 x 1024  | Tablet portrait      |
| 1024 x 768  | Tablet landscape     |
| 1280 x 720  | Small laptop         |
| 1366 x 768  | Standard laptop      |
| 1440 x 900  | Laptop or desktop    |
| 1920 x 1080 | Full HD              |
| 2560 x 1440 | QHD                  |
| 3440 x 1440 | Ultrawide            |
| 3840 x 2160 | 4K                   |

Additional verification should include:

- Browser zoom at 125%, 150%, 200% and 400%.
- German and English languages.
- Light and dark themes.
- System theme preference.
- Keyboard-only navigation.
- Touch interactions.
- Long text and large data sets.
- Loading, empty and error states.
- Reduced motion preferences.

Physical display resolution must not be
confused with CSS viewport dimensions.

## 14. Quality Acceptance Criteria

A responsive page should be considered
ready when:

- Essential functionality remains available.
- Content remains readable.
- Interactive controls remain accessible.
- Layouts avoid unnecessary overflow.
- Navigation remains usable.
- Text expansion does not break the layout.
- Important actions remain discoverable.
- Both supported themes work correctly.
- Both supported languages work correctly.
- Large screens provide meaningful layouts.
- Applicable accessibility requirements are met.

Verification must include practical testing
rather than relying exclusively on breakpoints.

## 15. Implementation Status

Approved:

- Mobile-first architecture.
- Fluid and adaptive layout strategy.
- Breakpoint system.
- Page-specific responsive behavior.
- Large-screen strategy.
- Responsive spacing conventions.
- Responsive testing matrix.

Pending:

- Responsive application shell.
- Tailwind breakpoint configuration.
- Container query implementation where needed.
- Responsive business components.
- Responsive table and calendar implementations.
- Browser compatibility verification.
- Automated viewport testing.
- Real-device testing.
- Accessibility verification.

This document defines responsive design
requirements and acceptance criteria.

It does not establish that the application
has already passed responsive testing.
