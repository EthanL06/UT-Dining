import ts from 'typescript';

export type CopyRule =
  | 'copy-tech-talk'
  | 'copy-punctuation'
  | 'copy-hours'
  | 'title-case'
  | 'close-icon'
  | 'image-size';

export const COPY_MESSAGES: Record<CopyRule, string> = {
  'copy-tech-talk':
    'tech talk in user-facing copy. Say what the student sees or gets, not how it works (AGENTS.md, Writing app copy)',
  'copy-punctuation':
    'em dash or arrow in copy, or an exclamation mark in an error. Use a comma, period or "to"; errors stay calm',
  'copy-hours': 'hour without a leading zero. Write 09:00 AM, or format with formatHhmm',
  'title-case':
    'button, chip or sheet title is not Title Case. Capitalize each word except short joining words',
  'close-icon':
    'hand-built close button. Use CloseButton or IconButton from ~/components/ui/IconButton, or SheetHeader',
  'image-size': 'img without width and height. Reserve its size so the page does not shift',
};

const COPY_ATTRIBUTES = new Set([
  'title',
  'subtitle',
  'label',
  'body',
  'placeholder',
  'accessibilityLabel',
  'aria-label',
  'alt',
  'description',
  'footer',
  'header',
]);
const TECH_WORDS =
  /\b(sync(s|ed|ing)?|cache[ds]?|caching|servers?|database|backend|API|OTA|geofences?|error codes?|quer(y|ies)|endpoints?|payloads?)\b/i;
const PUNCTUATION = /[—→←⇒]/;
const ERROR_WORDS = /\b(couldn'?t|can'?t|failed|error|went wrong|unable)\b/i;
const BAD_HOUR = /(^|[^\d:])[1-9]:[0-5]\d\s?(AM|PM)\b/;
const TITLE_CASE_TAGS = new Set(['Button', 'Chip', 'SheetHeader']);
const TITLE_CASE_ATTRIBUTES = new Set(['label', 'title']);
const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'but',
  'by',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'vs',
  'with',
]);
export const INTERNAL_COPY = [
  /^apps\/dashboard\//,
  /^apps\/mobile\/app\/\(tabs\)\/settings\/(admin\/|qa\.tsx)/,
  /^apps\/mobile\/components\/(admin|qa)\//,
];
const CLOSE_ICON_OK = [
  /^apps\/mobile\/components\/ui\//,
  /^apps\/mobile\/components\/sheets\/SheetParts\.tsx$/,
];

const isTitleCase = (text: string) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .every(
      (word, index) =>
        !/^[a-z]/.test(word) || (index > 0 && SMALL_WORDS.has(word.replace(/[^a-z]/g, ''))),
    );

const attributeName = (node: ts.JsxAttribute) => node.name.getText();

const elementOf = (node: ts.JsxAttribute) => {
  const opening = node.parent.parent;
  return ts.isJsxOpeningElement(opening) || ts.isJsxSelfClosingElement(opening)
    ? opening.tagName.getText()
    : '';
};

export const copyText = (node: ts.Node): string | null => {
  if (ts.isJsxText(node)) {
    const text = node.text.trim();
    return text.length > 0 ? text : null;
  }
  if (
    ts.isJsxAttribute(node) &&
    COPY_ATTRIBUTES.has(attributeName(node)) &&
    node.initializer &&
    ts.isStringLiteral(node.initializer)
  ) {
    return node.initializer.text;
  }
  if (
    ts.isCallExpression(node) &&
    node.expression.getText() === 'Alert.alert' &&
    node.arguments.length > 0
  ) {
    return node.arguments
      .slice(0, 2)
      .filter((argument) => ts.isStringLiteral(argument))
      .map((argument) => (argument as ts.StringLiteral).text)
      .join(' ');
  }
  return null;
};

export const copyFindings = (
  file: string,
  node: ts.Node,
  add: (node: ts.Node, rule: CopyRule) => void,
) => {
  const text = copyText(node);
  const internal = INTERNAL_COPY.some((pattern) => pattern.test(file));
  if (text !== null) {
    if (!internal && TECH_WORDS.test(text)) add(node, 'copy-tech-talk');
    if (PUNCTUATION.test(text) || (text.includes('!') && ERROR_WORDS.test(text))) {
      add(node, 'copy-punctuation');
    }
    if (BAD_HOUR.test(text)) add(node, 'copy-hours');
  }
  if (
    ts.isJsxAttribute(node) &&
    TITLE_CASE_ATTRIBUTES.has(attributeName(node)) &&
    TITLE_CASE_TAGS.has(elementOf(node)) &&
    node.initializer &&
    ts.isStringLiteral(node.initializer) &&
    !isTitleCase(node.initializer.text)
  ) {
    add(node, 'title-case');
  }
  if (
    file.startsWith('apps/mobile/') &&
    !CLOSE_ICON_OK.some((pattern) => pattern.test(file)) &&
    (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
    node.tagName.getText() === 'X'
  ) {
    add(node, 'close-icon');
  }
  if (
    file.startsWith('apps/website/') &&
    (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
    node.tagName.getText() === 'img'
  ) {
    const names = new Set(
      node.attributes.properties.map((property) =>
        ts.isJsxAttribute(property) ? attributeName(property) : '...',
      ),
    );
    if (!names.has('...') && !(names.has('width') && names.has('height'))) add(node, 'image-size');
  }
};
