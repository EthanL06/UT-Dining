import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';
import { COPY_MESSAGES, type CopyRule, copyFindings } from './ui-copy-rules.ts';

type Rule =
  | CopyRule
  | 'color-literal'
  | 'spacing-literal'
  | 'static-inline-style'
  | 'icon-button-label'
  | 'locale-time'
  | 'weekday-array'
  | 'hand-rolled-loading'
  | 'hand-built-search-field'
  | 'hand-built-separator'
  | 'dashboard-empty-state';

interface Finding {
  file: string;
  line: number;
  rule: Rule;
}

type Baseline = Record<string, Partial<Record<Rule, number>>>;

const BASELINE_PATH = 'scripts/dev/ui-rules-baseline.json';

const MESSAGES: Record<Rule, string> = {
  ...COPY_MESSAGES,
  'color-literal':
    'raw color. Use a theme token (useTheme in the app, a CSS variable or Tailwind token on the web) or BRAND_COLORS from @ut-dining/core',
  'spacing-literal':
    'numeric margin, padding or gap in a style object. Use a className (m-4, gap-x-2) or a named constant',
  'static-inline-style':
    'inline style with only fixed values. Move it to className, or to a named style if it must be a style',
  'icon-button-label':
    'button with no text and no label. Add accessibilityLabel (app) or aria-label (web), or use IconButton',
  'locale-time': 'toLocaleTimeString. Use formatCentral or formatHhmm from @ut-dining/core',
  'weekday-array':
    'hardcoded weekday names. Use the weekday helpers in @ut-dining/core (toCentralTime, formatCentral)',
  'hand-rolled-loading':
    'spinner or hand-rolled pulse. Loading is a skeleton: SkeletonPulse and SkeletonBar from ~/components/ui/Skeleton, or a Button with loading',
  'hand-built-search-field':
    'search icon next to a TextInput. Use SearchField from ~/components/ui/SearchField',
  'hand-built-separator':
    "hand-built separator line. Use RowSeparator (a row's top hairline) or Divider from ~/components/ui/Separator",
  'dashboard-empty-state':
    'hand-written empty message. Use EmptyState from components/dashboard/empty-state',
};

const UI_FILE =
  /^apps\/(mobile\/(app|components)\/|website\/(app|components)\/|dashboard\/(app|components)\/).*\.tsx$/;
const UI_SKIP = [/^apps\/mobile\/components\/ui\//, /^apps\/website\/components\/ui\//];
const RN_STYLE_FILE = /^apps\/mobile\//;
const DATE_FILE =
  /^apps\/(mobile\/(app|components|hooks|utils)\/|website\/(app|components|lib)\/|dashboard\/(app|components|lib)\/).*\.(ts|tsx)$/;
const DATE_SKIP = [/^apps\/mobile\/utils\/date\.ts$/];
const SKIPPED = [/(^|\/)node_modules\//, /\.d\.ts$/, /\.test\.tsx?$/, /^apps\/mobile\/widgets\//];

const COLOR = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\(.*\)|hsla?\(.*\))$/i;
const SPACING = new Set([
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'padding',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingHorizontal',
  'paddingVertical',
  'paddingStart',
  'paddingEnd',
  'gap',
  'rowGap',
  'columnGap',
]);
const WEEKDAYS = new Set(
  [
    'sun',
    'mon',
    'tue',
    'tues',
    'wed',
    'thu',
    'thur',
    'thurs',
    'fri',
    'sat',
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ].map((day) => day.toLowerCase()),
);
const BUTTONS = new Set([
  'Pressable',
  'PressableScale',
  'TouchableOpacity',
  'button',
  'ActionIcon',
  'UnstyledButton',
]);
const LABEL_ATTRIBUTES = new Set([
  'accessibilityLabel',
  'aria-label',
  'aria-labelledby',
  'title',
  'accessible',
]);
const TEXT_TAGS = new Set(['Text', 'span', 'p', 'strong', 'label', 'Trans', 'Title']);

const propertyName = (name: ts.PropertyName) =>
  ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : null;

const isFixedValue = (node: ts.Expression): boolean =>
  ts.isStringLiteral(node) ||
  ts.isNoSubstitutionTemplateLiteral(node) ||
  ts.isNumericLiteral(node) ||
  node.kind === ts.SyntaxKind.TrueKeyword ||
  node.kind === ts.SyntaxKind.FalseKeyword ||
  (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand));

const isInsideClassName = (node: ts.Node) => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isJsxAttribute(parent)) {
      const name = parent.name.getText();
      return name === 'className' || name.endsWith('ClassName');
    }
    if (ts.isJsxElement(parent) || ts.isJsxSelfClosingElement(parent)) return false;
  }
  return false;
};

const tagName = (node: ts.JsxOpeningLikeElement) => node.tagName.getText();

const hasLabel = (attributes: ts.JsxAttributes) =>
  attributes.properties.some(
    (property) =>
      ts.isJsxSpreadAttribute(property) || LABEL_ATTRIBUTES.has(property.name.getText()),
  );

const childrenHaveText = (children: readonly ts.JsxChild[]): boolean =>
  children.some((child) => {
    if (ts.isJsxText(child)) return child.text.trim().length > 0;
    if (ts.isJsxExpression(child)) return child.expression !== undefined;
    if (ts.isJsxElement(child)) {
      return TEXT_TAGS.has(tagName(child.openingElement)) || childrenHaveText(child.children);
    }
    if (ts.isJsxSelfClosingElement(child)) return TEXT_TAGS.has(tagName(child));
    if (ts.isJsxFragment(child)) return childrenHaveText(child.children);
    return false;
  });

const checkFile = (file: string): Finding[] => {
  const ui = UI_FILE.test(file) && !UI_SKIP.some((pattern) => pattern.test(file));
  const dates = DATE_FILE.test(file) && !DATE_SKIP.some((pattern) => pattern.test(file));
  if (!ui && !dates) return [];
  const text = readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const findings: Finding[] = [];
  const add = (node: ts.Node, rule: Rule) =>
    findings.push({
      file,
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      rule,
    });

  const visit = (node: ts.Node) => {
    if (ui) {
      copyFindings(file, node, add);
      if (
        (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
        COLOR.test(node.text.trim()) &&
        !isInsideClassName(node)
      ) {
        add(node, 'color-literal');
      }
      if (
        RN_STYLE_FILE.test(file) &&
        ts.isPropertyAssignment(node) &&
        SPACING.has(propertyName(node.name) ?? '') &&
        ts.isNumericLiteral(node.initializer) &&
        node.initializer.text !== '0'
      ) {
        add(node, 'spacing-literal');
      }
      if (
        RN_STYLE_FILE.test(file) &&
        (((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
          tagName(node) === 'ActivityIndicator') ||
          (ts.isCallExpression(node) &&
            ['withRepeat', 'Animated.loop'].includes(node.expression.getText(source))))
      ) {
        add(node, 'hand-rolled-loading');
      }
      if (
        RN_STYLE_FILE.test(file) &&
        ts.isPropertyAssignment(node) &&
        propertyName(node.name) === 'backgroundColor' &&
        node.initializer.getText(source) === 'theme.separator'
      ) {
        add(node, 'hand-built-separator');
      }
      if (
        file.startsWith('apps/dashboard/') &&
        !file.endsWith('components/dashboard/empty-state.tsx') &&
        ts.isJsxText(node) &&
        /^No\b[^.]*\byet\b/.test(node.text.trim())
      ) {
        add(node, 'dashboard-empty-state');
      }
      if (
        ts.isJsxAttribute(node) &&
        node.name.getText() === 'style' &&
        node.initializer &&
        ts.isJsxExpression(node.initializer) &&
        node.initializer.expression &&
        ts.isObjectLiteralExpression(node.initializer.expression)
      ) {
        const { properties } = node.initializer.expression;
        if (
          properties.length > 0 &&
          properties.every(
            (property) => ts.isPropertyAssignment(property) && isFixedValue(property.initializer),
          )
        ) {
          add(node, 'static-inline-style');
        }
      }
      if (ts.isJsxElement(node) && BUTTONS.has(tagName(node.openingElement))) {
        if (
          !hasLabel(node.openingElement.attributes) &&
          node.children.some(
            (child) => ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child),
          ) &&
          !childrenHaveText(node.children)
        ) {
          add(node, 'icon-button-label');
        }
      }
    }
    if (dates) {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'toLocaleTimeString'
      ) {
        add(node, 'locale-time');
      }
      if (ts.isArrayLiteralExpression(node)) {
        const names = node.elements.filter(
          (element) =>
            ts.isStringLiteral(element) && WEEKDAYS.has(element.text.toLowerCase().trim()),
        );
        if (names.length >= 3) add(node, 'weekday-array');
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (ui && RN_STYLE_FILE.test(file) && /<Search\b/.test(text) && /<TextInput\b/.test(text)) {
    const at = text.search(/<Search\b/);
    findings.push({
      file,
      line: source.getLineAndCharacterOfPosition(at).line + 1,
      rule: 'hand-built-search-field',
    });
  }
  return findings;
};

const args = process.argv.slice(2);
const update = args.includes('--update');
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter(Boolean)
  .filter((file) => !SKIPPED.some((pattern) => pattern.test(file)))
  .filter((file) => {
    try {
      readFileSync(file);
      return true;
    } catch {
      return false;
    }
  });

const findings = files.flatMap(checkFile);
const counts: Baseline = {};
for (const finding of findings) {
  const rules = counts[finding.file] ?? {};
  rules[finding.rule] = (rules[finding.rule] ?? 0) + 1;
  counts[finding.file] = rules;
}

if (update) {
  const sorted = Object.fromEntries(
    Object.keys(counts)
      .sort()
      .map((file) => [
        file,
        Object.fromEntries(
          Object.entries(counts[file] ?? {}).sort(([a], [b]) => a.localeCompare(b)),
        ),
      ]),
  );
  writeFileSync(BASELINE_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
  process.stdout.write(`wrote ${BASELINE_PATH} (${findings.length} known findings)\n`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Baseline;
let failed = false;
let shrinkable = 0;
for (const [file, rules] of Object.entries(counts)) {
  for (const [rule, count] of Object.entries(rules) as [Rule, number][]) {
    const allowed = baseline[file]?.[rule] ?? 0;
    if (count <= allowed) continue;
    failed = true;
    process.stdout.write(`${file}: ${count} ${rule} (baseline ${allowed}): ${MESSAGES[rule]}\n`);
    for (const finding of findings) {
      if (finding.file === file && finding.rule === rule) {
        process.stdout.write(`  ${file}:${finding.line}\n`);
      }
    }
  }
}
for (const [file, rules] of Object.entries(baseline)) {
  for (const [rule, allowed] of Object.entries(rules) as [Rule, number][]) {
    if ((counts[file]?.[rule] ?? 0) < allowed) shrinkable += 1;
  }
}
if (shrinkable > 0 && !failed) {
  process.stdout.write(
    `${shrinkable} baseline entries can shrink: run make check-ui ARGS=--update and commit ${BASELINE_PATH}\n`,
  );
}
process.exit(failed ? 1 : 0);
