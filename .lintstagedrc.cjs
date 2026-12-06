module.exports = {
  'src/**/*.{ts,html}': ['eslint --fix', 'prettier --write'],
  '**/*.{js,cjs,mjs,scss,css,json,md,yml}': ['prettier --write'],
  'cypress/**/*.ts': ['prettier --write'],
  'cypress.config.ts': ['prettier --write'],
};
