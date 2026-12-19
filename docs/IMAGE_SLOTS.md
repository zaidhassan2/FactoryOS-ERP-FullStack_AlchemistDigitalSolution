# FactoryOS Image Slots

This document mirrors `frontend/src/data/imageSlots.ts`. No real image, stock photo, illustration, or logo file is shipped in this pass. Slots are rendered by `<ImageSlot id aspect />` (or by `BrandLogo`/`UserAvatar`, which read the same registry entries) with a neutral placeholder; when a real `src` is added to the registry entry, the component renders it with `next/image` (`object-cover`, `alt` from the registry).

Image slots are allowed only in the places listed here. Do not add a slot to a section whose only purpose is to show an image.

## Approved slots

| ID | Page | Aspect ratio | Recommended px | Purpose | Alt text | Source (current) |
| --- | --- | --- | --- | --- | --- | --- |
| `login-visual` | Login (`/login`) | 4:5 | 800 x 1000 | Side panel visual on the login page, hidden on mobile. | Factory production floor overview | `null` |
| `empty-generic` | Empty states (all list views) | 1:1 | 400 x 400 | Quiet illustration beside empty-state messages and next actions. | No records to display | `null` |
| `error-403` | Forbidden (`/forbidden`) | 4:3 | 800 x 600 | Visual for the 403 Forbidden state. | Access restricted | `null` |
| `error-404` | Not found (`not-found`) | 4:3 | 800 x 600 | Visual for the 404 Not Found page. | Page not found | `null` |
| `error-500` | Server error (`error`) | 4:3 | 800 x 600 | Visual for the 500 error boundary. | Something went wrong | `null` |
| `user-avatar` | App shell user menu, user drawer | 1:1 | 256 x 256 | User profile photo; falls back to initials when no image is set. | User profile photo | `null` |
| `sku-thumbnail` | Orders (`/orders/new`, `/orders/[id]`) and SKU configuration (`/admin/organization`) | 1:1 | 256 x 256 | Product/SKU thumbnail in order forms and SKU lists. | Product thumbnail | `null` |
| `inventory-item-thumbnail` | Inventory stock (`/inventory/stock`) | 1:1 | 256 x 256 | Finished-goods SKU thumbnail in inventory stock lists. | Inventory item thumbnail | `null` |
| `brand-logo-full` | `BrandLogo variant="full"` (landing navbar/footer, sidebar, login, error pages) | 4:1 | 480 x 120 | Full FactoryOS wordmark with mark; replaces the inline SVG when supplied. | FactoryOS | `null` |
| `brand-logo-mark` | `BrandLogo variant="mark"` (collapsed sidebar, compact contexts) | 1:1 | 128 x 128 | Square FactoryOS brand mark; replaces the inline SVG when supplied. | FactoryOS | `null` |

## Brand assets and favicon

- All logo usage goes through one `<BrandLogo variant="full|mark" tone="light|dark">` component. For now it renders the current inline SVG mark; supplying `brand-logo-full` / `brand-logo-mark` sources later is a one-file swap in `BrandLogo` plus the registry.
- **Favicon**: the app metadata icon slot is `frontend/src/app/icon.svg` (currently the inline FactoryOS mark, not a raster image). When the final brand files are delivered, replace `src/app/icon.svg` (or add `src/app/icon.png` at 512 x 512) as a single-file update. It is an app metadata asset rather than an `<ImageSlot>` and therefore is not part of `IMAGE_SLOTS`.

## Implementation notes (Phase 1)

- **Registry**: `frontend/src/data/imageSlots.ts` is the single source of truth (`IMAGE_SLOTS`, `getImageSlot`, `ImageSlotId`). Every entry currently has `src: null`; no real images, stock photos, illustrations, or logo files are shipped (the app metadata favicon `frontend/src/app/icon.svg` is the only SVG asset).
- **`<ImageSlot id aspect? className? sizes? />`**: while `src` is `null`, renders a neutral bordered placeholder with `role="img"` and the registry alt text as `aria-label`; in development it also shows `Image slot: {id}` so missing slots are obvious, while production hides that label. Once `src` is set, it automatically renders `next/image` with `fill`, `object-cover`, the documented `sizes`, and the registry alt. The `aspect` prop can override the registry ratio for a specific layout.
- **`<BrandLogo variant="full|mark" tone="light|dark" size="sm|md|lg" href? />`**: the only logo renderer in the app. It reads `brand-logo-full` / `brand-logo-mark`; while those `src` values are `null` it draws the inline three-stroke FactoryOS mark (plus the wordmark for `full`). `href` defaults to `/` and `href={null}` renders a non-link span (used on `/dev/kit`). Setting the registry `src` swaps in `next/image` automatically with alt `FactoryOS`. Used by the landing `Navbar`/`Footer`, login, app sidebar/collapsed mobile drawer, and error frames. The legacy `src/components/Logo.tsx` was removed.
- **`<UserAvatar name size? />`**: reads `user-avatar`. When that slot has a `src`, it renders the image via `<ImageSlot>` as a rounded avatar; while `src` is `null`, it falls back to initials from `getInitials(name)` in an `aria-hidden` circular badge. Used in the app shell user menu, mobile drawer, and `/account` header.
- **Page placement**: `login-visual` is rendered by `LoginForm` inside the right-hand `<aside className="hidden ... lg:flex">`, so it is hidden below the `lg` breakpoint (including 360px mobile). `EmptyState` always renders `empty-generic` at `1:1`; `ErrorPageView` renders `error-403`, `error-404`, or `error-500` at `4:3` inside the error frames that also render `BrandLogo`.
- **Dev showcase**: `/dev/kit` displays `BrandLogo` variants/sizes/tones and an `ImageSlot` example alongside the rest of the shared UI kit; it is unavailable in production.

## Rules for adding real assets later

1. Place files under `frontend/public/images/` (or `frontend/public/brand/` for logos) — never commit stock images in this pass.
2. Set `src` on the matching entry in `frontend/src/data/imageSlots.ts` (site-relative path such as `/images/login-visual.webp`).
3. Keep the documented aspect ratio and provide at least the recommended pixel size (2x recommended for retina).
4. Update the "Source (current)" column in this document to match.
5. For logos, update `<BrandLogo>` only; no page should import a logo file directly.
