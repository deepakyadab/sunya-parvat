import React, { useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { getArticle } from '../data/journal';
import { getTrek } from '../data/treks';
import { useLang } from '../i18n';
import TrekCard from '../components/TrekCard';
import usePageMeta from '../lib/usePageMeta';
import * as fmt from '../lib/format';
import NotFound from './NotFound';
import './Journal.css';

/* A photo or short video from the article's own folder (public/journal/<id>/). */
function Media({ folder, item, name, kind, caption }) {
  const base = `/journal/${folder}/${name}`;
  const videoRef = useRef(null);
  const reduce = useReducedMotion();
  // Short silent clips play by themselves while on screen (React does not set the
  // `muted` attribute browsers need for autoplay, so start it from here).
  useEffect(() => {
    const v = videoRef.current;
    if (!v || reduce || typeof IntersectionObserver === 'undefined') return undefined;
    v.muted = true;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.4 });
    io.observe(v);
    return () => io.disconnect();
  }, [reduce]);
  return (
    <figure className={`article__figure${item.h > item.w ? ' article__figure--tall' : ''}`}>
      {kind === 'video'
        ? <video ref={videoRef} src={`${base}.mp4`} poster={`${base}.jpg`} width={item.w} height={item.h} muted loop playsInline controls preload="metadata" aria-label={caption} />
        : <img src={`${base}-1280.jpg`} srcSet={`${base}-640.jpg 640w, ${base}-1280.jpg 1280w`} sizes="(max-width: 760px) 100vw, 720px"
            width={item.w} height={item.h} alt={caption} loading="lazy" decoding="async" />}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/* Minimal block renderer: "## " headings, "- " bullet lists, paragraphs,
   and "[photo name] caption" / "[video name] caption" lines for articles with `media`. */
const MEDIA_RE = /^\[(photo|video) ([a-z0-9-]+)\]\s*(.*)$/;
function Body({ text, media }) {
  const blocks = String(text || '').trim().split(/\n\s*\n/);
  const out = [];
  blocks.forEach((b, i) => {
    const lines = b.split('\n');
    let buf = [];
    const flushList = key => { if (buf.length) { out.push(<ul key={key}>{buf.map((l, j) => <li key={j}>{l}</li>)}</ul>); buf = []; } };
    lines.forEach((line, j) => {
      const l = line.trim();
      const m = l.match(MEDIA_RE);
      if (m) {
        flushList(`${i}-${j}-ul`);
        const item = media && media.items[m[2]];
        if (item) out.push(<Media key={`${i}-${j}`} folder={media.folder} item={item} name={m[2]} kind={m[1]} caption={m[3]} />);
      }
      else if (l.startsWith('## ')) { flushList(`${i}-${j}-ul`); out.push(<h2 key={`${i}-${j}`}>{l.slice(3)}</h2>); }
      else if (l.startsWith('- ')) buf.push(l.slice(2));
      else if (l) { flushList(`${i}-${j}-ul`); out.push(<p key={`${i}-${j}`}>{l}</p>); }
    });
    flushList(`${i}-end`);
  });
  return <div className="article__body">{out}</div>;
}

export default function Article() {
  const { id } = useParams();
  const { lang, t } = useLang();
  const a = getArticle(id);

  const showLang = a && a.languages.includes(lang) ? lang : 'en';
  usePageMeta(a ? {
    title: a.title[showLang] || a.title.en,
    description: a.summary[showLang] || a.summary.en,
    path: `/journal/${a.id}`,
  } : { title: t('nf.title'), noindex: true });

  if (!a) return <NotFound />;
  const treks = a.relatedTreks.map(getTrek).filter(Boolean);
  const translated = showLang === lang;

  return (
    <div className="page-wrapper article">
      <header className="article__header container--narrow">
        <Link to="/journal" className="link-subtle">← {t('nav.journal')}</Link>
        <div className="article__meta">
          <span className="tag tag--quiet">{t(`journal.kind.${a.kind}`)}</span>
          <span>{fmt.formatDate(a.date, lang)}</span>
          <span>{t('journal.minutes', { n: a.readTime })}</span>
          <span>{t('journal.availableIn')}: {a.languages.map(l => (l === 'hi' ? 'हिंदी' : 'English')).join(', ')}</span>
        </div>
        <h1 className="article__title" lang={showLang}>{a.title[showLang]}</h1>
        {a.subtitle && <p className="article__subtitle" lang={showLang}>{a.subtitle[showLang] || a.subtitle.en}</p>}
        {!translated && <p className="note">{t('journal.notTranslated')}</p>}
        {showLang === 'hi' && a.hiReviewed === false && a.safety && <p className="note note--warn">{t('journal.hiReviewPending')}</p>}
      </header>

      <div className="container--narrow" lang={showLang}>
        <p className="article__lede">{a.summary[showLang]}</p>
        <Body text={a.body[showLang]} media={a.media} />
        {a.kind === 'reflection' && <p className="article__sig">— Deepak Yadav</p>}
      </div>

      {treks.length > 0 && (
        <section className="container article__treks">
          <h2 className="section-title">{t('journal.relatedTreks')}</h2>
          <div className="trek-grid">{treks.map(tr => <TrekCard key={tr.id} trek={tr} />)}</div>
        </section>
      )}
    </div>
  );
}
