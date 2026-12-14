import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { api, isApiConfigured } from './api.js';

const navItems = [
  { id: 'discover', label: 'Discover', icon: '⌂' },
  { id: 'contribute', label: 'Contribute', icon: '↗' },
  { id: 'studio', label: 'Studio', icon: '▤' },
  { id: 'market', label: 'Marketplace', icon: '◇' },
  { id: 'play', label: 'Play', icon: '△' },
  { id: 'about', label: 'About', icon: '✳' },
];
const topics = ['All stories', 'AI & society', 'Building', 'Design', 'Open source', 'Security', 'Work & culture'];

function App() {
  const [screen, setScreen] = useState('discover');
  const [theme, setTheme] = useState(() => localStorage.getItem('cg-theme') || 'light');
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('All stories');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('cg-theme', theme);
  }, [theme]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(timer);
  }, [toast]);
  const go = (page) => { setScreen(page); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const toggleTheme = () => setTheme((old) => old === 'light' ? 'dark' : 'light');
  const submitSearch = (event) => { event?.preventDefault(); setLoading(true); window.setTimeout(() => setLoading(false), 450); };

  return <div className="app-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="topbar">
      <button className="brand" onClick={() => go('discover')} aria-label="Common Ground home">
        <span className="brand-mark"><span /></span><span className="brand-name">common<span>ground</span></span>
      </button>
      <nav className="desktop-nav" aria-label="Main navigation">
        {navItems.map((item) => <button key={item.id} className={`nav-link ${screen === item.id ? 'active' : ''}`} onClick={() => go(item.id)}>{item.label}</button>)}
      </nav>
      <div className="top-actions">
        <button className="icon-button theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title="Toggle appearance">{theme === 'light' ? '◐' : '☼'}</button>
        <button className="sign-in" onClick={() => go('studio')}>Publisher sign in <span aria-hidden="true">↗</span></button>
      </div>
    </header>
    <main id="main" tabIndex="-1">
      {screen === 'discover' && <Discover query={query} setQuery={setQuery} topic={topic} setTopic={setTopic} loading={loading} submitSearch={submitSearch} go={go} />}
      {screen === 'contribute' && <Contribute notify={setToast} />}
      {screen === 'studio' && <Studio notify={setToast} />}
      {screen === 'market' && <Marketplace />}
      {screen === 'play' && <Games go={go} />}
      {screen === 'profile' && <CreatorProfile />}
      {screen === 'about' && <About />}
    </main>
    <Footer go={go} />
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {navItems.slice(0, 5).map((item) => <button key={item.id} onClick={() => go(item.id)} className={screen === item.id ? 'active' : ''}><span>{item.icon}</span><small>{item.label === 'Marketplace' ? 'Market' : item.label}</small></button>)}
      <button onClick={() => go('about')} className={screen === 'about' ? 'active' : ''}><span>✳</span><small>About</small></button>
    </nav>
    {toast && <div role="status" className="toast">{toast}</div>}
  </div>;
}

function Eyebrow({ children }) { return <div className="eyebrow"><span className="eyebrow-dot" />{children}</div>; }
function SectionHeading({ eyebrow, title, detail, action }) { return <div className="section-heading"><div>{eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}<h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>; }
function EmptyState({ icon = '✳', title = 'The page is ready for its first story.', children }) { return <div className="empty-state"><div className="empty-icon" aria-hidden="true">{icon}</div><h3>{title}</h3><p>{children}</p></div>; }
function StatusBadge({ children = 'Not connected' }) { return <span className="status-badge"><i />{children}</span>; }

function Discover({ query, setQuery, topic, setTopic, loading, submitSearch, go }) {
  const [posts, setPosts] = useState([]); const [postsLoading, setPostsLoading] = useState(isApiConfigured); const [postsError, setPostsError] = useState('');
  useEffect(() => {
    if (!isApiConfigured) { setPostsLoading(false); return; }
    let active = true;
    api.listPosts().then((data) => { if (active) setPosts(Array.isArray(data?.posts) ? data.posts : []); })
      .catch((error) => { if (active) setPostsError(error.message); })
      .finally(() => { if (active) setPostsLoading(false); });
    return () => { active = false; };
  }, []);
  const visiblePosts = posts.filter((post) => !query.trim() || `${post.title || ''} ${post.summary || ''} ${post.contributors?.display_name || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const intro = query.trim() ? `No published stories found for “${query.trim()}”.` : topic !== 'All stories' ? `No published stories in ${topic} yet.` : 'A quieter corner of the internet for people who build, question, and share.';
  return <>
    <section className="hero wrap">
      <div className="hero-copy">
        <Eyebrow>Technology, by people</Eyebrow>
        <h1>Curiosity is<br /><em>a community effort.</em></h1>
        <p>Thoughtful technology writing, made by real people. Read, make, and share work that helps us understand what comes next.</p>
        <form className="search-form" onSubmit={submitSearch} role="search">
          <span className="search-icon" aria-hidden="true">⌕</span><label className="sr-only" htmlFor="site-search">Search stories and topics</label>
          <input id="site-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search stories, topics, or creators" />
          <button type="submit" aria-label="Search">Search <span aria-hidden="true">↗</span></button>
        </form>
        <div className="search-hint">Independent voices. Useful ideas. No synthetic bylines.</div>
      </div>
      <div className="hero-art" aria-label="Abstract editorial illustration of connected ideas" role="img">
        <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-disc disc-large" /><div className="art-disc disc-small" />
        <span className="art-tag tag-top">IDEAS / 01</span><span className="art-tag tag-side">OPEN BY DESIGN</span><div className="art-caption"><span>01</span><span>Good ideas travel<br />further together.</span></div>
      </div>
      <div className="hero-vertical">A COMMON PLACE FOR WHAT'S NEXT</div>
    </section>

    <section className="wrap featured-intro">
      <div className="feature-meta"><span className="number-stamp">01</span><span>THE OPEN INVITATION</span></div>
      <div className="feature-copy"><h2>Make room for<br /><em>the next good idea.</em></h2><p>Common Ground is community-maintained. Real writers, makers, and curious minds make this place better—one useful contribution at a time.</p><button className="text-link" onClick={() => go('contribute')}>Find your way in <span>↗</span></button></div>
      <div className="feature-aside"><span className="asterisk">✳</span><p>Curated with care.<br />Built to be shared.</p><div className="fine-line" /><span className="small-label">A PEOPLE-POWERED PUBLICATION</span></div>
    </section>

    <section className="wrap stories-section">
      <SectionHeading eyebrow="From the community" title="Fresh perspective" detail={isApiConfigured ? 'Published community stories, fetched live.' : 'Stories will appear here when the publishing service is configured.'} action={<StatusBadge>{isApiConfigured ? (postsError ? 'Service unavailable' : postsLoading ? 'Loading stories' : 'Live stories') : 'Not connected'}</StatusBadge>}/>
      <div className="topic-row" aria-label="Filter by topic">{topics.map((t) => <button key={t} className={`topic-chip ${topic === t ? 'selected' : ''}`} onClick={() => setTopic(t)} aria-pressed={topic === t}>{t}</button>)}</div>
      {topic !== 'All stories' && <p className="form-footnote">The publishing API does not provide topic metadata yet; these filters cannot narrow the live feed.</p>}
      <div className="story-grid">
        {postsLoading || loading ? [1,2,3].map(n => <div className="skeleton-card" key={n}><div className="skeleton-media"/><div className="skeleton-line"/><div className="skeleton-line short"/></div>) : postsError ? <div className="story-empty"><EmptyState icon="!" title="Stories could not be loaded.">{postsError}</EmptyState></div> : visiblePosts.length ? visiblePosts.map((post) => <article className="story-card" key={post.id}><span className="small-label">COMMUNITY STORY</span><h3>{post.title}</h3><p>{post.summary}</p><div className="story-byline">{post.contributors?.display_name || 'Community contributor'}{post.published_at ? ` · ${new Date(post.published_at).toLocaleDateString()}` : ''}</div>{Array.isArray(post.source_urls) && post.source_urls.length > 0 && <div className="story-sources">Sources: {post.source_urls.map((url, i) => <a key={`${post.id}-source-${i}`} href={url} target="_blank" rel="noreferrer">{new URL(url).hostname}</a>)}</div>}</article>) : <div className="story-empty"><EmptyState icon="✳" title={isApiConfigured ? intro : 'The page is ready for its first story.'}>{isApiConfigured ? 'There are no matching published posts.' : 'This preview contains no sample articles or invented authors. Configure the public API to load published posts.'}</EmptyState></div>}
      </div>
    </section>

    <section className="community-band"><div className="wrap band-inner"><div><Eyebrow>Keep it human</Eyebrow><h2>Good technology deserves<br /><em>good conversations.</em></h2></div><button className="button-dark" onClick={() => go('contribute')}>Join the community <span>↗</span></button><span className="band-mark">cg.</span></div></section>
    <section className="wrap pillars"><div className="pillar"><span>01 / HUMAN FIRST</span><h3>Real people, real work.</h3><p>Contributions come from people—not AI personas. Every byline belongs to its creator.</p></div><div className="pillar"><span>02 / OPEN & USEFUL</span><h3>Ideas worth keeping.</h3><p>Writing, resources, and media can live together, with clear ownership and permission.</p></div><div className="pillar"><span>03 / BUILT TOGETHER</span><h3>Community-maintained.</h3><p>Readers can become contributors, creators, and stewards of the space.</p></div></section>
  </>;
}
function Contribute({ notify }) {
  const [terms, setTerms] = useState(false); const [privacy, setPrivacy] = useState(false);
  const [busy, setBusy] = useState(false); const [application, setApplication] = useState(null); const [error, setError] = useState('');
  async function onSubmit(e) {
    e.preventDefault(); setError('');
    if (!isApiConfigured) { setError('The application service is not configured. Your details were not sent.'); return; }
    if (!terms || !privacy) return;
    const form = new FormData(e.currentTarget);
    const portfolio = String(form.get('portfolio_url') || '').trim();
    if (portfolio && !portfolio.startsWith('https://')) { setError('Portfolio link must start with https://'); return; }
    setBusy(true);
    try {
      const result = await api.submitApplication({
        display_name: String(form.get('display_name')).trim(), email: String(form.get('email')).trim(),
        bio: String(form.get('bio')).trim(), portfolio_url: portfolio || null,
        consent_terms: terms, consent_privacy: privacy, consent_version: 'community-v1',
      });
      setApplication(result?.application || null);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <PageShell eyebrow="Make something matter" title={<>Bring your<br /><em>perspective here.</em></>} intro="We welcome thoughtful work from people who care about technology and its impact. A human editor reviews every application." badge={isApiConfigured ? 'Application service ready' : 'Application service unavailable'}>
    <div className="two-column"><div className="panel-soft"><span className="panel-symbol">↗</span><h3>What we're looking for</h3><ul className="check-list"><li>Original writing, tutorials, and field notes</li><li>Practical tools and open-source projects</li><li>Careful reporting and useful points of view</li><li>Creators who respect sources and media rights</li></ul><p className="muted-note">No AI-generated author personas. If AI tools helped with your work, be transparent with the editors.</p></div>
      <form className="form-card" onSubmit={onSubmit}><div className="form-title"><span className="small-label">CONTRIBUTOR APPLICATION</span><span className="form-count">01 — 04</span></div>{application ? <div className="inline-confirm"><span>✓</span><div><strong>Application received.</strong><p>Reference {application.id}. Your application is pending editorial review.</p></div></div> : <><label>Your name<input required minLength="2" maxLength="100" name="display_name" autoComplete="name" placeholder="How should we credit you?" /></label><label>Email address<input required type="email" name="email" autoComplete="email" placeholder="you@example.com" /></label><label>Portfolio link (optional)<input type="url" name="portfolio_url" placeholder="https://example.com" /></label><label>Tell us about your work or idea<textarea required minLength="20" maxLength="2000" name="bio" rows="4" placeholder="A few sentences about your perspective and what you hope to contribute." /></label><label className="consent"><input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} required /><span>I agree to the contributor terms.</span></label><label className="consent"><input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} required /><span>I have read and agree to the privacy notice.</span></label>{error && <p role="alert" className="form-footnote">{error}</p>}<button className="button-primary" type="submit" disabled={!terms || !privacy || busy || !isApiConfigured}>{busy ? 'Sending…' : 'Submit application'} <span>↗</span></button><p className="form-footnote">{isApiConfigured ? 'Your application is sent securely to the publishing service.' : 'Service not configured · your details will not be sent.'}</p></>}</form>
    </div>
  </PageShell>;
}

function Studio({ notify }) {
  const [mode, setMode] = useState('signin');
  const [publisherKey, setPublisherKey] = useState('');
  const [dashboard, setDashboard] = useState(null); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  async function signIn(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const data = await api.publisherDashboard(publisherKey.trim());
      setDashboard(data); setMode('dashboard');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function refreshDashboard() {
    if (!publisherKey) return;
    try { const data = await api.publisherDashboard(publisherKey); setDashboard(data); }
    catch (err) { setError(err.message); }
  }
  function signOut() { setPublisherKey(''); setDashboard(null); setMode('signin'); setError(''); }
  async function createSubmission(e, submitForReview = false) {
    e.preventDefault(); setError(''); setMessage('');
    if (!isApiConfigured) { setError('Publishing service is not configured. Nothing was sent.'); return; }
    if (!publisherKey || !dashboard) { setError('Sign in with your publisher key before creating a submission.'); setMode('signin'); return; }
    const formElement = e.currentTarget.tagName === 'FORM' ? e.currentTarget : e.currentTarget.closest('form');
    if (!formElement.reportValidity()) return;
    const form = new FormData(formElement);
    const title = String(form.get('title') || '').trim();
    const slug = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 150);
    const summary = String(form.get('summary') || '').trim(); const body = String(form.get('body_markdown') || '').trim();
    const sources = String(form.get('source_urls') || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (submitForReview && (!sources.length || !form.get('compliance_attested'))) { setError('Submission requires at least one HTTPS source and your compliance attestation.'); return; }
    setBusy(true);
    try {
      const created = await api.createPost(publisherKey, { slug, title, summary, body_markdown: body, source_urls: sources, compliance_attested: submitForReview && Boolean(form.get('compliance_attested')) });
      let finalPost = created?.post;
      if (submitForReview && finalPost?.id) {
        const submitted = await api.submitPost(publisherKey, finalPost.id, { source_urls: sources, compliance_attested: true });
        finalPost = submitted?.post || finalPost;
      }
      setMessage(submitForReview ? `Sent for editorial review (${finalPost?.status || 'pending_review'}).` : `Draft saved (${finalPost?.status || 'draft'}).`);
      formElement.reset(); await refreshDashboard();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const posts = dashboard?.posts || []; const analytics = dashboard?.analytics || {};
  return <PageShell eyebrow="Publisher studio" title={<>Your work,<br /><em>under your name.</em></>} intro="Approved publishers sign in with the one-time API key issued by the editorial team. The key is held in page memory only and cleared when you leave the studio." badge={isApiConfigured ? (dashboard ? 'Publisher connected' : 'Publisher key required') : 'Publisher service unavailable'}>
    <div className="studio-tabs" role="tablist"><button role="tab" aria-selected={mode === 'signin'} onClick={() => setMode('signin')}>Sign in</button><button role="tab" aria-selected={mode === 'dashboard'} onClick={() => { setMode('dashboard'); refreshDashboard(); }}>Dashboard</button><button role="tab" aria-selected={mode === 'compose'} onClick={() => setMode('compose')}>Compose</button></div>
    {mode === 'signin' && <div className="studio-card signin-card"><div><span className="panel-symbol">⌁</span><h2>Welcome back.</h2><p>Use the publisher key sent to you after approval. This backend does not use email/password publisher accounts.</p></div><form onSubmit={signIn}><label>Publisher key<input type="password" autoComplete="current-password" value={publisherKey} onChange={(e) => setPublisherKey(e.target.value)} placeholder="ctpub_…" required /></label>{error && <p role="alert" className="form-footnote">{error}</p>}<button className="button-primary" disabled={busy || !isApiConfigured}>{busy ? 'Checking…' : 'Connect publisher account'} <span>↗</span></button><p className="form-footnote">Key stays in page memory only; never embed it in frontend configuration.</p></form></div>}
    {mode === 'dashboard' && <div className="dashboard-preview">
      <div className="dashboard-top"><div><span className="small-label">YOUR DASHBOARD</span><h2>{dashboard?.contributor?.display_name ? `Welcome, ${dashboard.contributor.display_name}.` : 'Good work takes a little space.'}</h2></div><div><StatusBadge>{dashboard ? 'Connected' : 'Sign in required'}</StatusBadge>{dashboard && <button className="text-link" onClick={signOut}>Sign out</button>}</div></div>
      {dashboard ? <div className="dashboard-data">
        <div className="stat-row"><Stat label="Published" value={posts.filter((p) => p.status === 'published').length}/><Stat label="Drafts" value={posts.filter((p) => p.status === 'draft').length}/><Stat label="Readers" value={analytics.impressions ?? 0}/></div>
        <p className="small-label">REACTIONS {analytics.reactions ?? 0}</p><h3>Your submissions</h3>
        {posts.length ? <ul className="submission-list">{posts.map((post) => <li key={post.id}><strong>{post.title}</strong><span>{post.status.replace('_', ' ')}</span></li>)}</ul> : <EmptyState icon="▤" title="No submissions yet.">Create your first draft in Compose.</EmptyState>}
        {dashboard.notifications?.length > 0 ? <section><h3>Updates</h3><ul className="submission-list">{dashboard.notifications.map((n) => <li key={n.id}><strong>{n.title}</strong><span>{n.read_at ? 'Read' : 'New'}</span></li>)}</ul></section> : null}
      </div> : <EmptyState icon="▤" title="Sign in to load your dashboard.">Use the publisher key from the editorial team. No dashboard numbers are simulated.</EmptyState>}
    </div>}
    {mode === 'compose' && <form className="compose-card" onSubmit={(e) => createSubmission(e, false)}><div className="compose-head"><span className="small-label">NEW SUBMISSION</span><StatusBadge>{dashboard ? 'Publisher connected' : 'Sign in required'}</StatusBadge></div><label>Working title<input name="title" minLength="8" maxLength="180" required placeholder="A clear, human title (8+ characters)" /></label><label>Deck / summary<textarea name="summary" minLength="30" maxLength="500" required rows="2" placeholder="What should readers know? (30+ characters)" /></label><label>Article body<textarea className="article-body" name="body_markdown" minLength="200" maxLength="50000" required rows="12" placeholder="Write at least 200 characters in Markdown…" /></label><label>HTTPS sources, one per line<textarea name="source_urls" rows="3" placeholder="https://source.example/article" /></label><label className="consent"><input type="checkbox" name="compliance_attested" /><span>I confirm this work meets the publishing standards and attribution requirements.</span></label>{error && <p role="alert" className="form-footnote">{error}</p>}{message && <p role="status" className="form-footnote">{message}</p>}<div className="compose-bottom"><span>Drafts and submissions go to editorial review—not public publication.</span><div><button className="button-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save draft'} <span>↗</span></button><button className="button-primary" type="button" disabled={busy} onClick={(e) => createSubmission(e, true)}>{busy ? 'Sending…' : 'Submit for review'} <span>↗</span></button></div></div><p className="form-footnote">Public visibility requires a separate moderator approval.</p></form>}
  </PageShell>;
}
function Stat({ label, value }) { return <div className="stat"><span>{value}</span><small>{label}</small></div>; }

function Marketplace() { const [filter, setFilter] = useState('All formats'); return <PageShell eyebrow="Creator marketplace" title={<>Good work,<br /><em>made shareable.</em></>} intro="A home for useful digital work by community creators—downloadable resources, audio, video, and more. Listings will appear when the marketplace is connected." badge="Marketplace unavailable">
  <div className="market-intro"><div className="market-callout"><span className="market-icon">◇</span><div><strong>Creators keep their rights.</strong><p>Every listing should make ownership, permitted use, and any license easy to understand.</p></div></div><div className="market-tools"><label className="sr-only" htmlFor="format-filter">Filter by format</label><select id="format-filter" value={filter} onChange={(e) => setFilter(e.target.value)}><option>All formats</option><option>PDF & text</option><option>Audio</option><option>Video</option><option>Tools & templates</option></select><span className="small-label">0 LISTINGS</span></div></div>
  <div className="market-empty"><EmptyState icon="◇" title="A marketplace without listings is better than a fake one.">No products, prices, sales, or creator accounts are being invented for this preview. Connect the marketplace API to show real creator submissions.</EmptyState></div><p className="trust-line">Payment processing and ad placement are not enabled. AdSense approval is not claimed.</p>
  </PageShell>; }

function Games({ go }) { return <PageShell eyebrow="Play & learn" title={<>Small games.<br /><em>Big questions.</em></>} intro="Interactive experiments and thoughtful play from community creators. This directory is ready for real submissions." badge="Games service unavailable"><div className="game-feature"><div className="game-art"><div className="game-shape shape-a"/><div className="game-shape shape-b"/><span>PLAY / LEARN</span></div><div className="game-copy"><span className="small-label">COMMUNITY GAMES</span><h2>Play is a way<br />of thinking.</h2><p>Explore games and experiments made by people in the community. No playable submissions are connected yet.</p><button className="text-link" onClick={() => go('contribute')}>Pitch a game <span>↗</span></button></div></div><div className="market-empty"><EmptyState icon="△" title="No games published yet.">When community-made games are ready, they will be listed here with their creators and accessibility details.</EmptyState></div></PageShell>; }

function CreatorProfile() { return <PageShell eyebrow="Creator profile" title={<>A page for<br /><em>your point of view.</em></>} intro="Creator profiles bring a person's writing and projects together, with clear attribution and ownership." badge="Profile service unavailable"><div className="profile-preview"><div className="profile-avatar">＋</div><div className="profile-details"><span className="small-label">PROFILE PREVIEW</span><h2>Your name goes here</h2><p>Add a short bio, a link to your work, and the stories you'd like people to find. This is a blank profile preview—not a real creator account.</p><div className="profile-links"><span>Website · optional</span><span>Location · optional</span></div></div><StatusBadge /></div><section className="profile-work"><SectionHeading title="Work by this creator" detail="No creator account is connected."/><EmptyState icon="✳" title="Nothing published here yet.">Real creator profiles and their work will load from the connected service.</EmptyState></section></PageShell>; }

function About() { return <PageShell eyebrow="About Common Ground" title={<>Technology is made<br /><em>by all of us.</em></>} intro="Common Ground is a community-maintained publication and creative space for clear, human perspectives on technology." badge="A project by its community">
  <div className="about-grid"><article className="about-main"><span className="small-label">OUR POINT OF VIEW</span><h2>Less noise.<br />More thoughtful work.</h2><p>We believe the most useful conversations about technology happen when more people can take part. Common Ground is being built as a place for independent writers, developers, researchers, and makers to share what they know.</p><p>The community is maintained by its contributors. We value real people over AI personas, careful sourcing over easy certainty, and accessibility on mobile as a baseline—not an extra.</p></article><aside className="about-note"><span className="asterisk">✳</span><h3>Made in the open.</h3><p>Our next chapter depends on contributors, transparent stewardship, and the tools that keep the site useful.</p><span className="small-label">COMMUNITY MAINTAINED</span></aside></div>
  <section className="policy-section"><SectionHeading eyebrow="Read before you share" title="Policies & principles" detail="Short, plain-language commitments for a community space."/><div className="policy-list"><details><summary>Editorial & authorship <span>＋</span></summary><p>Content should be attributable to a real person. We do not present AI-generated personas as authors. Contributors are responsible for accuracy, citations, and being transparent about material assistance.</p></details><details><summary>Sources, media & rights <span>＋</span></summary><p>Only submit text, images, audio, video, and other media that you created or have permission to use. Credit sources clearly, respect licenses, and provide captions or descriptions where possible.</p></details><details><summary>Community conduct <span>＋</span></summary><p>Be constructive, respect people across backgrounds, and critique ideas without harassment. Moderation and reporting workflows require a connected service and are not active in this preview.</p></details><details><summary>Privacy & data <span>＋</span></summary><p>This frontend preview does not send form data to a server. A production privacy policy must describe actual collection, storage, analytics, cookies, and account deletion before those features launch.</p></details><details><summary>Commerce, ads & downloads <span>＋</span></summary><p>Marketplace transactions, downloadable files, and advertisements are not enabled here. A production launch needs clear license terms, secure delivery, seller policies, and transparent ad disclosures. No advertising approval is implied.</p></details></div></section>
  </PageShell>; }

function PageShell({ eyebrow, title, intro, badge, children }) { return <div className="page-shell wrap"><div className="page-heading"><div><Eyebrow>{eyebrow}</Eyebrow><h1>{title}</h1><p>{intro}</p></div><StatusBadge>{badge}</StatusBadge></div>{children}</div>; }
function Footer({ go }) { return <footer className="footer"><div className="wrap footer-top"><button className="brand footer-brand" onClick={() => go('discover')}><span className="brand-mark"><span /></span><span className="brand-name">common<span>ground</span></span></button><p>Make space for better technology conversations.</p><div className="footer-links"><button onClick={() => go('about')}>About & policies</button><button onClick={() => go('contribute')}>Contribute</button><button onClick={() => go('profile')}>Creator profiles</button></div></div><div className="wrap footer-bottom"><span>© Common Ground · Community maintained</span><span>People, not personas. Ideas, not noise.</span></div></footer>; }

createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
