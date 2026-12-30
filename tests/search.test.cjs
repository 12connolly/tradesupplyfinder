const assert = require('node:assert/strict');
const test = require('node:test');
const { createElement } = require('react');
const { act, create } = require('react-test-renderer');
const { AppRouterContext } = require('next/dist/shared/lib/app-router-context.shared-runtime');
const SearchBar = require('./load.cjs')('@/components/SearchBar').default;

const cities = [
  { name: 'San Jose', stateAbbr: 'CA', stateSlug: 'california', slug: 'san-jose' },
  { name: 'San Antonio', stateAbbr: 'TX', stateSlug: 'texas', slug: 'san-antonio' },
  { name: 'Aurora', stateAbbr: 'IL', stateSlug: 'illinois', slug: 'aurora' },
  { name: 'Aurora', stateAbbr: 'CO', stateSlug: 'colorado', slug: 'aurora' },
];

function search(t) {
  // Keep the component mounted after push, as it is during a slow transition.
  const paths = [];
  const router = { push: path => paths.push(path) };
  const view = options => createElement(AppRouterContext.Provider, { value: router },
    createElement(SearchBar, { cities: options }));
  global.document = new EventTarget();
  let tree;
  const input = () => tree.root.findByType('input').props;
  const focusInput = t.mock.fn(() => input().onFocus());
  act(() => {
    tree = create(view(cities), {
      createNodeMock: ({ type }) => type === 'input' ? { focus: focusInput } : { contains: () => false },
    });
  });
  t.after(() => {
    act(() => tree.unmount());
    delete global.document;
  });
  const options = () => tree.root.findAllByProps({ type: 'button' });
  return {
    paths, input, options, focusInput,
    type: value => act(() => input().onChange({ target: { value } })),
    key: (key, target = tree.root.findByType('input')) => act(() => {
      // React Test Renderer doesn't bubble keyboard events.
      for (let node = target; node; node = node.parent) node.props.onKeyDown?.({ key, preventDefault() {} });
    }),
    submit: () => act(() => tree.root.findByType('form').props.onSubmit({ preventDefault() {} })),
    click: index => act(() => options()[index].props.onClick()),
    update: options => act(() => tree.update(view(options))),
    outside: () => act(() => { document.dispatchEvent(new Event('mousedown')); }),
  };
}

for (const action of ['submit', 'click']) {
  test(`${action} followed by another submit cannot reuse a stale result index`, (t) => {
    const bar = search(t);
    bar.type('San');
    bar.key('ArrowDown');
    bar.key('ArrowDown');
    if (action === 'submit') bar.submit();
    else bar.click(0);
    bar.submit();
    assert.deepEqual([...new Set(bar.paths)], [action === 'submit' ? '/texas/san-antonio' : '/california/san-jose']);
  });
}

test('repeated submit preserves a chosen city even when the name is shared', (t) => {
  const bar = search(t);
  bar.type('Aurora');
  bar.click(1);
  bar.submit();
  assert.deepEqual([...new Set(bar.paths)], ['/colorado/aurora']);
  bar.type('San Jose');
  bar.submit();
  assert.equal(bar.paths.at(-1), '/california/san-jose');
});

test('arrows, dismissal and empty results keep the active option and submission in sync', (t) => {
  const bar = search(t);
  bar.type('San');
  bar.key('ArrowUp');
  assert.equal(bar.input()['aria-expanded'], true);
  assert.equal(bar.options()[1].props['aria-selected'], true);
  assert.equal(bar.input()['aria-activedescendant'], bar.options()[1].props.id);
  bar.key('Escape');
  assert.equal(bar.input()['aria-expanded'], false);
  assert.equal(bar.input()['aria-activedescendant'], undefined);
  bar.key('ArrowDown');
  assert.equal(bar.options()[0].props['aria-selected'], true);
  bar.key('ArrowUp');
  bar.outside();
  bar.submit();
  assert.deepEqual(bar.paths, ['/california/san-jose']);
  bar.type('no matches');
  bar.key('ArrowUp');
  bar.key('ArrowDown');
  bar.submit();
  assert.equal(bar.paths.length, 1);
  assert.equal(bar.input()['aria-activedescendant'], undefined);
});

test('changing result order cannot redirect a highlighted city', (t) => {
  const bar = search(t);
  bar.type('Aurora');
  bar.key('ArrowDown');
  bar.update([...cities].reverse());
  bar.submit();
  assert.deepEqual(bar.paths, ['/illinois/aurora']);
});

test('Escape from a tab-focused option returns focus to the input and clears the highlight', (t) => {
  const bar = search(t);
  bar.type('San');
  const option = bar.options()[1];
  act(() => option.props.onFocus());
  assert.equal(option.props['aria-selected'], true);
  bar.key('Escape', option);
  assert.equal(bar.input()['aria-expanded'], false);
  assert.equal(bar.focusInput.mock.callCount(), 1);
  assert.equal(bar.input()['aria-activedescendant'], undefined);
  bar.submit();
  assert.deepEqual(bar.paths, ['/california/san-jose']);
});
