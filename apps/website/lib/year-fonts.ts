import localFont from 'next/font/local';

const big = localFont({
  src: '../node_modules/@ut-dining/fonts/fonts/RobotoFlex-YearBig.ttf',
  variable: '--font-year-big',
  display: 'block',
});
const head = localFont({
  src: '../node_modules/@ut-dining/fonts/fonts/RobotoFlex-YearHead.ttf',
  variable: '--font-year-head',
  display: 'block',
});
const body = localFont({
  src: '../node_modules/@ut-dining/fonts/fonts/RobotoFlex-YearBody.ttf',
  variable: '--font-year-body',
  display: 'block',
});
const bold = localFont({
  src: '../node_modules/@ut-dining/fonts/fonts/RobotoFlex-YearBold.ttf',
  variable: '--font-year-bold',
  display: 'block',
});
const row = localFont({
  src: '../node_modules/@ut-dining/fonts/fonts/RobotoFlex-YearRow.ttf',
  variable: '--font-year-row',
  display: 'block',
});

const question = localFont({
  src: '../node_modules/@ut-dining/fonts/fonts/RobotoFlex-YearQuestion.ttf',
  variable: '--font-year-question',
  display: 'block',
});

export const yearFontClass = [big, head, body, bold, row, question]
  .map((font) => font.variable)
  .join(' ');
