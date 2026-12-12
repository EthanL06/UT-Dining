import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readMarker } from './copy-examples.ts';
import {
  annotation,
  commentBody,
  copyRules,
  isCopyFile,
  newStrings,
  systemPrompt,
} from './copy-review.ts';

describe('copy review', () => {
  it('picks app and website screens, not admin, QA or dashboard', () => {
    assert.equal(isCopyFile('apps/mobile/components/home/Row.tsx'), true);
    assert.equal(isCopyFile('apps/website/app/menus/page.tsx'), true);
    assert.equal(isCopyFile('apps/mobile/components/admin/Health.tsx'), false);
    assert.equal(isCopyFile('apps/dashboard/app/page.tsx'), false);
    assert.equal(isCopyFile('apps/mobile/utils/homeView.ts'), false);
  });

  it('sends only strings the change added', () => {
    const before = '<View><Text>Menus</Text><Button label="Save" /></View>';
    const after =
      '<View><Text>Menus</Text><Button label="Save" />\n<Text>Syncing your plan with the server</Text></View>';
    const strings = newStrings([{ file: 'apps/mobile/components/A.tsx', before, after }]);
    assert.deepEqual(
      strings.map(({ text, line }) => ({ text, line })),
      [{ text: 'Syncing your plan with the server', line: 2 }],
    );
  });

  it('reads the App copy section of AGENTS.md', () => {
    const agents =
      '# X\n\n## UI rules\n\nA\n\n## App copy\n\nWrite from the user side.\n\n## Other\n\nB\n';
    assert.equal(copyRules(agents).trim(), '## App copy\n\nWrite from the user side.');
  });

  it('writes one-line warnings', () => {
    const line = annotation(
      { id: 1, file: 'apps/mobile/components/A.tsx', line: 4, text: 'x' },
      { id: 1, rule: 'Tech talk\n', suggestion: 'Getting your plan…' },
    );
    assert.equal(line.includes('\n'), false);
    assert.match(line, /^::warning file=apps\/mobile\/components\/A\.tsx,line=4,/);
  });
});

describe('copy review output', () => {
  it('keeps only well-formed findings and strips markup from them', async () => {
    const { validFindings } = await import('./copy-review.ts');
    assert.deepEqual(
      validFindings({
        findings: [
          { id: 1, rule: 'Tech `talk`\n| x', suggestion: '<b>Getting your menus</b>' },
          { id: 'two', rule: 'x', suggestion: 'y' },
        ],
      }),
      [{ id: 1, rule: 'Tech talk x', suggestion: 'b Getting your menus /b' }],
    );
    assert.deepEqual(validFindings(null), []);
  });
});

describe('Claude Code output', () => {
  it('reads structured output, or JSON inside the result text', async () => {
    const { parseCliOutput } = await import('./copy-review.ts');
    const finding = { id: 2, rule: 'Tech talk', suggestion: 'Getting your menus' };
    assert.deepEqual(
      parseCliOutput(JSON.stringify({ structured_output: { findings: [finding] } })),
      [finding],
    );
    assert.deepEqual(
      parseCliOutput(
        JSON.stringify({ result: `Here you go: ${JSON.stringify({ findings: [finding] })}` }),
      ),
      [finding],
    );
    assert.throws(
      () => parseCliOutput(JSON.stringify({ is_error: true, result: 'Not logged in' })),
      /Not logged in/,
    );
  });

  it("puts the rules and Ethan's edits in the prompt", () => {
    const prompt = systemPrompt('## App copy\n\nRules here.', {
      rewrites: [{ before: 'Sync Data', after: 'Refresh Menus', why: 'Name the result' }],
      accepted: [],
    });
    assert.match(prompt, /Rules here\./);
    assert.match(prompt, /"Sync Data" -> "Refresh Menus": Name the result/);
  });

  it('marks review comments so replies can teach the reviewer', () => {
    const entry = { id: 1, file: 'apps/mobile/app/a.tsx', line: 3, text: 'Sync Data' };
    const body = commentBody(entry, { id: 1, rule: 'Tech words', suggestion: 'Refresh Menus' });
    assert.match(body, /Try: "Refresh Menus"/);
    assert.deepEqual(readMarker(body), { text: 'Sync Data', rule: 'Tech words' });
  });
});
