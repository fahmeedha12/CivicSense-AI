import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const distHtml = path.resolve('dist/index.html');
assert.ok(fs.existsSync(distHtml), 'Expected production build dist/index.html to exist');
const html = fs.readFileSync(distHtml, 'utf8');
assert.ok(html.includes('CivicSense AI'), 'Title should mention CivicSense AI');
console.log('FRONTEND_BUILD_SMOKE_TEST_PASSED');
