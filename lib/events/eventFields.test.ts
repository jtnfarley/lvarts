import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventBasicsError, parseEventFields, priceAndAgeBadges } from './eventFields';
import { eventFilterSql, parseEventFilters } from './eventFilters';

const complete = { pricetype: 'free', agepolicy: 'all_ages', genres: ['folk'] };
const parseNew = (changes: object) => parseEventFields({ ...complete, ...changes }, { isNew: true });

const fieldsOf = (changes: object) => {
	const result = parseNew(changes);
	assert.ok(result.ok, result.ok ? '' : result.error);
	return result.fields;
};

const errorOf = (changes: object) => {
	const result = parseNew(changes);
	assert.ok(!result.ok);
	return result.error;
};

test('each price type keeps only the amounts it uses', () => {
	const amounts = { pricemin: 1000, pricemax: 1500 };
	for (const pricetype of ['free', 'donation', 'tba']) {
		const fields = fieldsOf({ pricetype, ...amounts });
		assert.deepEqual([fields.pricemin, fields.pricemax], [null, null]);
	}
	assert.deepEqual([fieldsOf({ pricetype: 'fixed', ...amounts }).pricemin, fieldsOf({ pricetype: 'fixed', ...amounts }).pricemax], [1000, null]);
	assert.deepEqual([fieldsOf({ pricetype: 'range', ...amounts }).pricemin, fieldsOf({ pricetype: 'range', ...amounts }).pricemax], [1000, 1500]);
});

test('rejects missing or reversed amounts', () => {
	assert.equal(errorOf({ pricetype: 'fixed' }), 'Enter the price');
	assert.equal(errorOf({ pricetype: 'range', pricemin: 500 }), 'Enter both ends of the price range');
	assert.equal(errorOf({ pricetype: 'range', pricemin: 2000, pricemax: 1000 }), 'The lowest price is higher than the highest');
	assert.equal(errorOf({ pricetype: 'fixed', pricemin: Number.NaN }), 'Enter the price as a number');
});

test('accepts only web ticket links', () => {
	assert.equal(fieldsOf({ ticketurl: ' https://example.com/t ' }).ticketurl, 'https://example.com/t');
	assert.equal(fieldsOf({ ticketurl: '' }).ticketurl, null);
	for (const ticketurl of ['javascript:alert(1)', 'example.com/tickets']) {
		assert.match(errorOf({ ticketurl }), /must start with http/);
	}
});

test('limits genres to three known ones', () => {
	assert.equal(errorOf({ genres: ['folk', 'jazz', 'rock', 'punk'] }), 'Pick at most 3 genres');
	assert.equal(errorOf({ genres: ['polka'] }), 'Unknown genre');
	assert.equal(errorOf({ genres: ['toString'] }), 'Unknown genre');
});

test('new events need price, age and genre; old events can be edited without them', () => {
	assert.equal(errorOf({ pricetype: '' }), 'Choose a price type');
	assert.equal(errorOf({ agepolicy: undefined }), 'Choose an age policy');
	assert.equal(errorOf({ genres: [] }), 'Pick at least one genre');
	assert.ok(parseEventFields({}, { isNew: false }).ok);
});

test('badges show price then age, and sold out replaces the price', () => {
	assert.deepEqual(priceAndAgeBadges({ pricetype: 'range', pricemin: 1000, pricemax: 1550, agepolicy: '21_plus' }), ['$10 to $15.50', '21+']);
	assert.deepEqual(priceAndAgeBadges({ pricetype: 'fixed', pricemin: 1500, soldout: true }), ['Sold out']);
	assert.deepEqual(priceAndAgeBadges({ pricetype: 'tba' }), []);
});

test('calendar filters ignore anything unexpected', () => {
	assert.deepEqual(parseEventFilters({ free: 'yes', genre: "folk' OR 1=1" }), { free: false, under20: false, allAges: false, genre: undefined });
	assert.equal(eventFilterSql(parseEventFilters(null)).sql, '');
});

test('calendar filters combine, with the genre as a parameter', () => {
	const query = eventFilterSql(parseEventFilters({ under20: '1', allAges: '1', genre: 'jazz' }));
	assert.match(query.sql, /pricemin < 2000\) AND ev\.agepolicy = 'all_ages' AND \? = ANY\(ev\.genres\)/);
	assert.deepEqual(query.values, ['jazz']);
});

test('events need a title, a real date, a venue and a map address', () => {
	const basics = { eventname: 'Open Mic', eventdate: new Date('2027-01-08T00:00:00Z'), venuename: 'Godfrey Daniels', address: '7 E 4th St' };
	assert.equal(eventBasicsError(basics), undefined);
	assert.equal(eventBasicsError({ ...basics, eventname: '  ' }), 'Enter a title');
	assert.equal(eventBasicsError({ ...basics, eventdate: new Date('nope') }), 'Choose a date and time');
	assert.equal(eventBasicsError({ ...basics, eventdate: '2027-01-08' }), 'Choose a date and time');
	assert.equal(eventBasicsError({ ...basics, venuename: undefined }), 'Enter a venue');
	assert.equal(eventBasicsError({ ...basics, address: '' }), 'Enter the map address');
});
