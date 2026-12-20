# Blogger draft from a verified Studio export

The draft-only panel is below **Download Final MP4**. It sends the editable post title, description, and an optional YouTube watch link, not the Studio MP4, private project URL, or token. No auto-publish or bulk posting. It does not enable or call the legacy Blogger Studio routes.

## Owner setup
1. Use an existing Google Cloud project you control. Enable **Blogger API v3**. Configure Google Auth Platform consent for the relevant Google account, including a test user if applicable.
2. Create a **Web application** OAuth client. Add the live Studio origin (for example, `https://zkmapstudio.onrender.com`) under **Authorized JavaScript origins**, without a path. This browser token flow does not use a callback URL.
3. Add the OAuth **client ID** and the digits from the Blogger Posts URL as `VITE_GOOGLE_BLOGGER_DRAFT_CLIENT_ID` and `VITE_GOOGLE_BLOGGER_DRAFT_BLOG_ID` in the Studio build environment. Rebuild. Do not use a client secret, access token, or password as a Vite variable.
4. In one verified cartoon export, open **Blogger ಪೋಸ್ಟ್ ಕರಡು**, review the content, and choose **Google ಅನುಮತಿ ನೀಡಿ ಕರಡು ಉಳಿಸಿ**. Sign in with a Google account authorized to draft in that blog; Studio sign-in alone does not grant Blogger access. Check that Blogger Posts lists it as Draft, and leave it unpublished. If a result is uncertain, check Blogger Posts before retrying.

The Google grant can manage Blogger posts; this panel only calls Blogger's draft-create operation. It holds the short-lived token only for the save in the page and never sends it to the Studio server. The optional URL is limited to a YouTube video and all user-authored HTML is escaped.
