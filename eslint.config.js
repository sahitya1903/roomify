const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
    { ignores: ['node_modules/'] },
    js.configs.recommended,
    {
        files: ['**/*.js'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'commonjs',
            globals: { ...globals.node },
        },
        rules: {
            // Express error handlers must declare all 4 params, even if `next` is unused
            'no-unused-vars': ['error', { argsIgnorePattern: '^(next|_)' }],
        },
    },
    {
        files: ['public/js/**/*.js'],
        languageOptions: {
            sourceType: 'script',
            globals: { ...globals.browser, mapboxgl: 'readonly' },
        },
    },
];
