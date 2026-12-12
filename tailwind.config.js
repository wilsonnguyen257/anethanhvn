/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        // Be Vietnam Pro carries the apparatus — body, nav, labels, controls.
        // Purpose-built for the Vietnamese market with full diacritic coverage
        // as a first-class concern, not a retrofitted subset.
        sans: [
          '"Be Vietnam Pro"', '-apple-system', 'BlinkMacSystemFont',
          '"Segoe UI"', 'Roboto', 'Helvetica', 'Arial', 'sans-serif',
        ],
        // Playfair Display carries the voice — display and headline type only,
        // set at 700 only. High-contrast transitional serif, missal/hymnal register.
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      colors: {
        // --- Anê Thành palette v3 ("easy to read"): Deep Space Blue on warm
        // paper, with liturgical gold as the single accent — see DESIGN.md.

        // Primary — Deep Space Blue. Every primary interaction: links,
        // primary buttons, active nav state, focus rings.
        brand: {
          50: '#EFF4F7',
          100: '#D6E3EA',
          200: '#AFC8D5',
          300: '#7FA4BA',
          400: '#4F7B9B',
          500: '#285E80',
          600: '#0D324D',
          700: '#0A2740',
          800: '#071C30',
          900: '#041220',
        },
        // Accent — liturgical gold. One job only: the Give action, the
        // liturgical-season badge and the page's one signature rule.
        // Default sits at 400 (white text 5.6:1), hover at 500, active at 600.
        // 300 is the light gold for use on the dark blue only (7.8:1).
        accent: {
          50: '#FBF6EC',
          100: '#F7EDD9',
          200: '#F3E6C8', // badge-season fill (ink text 14:1)
          300: '#E8C26B', // gold on dark blue only
          400: '#8A5F14', // the default accent
          500: '#74500F',
          600: '#5E410C',
          700: '#4A330A',
          800: '#352507',
          900: '#201604',
        },
        // Warm paper — page ground.
        surface: '#FAF8F4',

        // Every neutral in this system is a warm paper-and-ink tint.
        // Remapping Tailwind's own `slate` scale means every existing
        // `text-slate-*` / `bg-slate-*` / `border-slate-*` class in the app
        // inherits the palette with no class-name changes required.
        // 600 is the lightest grey allowed for text (6.5:1 on paper);
        // 900 is ink.
        slate: {
          50: '#FAF8F4',
          100: '#F3EFE8',
          200: '#E3DDD2',
          300: '#CCC4B6',
          400: '#A9A193',
          500: '#857E72',
          600: '#5E5A52',
          700: '#46423C',
          800: '#2E2B27',
          900: '#1C1A17',
        },
        // Error — dusty terracotta. Remaps Tailwind's `red` so every existing
        // error/destructive usage (form validation, delete actions) lands in-family.
        red: {
          50: '#FBF2EF',
          100: '#F5DFD8',
          200: '#E7C0B3',
          300: '#D49985',
          400: '#BC7860',
          500: '#9F5C43',
          600: '#874A34',
          700: '#6B3A29',
          800: '#4E2A1E',
          900: '#321A13',
        },
        // Success — dusty sage. Remaps both `green` and `emerald` (the
        // codebase uses both) to one family.
        green: {
          50: '#F1F6F2',
          100: '#DCEADD',
          200: '#B9D4BC',
          300: '#91B896',
          400: '#6C9973',
          500: '#517A57',
          600: '#3F6144',
          700: '#304B34',
          800: '#223524',
          900: '#141F15',
        },
        emerald: {
          50: '#F1F6F2',
          100: '#DCEADD',
          200: '#B9D4BC',
          300: '#91B896',
          400: '#6C9973',
          500: '#517A57',
          600: '#3F6144',
          700: '#304B34',
          800: '#223524',
          900: '#141F15',
        },
      },
      // Type scale raised one step for an older readership: body text is
      // 17px, the smallest text anywhere is 13px. Every `text-sm`/`text-xs`
      // in the app grows with it, so no page needs re-editing for size.
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.25rem' }],    // 13px
        sm: ['0.9375rem', { lineHeight: '1.45rem' }],    // 15px
        base: ['1.0625rem', { lineHeight: '1.7rem' }],   // 17px
        lg: ['1.1875rem', { lineHeight: '1.8rem' }],     // 19px
        xl: ['1.3125rem', { lineHeight: '1.9rem' }],     // 21px
      },
      borderRadius: {
        // Hierarchical, per DESIGN.md: sm(lg)=inputs, md(xl)=buttons, lg(2xl)=cards.
        // rounded-full stays Tailwind's default — reserved for avatars, the logo
        // mark, icon roundels, and status/season chips only.
        xl: '16px',
        '2xl': '24px',
      },
    },
  },
  plugins: [],
}
