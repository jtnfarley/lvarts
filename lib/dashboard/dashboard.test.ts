import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutFromRows, layoutToRows, MAX_WIDGETS_PER_COLUMN, parseLayoutForSave, parsePlacedWidget, type StoredWidgetRow } from './layout';
import { addWidget, moveToOtherColumn, moveWidgetBy, moveWidgetTo, removeWidget, unplacedWidgets } from './editLayout';
import { DEFAULT_LAYOUT } from './defaultLayout';
import { loadSafely } from './loadSafely';
import { WIDGETS } from './widgets';
import { SHOW_MEMBERSHIPS } from '@/constants/features';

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

// Phase B: saving and editing

const widget = (key: string, config: unknown = {}) => ({ key, config });

test('a valid layout is accepted for saving, with configs re-parsed', () => {
	const result = parseLayoutForSave({ left: [widget('weather', { forged: true })], right: [widget('profile')] });
	assert.ok(result.ok);
	assert.deepEqual(result.layout, { left: [{ key: 'weather', config: {} }], right: [{ key: 'profile', config: WIDGETS.profile.defaultConfig }] });
});

test('save refuses unknown keys, unavailable widgets and duplicates', (t) => {
	assert.equal(parseLayoutForSave({ left: [widget('notAWidget')], right: [] }).ok, false);
	assert.equal(parseLayoutForSave({ left: [widget('__proto__')], right: [] }).ok, false);
	assert.equal(parseLayoutForSave({ left: [widget('weather')], right: [widget('weather')] }).ok, false);
	t.mock.method(WIDGETS.weather, 'available', () => false);
	assert.equal(parseLayoutForSave({ left: [widget('weather')], right: [] }).ok, false);
});

test('save refuses a malformed layout', () => {
	assert.equal(parseLayoutForSave(null).ok, false);
	assert.equal(parseLayoutForSave({ left: [] }).ok, false);
	assert.equal(parseLayoutForSave({ left: 'profile', right: [] }).ok, false);
	assert.equal(parseLayoutForSave({ left: [{ config: {} }], right: [] }).ok, false);
});

test('save refuses a column over the cap', () => {
	// The cap is checked before duplicates, so one key repeated is enough while only four widgets exist.
	const tooMany = Array.from({ length: MAX_WIDGETS_PER_COLUMN + 1 }, () => widget('weather'));
	const result = parseLayoutForSave({ left: tooMany, right: [] });
	assert.deepEqual(result, { ok: false, error: `A column can hold at most ${MAX_WIDGETS_PER_COLUMN} widgets.` });
});

test('a saved layout becomes rows with positions per column', () => {
	assert.deepEqual(layoutToRows(DEFAULT_LAYOUT), [
		{ widgetkey: 'profile', area: 'left', position: 0, config: WIDGETS.profile.defaultConfig },
		{ widgetkey: 'weather', area: 'right', position: 0, config: {} },
		{ widgetkey: 'upcomingEvents', area: 'right', position: 1, config: WIDGETS.upcomingEvents.defaultConfig },
		{ widgetkey: 'whoToFollow', area: 'right', position: 2, config: WIDGETS.whoToFollow.defaultConfig },
	]);
});

test('rows saved from a layout read back as the same layout', () => {
	const layout = { left: [{ key: 'whoToFollow', config: {} }], right: [{ key: 'weather', config: {} }, { key: 'profile', config: {} }] } as const;
	const checked = parseLayoutForSave(layout);
	assert.ok(checked.ok);
	assert.deepEqual(layoutFromRows(layoutToRows(checked.layout)), checked.layout);
});

test('a preview refuses unknown keys and ignores a forged config', () => {
	assert.equal(parsePlacedWidget('notAWidget', {}), null);
	assert.equal(parsePlacedWidget(42, {}), null);
	assert.deepEqual(parsePlacedWidget('weather', { sql: 'drop table' }), { key: 'weather', config: {} });
});

test('editor moves: up, down, across, remove and add', () => {
	let layout = moveWidgetBy(DEFAULT_LAYOUT, 'upcomingEvents', -1);
	assert.deepEqual(keys(layout.right), ['upcomingEvents', 'weather', 'whoToFollow']);

	layout = moveWidgetBy(layout, 'upcomingEvents', -1);
	assert.deepEqual(keys(layout.right), ['upcomingEvents', 'weather', 'whoToFollow'], 'already at the top');

	layout = moveToOtherColumn(layout, 'weather');
	assert.deepEqual(keys(layout.left), ['profile', 'weather']);
	assert.deepEqual(keys(layout.right), ['upcomingEvents', 'whoToFollow']);

	layout = removeWidget(layout, 'profile');
	// radioToLive is unavailable until lineups are switched on, and planUsage until memberships
	// are, so the library leaves them out.
	const library = ['profile', 'yourPages', 'myCalendar', 'likedArt', 'headsUp', 'nextUp'];
	assert.deepEqual(unplacedWidgets(layout), SHOW_MEMBERSHIPS ? [...library, 'planUsage'] : library);

	layout = addWidget(layout, 'profile', 'right');
	assert.deepEqual(keys(layout.right), ['upcomingEvents', 'whoToFollow', 'profile']);
	assert.deepEqual(addWidget(layout, 'profile', 'left'), layout, 'a placed widget is not added twice');
	assert.deepEqual(keys(DEFAULT_LAYOUT.right), ['weather', 'upcomingEvents', 'whoToFollow'], 'moves never change the original');
});

test('dragging to a position clamps to the column', () => {
	const layout = moveWidgetTo(DEFAULT_LAYOUT, 'profile', 'right', 99);
	assert.deepEqual(keys(layout.left), []);
	assert.deepEqual(keys(layout.right), ['weather', 'upcomingEvents', 'whoToFollow', 'profile']);
});
