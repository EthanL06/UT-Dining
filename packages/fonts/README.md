# @ut-dining/fonts

Static cuts of [Roboto Flex](https://fonts.google.com/specimen/Roboto+Flex) (SIL Open Font License, `fonts/OFL.txt`). The app can't set variable font axes, so each size and weight it uses is its own file, Latin only.

## App text

Every `Text` in the app (`apps/mobile/components/ui/typography.ts`) uses a `RobotoFlex-<size>-<weight>.ttf` cut, with the optical size set to the font size, the way a browser sets it. Titles are 800 (700 for `title3`), labels 600, body 400. The app loads them before it hides the launch screen (`apps/mobile/hooks/useAppFonts.ts`). To add a size or weight, add it to `CUTS` in `scripts/app_cuts.py`, run it on the Google Fonts Latin `opsz,wght` file, and add the file to `apps/mobile/utils/appFonts.ts`; `typography.test.ts` fails until both exist.

## Year in Food

Each width and weight the poster style uses:

| File | Width | Weight | Optical size | Used for |
| --- | --- | --- | --- | --- |
| `RobotoFlex-YearBig.ttf` | 25 | 900 | 144 | Big numbers and summary tiles |
| `RobotoFlex-YearHead.ttf` | 140 | 500 | 17 | Headlines |
| `RobotoFlex-YearBody.ttf` | 100 | 400 | 18 | Body lines |
| `RobotoFlex-YearBold.ttf` | 100 | 800 | 18 | Buttons and quiz answers |
| `RobotoFlex-YearRow.ttf` | 40 | 800 | 24 | Row values and lists |
| `RobotoFlex-YearCard.ttf` | 44 | 1000 | 40 | The Year in Food card on Home |
| `RobotoFlex-YearQuestion.ttf` | 25 | 900 | 44 | Quiz questions |

Made from the Google Fonts Latin subset with `fontTools.varLib.instancer`. The app imports them by name (`@ut-dining/fonts/RobotoFlex-YearBig.ttf`) and the website's share images read them from this folder.
