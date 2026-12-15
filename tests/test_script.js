const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function createHarness(storage = new Map(), fetchImpl = async () => {
  throw new TypeError('Network unavailable');
}) {
  const elements = new Map();
  const listeners = new Map();
  function element(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, {
        value: '',
        checked: false,
        hidden: false,
        textContent: '',
        innerHTML: '',
        style: {},
        files: [],
        className: '',
        classList: { toggle() {} },
        addEventListener(type, handler) { listeners.set(`${selector}:${type}`, handler); },
        focus() {},
        removeAttribute() {},
        scrollTop: 0,
        scrollHeight: 0
      });
    }
    return elements.get(selector);
  }

  class TestFileReader {
    readAsText(file) {
      this.result = file.contents;
      this.onload();
    }
  }

  const context = {
    document: {
      querySelector: element,
      querySelectorAll: () => [],
      addEventListener() {}
    },
    localStorage: {
      getItem: key => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    FileReader: TestFileReader,
    fetch: fetchImpl,
    location: { hostname: 'example.github.io' },
    setTimeout: () => 1,
    clearTimeout() {},
    confirm: () => false,
    console,
    Date,
    Math,
    JSON,
    Blob,
    URL
  };
  vm.runInNewContext(fs.readFileSync('script.js', 'utf8'), context);
  return { elements, listeners, storage };
}

async function main() {
  const harness = createHarness(new Map(), async () => {
    throw new Error('GitHub Pages mode must not request the API');
  });
  const element = selector => harness.elements.get(selector);
  const importedData = {
    campaign: 'Malformed Import',
    character: {
      skills: [null],
      attacks: [null],
      inventoryItems: [null],
      pet: { attacks: [null] }
    },
    posts: [null]
  };
  element('#importFile').files = [{ contents: JSON.stringify(importedData) }];
  harness.listeners.get('#importFile:change')({ target: element('#importFile') });

  assert.equal(element('#saveStatus').textContent, 'Imported');
  const state = JSON.parse(harness.storage.get('dcc-play-by-post-v1'));
  assert.equal(state.posts[0].text, '');
  assert.equal(state.character.skills[0].name, '');
  assert.equal(state.character.attacks[0].name, '');
  assert.equal(state.character.inventoryItems[0].item, '');
  assert.equal(state.character.pet.attacks[0].name, '');

  element('#accountUsername').value = 'PagePlayer';
  await harness.listeners.get('#accountForm:submit')({ preventDefault() {} });
  assert.equal(element('#accountGate').hidden, true);
  assert.equal(element('#accountName').textContent, '@PagePlayer');
  assert.equal(element('#saveStatus').textContent, 'Saved in this browser · export for backup');
  const accountInfo = JSON.parse(harness.storage.get('dcc-account-info-v1'));
  const accountCampaignKey = `dcc-account-campaign-v1-${accountInfo.id}`;
  assert.ok(harness.storage.has(accountCampaignKey));

  const resumed = createHarness(harness.storage, async () => {
    throw new Error('Resumed GitHub Pages mode must not request the API');
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(resumed.elements.get('#accountGate').hidden, true);
  assert.equal(resumed.elements.get('#accountName').textContent, '@PagePlayer');
  assert.equal(resumed.elements.get('#campaignHeading').textContent, 'Malformed Import');
  console.log('Malformed import normalization and static-host local account persistence passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
