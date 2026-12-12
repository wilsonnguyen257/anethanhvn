---
version: alpha
name: Anê Thành
description: Vietnamese Catholic parish website (Cộng Đoàn Công Giáo Việt Nam Anê Thành, Melbourne) — public site, reflections, events, and admin dashboard, in Vietnamese and English.

colors:
  primary: "#0D324D"
  secondary: "#5E5A52"
  tertiary: "#8A5F14"
  neutral: "#F3EFE8"
  surface: "#FAF8F4"
  card: "#FFFFFF"
  on-surface: "#1C1A17"
  border: "#E3DDD2"
  field-border: "#857E72"
  subtle: "#F3E6C8"
  success: "#3F6144"
  error: "#874A34"

typography:
  display:
    fontFamily: "Playfair Display"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: "Playfair Display"
    fontSize: 38px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: "Playfair Display"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 1.25
  body-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.65
  body-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
  nav-link:
    fontFamily: "Be Vietnam Pro"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
  label-caps:
    fontFamily: "Be Vietnam Pro"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.08em

rounded:
  none: 0px
  sm: 8px
  md: 16px
  lg: 24px
  full: 9999px

spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 64px
  gutter: 24px
  margin: 48px

components:
  page:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
  hero:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.display}"
    padding: "{spacing.xl}"
  divider:
    backgroundColor: "{colors.border}"
    height: 1px
  divider-signature:
    backgroundColor: "{colors.tertiary}"
    width: 2px
    height: 48px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.card}"
    typography: "{typography.nav-link}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: 48px
  button-primary-hover:
    backgroundColor: "#0A2740"
    textColor: "{colors.card}"
  button-secondary:
    backgroundColor: "{colors.card}"
    textColor: "{colors.primary}"
    typography: "{typography.nav-link}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: 48px
  button-give:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.card}"
    typography: "{typography.nav-link}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: 48px
  button-give-hover:
    backgroundColor: "#74500F"
    textColor: "{colors.card}"
  nav-link-active:
    backgroundColor: "#EFF4F7"
    textColor: "#0A2740"
    typography: "{typography.nav-link}"
    rounded: "{rounded.full}"
    padding: "{spacing.sm}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
  input-error:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-sm}"
  badge-season:
    backgroundColor: "{colors.subtle}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: "{spacing.xs}"
  badge-success:
    backgroundColor: "{colors.success}"
    textColor: "{colors.surface}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: "{spacing.xs}"
  icon-roundel:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.full}"
    size: 44px
  footer:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.secondary}"
    typography: "{typography.body-sm}"
    padding: "{spacing.xl}"
---

# Anê Thành

## Overview

This is a parish website: read by grandparents checking Mass times on a phone, by ban mục vụ (parish council) volunteers logging in from a shared laptop to post an event, and by a teenager searching last Sunday's gospel reflection between classes. Vietnamese is the default language, English a toggle away, and every typeface decision downstream of that has to survive full Vietnamese diacritics (ẳ, ữ, ộ, ế) — not just render them, but hold their proportions and weight the way they would in print.

The direction is **easy to read and easy to use**, on a warm, quiet palette: Deep Space Blue ink-dark on warm paper, white cards, and a single liturgical gold accent. It replaced a cool steel-and-lavender treatment (v2), which itself replaced a warm Vietnamese Heritage (sơn mài red / temple gold) palette. The UI/UX Pro Max design data for church sites asks for "warm gold + deep blue + white", service times first and nothing hidden; v3 follows that while keeping v2's structural discipline: flat surfaces, one accent with one job, a hierarchical radius scale, generous density.

What changed in v3 is aimed at the readership above, many of them older and on phones: every text size went up one step (body 17px, nothing under 13px), every button is at least 48px tall, the phone header carries a one-tap language switch and a *labelled* Menu button, the phone menu is large rows with an icon beside each word, and the homepage repeats the menu as six big shortcut cards. See **Ease of use** below; those rules outrank taste calls elsewhere in this file.

What this direction gives up, deliberately: some of v2's restraint. White cards and gold are warmer and a little louder than steel and lavender; it's still an unhurried register, not a dashboard one, so the admin screens should feel like a calmer version of the public site rather than a bare utility panel bolted on the side (the two must never diverge again — see Do's and Don'ts).

## Colors

Every derived ramp holds its anchor's hue constant and only moves lightness, so each family reads as one pigment. Tailwind's own `slate` scale is remapped to the warm neutrals, so `text-slate-*`, `bg-slate-*` and `border-slate-*` everywhere in the app follow this palette with no class changes.

- **Primary (#0D324D — Deep Space Blue):** every primary interaction: links, primary buttons, the active nav state, focus rings. 12.5:1 on the paper, so it never needs a lighter "link blue". One blue does the whole job.
- **Tertiary (#8A5F14 — liturgical gold):** the accent, with exactly three jobs: the Ủng hộ (Give) button, `badge-season` chips (as its light tint #F3E6C8) and the one `divider-signature` rule per page. White text on it is 5.6:1. It appears nowhere else: not on headings, not on generic tags. A lighter gold (#E8C26B, `accent-300`) exists only for text on the dark blue (7.8:1), never on paper.
- **Secondary (#5E5A52):** warm grey for metadata — dates, authorship, footer copy. 6.5:1 on paper. **This is the lightest grey allowed for text.** `slate-500` (#857E72, 3.8:1) and lighter are for icons, borders and decoration only.
- **Surface (#FAF8F4), Neutral (#F3EFE8) and Card (#FFFFFF):** warm paper is the page ground; neutral is the half-step-deeper band used for the footer, the admin sidebar and alternating page sections; white is for cards and form fields, so a card or a place to type stands off the page.
- **On-surface (#1C1A17):** warm ink for all body text and headings. 16:1 on paper.
- **Border (#E3DDD2):** hairlines that separate; never the only edge of something you can type in.
- **Field border (#857E72):** form fields get a 3:1 edge (WCAG 1.4.11), enforced in `index.css` over the hairline utilities, so every input in the app, admin included, is visibly a box.
- **Subtle (#F3E6C8):** the gold tint behind `badge-season` chips only.
- **Success (#3F6144)** and **Error (#874A34):** dusty sage and dusty terracotta, unchanged from v2, both above 6:1 on paper and white.

## Typography

Two faces, split by classification, both already vetted for full Vietnamese diacritic support at every weight used.

**Playfair Display** carries the voice — display and both headline levels, set at 700 only. A high-contrast transitional serif with the dramatic thick-thin stroke of missal and hymnal lettering; at 56px it reads as a title page, not a SaaS hero. It is used at exactly one weight because the whole point of choosing a serif this expressive is the shape contrast against the sans below it — a second Playfair weight would just be indecision wearing a costume. Self-hosted from Google Fonts (already wired into `index.html`); fallback `"Playfair Display", Georgia, serif`. SIL Open Font License.

**Be Vietnam Pro** carries the apparatus — body copy, navigation, labels, buttons — at 400 (body) and 600 (nav, labels, emphasis). It was designed specifically for the Vietnamese market with full diacritic coverage as a first-class concern rather than a retrofitted subset, which is the actual reason it's here over a more common humanist sans: this is the one typographic decision in the system with a hard functional requirement behind it, not just a taste call. Fallback `"Be Vietnam Pro", -apple-system, "Segoe UI", Roboto, sans-serif`.

**Before adopting any third face for a future section** (e.g. a numerals face for event countdowns), test it against `ẳ ữ ộ ế Đ` at the target size and weight. A face that looks fine in the Latin alphabet can still clip diacritic marks or misalign tone marks in Vietnamese — this has already been the deciding factor once (Be Vietnam Pro over the system sans stack) and should stay the standing test.

The scale runs on roughly a 1.35 editorial ratio from 56px down to 13px. It was raised one step in v3 by overriding Tailwind's `xs`/`sm`/`base`/`lg`/`xl` sizes (13/15/17/19/21px), so every existing `text-sm` and `text-xs` grew with it, hand-broken so `display` and `headline-lg` sit clearly apart rather than one ratio-step from each other. Tracking is optical: −0.02em at display, neutral through body, +0.10em on the uppercase `label-caps` level. Line height moves inversely with size, 1.05 at display to 1.65 at `body-lg`.

## Ease of use

These come from the UI/UX Pro Max skill's priority rules (accessibility, touch, readable type, navigation) applied to this readership. They outrank taste calls elsewhere in this file.

- **Text:** body 17px; nothing smaller than 13px, and 13px only for uppercase labels and chips. A page's introduction under its title uses `.page-lede` (19px, full ink), never grey.
- **Grey:** no text lighter than `slate-600` (#5E5A52).
- **Targets:** buttons at least 48px tall (`.btn`); every other link or control at least 44px (`min-h-11`), or 24px with spacing for inline links in running text.
- **Phones:** primary actions stack as full-width buttons, one per row.
- **Language:** switching is one tap from any page. Desktop shows the two-segment toggle; phones show a single button naming the *other* language in that language ("English" / "Tiếng Việt").
- **Menu:** the phone menu button says "Menu" / "Đóng" beside its icon. The menu lists Trang chủ first, one 56px row per page with an icon beside the word, then full-width Ủng hộ and call buttons. It closes on Escape and on navigation.
- **Icons:** always beside a word, never instead of one (except universally known controls, which still carry an accessible name). One icon set, `components/Icon.tsx`, so a page has the same picture in the menu, the homepage cards and the footer.
- **Way back:** detail pages open with a blue "← back to list" link; the logo always goes home, and Trang chủ is in the phone menu for people who don't know that.
- **Homepage:** after this Sunday's Mass, "Quý vị muốn tìm gì?" repeats the site's sections as six large cards, each with an icon, the page name and one sentence on what's there.
- **Requests end in the contact form.** Every "sign up", "join" or "ask" button leads to `/contact`, filled in from where the visitor came from: an event (`?event=`, topic Ghi danh), a ministry (`?ministry=`, topic Tham gia ban mục vụ) or a general join link (`?topic=join`). Never a `mailto:` button: on many computers it opens nothing, and the request never reaches admin Tin nhắn. Coming from the menu, the topic starts on "Chọn chủ đề" so the visitor chooses it.
- **Say what happens next.** A confirmation says what was received, when and how we reply, and who to call if it is urgent; never only "Thành công".
- **A button says where it goes.** The event page's main button is "Ghi danh / Hỏi về sự kiện này", not "Xem thêm": the visitor is already reading the details.
- **Copy, don't retype.** Numbers people paste elsewhere (BSB, account number, transfer reference) have a "Sao chép" button beside them that says "Đã chép" for two seconds. A value not filled in yet shows "—" and no button; bank details live in `BANK_DETAILS` in `lib/constants.ts`.
- **Addressing the visitor:** "quý vị", not "bạn" ("các bạn trẻ", the young people, is fine).
- **Times and places read as spoken.** Event times show as "5 giờ chiều" / "10 giờ 30 sáng" in Vietnamese and "5:00 pm" in English (`formatEventTime`). In lists, the church's own address shortens to the venue name (`shortLocation`); the full address is on the event page. Both live in `lib/format.ts`.
- **Previews are plain text.** Excerpts come from `htmlToText`, so a paragraph break becomes a space instead of gluing two words together, and they never start by repeating the title above them (`withoutLeadingTitle`).
- **Social links are ordinary outline buttons** with the network's name beside its icon ("Facebook", "YouTube"), never in the network's brand colour: a second loud colour competes with the page's one real action.
- **No file names on show.** Photo names appear without their file ending ("Lễ Giáng Sinh", not "Lễ Giáng Sinh.webp"), on the public gallery and in admin alike (`photoName`).

## Layout

The site stays on the existing 4px-based spacing scale and the existing `max-w-7xl` centered container — that infrastructure was already sound and doesn't need re-deriving. Marketing and devotional content (home hero, About, page headers) stays **symmetric and centered**, which is the right register for a communal, welcoming institution; this is the one place this system deliberately does *not* reach for asymmetry, because a parish homepage that feels like it's making an editorial argument would be the wrong tone.

Reflection and gospel-reading content is capped at **~68 characters** measure — it is read start to finish, often at length, and the current uncapped prose width in `ReflectionDetail` should be fixed to this cap.

One signature layout device: a **2px vertical accent rule** (`divider-signature`, 48px tall, centered, in the gold accent color) marking a major transition — between the hero and the events strip on the homepage, for instance. It is used at most once per page. Sprinkled more often than that it stops being a landmark and becomes wallpaper.

Density stays even and generous throughout the public site — this is not a dashboard and never wants to feel like one. The admin dashboard is the one place a **denser** rhythm (tighter `spacing.sm` row padding in data tables) is appropriate, and even there it should sit on the same color and type tokens as the public site, not fall back to unstyled defaults.

## Elevation & Depth

The interface is flat by default: cards and buttons carry **no resting shadow**, only a 1px `border`-colored hairline. Cards that are links add a soft ink-tinted shadow (`rgba(28, 26, 23, 0.08)`) and a blue border on hover, so even a shadow reads as ink, not generic UI chrome.

Elevation is reserved for things that are genuinely floating above the page: the gallery lightbox, dropdown menus, and toast confirmations get a real shadow (two layers — a tight dark one and a wider soft one, both ink-tinted) because they are actually above other content. A static card is not, and should not borrow their shadow to look important.

**Retire `.hover-lift`.** Its translate-and-scale-up-on-hover contradicts the rest of the system's restraint — nothing else in this design moves position on hover, only color. Any element currently using it should drop to a plain color/border transition instead.

## Shapes

Radius is **hierarchical, and this is the biggest structural break from the previous system**: buttons are no longer full pills. The pill (`rounded.full`) is reserved for a specific class of object — avatars, the logo mark, social icon roundels (`icon-roundel`), and pill-shaped status chips (`badge-season`, `badge-success`), and the active-page indicator in the desktop nav — echoing the circular moon-gates and gongs of Vietnamese temple architecture, where a true circle marks something as a distinct, symbolic object rather than a generic container.

Everything else steps down: inputs and small controls at `rounded.sm` (8px), buttons at `rounded.md` (16px), cards and panels at `rounded.lg` (24px). Chips are the one deliberate exception to "chips follow control radius" — they use `rounded.full` specifically because a season badge or a success confirmation is meant to read as a small, complete object, the same symbolic register as the roundels.

Borders are 1px solid in `{colors.border}` at rest, 1px solid in `{colors.primary}` on focus, with a 2px offset focus ring in `{colors.primary}` (clears 3:1 against both `surface` and `neutral`).

## Components

**Buttons.** `button-primary` (Deep Space Blue fill, white text) is the general-purpose primary action — "Submit," "Learn more," "RSVP." `button-give` is chromatically and structurally identical in every way *except* color: gold fill, white text — and it is the **only** place the accent appears as a button. Never style a second button with the accent color; if something else needs to stand out, give it more space or move it higher on the page, not a second accent. `button-secondary` is text-on-paper with a `{colors.primary}` 1px border (described here since `borderColor` isn't a tokenizable sub-token) — used for "Cancel" and secondary navigation actions.

**Nav.** The header is a flat white bar. `nav-link-active` is a pale-blue pill only because it is functioning as a status indicator (which link is current), consistent with the "circle = symbolic object" rule above — it is not a general button shape creeping back in. On phones the same state is a pale-blue row in the menu.

**Cards.** White fill, 24px radius, a 1px `border` hairline, no resting shadow — white on warm paper plus the hairline is what separates a card from the page. Only a card that is itself a link takes the ink-tinted hover shadow; a static card never does, since the shadow would promise a click that isn't there. Used for genuinely discrete records: one event, one reflection preview, one ministry.

**Inputs.** White fill with a `field-border` edge, 8px radius, `body-md` type at full size (people fill these out on phones, in dim rooms after a Sunday evening Mass — 16px avoids the mobile-Safari zoom-on-focus behavior that a smaller size triggers). `input-error` swaps text to `error` and must always ship with an inline message and the standard error icon — never a color change alone.

**Badges.** `badge-season` marks a liturgical-season or festival highlight (gold tint, ink text). `badge-success` marks a completed action (sage-filled). Both are pills, both are `label-caps` type, and both should be rare enough on a page that seeing one means something.

**Admin dashboard.** Every token above applies identically in `/admin/*`. The dashboard is not a separate visual product; it uses the same colours, type sizes and buttons. Its layout rules are in **Admin** below.

## Admin

The people who update the site are parish volunteers, often on a phone, often not technical. These rules come from the UI/UX Pro Max skill's guidance for admin tools (an app shell with a sidebar, a list with a toolbar, a detail form; confirm before destroying; say when something worked; empty states that say what to do) applied to them. Shared pieces live in `components/admin/AdminUI.tsx`.

- **Its own frame.** The public header and footer are not shown under `/admin`. Desktop has a white left sidebar: logo and "Quản trị Website", one 48px row per section with an icon beside the word, then "Xem trang", the language switch, who is signed in, and "Đăng xuất". A red count beside "Tin nhắn" says how many messages wait for a reply.
- **Signed in on the public site.** A thin dark-blue bar above the public header shows who is signed in, "Vào trang quản trị" and "Đăng xuất". These never go in the public menu itself: on a laptop it has no room for two more items, and its labels would wrap onto two lines.
- **Phone tab bar.** Fixed at the bottom, 64px, at most five tabs so every label stays readable: Tổng quan, Sự kiện, Lời Chúa, Tin nhắn, and "Khác" (More), which opens a sheet with Hình ảnh, Ban mục vụ, the language switch and Đăng xuất. Never label it "Thêm": that word already means "Add" on every page.
- **Dashboard first.** The overview opens with the two most common jobs as big cards ("Thêm sự kiện", "Viết bài Lời Chúa"), then four numbers (two per row on a phone), upcoming events and waiting messages.
- **List first, form on demand.** A section opens on its list with one primary button at the top right ("Thêm sự kiện", "Viết bài mới"). The form opens only when adding or editing, with a "← Quay lại danh sách" link above it, and closes after saving. Never show an empty form above the list.
- **Forms.** Group fields into cards (the basics; the text; the picture; links). Required fields say "(bắt buộc)" in words; optional sections say "Không bắt buộc". Each field has a visible label above it, a plain example as placeholder and, where the format matters, a hint under it ("Ví dụ: 5:00 PM"). Save and Cancel live in a bar that stays at the bottom of the screen while the form scrolls, Save on the right and widest on a phone. The save button names the result ("Đăng sự kiện", "Lưu thay đổi"), not "Submit".
- **Unsaved work.** Leaving a form with changes (the back link, Cancel, reload, closing the tab) asks first.
- **Draft, preview, publish.** New events and Lời Chúa posts have "Lưu nháp" beside the publish button; editing something already published offers only "Lưu thay đổi". Drafts sit in their own "Bản nháp" filter with "Xem trước" (the real public page in a new tab, under a "Bản nháp" banner only signed-in admins can see), "Đăng", "Sửa" and "Lưu trữ". Visitors never see a draft: lists, the homepage, prerendered pages and direct links all skip it. Archiving remembers whether it was a draft, so "Khôi phục" puts it back where it was. Drafts are hidden, not secret: the content store is world-readable, so nothing private goes in one.
- **Filters, not buttons.** Views of one list (Đã đăng / Bản nháp / Lưu trữ; Chờ trả lời / Đã trả lời) are one segmented control with a count in each part, never separate primary buttons. With three parts, phones show each count under its label.
- **Sign-in.** The login page has "Quên mật khẩu?" under the password, which sends Firebase's reset email to the address typed above and says so without revealing whether that address has an account.
- **Rows.** On a desktop, a table with 15–17px text and real buttons for actions (`.btn-sm`, 44px). Below `lg`, each row becomes a card with its actions as full-width buttons. Dates are written out ("Thứ Năm, 24 tháng 12, 2026"), never `2026-12-24`.
- **Destructive actions.** Archive and delete use `.btn-danger` (red text and edge on white) and always confirm in words that say what happens and whether it can be undone. Delete-forever and "remove a person" sit one step further away (in the archive tab, inside the edit form) than everyday actions.
- **Feedback.** Every save, archive, restore, upload and delete ends with a short toast in the admin's language. Busy buttons show a spinner and say what they are doing ("Đang lưu...").
- **Nothing on hover only.** Every action is visible without a mouse; a phone has no hover.
- **Empty states.** Say what is missing and offer the next step as a button ("Chưa có sự kiện nào" + "Thêm sự kiện"). A search with no results offers "Xóa tìm kiếm".
- **A failed load says so.** When a list cannot be read, say "Không tải được…" with a "Tải lại trang" button, and show "—" instead of a count. Never fall back to the empty state: "Không có tin nhắn nào" after a failed read tells a volunteer there is nothing to answer.

## Do's and Don'ts

- **Do** keep the gold accent (`tertiary`, #8A5F14) exclusively on the Give action, season badges and the one signature rule. The moment it appears on another kind of element, it stops reading as a deliberate accent and starts reading as "the site's brown."
- **Don't** put `rounded.full` on a button. Full circles are reserved for avatars, the logo, icon roundels, and status/season chips — a button that becomes a pill again is this design reverting to the system it replaced.
- **Do** test any new typeface against `ẳ ữ ộ ế Đ` before adopting it, at the actual size and weight it will ship at. This system has exactly two vetted faces (Playfair Display, Be Vietnam Pro); a third needs to clear the same bar.
- **Don't** add a resting shadow to a card, button, or section. Flat + hairline border is the system; shadow is reserved for the lightbox, dropdowns, and toasts, which are the only things actually floating above the page.
- **Do** limit the vertical accent `divider-signature` rule to at most one per page. It's a landmark, not a decoration.
- **Don't** introduce a second gray scale. Every neutral in this system traces back to the warm `slate-*` ramp — an ad-hoc hex or an unrelated gray next to them will look like a bug, not a choice.
- **Don't** set text in `slate-500` or lighter, or below 13px, and don't shrink a button below 48px to make a row fit — wrap the row or stack it instead.
- **Don't** add an icon-only control where a word fits. If it must be icon-only, it needs an accessible name and a 44px target.
- **Do** cap reflection and gospel-reading body text at ~68 characters measure.
- **Don't** encode event status (cancelled, sold out, happening now) with color alone — pair it with a label or icon. Status should always be readable without relying on color perception at all.
- **Do** hold the admin dashboard to the exact same tokens as the public site — same radius scale, same shadow rules, same type. It should never visibly diverge again.
- **Don't** retire `.hover-lift` by deleting the class and leaving call sites broken — replace each usage with the plain color/border hover transition before removing it.
- **Don't** put an always-open "add new" form above an admin list, or a page's save button in a separate card from its form. The list comes first; the form opens on demand and its save bar stays in view.
- **Don't** reveal admin actions on hover only. Edit and delete must be visible buttons on every device.
