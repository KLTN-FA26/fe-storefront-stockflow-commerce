# Fonts of the design brief

The design brief (`TECHNICAL_SPEC`) is written with real text, so a printer can select, copy and search
it. Its text is set in Noto Sans, which holds the Vietnamese letters. The fonts are embedded in the PDF
as subsets of the letters the brief uses. They are loaded by
`src/features/product-design/components/studio/brief-render.ts`.

| File                   | Use                    | Source                                                                     | Licence                               |
| ---------------------- | ---------------------- | -------------------------------------------------------------------------- | ------------------------------------- |
| `NotoSans-Regular.ttf` | body text of the brief | the same file as the BE's papers (`src/main/resources/fonts`), Google Noto | SIL Open Font License 1.1 (`OFL.txt`) |
| `NotoSans-Bold.ttf`    | headings, bold labels  | as above                                                                   | as above                              |
