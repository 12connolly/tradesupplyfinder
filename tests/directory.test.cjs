const assert = require('node:assert/strict');
const test = require('node:test');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { AppRouterContext } = require('next/dist/shared/lib/app-router-context.shared-runtime');
const load = require('./load.cjs');
const { cities } = load('@/data/cities');
const { suppliers } = load('@/data/suppliers');
const data = load('@/lib/data');
const home = load('@/app/page');
const statePage = load('@/app/[state]/page');
const cityPage = load('@/app/[state]/[city]/page');
const tradePage = load('@/app/[state]/[city]/[category]/page');
const supplierPage = load('@/app/supplier/[slug]/page');

function render(page, params) {
  return renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} },
    createElement(page.default, { params })));
}

test('each homepage trade card counts the suppliers at its linked destination', () => {
  const html = render(home);
  const cards = [...html.matchAll(/<a [^>]*href="\/([^/"]+)\/([^/"]+)\/([^/"]+)"[^>]*>(.*?)<\/a>/g)];
  assert.equal(cards.length, data.getAllTradeCategories().length);
  for (const [, state, city, category, label] of cards) {
    const destination = render(tradePage, { state, city, category });
    const count = destination.match(/<article\b/g)?.length ?? 0;
    assert.equal(Number(label.match(/(\d+) suppliers?\b/)?.[1]), count, category);
  }
});

function addAuroras(t) {
  const originalCities = cities.length;
  const originalSuppliers = suppliers.length;
  t.after(() => {
    cities.length = originalCities;
    suppliers.length = originalSuppliers;
  });
  const il = { name: 'Aurora', slug: 'aurora', state: 'Illinois', stateAbbr: 'IL', stateSlug: 'illinois', description: '' };
  const co = { ...il, state: 'Colorado', stateAbbr: 'CO', stateSlug: 'colorado' };
  cities.push(il, co);
  function branch(city, slug, rating, reviewCount) {
    return {
      slug, name: slug, city: city.name, state: city.state, stateAbbr: city.stateAbbr,
      rating, reviewCount, trades: ['plumbing'], brands: [], address: '', phone: '',
      willCallHours: '', description: '', requiresAccount: false, hasDelivery: false,
      hasShowroom: false, hasContractorPricing: false,
    };
  }
  suppliers.push(
    branch(il, 'il-1', 3, 10), branch(il, 'il-2', 4, 2),
    branch(il, 'il-3', 4, 5), branch(il, 'il-4', 2, 20),
    branch(co, 'co-1', 5, 7),
  );
}

test('same-name cities keep listings, sort order, metadata and trade pages in their state', (t) => {
  addAuroras(t);
  const params = { state: 'illinois', city: 'aurora', category: 'plumbing' };
  const expected = ['il-3', 'il-2', 'il-1', 'il-4'];
  for (const page of [cityPage, tradePage]) {
    assert.match(page.generateMetadata({ params }).description, /\b4\b/);
    const html = render(page, params);
    assert.deepEqual([...html.matchAll(/<article\b.*?href="\/supplier\/([^"]+)"/g)].map(m => m[1]), expected);
    assert.doesNotMatch(html, /co-1/);
    const colorado = render(page, { ...params, state: 'colorado' });
    assert.match(colorado, /co-1/);
    assert.doesNotMatch(colorado, /il-\d/);
  }
});

test('state totals and supplier links use the same state as the branch', (t) => {
  addAuroras(t);
  const counts = data.getAllStatesWithCounts();
  assert.equal(counts.find(s => s.slug === 'illinois').supplierCount, 4);
  assert.equal(counts.find(s => s.slug === 'colorado').supplierCount, 1);
  assert.deepEqual(data.getSuppliersByState('colorado').map(s => s.slug), ['co-1']);
  const state = render(statePage, { state: 'colorado' });
  assert.match(state, /Browse 1 supplier/);
  assert.match(state, />1<\/p>\s*<p[^>]*>Trade Type<\/p>/);
  const supplier = render(supplierPage, { slug: 'co-1' });
  assert.match(supplier, /href="\/colorado\/aurora\/plumbing"/);
  assert.doesNotMatch(supplier, /\/illinois/);
});
