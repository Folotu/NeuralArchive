const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { transformSync } = require('@babel/core');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const source = fs.readFileSync(path.join(__dirname, '../Timeline.js'), 'utf8');
const { code } = transformSync(source, {
  babelrc: false,
  configFile: false,
  plugins: [require.resolve('@babel/plugin-transform-react-jsx'), require.resolve('@babel/plugin-transform-modules-commonjs')],
});

// Safari is not required to parse display labels such as "August 2021".
class StrictDate extends Date {
  constructor(...args) {
    if (typeof args[0] === 'string' && !/^\d{4}-\d{2}-\d{2}/.test(args[0])) {
      super(NaN);
    } else {
      super(...args);
    }
  }
}

for (const [browser, DateConstructor] of [['default', Date], ['strict date parsing', StrictDate]]) {
  test(`timeline renders newest months and entries first with ${browser}`, () => {
    const exports = {};
    vm.runInNewContext(code, {
      exports,
      Date: DateConstructor,
      console,
      require(name) {
        if (name === 'framer-motion') return { motion: { div: ({ children }) => React.createElement('div', null, children) } };
        if (name === '../LinkCard/LinkCard') return ({ link }) => React.createElement('article', null, link.id);
        if (name.endsWith('.css')) return {};
        return require(name);
      },
    });
    const links = [
      { id: 'oldest', timestamp: '2021-08-01T10:00:00Z' },
      { id: 'september', timestamp: '2021-09-01T10:00:00Z' },
      { id: 'december', timestamp: '2025-12-31T10:00:00Z' },
      { id: 'january-early', timestamp: '2026-01-02T10:00:00Z' },
      { id: 'january-late', timestamp: '2026-01-28T10:00:00Z' },
      { id: 'missing-date' },
    ];
    const original = JSON.stringify(links);
    const html = renderToStaticMarkup(React.createElement(exports.default, { links }));
    const months = [...html.matchAll(/(January 2026|December 2025|September 2021|August 2021)/g)].map(match => match[1]);
    assert.deepEqual(months, ['January 2026', 'December 2025', 'September 2021', 'August 2021']);
    const ids = [...html.matchAll(/<article>(.*?)<\/article>/g)].map(match => match[1]);
    assert.deepEqual(ids, ['january-late', 'january-early', 'december', 'september', 'oldest']);
    assert.equal(JSON.stringify(links), original);
  });
}
