# Zvoove website brand references

Verified against the public [Zvoove website](https://zvoove.com/) on 13 December 2026. These are observed website values, not a claim to reproduce a separate corporate brand manual.

## Color evidence

| Website value | Exact color | Observed use |
| --- | --- | --- |
| Accent green | `#7CFFB0` / `rgb(124 255 176)` | `.bg-accent`, `.text-accent`, and the primary form button background |
| Midnight | `#1A1246` / `rgb(26 18 70)` | Body text, `.bg-midnight`, `.text-midnight`, and primary form button text |
| Gray news | `#F2F4F5` / `rgb(242 244 245)` | `.bg-gray-news` and page surfaces |
| Secondary blue | `#8AB5FF` / `rgb(138 181 255)` | Explicit background utility in the website stylesheet |

Primary evidence is the website's [Tailwind stylesheet](https://zvoove.com/wp-content/themes/zvoove/dist/A.tailwind.css.pagespeed.cf.NCM-ExKtW7.css). The [main stylesheet](https://zvoove.com/wp-content/themes/zvoove/dist/A.main.css,qver=1789067768.pagespeed.cf.Y4uY7qfbnV.css) also explicitly sets its primary form button to `background:#7cffb0;color:#1a1246`.

Green is an accent and button fill. Midnight text on the green retains the website's pairing. Additional neutral shades and dark-mode surfaces in this application are product design choices derived from this palette; the public website was not used as evidence of an official dark theme.

## Typography and local font asset

The website uses **Overpass** for both body text and headings. Its Tailwind CSS sets `html` and `body` to `font-family:Overpass,sans-serif`. Its body rule uses `font-size:18px`, `line-height:1.5`, and `font-weight:300`. The website's main stylesheet declares normal Overpass faces at weights 200, 300, 400, 500 and 600, all pointing to the same font file.

The exact publicly served [Zvoove Overpass font](https://zvoove.com/wp-content/themes/zvoove/assets/fonts/overpass.woff2) is bundled unchanged at:

- [`assets/brand/overpass.woff2`](assets/brand/overpass.woff2) — WOFF2, 38,720 bytes.
- SHA-256: `e505e654ef4708d9c3d0da4c03e57ae1df262e07377938d4f456a71918c8aa3d`.
- Internal family: `Overpass`; style name: `Regular`.
- Internal variable axis: `wght` 100–900, default 400.
- Website-declared coverage: Latin and common punctuation/currency symbols. The bundled file is the original website asset, not a newly generated subset.

The font can be declared as a variable font with `font-style:normal`, `font-weight:100 900`, and `font-display:swap`. Main application styles reference the local asset; the standalone architecture page references `../../assets/brand/overpass.woff2`. A self-contained preview may embed the same bytes. No Google Fonts request is required for Overpass.

The application retains Overpass for Zvoove brand marks and key headings. Operational text, navigation, controls and tables use the platform’s native system sans-serif stack (San Francisco on Apple platforms, Segoe UI on Windows, with Roboto/Arial fallbacks). Code and identifiers retain a monospace font. The product uses a restrained 15px body, 14px controls and table text, and 12–13px labels and supporting text; inputs remain 16px on narrow screens to avoid mobile focus zoom. These application choices do not attempt to copy every marketing-page type size. Header buttons use a shared 40px height, 13px type, consistent padding and 8px spacing. Session controls stay together, and the command center uses the bottom-left profile as its single account entry.

## Font license and attribution

The downloaded font's embedded metadata identifies `Copyright 2021 The Overpass Project Authors (https://github.com/RedHatOfficial/Overpass)` and the SIL Open Font License URL. The upstream [OFL.txt](https://github.com/RedHatOfficial/Overpass/blob/master/OFL.txt) carries the same copyright and the SIL Open Font License, Version 1.1.

An unchanged copy of that license is included as [`assets/brand/OFL-Overpass.txt`](assets/brand/OFL-Overpass.txt). The website font file itself has not been renamed internally, edited or converted.

## Scope

The live application and interactive architecture reference use the brand palette and font. The source Mermaid files and separately exported architecture SVGs remain their existing static reference exports; the architecture HTML styles its inline SVG diagrams without changing their nodes, dependencies or source exports.
