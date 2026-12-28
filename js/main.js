const $ = id => document.getElementById(id);
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k !== null && k !== undefined && k !== false));
  return n;
}
const num = v => (typeof v === 'number' ? v.toLocaleString('en-IN') : 'Not set');
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const stats = list => el('div', { className: 'stats' }, ...list.map(([l, v]) => el('div', {}, el('b', { textContent: num(v) }), el('span', { textContent: l }))));
const link = (text, href) => href && el('a', { textContent: text, href, target: '_blank', rel: 'noopener' });
const head = (title, ...extra) => el('div', { className: 'head' }, el('h2', { textContent: title }), ...extra);

function tip(node, text) {
  const show = e => {
    const t = $('tip');
    t.textContent = text; t.hidden = false;
    t.style.left = Math.max(4, Math.min(e.clientX + 10, innerWidth - t.offsetWidth - 8)) + 'px';
    t.style.top = e.clientY - 34 + 'px';
  };
  node.addEventListener('pointermove', show);
  node.addEventListener('pointerdown', show);
  node.addEventListener('pointerleave', () => ($('tip').hidden = true));
}
addEventListener('scroll', () => ($('tip').hidden = true), { passive: true });

function avatar(src, name) {
  const fallback = el('div', { className: 'av', textContent: (name || '?')[0] });
  if (!src) return fallback;
  const img = el('img', { className: 'av', src, alt: name });
  img.onerror = () => img.replaceWith(fallback);
  return img;
}

// data: { "YYYY-MM-DD": count }
function heatmap(data, noun) {
  const DAY = 864e5, now = new Date();
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let start = end - 364 * DAY;
  start -= new Date(start).getUTCDay() * DAY;
  const max = Math.max(1, ...Object.values(data));
  const grid = el('div', { className: 'cal' });
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', `${noun} per day over the last year`);
  const place = (n, col, row) => { n.style.gridArea = `${row}/${col}`; grid.append(n); };
  ['Mon', 'Wed', 'Fri'].forEach((d, i) => place(el('span', { textContent: d }), 1, 3 + i * 2));
  let month = -1, lastLabel = -3;
  for (let t = start, i = 0; t <= end; t += DAY, i++) {
    const date = new Date(t), col = Math.floor(i / 7) + 2;
    if (i % 7 === 0 && date.getUTCMonth() !== month) {
      month = date.getUTCMonth();
      if (col - lastLabel > 2) { place(el('span', { textContent: date.toLocaleString('en', { month: 'short', timeZone: 'UTC' }) }), col, 1); lastLabel = col; }
    }
    const count = data[date.toISOString().slice(0, 10)] || 0;
    const cell = el('i', { className: count ? 'l' + Math.ceil(count / max * 4) : '' });
    tip(cell, `${count} ${noun} on ${day(t)}`);
    place(cell, col, (i % 7) + 2);
  }
  const box = el('div', { className: 'scroll', tabIndex: 0 }, grid);
  requestAnimationFrame(() => (box.scrollLeft = box.scrollWidth));
  return box;
}

const rankColor = r => [[1200, '#a8a8a8'], [1400, '#4cc45a'], [1600, '#32c4bd'], [1900, '#7c95ff'], [2100, '#d477e0'], [2400, '#ffab40']].find(x => r < x[0])?.[1] || '#ff5c5c';

function ratingChart(history) {
  if (!history.length) return el('p', { className: 'mut', textContent: 'No rated contests yet.' });
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const ys = history.map(h => h.rating), lo = Math.min(...ys) - 100, hi = Math.max(...ys) + 100;
  const t0 = history[0].time, span = history.at(-1).time - t0 || 1;
  const x = h => 44 + (h.time - t0) / span * 740, y = v => 200 - (v - lo) / (hi - lo) * 185;
  const svg = s('svg', { viewBox: '0 0 800 225', class: 'chart', role: 'img', 'aria-label': 'Codeforces rating history' });
  for (let i = 0; i <= 3; i++) {
    const v = Math.round(lo + (hi - lo) * i / 3), label = s('text', { x: 0, y: y(v) + 4 });
    label.textContent = v;
    svg.append(s('line', { x1: 44, x2: 790, y1: y(v), y2: y(v), stroke: '#2c3548' }), label);
  }
  svg.append(s('polyline', { points: history.map(h => `${x(h)},${y(h.rating)}`).join(' '), fill: 'none', stroke: '#e7eaf2', 'stroke-width': 2 }));
  history.forEach(h => {
    const c = s('circle', { cx: x(h), cy: y(h.rating), r: 4.5, stroke: rankColor(h.rating) });
    tip(c, `${h.contest}: ${h.rating} (${h.change >= 0 ? '+' : ''}${h.change}), ${day(h.time * 1000)}`);
    svg.append(c);
  });
  return svg;
}

function render(p, st) {
  const u = p.usernames, ig = p.instagram, li = p.linkedin;
  const gh = st.github?.data, cf = st.codeforces?.data, lc = st.leetcode?.data, igLive = st.instagram?.data;
  const url = {
    instagram: u.instagram && `https://www.instagram.com/${u.instagram}/`,
    github: u.github && `https://github.com/${u.github}`,
    codeforces: u.codeforces && `https://codeforces.com/profile/${u.codeforces}`,
    leetcode: u.leetcode && `https://leetcode.com/u/${u.leetcode}/`,
    ...p.links
  };
  const pic = p.avatar || gh?.avatar;
  const updated = key => {
    const s = st[key];
    if (!s?.updated_at) return null;
    return el('span', { className: 'mut', textContent: `${s.ok ? 'Updated' : 'Update failed, showing data from'} ${day(s.updated_at)}` });
  };
  const missing = key => el('p', { className: 'mut', textContent: u[key] ? 'No data yet. Run the “Update stats” workflow.' : `Add your ${key} username in data/profile.json.` });

  $('hero').append(avatar(pic, p.name), el('div', {},
    el('h1', { textContent: p.name }),
    el('div', { className: 'mono mut', textContent: p.handle }),
    el('p', { textContent: p.headline }),
    el('p', { className: 'mut', textContent: [p.location, p.status].filter(Boolean).join('. ') }),
    p.bio && el('p', { textContent: p.bio }),
    el('div', { className: 'row' }, ...Object.entries(url).map(([k, v]) => link(k, v)))));

  $('instagram').append(el('div', { className: 'ig' },
    el('div', { className: 'ring' }, avatar(pic, p.name)),
    el('div', {},
      head(u.instagram || 'Instagram', link('View on Instagram', url.instagram)),
      stats([['posts', igLive?.posts ?? ig.posts], ['followers', igLive?.followers ?? ig.followers], ['following', igLive?.following ?? ig.following]]),
      el('b', { textContent: igLive?.name || ig.name || p.name }),
      el('p', { textContent: igLive?.bio || ig.bio }),
      igLive ? updated('instagram') : ig.as_of && el('span', { className: 'mut', textContent: `Entered by hand, as of ${ig.as_of}` }))));

  $('github').append(head('GitHub', updated('github')));
  if (gh) $('github').append(
    el('div', { className: 'row' }, avatar(gh.avatar, u.github), link(u.github, url.github), link('Repositories', url.github + '?tab=repositories')),
    stats([['public repos', gh.repos], ['followers', gh.followers], ['following', gh.following], ['contributions, past year', gh.total]]),
    heatmap(gh.calendar, 'contributions'));
  else $('github').append(missing('github'));

  $('codeforces').append(head('Codeforces', updated('codeforces')));
  if (cf) {
    const name = el('a', { textContent: cf.handle, href: url.codeforces, target: '_blank', rel: 'noopener' });
    name.style.color = rankColor(cf.rating || 0);
    $('codeforces').append(
      el('p', {}, name, ` ${cf.rank || 'unrated'} (best: ${cf.maxRank || 'unrated'})`),
      stats([['rating', cf.rating], ['max rating', cf.maxRating], ['problems solved', cf.solved], ['contests', cf.history.length]]),
      el('h3', { textContent: 'Rating history' }), ratingChart(cf.history),
      el('h3', { textContent: 'Submissions, past year' }), heatmap(cf.calendar, 'submissions'));
  } else $('codeforces').append(missing('codeforces'));

  $('leetcode').append(head('LeetCode', link(u.leetcode, url.leetcode), updated('leetcode')));
  if (lc) {
    const [e, m, h] = ['Easy', 'Medium', 'Hard'].map(d => lc.solved[d] || 0);
    const total = lc.available.All || 1, a = e / total * 100, b = a + m / total * 100, c = b + h / total * 100;
    const donut = el('div', { className: 'donut' }, el('b', { textContent: num(lc.solved.All) }));
    donut.style.background = `conic-gradient(#2cbb5d 0 ${a}%,#ffb800 0 ${b}%,#ef4743 0 ${c}%,#2c3548 0)`;
    const rows = [['Easy', '#2cbb5d'], ['Medium', '#ffb800'], ['Hard', '#ef4743']].map(([d, color]) => {
      const li_ = el('li', { textContent: `${d}: ${num(lc.solved[d])} of ${num(lc.available[d])}` });
      li_.style.color = color; return li_;
    });
    $('leetcode').append(el('div', { className: 'lc' }, donut, el('ul', {}, ...rows)),
      stats([['submissions', lc.submissions], ['contest rating', lc.contestRating], ['ranking', lc.ranking]]),
      heatmap(lc.calendar, 'submissions'));
  } else $('leetcode').append(missing('leetcode'));

  const entries = (title, items, main, sub) => items.length ? [el('h3', { textContent: title }),
    el('ul', {}, ...items.map(i => el('li', {}, el('b', { textContent: i[main] }), el('div', { className: 'mut', textContent: i[sub] || '' }))))] : [];
  $('linkedin').append(
    head('LinkedIn', link('View profile', url.linkedin)),
    el('div', { className: 'row' }, avatar(pic, p.name), el('div', {}, el('b', { textContent: p.name }), el('div', { textContent: li.headline }),
      typeof li.connections === 'number' && el('div', { className: 'mut', textContent: `${num(li.connections)} connections` }))),
    ...(li.about ? [el('h3', { textContent: 'About' }), el('p', { textContent: li.about })] : []),
    ...entries('Education', li.education, 'school', 'detail'),
    ...entries('Organizations and clubs', li.organizations, 'name', 'role'));

  const brands = { instagram: '#e4618f', github: '#e7eaf2', codeforces: '#5aa9e6', leetcode: '#ffa116', linkedin: '#4a9be8', x: '#e7eaf2', pinterest: '#ef4a5c' };
  $('links').append(head('Find me elsewhere'), el('div', { className: 'links' }, ...Object.entries(brands).map(([k, color]) => {
    const icon = el('span', { className: 'ico' });
    icon.style.setProperty('--u', `url(https://cdn.jsdelivr.net/npm/simple-icons@11.0.0/icons/${k}.svg)`);
    const card = url[k] ? el('a', { href: url[k], target: '_blank', rel: 'noopener' }) : el('div', { title: 'Not added yet', className: 'mut' });
    card.style.setProperty('--c', color);
    card.append(icon, k === 'x' ? 'X' : k[0].toUpperCase() + k.slice(1));
    return card;
  })));

  $('foot').textContent = st.generated_at ? `${p.handle}. Stats last checked ${new Date(st.generated_at).toLocaleString()}.` : `${p.handle}. Stats have not been fetched yet.`;
}

const load = path => fetch(path, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(path); return r.json(); });
$('foot').textContent = 'Loading…';
Promise.all([load('data/profile.json'), load('data/stats.json').catch(() => ({}))])
  .then(([p, s]) => { render(p, s); if (location.hash) document.querySelector(location.hash)?.scrollIntoView(); })
  .catch(e => { console.error(e); $('foot').textContent = 'Could not load the profile. Check data/profile.json for typos and serve the site over HTTP.'; });
