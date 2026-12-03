// The article editor's paste from Word and Google Docs, and its live preview's text (src/lib/paste-clean.js,
// src/lib/desk-preview.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {cleanPastedHtml} from '../src/lib/paste-clean.js';
import {previewBody} from '../src/lib/desk-preview.js';
const {document} = new JSDOM('').window;
const clean = (html) => cleanPastedHtml(html, document).replace(/\s+/g, ' ').trim();

test('Word lists become real lists, without their typed bullets or Office tags', () => {
  const word = `<!--[if gte mso 9]><xml><w:WordDocument></w:WordDocument></xml><![endif]--><style>p.MsoNormal{}</style>
<p class=MsoTitle>Koupe</p>
<p class=MsoNormal>Intro<o:p></o:p></p>
<p class=MsoListParagraphCxSpFirst style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>·<span>&nbsp;&nbsp;</span></span>Sign<o:p></o:p></p>
<p class=MsoListParagraphCxSpLast style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>·<span>&nbsp;&nbsp;</span></span>Lights</p>
<p class=MsoNormal>Steps</p>
<p class=MsoListParagraph style='mso-list:l1 level1 lfo2'><span style='mso-list:Ignore'>1.<span>&nbsp;</span></span>Draw</p>`;
  const out = clean(word);
  assert.match(out, /<h2>Koupe<\/h2>/);
  assert.match(out, /<ul><li>Sign<\/li> ?<li>Lights<\/li><\/ul>/);
  assert.match(out, /<ol><li>Draw<\/li><\/ol>/);
  assert.doesNotMatch(out, /o:p|mso-list:Ignore|<style|<xml|·/);
});

test('Google Docs and pasted headings land on the levels the site keeps', () => {
  const out = clean('<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><h1>Title</h1><h5>Tiny</h5><p><span style="font-weight:700">bold</span></p></b>');
  assert.match(out, /<h2>Title<\/h2>/);
  assert.match(out, /<h4>Tiny<\/h4>/);
  assert.doesNotMatch(out, /<h1|<h5|<meta/);
  assert.match(out, /font-weight:700/, 'Tiptap reads the styled span as bold itself');
});

test('the preview keeps what the site keeps and nothing else', () => {
  const body = previewBody('<h2>Head</h2><p><strong>b</strong> <em>i</em> <a href="javascript:alert(1)">x</a> <a href="https://reddy.world/">ok</a></p><script>alert(1)</script><figure data-picture="pq1"></figure><blockquote>q</blockquote><hr>');
  assert.match(body, /<h2>Head<\/h2>/);
  assert.match(body, /<strong>b<\/strong>/);
  assert.match(body, /<a href="https:\/\/reddy.world\/">ok<\/a>/);
  assert.doesNotMatch(body, /javascript|<script/);
  assert.match(body, /<figure class="article-figure" data-preview-picture="pq1"><\/figure>/);
  assert.match(body, /<blockquote>q<\/blockquote>/);
});
