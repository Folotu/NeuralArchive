const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getDisplayTitle, getRelatedGraph, filterLinks } = require('../linkPresentation');

test('preserves specific page titles and source data', () => {
  const link = { title: 'HOPEJr', link: 'https://github.com/TheRobotStudio/HOPEJr', content: 'Humanoid robotics' };
  assert.equal(getDisplayTitle(link), 'HOPEJr');
  assert.equal(link.title, 'HOPEJr');
  assert.equal(getDisplayTitle({ ...link, title: 'A long and specific research paper title that should be preserved' }),
    'A long and specific research paper title that should be preserved');
});

test('uses post text for numeric and absent titles, never generic topic labels', () => {
  const post = { title: '1803107817345393136', url: 'https://x.com/aiatmeta/status/1803107817345393136',
    content: 'Introducing a new robot hand. See our demo https://example.com', topics: ['robot-learning'] };
  assert.equal(getDisplayTitle(post), 'Introducing a new robot hand.');
  assert.equal(getDisplayTitle({ ...post, title: '' }), 'Introducing a new robot hand.');
  assert.equal(getDisplayTitle({ ...post, content: post.url, description: post.url }), 'Post by @aiatmeta');
});

test('related graph contains only center and immediate neighbors with distinct positions', () => {
  const graph = { nodes: ['a', 'b', 'c', 'd'].map(id => ({ id, data: {}, position: { x: 0, y: 0 } })),
    edges: [{ source: 'a', target: 'b' }, { source: 'c', target: 'a' }, { source: 'b', target: 'd' }, { source: 'b', target: 'c' }] };
  const related = getRelatedGraph(graph, 'a');
  assert.deepEqual(related.nodes.map(n => n.id), ['a', 'b', 'c']);
  assert.equal(related.edges.length, 2);
  assert.equal(new Set(related.nodes.map(n => JSON.stringify(n.position))).size, 3);
  assert.equal(graph.nodes[1].position.x, 0);
  assert.equal(getRelatedGraph(graph, 'd').nodes.length, 2);
  assert.equal(getRelatedGraph(graph, 'missing').nodes.length, 0);
});

test('search combines with facets and counts alternatives without dropping search', () => {
  const links = [
    { title: 'Robot hand', facets: { resourceType: 'paper', researchAreas: ['robot-learning'] } },
    { title: 'Robot code', facets: { resourceType: 'repository', researchAreas: ['robot-learning'] } },
    { title: 'Vision paper', facets: { resourceType: 'paper', researchAreas: ['perception'] } },
  ];
  const filters = { resourceType: ['paper'], researchAreas: ['robot-learning'] };
  assert.equal(filterLinks(links, 'robot', filters).length, 1);
  assert.equal(filterLinks(links, 'robot', filters, 'resourceType').length, 2);
  assert.equal(filterLinks(links, 'robot learning', {}).length, 2);
  assert.equal(filterLinks(links, 'unmatched', filters).length, 0);
});
