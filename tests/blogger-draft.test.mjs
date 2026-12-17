import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBloggerDraft, saveBloggerDraft} from '../src/utils/bloggerDraft.js';

test('draft content escapes HTML and removes tracking parameters from a YouTube URL', () => {
  const d = makeBloggerDraft({title:' ಕನ್ನಡ ',description:'<script> &\nಕನ್ನಡ',youtube:'https://youtu.be/abcdefghijk?si=private-param'});
  assert.equal(d.title,'ಕನ್ನಡ');
  assert.equal(d.watch,'https://www.youtube.com/watch?v=abcdefghijk');
  assert.match(d.content,/&lt;script&gt; &amp;<br>ಕನ್ನಡ/);
  assert.doesNotMatch(d.content,/private-param/);
});
test('rejects blank titles, private studio links, host spoofing and unsafe protocols', () => {
  assert.throws(()=>makeBloggerDraft({title:'  '}));
  for (const youtube of ['https://zkmapstudio.onrender.com/api/private?token=secret','https://youtube.com.evil.test/watch?v=abcdefghijk','https://name@youtube.com/watch?v=abcdefghijk','javascript:alert(1)']) {
    assert.throws(()=>makeBloggerDraft({title:'a',youtube}));
  }
});
test('posts only to the configured blog as a draft; no implicit retries',async()=>{
  let calls = 0;
  const id = await saveBloggerDraft('123456789', 'test-token', makeBloggerDraft({title:' draft '}), async (url, options)=>{
    calls++;
    assert.equal(url,'https://www.googleapis.com/blogger/v3/blogs/123456789/posts?isDraft=true');
    assert.equal(options.method,'POST');
    assert.equal(options.redirect,'error');
    assert.deepEqual(JSON.parse(options.body),{title:'draft',content:''});
    return {ok:true,json:async()=>({status:'DRAFT',id:'123',blog:{id:'123456789'}})};
  });
  assert.equal(id,'123'); assert.equal(calls,1);
  await assert.rejects(saveBloggerDraft('123456789', 'bad', {title:'draft',content:''}, async()=>({ok:false,status:403})));
  await assert.rejects(saveBloggerDraft('123456789', 'test', {title:'draft',content:''}, async()=>({ok:true,json:async()=>({status:'LIVE',id:'123',blog:{id:'123456789'}})})));
});

test('rejects invalid destination before any request', async()=>{
  await assert.rejects(saveBloggerDraft('123/evil', 'test', {title:'draft',content:''}, ()=>assert.fail('must not request')));
});
