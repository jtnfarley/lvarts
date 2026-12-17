import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageFolder, pageIdFromFolder } from '../userdir';
import { parsePageFields, readPageLinks } from './pageFields';
import { hasPageRole } from './pageRoles';
import { pageHandleBase } from './pageTypes';
import { allowedPostPageId } from './postAsPage';
import { parseLineup } from './lineup';
import { reportInputSchema } from '../reports';

test('canManagePage role matrix', () => {
	const cases: [string | null | undefined, boolean, boolean][] = [
		['owner', false, true], ['owner', true, true],
		['manager', false, true], ['manager', true, false],
		[null, false, false], [undefined, true, false], ['admin', false, false],
	];
	for (const [role, needOwner, expected] of cases) {
		assert.equal(hasPageRole(role, needOwner), expected, `${role} needOwner=${needOwner}`);
	}
});

test('page folders round-trip and nothing else counts as one', () => {
	assert.equal(pageFolder(42), 'page-42');
	assert.equal(pageIdFromFolder('page-42'), 42);
	for (const folder of ['page-', 'page-4a', 'PAGE-4', 'mypage-4', 'page-4/x', 'ABC123DEF4']) {
		assert.equal(pageIdFromFolder(folder), undefined, folder);
	}
});

const fieldsOf = (input: object, type: Parameters<typeof parsePageFields>[1] = 'musician') => {
	const result = parsePageFields({ name: 'The Happy Accidents', ...input }, type);
	assert.ok(result.ok, result.ok ? '' : result.error);
	return result.fields;
};

const errorOf = (input: object, type: Parameters<typeof parsePageFields>[1] = 'musician') => {
	const result = parsePageFields({ name: 'The Happy Accidents', ...input }, type);
	assert.ok(!result.ok);
	return result.error;
};

test('a name is required and text is trimmed', () => {
	assert.equal(errorOf({ name: '   ' }), 'Enter a name');
	const fields = fieldsOf({ name: '  Band  ', homearea: '  ', bio: ' Hi ' });
	assert.deepEqual([fields.name, fields.homearea, fields.bio], ['Band', null, 'Hi']);
});

test('genres for most pages, mediums for visual artists', () => {
	const band = fieldsOf({ genres: ['jazz', 'jazz', 'folk'], mediums: ['painting'] });
	assert.deepEqual([band.genres, band.mediums], [['jazz', 'folk'], []]);
	const artist = fieldsOf({ genres: ['jazz'], mediums: ['painting'] }, 'visual_artist');
	assert.deepEqual([artist.genres, artist.mediums], [[], ['painting']]);
	assert.equal(errorOf({ genres: ['polka'] }), 'Unknown genre');
	assert.equal(errorOf({ genres: ['rock', 'punk', 'metal', 'folk', 'jazz', 'blues'] }), 'Pick at most 5 genres');
});

test('venue details only on venue pages, and a venue needs an address', () => {
	const address = '123 Main St., Bethlehem, PA';
	const venue = fieldsOf({ capacity: '150', parking: 'Lot', address: ` ${address} ` }, 'venue');
	assert.deepEqual([venue.capacity, venue.parking, venue.address], [150, 'Lot', address]);
	assert.deepEqual([fieldsOf({ capacity: '150', address }).capacity, fieldsOf({ address }).address], [null, null]);
	assert.equal(errorOf({ capacity: 'lots', address }, 'venue'), 'Capacity must be a number');
	assert.equal(fieldsOf({ capacity: '', address }, 'venue').capacity, null);
	assert.equal(errorOf({ address: '  ' }, 'venue'), 'Enter the venue’s address');
});

test('links must be web links; unknown and empty keys are dropped', () => {
	assert.deepEqual(fieldsOf({ links: { website: ' https://band.example ', instagram: '', myspace: 'https://x' } }).links, { website: 'https://band.example' });
	assert.match(errorOf({ links: { website: 'javascript:alert(1)' } }), /must start with http/);
});

test('images are file names only, and left alone unless given', () => {
	assert.equal('avatar' in fieldsOf({}), false);
	assert.equal(fieldsOf({ avatar: null }).avatar, null);
	assert.equal(errorOf({ avatar: '../x.webp' }), 'Invalid image');
});

test('stored links are filtered before display', () => {
	assert.deepEqual(readPageLinks({ website: 'https://a.example', youtube: 'javascript:x', other: 'https://b.example' }).map((link) => link.key), ['website']);
	assert.deepEqual(readPageLinks(null), []);
});

test('a page handle comes from its name', () => {
	assert.equal(pageHandleBase('The Happy Accidents!'), 'the_happy_accidents');
	assert.equal(pageHandleBase('U2'), 'u2_page');
	assert.equal(pageHandleBase('★★★'), 'page');
	assert.equal(pageHandleBase('A very long band name that keeps going on'), 'a_very_long_band_name_that_kee');
	assert.equal(pageHandleBase('Café Lounge -'), 'caf_lounge');
});

test('a post keeps a page only if the member manages it', async () => {
	const manages = async (pageId: number) => pageId === 7;
	assert.equal(await allowedPostPageId(7, undefined, manages), 7);
	assert.equal(await allowedPostPageId(8, undefined, manages), null, 'foreign page on a new post');
	assert.equal(await allowedPostPageId(8, 9, manages), 9, 'foreign page on an edit keeps the post’s page');
	assert.equal(await allowedPostPageId(9, 9, manages), 9, 'a former manager can still edit the page’s post');
	assert.equal(await allowedPostPageId(null, 9, manages), null, 'switching back to posting as yourself');
	for (const bad of ['7', 7.5, -7, 0]) assert.equal(await allowedPostPageId(bad, undefined, manages), null, String(bad));
});

test('a report names exactly one post, user or page', () => {
	assert.ok(reportInputSchema.safeParse({ pageid: 3, reason: 'spam' }).success);
	assert.ok(!reportInputSchema.safeParse({ pageid: 3, postid: 4, reason: 'spam' }).success);
	assert.ok(!reportInputSchema.safeParse({ reason: 'spam' }).success);
});

test('a lineup is up to 10 acts, each once, by page or by name', () => {
	const result = parseLineup([{ pageId: 3 }, { name: ' The Swells ' }, { pageId: 3 }, { name: 'the swells' }, { name: 'Other Act' }]);
	assert.ok(result.ok);
	assert.deepEqual(result.lineup, [{ pageId: 3 }, { name: 'The Swells' }, { name: 'Other Act' }]);
	assert.deepEqual(parseLineup(undefined), { ok: true, lineup: [] });
	const tooMany = parseLineup(Array.from({ length: 11 }, (_, index) => ({ pageId: index + 1 })));
	assert.ok(!tooMany.ok && /at most 10/.test(tooMany.error));
	assert.ok(!parseLineup([{ name: '   ' }]).ok);
	assert.ok(!parseLineup([{ pageId: '3' }]).ok);
});
