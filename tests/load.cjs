const path = require('node:path');
const { createJiti } = require('jiti');

// Load the same TSX modules and @/ imports as the app without building an export.
module.exports = createJiti(__filename, {
  alias: { '@': path.resolve(__dirname, '../src') },
  jsx: { runtime: 'automatic' },
});
