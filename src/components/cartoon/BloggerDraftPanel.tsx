import {useEffect, useRef, useState, type FormEvent} from 'react';
import {bloggerPostsUrl, BLOGGER_SCOPE, makeBloggerDraft, saveBloggerDraft} from '../../utils/bloggerDraft.js';

type TokenClient = {requestAccessToken: (config?: {prompt?: string}) => void};
type TokenResponse = {access_token?: string; error?: string};
type GoogleOAuth = {initTokenClient(config: {
  client_id: string; scope: string; include_granted_scopes: boolean;
  callback: (response: TokenResponse) => void; error_callback: () => void;
}): TokenClient};
const oauthApi = () => (window as Window & {google?: {accounts?: {oauth2?: GoogleOAuth}}}).google?.accounts?.oauth2;
let sdkPromise: Promise<void> | undefined;
function loadGoogle() {
  if (oauthApi()) return Promise.resolve();
  if (!sdkPromise) sdkPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => oauthApi() ? resolve() : reject(new Error('Google ಸಂಪರ್ಕವನ್ನು ಆರಂಭಿಸಲಾಗಲಿಲ್ಲ.'));
    script.onerror = () => { script.remove(); reject(new Error('Google ಸಂಪರ್ಕವನ್ನು ಆರಂಭಿಸಲಾಗಲಿಲ್ಲ.')); };
    document.head.append(script);
  }).catch(error => { sdkPromise = undefined; throw error; });
  return sdkPromise;
}

export function BloggerDraftPanel({filmTitle}: {filmTitle: string}) {
  const clientId = (import.meta.env.VITE_GOOGLE_BLOGGER_DRAFT_CLIENT_ID as string | undefined)?.trim();
  const blogId = (import.meta.env.VITE_GOOGLE_BLOGGER_DRAFT_BLOG_ID as string | undefined)?.trim() || '';
  const configured = Boolean(clientId && /^\d{1,24}$/.test(blogId));
  const [title, setTitle] = useState(filmTitle);
  const [description, setDescription] = useState('');
  const [youtube, setYoutube] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useEffect(() => {
    if (!configured || !expanded) return;
    let active = true;
    loadGoogle().then(() => { if (active) setSdkReady(true); }).catch(() => {
      if (active) setStatus('Google ಸಂಪರ್ಕವನ್ನು ಆರಂಭಿಸಲಾಗಲಿಲ್ಲ. Blogger ಅನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ತೆರೆಯಿರಿ.');
    });
    return () => { active = false; };
  }, [expanded, configured]);

  function save(event: FormEvent) {
    event.preventDefault();
    const api = oauthApi();
    if (!configured || !clientId || !api || busy || saved) return;
    const finish = (message: string) => { if (active.current) { setBusy(false); setStatus(message); } };
    try {
      const draft = makeBloggerDraft({title, description, youtube});
      setBusy(true);
      setStatus('Google ಅನುಮತಿಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ.');
      api.initTokenClient({
        client_id: clientId, scope: BLOGGER_SCOPE, include_granted_scopes: false,
        callback: async ({access_token, error}) => {
          if (!active.current) return;
          if (!access_token || error) return finish('Google ಅನುಮತಿ ಸಿಗಲಿಲ್ಲ. ಯಾವುದೇ ಕರಡು ಕಳುಹಿಸಿಲ್ಲ.');
          try {
            await saveBloggerDraft(blogId, access_token, draft);
            if (!active.current) return;
            setSaved(true);
            finish('Bloggerನಲ್ಲಿ ಕರಡು ಉಳಿದಿದೆ. ಪ್ರಕಟಿಸಿಲ್ಲ.');
          } catch (error) {
            finish(error instanceof Error && !(error instanceof TypeError)
              ? error.message : 'ಕರಡು ಉಳಿದಿರುವುದು ದೃಢಪಟ್ಟಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು Blogger Posts ಪರಿಶೀಲಿಸಿ.');
          }
        },
        error_callback: () => finish('Google ಅನುಮತಿ ವಿಂಡೋ ತೆರೆಯಲಿಲ್ಲ ಅಥವಾ ಮುಚ್ಚಲಾಗಿದೆ.'),
      }).requestAccessToken({prompt: 'select_account'});
    } catch (error) {
      finish(error instanceof Error ? error.message : 'Blogger ಕರಡು ಪ್ರಾರಂಭಿಸಲಾಗಲಿಲ್ಲ.');
    }
  }

  return <details className="rounded-xl border border-current/20 p-3" open={expanded}
    onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">Blogger ಪೋಸ್ಟ್ ಕರಡು</summary>
    <p className="mt-2">ಶೀರ್ಷಿಕೆ, ವಿವರಣೆ ಮತ್ತು ಐಚ್ಛಿಕ YouTube ಲಿಂಕ್ ಮಾತ್ರ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. MP4 ಅಪ್‌ಲೋಡ್ ಅಥವಾ ಸಾರ್ವಜನಿಕ ಪ್ರಕಟಣೆ ಆಗುವುದಿಲ್ಲ.</p>
    <form className="mt-3 grid gap-2" onSubmit={save}>
      <label>ಶೀರ್ಷಿಕೆ <input className="block w-full rounded border bg-transparent p-2 text-base" maxLength={150}
        required value={title} disabled={busy || saved} onChange={event => setTitle(event.target.value)}/></label>
      <label>ವಿವರಣೆ <textarea className="block w-full rounded border bg-transparent p-2 text-base" maxLength={5000}
        value={description} disabled={busy || saved} onChange={event => setDescription(event.target.value)}/></label>
      <label>YouTube ಲಿಂಕ್ (ಐಚ್ಛಿಕ) <input className="block w-full rounded border bg-transparent p-2 text-base" type="url"
        value={youtube} disabled={busy || saved} onChange={event => setYoutube(event.target.value)}/></label>
      {configured ? <button className="w-fit rounded border px-4 py-2 font-semibold disabled:opacity-50" type="submit"
        disabled={!sdkReady || busy || saved}>{busy ? 'ಕಾಯಿರಿ…' : 'Google ಅನುಮತಿ ನೀಡಿ ಕರಡು ಉಳಿಸಿ'}</button>
        : <p>Studioದಲ್ಲಿ Blogger Google ಸಂಪರ್ಕ ಇನ್ನೂ ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ. ಕೆಳಗಿನ ಲಿಂಕ್ ಮೂಲಕ Bloggerನಲ್ಲಿ ಕೈಯಾರೆ ಕರಡು ಉಳಿಸಬಹುದು.</p>}
      <a className="w-fit underline" href={bloggerPostsUrl(blogId)} target="_blank" rel="noopener noreferrer">ನಿಮ್ಮ Blogger Posts ತೆರೆಯಿರಿ</a>
      {status && <p role="status">{status}</p>}
    </form>
  </details>;
}
