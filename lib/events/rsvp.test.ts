import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canSeeRsvp, isRsvpStatus, isRsvpVisibility, visibleRsvps, type RsvpCandidate } from './rsvp';

test('visibility matrix', () => {
	const viewers = {
		self: { isSelf: true, viewerFollows: false, viewerBlocked: false },
		follower: { isSelf: false, viewerFollows: true, viewerBlocked: false },
		stranger: { isSelf: false, viewerFollows: false, viewerBlocked: false },
		blockedFollower: { isSelf: false, viewerFollows: true, viewerBlocked: true },
	};
	const expected = {
		public: { self: true, follower: true, stranger: true, blockedFollower: false },
		followers: { self: true, follower: true, stranger: false, blockedFollower: false },
		private: { self: true, follower: false, stranger: false, blockedFollower: false },
		unknown: { self: true, follower: false, stranger: false, blockedFollower: false },
	};
	for (const [visibility, row] of Object.entries(expected)) {
		for (const [viewer, allowed] of Object.entries(row)) {
			const context = viewers[viewer as keyof typeof viewers];
			assert.equal(canSeeRsvp({ visibility, ...context }), allowed, `${visibility} seen by ${viewer}`);
		}
	}
});

test('the list hides people the viewer may not see but still counts them', () => {
	const person = (userdetailsid: number, rsvpvisibility: string, viewerfollows = false): RsvpCandidate => ({
		userdetailsid, rsvpvisibility, viewerfollows, viewerblocked: false, handle: `user${userdetailsid}`, displayname: null, avatar: null, userdir: null,
	});
	const candidates = [person(1, 'public'), person(2, 'followers'), person(3, 'followers', true), person(4, 'private'), person(5, 'private')];

	const signedIn = visibleRsvps(candidates, 5);
	assert.deepEqual(signedIn.people.map((p) => p.handle), ['user1', 'user3', 'user5']);
	assert.equal(signedIn.hidden, 2);

	// Signed out, nobody counts as followed (the query uses no viewer).
	const signedOut = visibleRsvps(candidates.map((c) => ({ ...c, viewerfollows: false })), undefined);
	assert.deepEqual(signedOut.people.map((p) => p.handle), ['user1']);
	assert.equal(signedOut.hidden, 4);
});

test('only known statuses and visibilities are accepted', () => {
	assert.ok(isRsvpStatus('going') && isRsvpStatus('interested'));
	assert.ok(!isRsvpStatus('went') && !isRsvpStatus(null));
	assert.ok(isRsvpVisibility('followers'));
	assert.ok(!isRsvpVisibility('toString') && !isRsvpVisibility('friends'));
});
