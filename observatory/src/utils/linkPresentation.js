// Keep source titles intact; derive a display label only for missing/placeholder titles.
function textWithoutUrls(value = '') {
  return String(value).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
}

function getDisplayTitle(link) {
  const url = link.url || link.link || '';
  const title = String(link.title || '').trim();
  let parsed;
  try { parsed = new URL(url); } catch {}
  const isSocial = parsed && /^(www\.)?(x|twitter)\.com$/.test(parsed.hostname);
  const isPlaceholder = !title || /^\d+$/.test(title) || /^https?:\/\//i.test(title) ||
    (parsed && title.toLowerCase() === parsed.hostname.toLowerCase()) ||
    (isSocial && /^(x|twitter|post|tweet)(\s*[\/|–-]\s*(x|twitter))?$/i.test(title));
  if (!isPlaceholder) return title;

  const text = [link.postText, link.description, link.content]
    .map(value => textWithoutUrls(value)).find(value => value && !/^\d+$/.test(value));
  if (text) {
    const sentence = (text.match(/^.*?[.!?](?=\s|$)/) || [text])[0];
    return sentence.length > 100 ? `${sentence.slice(0, 97).replace(/\s+\S*$/, '')}…` : sentence;
  }
  const parts = parsed?.pathname.split('/').filter(Boolean) || [];
  if (isSocial) return parts[0] && parts[0] !== 'i' ? `Post by @${parts[0]}` : 'X post';
  if (parsed?.hostname === 'github.com' && parts[1]) return parts[1];
  return parsed?.hostname || 'Untitled link';
}

function getRelatedGraph(graph, nodeId) {
  const center = graph.nodes.find(node => node.id === nodeId);
  if (!center) return { ...graph, nodes: [], edges: [] };
  const ids = new Set([nodeId]);
  graph.edges.forEach(edge => {
    if (edge.source === nodeId) ids.add(edge.target);
    if (edge.target === nodeId) ids.add(edge.source);
  });
  // A local radial layout keeps neighboring cards from overlapping.
  const neighbors = graph.nodes.filter(node => node.id !== nodeId && ids.has(node.id));
  const radius = Math.max(350, neighbors.length * 210 / (2 * Math.PI));
  return {
    ...graph,
    nodes: [{ ...center, position: { x: 0, y: 0 } }, ...neighbors.map((node, index) => ({
      ...node,
      position: { x: Math.cos(index * 2 * Math.PI / neighbors.length) * radius,
        y: Math.sin(index * 2 * Math.PI / neighbors.length) * radius },
    }))],
    edges: graph.edges.filter(edge => edge.source === nodeId || edge.target === nodeId),
  };
}

function matchesFacet(link, key, values) {
  if (!values?.length) return true;
  const value = link.facets?.[key];
  return Array.isArray(value) ? values.some(item => value.includes(item)) : values.includes(value);
}

function filterLinks(links, query, filters, excludedFacet) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return links.filter(link => {
    const text = [getDisplayTitle(link), link.link, link.description, link.content,
      ...Object.values(link.facets || {}).flat()].join(' ').replace(/-/g, ' ').toLowerCase();
    return words.every(word => text.includes(word)) && Object.entries(filters)
      .every(([key, values]) => key === excludedFacet || matchesFacet(link, key, values));
  });
}

module.exports = { getDisplayTitle, textWithoutUrls, getRelatedGraph, filterLinks };
