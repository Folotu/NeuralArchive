import React from 'react';
import { format, parseISO, isValid } from 'date-fns';
import { getDisplayTitle, textWithoutUrls } from '../utils/linkPresentation';
import styles from './LinkPreview.module.css';

export default function LinkPreview({ item, onDelete }) {
  const url = item.link || item.url;
  const title = getDisplayTitle(item);
  const [failedImages, setFailedImages] = React.useState([]);
  let favicons = [];
  let image = item.image || item.previewImage || null;
  try {
    const parsed = new URL(url);
    if (/^https?:$/.test(parsed.protocol)) {
      favicons = [`${parsed.origin}/favicon.ico`,
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=128`];
    }
    const [owner, repository] = parsed.pathname.split('/').filter(Boolean);
    if (!image && parsed.hostname === 'github.com' && owner && repository) {
      // Preserve the original GitHub preview: the repository owner's avatar.
      image = `https://github.com/${encodeURIComponent(owner)}.png?size=240`;
    }
    if (image && !/^https?:$/.test(new URL(image).protocol)) image = null;
  } catch { image = null; }
  const imageSource = [image, ...favicons].find(candidate => candidate && !failedImages.includes(candidate));
  const isFavicon = favicons.includes(imageSource);
  const description = textWithoutUrls(item.description || item.content);
  let source = 'Link';
  try { source = new URL(url).hostname.replace(/^www\./, ''); } catch {}
  const date = item.timestamp ? parseISO(item.timestamp) : null;
  return (
    <article className={styles.previewCard}>
      <a href={url} target="_blank" rel="noopener noreferrer" className={styles.previewLink}>
        {imageSource && <div className={`${styles.imageContainer} ${isFavicon ? styles.faviconContainer : ''}`}>
          <img src={imageSource} alt="" loading="lazy" referrerPolicy="no-referrer"
            onError={() => setFailedImages(previous => [...previous, imageSource])} />
        </div>}
        <div className={styles.content}>
          <div className={styles.metadata}>
            <span className={styles.siteName}>{source}</span>
            {date && isValid(date) && <time dateTime={item.timestamp}>{format(date, 'MMM d, yyyy')}</time>}
          </div>
          <h3 className={styles.title}>{title}</h3>
          {description && description !== title && <p className={styles.description}>{description}</p>}
        </div>
      </a>
      <details className={styles.details}>
        <summary>Details</summary>
        {item.title && item.title !== title && <p>Original title: {item.title}</p>}
        {item.content && <p className={styles.fullText}>{item.content}</p>}
        <div className={styles.metadata}>
          {item.facets?.resourceType && <span>{item.facets.resourceType}</span>}
          {[...(item.facets?.researchAreas || []), ...(item.facets?.topics || [])].map(tag =>
            <span key={tag}>{tag.replace(/-/g, ' ')}</span>)}
        </div>
        {onDelete && <button className={styles.removeButton} onClick={() => onDelete(url)}>Mark for deletion</button>}
      </details>
    </article>
  );
}
