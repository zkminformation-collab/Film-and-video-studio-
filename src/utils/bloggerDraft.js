// Only the configured Blogger blog and draft creation are supported.
export const BLOGGER_SCOPE = 'https://www.googleapis.com/auth/blogger';

const html = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function makeBloggerDraft({title, description = '', youtube = ''}) {
  title = title.trim();
  description = description.trim();
  youtube = youtube.trim();
  if (!title || title.length > 150 || description.length > 5000) throw new Error('ಶೀರ್ಷಿಕೆ ನಮೂದಿಸಿ (150 ಅಕ್ಷರಗಳವರೆಗೆ). ವಿವರಣೆ 5,000 ಅಕ್ಷರ ಮೀರಬಾರದು.');
  let watch;
  if (youtube) {
    let url;
    try { url = new URL(youtube); } catch { throw new Error('ಸರಿಯಾದ YouTube ವಿಡಿಯೋ ಲಿಂಕ್ ನಮೂದಿಸಿ.'); }
    const short = url.hostname === 'youtu.be';
    const long = ['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname);
    const id = short ? /^\/([^/]+)\/?$/.exec(url.pathname)?.[1]
      : url.pathname === '/watch' ? url.searchParams.get('v') : /^\/shorts\/([^/]+)\/?$/.exec(url.pathname)?.[1];
    if (url.protocol !== 'https:' || url.port || url.username || url.password || (!short && !long) || !/^[\w-]{11}$/.test(id || '')) {
      throw new Error('ಸರಿಯಾದ YouTube ವಿಡಿಯೋ ಲಿಂಕ್ ನಮೂದಿಸಿ.');
    }
    watch = 'https://www.youtube.com/watch?v=' + id;
  }
  const paragraphs = description ? '<p>' + html(description).replace(/\r?\n/g, '<br>') + '</p>' : '';
  const link = watch ? '<p><a href="' + html(watch) + '">ವಿಡಿಯೋ ವೀಕ್ಷಿಸಿ</a></p>' : '';
  return {title, content: paragraphs + link, watch};
}

export function bloggerPostsUrl(blogId) {
  return /^\d{1,24}$/.test(blogId) ? 'https://www.blogger.com/blog/posts/' + blogId : 'https://www.blogger.com/';
}

export async function saveBloggerDraft(blogId, token, draft, request = fetch) {
  if (!/^\d{1,24}$/.test(blogId)) throw new Error('Blogger ಬ್ಲಾಗ್ ID ಸರಿಯಾಗಿಲ್ಲ.');
  const response = await request('https://www.googleapis.com/blogger/v3/blogs/' + blogId + '/posts?isDraft=true', {
    method: 'POST', redirect: 'error', credentials: 'omit',
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    body: JSON.stringify({title: draft.title, content: draft.content}),
  });
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403
    ? 'ಈ Google ಖಾತೆಗೆ ಬೇಕಾದ Blogger ಪ್ರವೇಶವಿಲ್ಲ. Blogger ಅನುಮತಿ ಪರಿಶೀಲಿಸಿ.'
    : 'ಕರಡು ಉಳಿದಿರುವುದು ದೃಢಪಟ್ಟಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು Blogger Posts ಪರಿಶೀಲಿಸಿ.');
  const result = await response.json();
  if (result.status !== 'DRAFT' || result.blog?.id !== blogId || !result.id) {
    throw new Error('Google ಕರಡು ಸ್ಥಿತಿಯನ್ನು ದೃಢಪಡಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು Blogger Posts ಪರಿಶೀಲಿಸಿ.');
  }
  return result.id;
}
