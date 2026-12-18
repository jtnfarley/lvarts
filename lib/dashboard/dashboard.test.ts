import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutFromRows, type StoredWidgetRow } from './layout';
import { DEFAULT_LAYOUT } from './defaultLayout';
import { loadSafely } from './loadSafely';
import { WIDGETS } from './widgets';

const row = (widgetkey: string, area: string, position: number, config: unknown = {}): StoredWidgetRow =>
	({ widgetkey, area, position, config });

const keys = (widgets: { key: string }[]) => widgets.map((widget) => widget.key);

test('no stored rows gives the default layout', () => {
	assert.deepEqual(layoutFromRows([]), DEFAULT_LAYOUT);
});

test('the default layout matches the home page before widgets', () => {
	assert.deepEqual(keys(DEFAULT_LAYOUT.left), ['profile']);
	assert.deepEqual(keys(DEFAULT_LAYOUT.right), ['weather', 'upcomingEvents', 'whoToFollow']);
});

test('stored rows are placed by area and ordered by position', () => {
	const layout = layoutFromRows([
		row('weather', 'left', 2),
		row('whoToFollow', 'right', 0),
		row('profile', 'left', 1),
	]);
	assert.deepEqual(keys(layout.left), ['profile', 'weather']);
	assert.deepEqual(keys(layout.right), ['whoToFollow']);
});

test('unknown keys, bad areas and duplicates are dropped', () => {
	const layout = layoutFromRows([
		row('profile', 'left', 0),
		row('notAWidget', 'left', 1),
		row('__proto__', 'right', 2),
		row('weather', 'center', 3),
		row('profile', 'right', 4),
	]);
	assert.deepEqual(keys(layout.left), ['profile']);
	assert.deepEqual(layout.right, []);
});

test('widgets that are not available are dropped', (t) => {
	t.mock.method(WIDGETS.weather, 'available', () => false);
	const layout = layoutFromRows([row('weather', 'right', 0), row('upcomingEvents', 'right', 1)]);
	assert.deepEqual(keys(layout.right), ['upcomingEvents']);
});

test('stored configs go through parseConfig, so junk falls back to the defaults', () => {
	const layout = layoutFromRows([row('profile', 'left', 0, { injected: 'x', showBio: 'yes' }), row('weather', 'right', 1, 'not an object')]);
	assert.deepEqual(layout.left[0].config, WIDGETS.profile.defaultConfig);
	assert.deepEqual(layout.right[0].config, WIDGETS.weather.defaultConfig);
});

test('a load that throws becomes a failed result instead of an error', async (t) => {
	t.mock.method(console, 'error', () => {});
	const result = await loadSafely('weather', async () => {
		throw new Error('API down');
	});
	assert.deepEqual(result, { ok: false });
});

test('a load that works returns its data', async () => {
	assert.deepEqual(await loadSafely('weather', async () => 42), { ok: true, data: 42 });
});
