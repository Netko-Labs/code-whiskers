/** @type {import('@commitlint/types').UserConfig} */
export default {
  rules: {
    'type-enum': [
      2,
      'always',
      [
        '✨ feat',
        '🐛 fix',
        '📝 docs',
        '💄 style',
        '♻️ refactor',
        '⚡ perf',
        '✅ test',
        '🔧 chore',
        '🏗️ build',
        '👷 ci',
        '🔒 security',
        '🚀 release',
      ],
    ],
    'type-empty': [2, 'never'],
    'subject-empty': [2, 'never'],
    'subject-min-length': [2, 'always', 3],
    'header-max-length': [2, 'always', 100],
  },
  parserPreset: {
    parserOpts: {
      // Allow each emoji to carry an optional U+FE0F variation selector so types
      // like "refactor" and "build" (whose emoji include FE0F) parse, not just
      // single-codepoint emoji. FE0F is kept outside the character class to
      // satisfy lint/suspicious/noMisleadingCharacterClass.
      headerPattern:
        /^((?:[\p{Emoji_Presentation}\p{Extended_Pictographic}]️?)+\s\w+)(?:\((.+)\))?:\s(.+)$/u,
      headerCorrespondence: ['type', 'scope', 'subject'],
    },
  },
}
