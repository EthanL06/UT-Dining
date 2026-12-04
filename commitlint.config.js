const AI_ATTRIBUTION =
  /^(co-authored-by:.*(claude|anthropic|copilot|cursor|openai|chatgpt)|claude-session:|.*generated (with|by) \[?(claude|copilot|cursor|chatgpt))/im;

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'no-ai-attribution': ({ raw }) => [
          !AI_ATTRIBUTION.test(raw ?? ''),
          'remove AI attribution (Co-Authored-By, Claude-Session or "Generated with" lines); commits carry no AI credit',
        ],
      },
    },
  ],
  rules: {
    'no-ai-attribution': [2, 'always'],
  },
};
