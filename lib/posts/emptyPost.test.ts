import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isEmptyPost } from './emptyPost';

test('a post with no text and no image is empty', () => {
    assert.equal(isEmptyPost({ posttype: 'post' }), true);
    assert.equal(isEmptyPost({ posttype: 'post', content: '<p class="x"><br></p>' }), true);
    assert.equal(isEmptyPost({ posttype: 'comment', content: '<p>&nbsp; </p>', postfiles: [] }), true);
});

test('text, an image or a file is enough', () => {
    assert.equal(isEmptyPost({ posttype: 'post', content: '<p>hi</p>' }), false);
    assert.equal(isEmptyPost({ posttype: 'post', content: '<p><img src="x.gif"></p>' }), false);
    assert.equal(isEmptyPost({ posttype: 'post', postfiles: ['a.webp'] }), false);
    assert.equal(isEmptyPost({ posttype: 'post', postfile: 'song.mp3' }), false);
});

test('events are checked by their own required fields instead', () => {
    assert.equal(isEmptyPost({ posttype: 'event' }), false);
});
