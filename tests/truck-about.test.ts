import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanAboutTranslations } from '../features/owner/truck-about';

test('save both languages, omit empty overrides and allow removing the last translation', () => {
  assert.deepEqual(
    cleanAboutTranslations({
      nb: { title: ' Om oss ', description: '' },
      en: { title: ' ', description: ' Our story ' },
    }),
    { nb: { title: 'Om oss' }, en: { description: 'Our story' } },
  );
  assert.deepEqual(cleanAboutTranslations({ en: { title: '' } }), {});
});
