import { stripHtml } from '../cards/text';

// A post needs text or an image. Events are exempt because their title, date and venue are
// required instead. Audio arrives at the server as a plain post with its mp3 as `postfile`.
export const isEmptyPost = (post: { posttype?: unknown; content?: unknown; postfile?: unknown; postfiles?: unknown }): boolean => {
    if (post.posttype === 'event') return false;

    const html = typeof post.content === 'string' ? post.content : '';
    const hasText = stripHtml(html) !== '' || /<(img|iframe)\b/i.test(html);
    const hasFile = (typeof post.postfile === 'string' && post.postfile !== '')
        || (Array.isArray(post.postfiles) && post.postfiles.length > 0);

    return !hasText && !hasFile;
};
