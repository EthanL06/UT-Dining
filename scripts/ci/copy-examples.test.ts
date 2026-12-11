import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addAccepted,
  addRewrite,
  changedString,
  examplesPrompt,
  formatExamples,
  isOk,
  loadExamples,
  MAX_ACCEPTED,
  MAX_REWRITES,
  marker,
  readMarker,
  suggestion,
} from './copy-examples.ts';

const empty = { rewrites: [], accepted: [] };

describe('copy examples', () => {
  it('keeps the checked-in file within its caps and canonical', () => {
    const examples = loadExamples();
    assert.ok(examples.rewrites.length <= MAX_REWRITES);
    assert.ok(examples.accepted.length <= MAX_ACCEPTED);
    assert.ok(examples.rewrites.length >= 30);
    assert.equal(formatExamples(examples), formatExamples(JSON.parse(formatExamples(examples))));
  });

  it('drops the oldest entries past the cap and replaces duplicates', () => {
    let examples = empty;
    for (let index = 0; index < MAX_REWRITES + 5; index++) {
      examples = addRewrite(examples, { before: `Old ${index}`, after: `New ${index}`, why: 'w' });
    }
    assert.equal(examples.rewrites.length, MAX_REWRITES);
    assert.equal(examples.rewrites[0].before, 'Old 5');
    examples = addRewrite(examples, { before: 'old 54', after: 'Newer', why: 'w' });
    assert.equal(
      examples.rewrites.filter((entry) => entry.before.toLowerCase() === 'old 54').length,
      1,
    );
  });

  it('moves a string between accepted and rewritten', () => {
    const accepted = addAccepted(
      addRewrite(empty, { before: 'Sync Data', after: 'Refresh Menus', why: 'w' }),
      {
        text: 'Sync Data',
        why: 'ok',
      },
    );
    assert.deepEqual(accepted.rewrites, []);
    assert.equal(accepted.accepted[0].text, 'Sync Data');
  });

  it('renders cuts and approvals in the prompt', () => {
    const prompt = examplesPrompt({
      rewrites: [{ before: 'Loading...', after: '', why: 'Skeleton' }],
      accepted: [{ text: 'Empty Meal Plan!', why: 'Warm' }],
    });
    assert.match(prompt, /"Loading\.\.\." -> \(cut\): Skeleton/);
    assert.match(prompt, /"Empty Meal Plan!": Warm/);
  });

  it('round-trips the marker without letting text close the comment', () => {
    const flag = readMarker(`Body\n${marker({ text: 'Bad --> <b>x</b>', rule: 'Tech words' })}`);
    assert.deepEqual(flag, { text: 'Bad -- b x /b', rule: 'Tech words' });
    assert.equal(readMarker('no marker'), null);
  });

  it('reads ok replies and suggestion blocks', () => {
    assert.equal(isOk('ok'), true);
    assert.equal(isOk(' OK! '), true);
    assert.equal(isOk('ok but shorter'), false);
    assert.equal(
      suggestion('Shorter\n```suggestion\n  <Text>Refresh Menus</Text>\n```'),
      '  <Text>Refresh Menus</Text>',
    );
  });

  it('finds the one string a suggestion changes', () => {
    assert.deepEqual(changedString('<Text>Sync Data</Text>', '<Text>Refresh Menus</Text>'), {
      before: 'Sync Data',
      after: 'Refresh Menus',
    });
    assert.deepEqual(
      changedString('  title="Failed to load data!"', '  title="Couldn\'t load menus"'),
      { before: 'Failed to load data!', after: "Couldn't load menus" },
    );
    assert.deepEqual(changedString('<Text className="mt-2">Saved in this browser.</Text>', ''), {
      before: 'Saved in this browser.',
      after: '',
    });
    assert.equal(
      changedString('<View className="flex-1 mt-2">', '<View className="flex-1">'),
      null,
    );
  });
});
