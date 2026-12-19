# FactoryOS Image Slots

This document mirrors `frontend/src/data/imageSlots.ts`. No real image, stock photo, illustration, or logo file is shipped in this pass. Every slot is rendered by `<ImageSlot id aspect />` with a neutral placeholder; when a real `src` is added to the registry entry, the component renders it with `next/image` (`object-cover`, `alt` from the registry).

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

## Rules for adding real assets later

1. Place files under `frontend/public/images/` (or `frontend/public/brand/` for logos) — never commit stock images in this pass.
2. Set `src` on the matching entry in `frontend/src/data/imageSlots.ts` (site-relative path such as `/images/login-visual.webp`).
3. Keep the documented aspect ratio and provide at least the recommended pixel size (2x recommended for retina).
4. Update the "Source (current)" column in this document to match.
5. For logos, update `<BrandLogo>` only; no page should import a logo file directly.
