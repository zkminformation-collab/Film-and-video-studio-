import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {tsImport} from 'tsx/esm/api';

const {Sidebar, StudioDashboard, studioMenu} = await tsImport('../src/components/common/Studio3D.tsx',import.meta.url);

test('3D navigation has 13 unique routes with accessible active states', () => {
  assert.equal(new Set(studioMenu.map(([id])=>id)).size,13);
  for (const [activeModule,label] of studioMenu) {
    const html=renderToStaticMarkup(React.createElement(Sidebar,{activeModule,collapsed:true}));
    assert.equal(html.match(/<button /g).length,13);
    assert.ok(html.includes('aria-label="'+label.replaceAll("&","&amp;")+'" aria-current="page"'));
    assert.doesNotMatch(html,/OTT Portal|Manhwa|Video Generator|Anime/);
  }
});

test('3D dashboard exposes film and short creation without legacy templates', () => {
  const html=renderToStaticMarkup(React.createElement(StudioDashboard,{activeFilm:{title:'Test'}}));
  assert.match(html,/3D Film/);
  assert.match(html,/3D Short/);
  assert.doesNotMatch(html,/Admin pricing|Templates|Manhwa|Video Generator/);
});
