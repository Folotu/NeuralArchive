import React from 'react';
import Layout from '@theme/Layout';
import LinkPreview from '../components/LinkPreview';
import categorizedLinksData from '../categorized_links.json';
import styles from './links.module.css';
import { filterLinks } from '../utils/linkPresentation';

const allLinksRaw = categorizedLinksData.links || [];
const facetIndex = categorizedLinksData.facetIndex || {};

// Facet group definitions
const FACET_GROUPS = [
  { key: 'resourceType', label: 'Type', multi: false },
  { key: 'researchAreas', label: 'Research Areas', multi: true },
  { key: 'topics', label: 'Topics', multi: true },
  { key: 'sourcePlatform', label: 'Platform', multi: false },
];

// Format label for display
function formatLabel(s) {
  return s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export default function Links() {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [showPendingPanel, setShowPendingPanel] = React.useState(false);
  const [activeFilters, setActiveFilters] = React.useState({});
  const [collapsedGroups, setCollapsedGroups] = React.useState({ resourceType: true, researchAreas: true, topics: true, sourcePlatform: true });
  const [deletedLinks, setDeletedLinks] = React.useState(() => {
    try {
      const stored = localStorage.getItem('deletedLinks');
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });

  // Force dark mode
  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.body.style.backgroundColor = '#181a1b';
    document.body.classList.add('links-page');
    return () => document.body.classList.remove('links-page');
  }, []);

  // Persist deletions
  React.useEffect(() => {
    try {
      localStorage.setItem('deletedLinks', JSON.stringify([...deletedLinks]));
    } catch {}
  }, [deletedLinks]);

  // Delete handlers
  const handleDeleteLink = React.useCallback((url) => {
    setDeletedLinks(prev => { const next = new Set(prev); next.add(url); return next; });
  }, []);
  const handleUndoDelete = React.useCallback((url) => {
    setDeletedLinks(prev => { const next = new Set(prev); next.delete(url); return next; });
  }, []);
  const handleClearAllDeletions = React.useCallback(() => setDeletedLinks(new Set()), []);
  const handleCopyDeletions = React.useCallback(async () => {
    const json = JSON.stringify([...deletedLinks], null, 2);
    try { await navigator.clipboard.writeText(json); }
    catch { window.prompt('Copy this JSON:', json); }
  }, [deletedLinks]);

  // All links minus deleted
  const allLinks = React.useMemo(() =>
    allLinksRaw.filter(item => !deletedLinks.has(item.link)),
    [deletedLinks]
  );

  const filteredLinks = React.useMemo(() =>
    filterLinks(allLinks, searchQuery, activeFilters).slice().sort((a, b) =>
      (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0)),
    [allLinks, searchQuery, activeFilters]);

  // Exclude a facet's own selection when counting its available alternatives.
  const dynamicCounts = React.useMemo(() => {
    const counts = {};
    for (const group of FACET_GROUPS) {
      counts[group.key] = {};
      for (const item of filterLinks(allLinks, searchQuery, activeFilters, group.key)) {
        const val = item.facets?.[group.key];
        for (const value of (Array.isArray(val) ? val : val ? [val] : [])) {
          counts[group.key][value] = (counts[group.key][value] || 0) + 1;
        }
      }
    }
    return counts;
  }, [allLinks, searchQuery, activeFilters]);

  // Has any filter active?
  const hasFilters = Object.values(activeFilters).some(v => v && v.length > 0);

  const toggleFacetValue = (facetKey, value, isMulti) => {
    setActiveFilters(prev => {
      const current = prev[facetKey] || [];
      if (isMulti) {
        // Toggle value in/out of array
        const next = current.includes(value)
          ? current.filter(v => v !== value)
          : [...current, value];
        return { ...prev, [facetKey]: next };
      } else {
        // Single-select: toggle on/off
        const next = current.includes(value) ? [] : [value];
        return { ...prev, [facetKey]: next };
      }
    });
  };

  const clearAllFilters = () => {
    setActiveFilters({});
    setSearchQuery('');
  };

  const toggleGroup = (key) => {
    setCollapsedGroups(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <Layout title="Research Links" description="Faceted Research Links">
      <div className={styles.browseHeader}>
        <p className={styles.eyebrow}>YOUR RESEARCH LIBRARY</p>
        <h1>Browse links</h1>
        <label htmlFor="link-search" className={styles.searchLabel}>Find something worth revisiting</label>
        <input id="link-search" type="search" placeholder="Search titles, topics, or sources…"
          value={searchQuery} onChange={event => setSearchQuery(event.target.value)} className={styles.searchInput} />
        <div className={styles.quickFilters} aria-label="Quick type filters">
          {[['paper', 'Papers'], ['repository', 'Repositories'], ['article', 'Articles'], ['video', 'Videos']].map(([value, label]) => (
            <button key={value} aria-pressed={(activeFilters.resourceType || []).includes(value)}
              className={styles.quickChip} onClick={() => toggleFacetValue('resourceType', value, false)}>{label}</button>
          ))}
        </div>
        <div className={styles.filterRow}>
          {FACET_GROUPS.map(group => (
            <div key={group.key} className={styles.filterDropdown}>
              <button className={styles.filterToggle} aria-expanded={!collapsedGroups[group.key]}
                aria-controls={`filter-${group.key}`} onClick={() => toggleGroup(group.key)}>
                {group.label} {(activeFilters[group.key] || []).length > 0 && `(${activeFilters[group.key].length})`} {collapsedGroups[group.key] ? '+' : '−'}
              </button>
              {!collapsedGroups[group.key] && <div id={`filter-${group.key}`} className={styles.filterOptions}>
                {Object.keys(facetIndex[group.key] || {}).map(value => {
                  const selected = (activeFilters[group.key] || []).includes(value);
                  const count = dynamicCounts[group.key]?.[value] || 0;
                  return <button key={value} className={styles.facetOption} aria-pressed={selected}
                    disabled={!count && !selected} onClick={() => toggleFacetValue(group.key, value, group.multi)}>
                    <span>{formatLabel(value)}</span><span>{count}</span>
                  </button>;
                })}
              </div>}
            </div>
          ))}
        </div>
        {(searchQuery || hasFilters) && <div className={styles.activeFilters} aria-label="Active filters">
          {searchQuery && <button onClick={() => setSearchQuery('')} aria-label="Remove search">“{searchQuery}” ×</button>}
          {Object.entries(activeFilters).flatMap(([key, values]) => values.map(value =>
            <button key={`${key}-${value}`} aria-label={`Remove ${formatLabel(value)} filter`}
              onClick={() => setActiveFilters(prev => ({ ...prev, [key]: prev[key].filter(v => v !== value) }))}>
              {formatLabel(value)} ×
            </button>))}
          <button className={styles.clearFilters} onClick={clearAllFilters}>Clear all</button>
        </div>}
      </div>
      <main className={styles.browseMain}>
        <div className={styles.resultsHeader}>
          <h2 className={styles.categoryTitle}>{searchQuery || hasFilters ? 'Matching links' : 'Recently saved'}</h2>
          <span className={styles.resultCount} role="status">{filteredLinks.length} {filteredLinks.length === 1 ? 'link' : 'links'}</span>
        </div>
        <div className={styles.linkGrid}>
          {filteredLinks.map((item, index) => <LinkPreview key={`${item.link}-${index}`} item={item} onDelete={handleDeleteLink} />)}
        </div>
        {!filteredLinks.length && <div className={styles.noResults}>
          <p>No links match this search.</p><button className={styles.filterToggle} onClick={clearAllFilters}>Clear all filters and search</button>
        </div>}
      </main>

      {deletedLinks.size > 0 && (
        <div className={styles.pendingDeletions}>
          <button
            className={styles.pendingButton}
            onClick={() => setShowPendingPanel(prev => !prev)}
          >
            Pending Deletions ({deletedLinks.size})
          </button>
          {showPendingPanel && (
            <div className={styles.pendingPanel}>
              <div className={styles.pendingHeader}>
                <h3>Pending Deletions</h3>
                <div className={styles.pendingActions}>
                  <button onClick={handleCopyDeletions} className={styles.copyButton}>
                    Copy to Clipboard
                  </button>
                  <button onClick={handleClearAllDeletions} className={styles.clearButton}>
                    Clear All
                  </button>
                </div>
              </div>
              <ul className={styles.pendingList}>
                {[...deletedLinks].map(url => (
                  <li key={url} className={styles.pendingItem}>
                    <span className={styles.pendingUrl} title={url}>
                      {url.length > 60 ? url.slice(0, 60) + '...' : url}
                    </span>
                    <button
                      className={styles.undoButton}
                      onClick={() => handleUndoDelete(url)}
                    >
                      Undo
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
