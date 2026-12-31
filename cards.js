function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(url, text) {
  const a = el('a', text);
  a.href = url;
  return a;
}

async function fingerprint({claim, receipts}) {
  // Canonical UTF-8 JSON tuple. Receipt order is part of the record.
  const bytes = new TextEncoder().encode(JSON.stringify([claim, receipts]));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
}

function addCheck(card, memory, actions) {
  const thaw = el('button', 'Thaw');
  const panel = el('div', '', 'mc-check');
  panel.hidden = true;
  panel.id = 'check-' + memory.id;
  thaw.setAttribute('aria-controls', panel.id);
  thaw.setAttribute('aria-expanded', 'false');
  const toggle = el('input');
  toggle.type = 'checkbox';
  const label = el('label', 'Simulate tampering');
  label.prepend(toggle);
  const status = el('div');
  status.setAttribute('role', 'status');
  panel.append(label, status);
  actions.prepend(thaw);
  card.append(panel);

  let run = 0;
  async function compare() {
    const request = ++run;
    const copy = {...memory};
    if (toggle.checked) copy.claim += ' [edited]';
    status.textContent = 'Checking…';
    try {
      const [original, current] = await Promise.all([fingerprint(memory), fingerprint(copy)]);
      if (run !== request) return;
      const match = original === current;
      status.replaceChildren(
        el('strong', match ? 'Verified: receipt matches' : 'FROZEN: receipt mismatch',
          match ? 'mc-match' : 'mc-mismatch'),
        el('code', 'Original  ' + original.slice(0,16)),
        el('code', 'Copy      ' + current.slice(0,16)),
        el('span', match ? 'The claim and receipt URLs match the archive.' :
          '“[edited]” was added to the copy only. Uncheck to restore it.')
      );
    } catch {
      if (run !== request) return;
      label.hidden = true;
      status.textContent = 'SHA-256 unavailable. Open the receipts above to check the sources.';
    }
  }
  toggle.onchange = compare;
  thaw.onclick = () => {
    panel.hidden = !panel.hidden;
    thaw.textContent = panel.hidden ? 'Thaw' : 'Close check';
    thaw.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) compare();
  };
}

function makeCard(m) {
  const card = el('article', '', 'mc-file');
  card.id = m.id;
  card.tabIndex = -1;
  const date = el('div', '', 'mc-date');
  const time = el('time', m.date + (m.endDate ? ' – ' + m.endDate : ''));
  time.dateTime = m.date;
  date.append(time, m.dateType);
  const title = el('h4');
  title.append(link('#' + m.id, m.title));
  const front = el('div', m.claim, 'mc-face');
  const back = el('div', '', 'mc-face mc-back');
  back.hidden = true;
  const {repo, language, builtFor, demo} = m.underTheLid || {};
  back.append(el('strong', 'Under the lid'));
  if (repo) back.append(link(repo, new URL(repo).pathname.slice(1)));
  if (language) back.append(el('div', 'Language: ' + language));
  if (builtFor) back.append(el('div', 'Built for: ' + builtFor));
  if (demo) back.append(link(demo, 'Open demo'));
  if (m.honestNote) back.append(el('div', m.honestNote));
  if (back.childElementCount === 1) back.append(el('div', 'Only the original sources are on file.'));
  const sources = el('div', '', 'mc-sources');
  m.receipts.forEach((url, i) => {
    const host = new URL(url).hostname;
    const source = link(url, (i+1) + '. ' + host + ' ↗');
    source.setAttribute('aria-label', m.title + ', receipt ' + (i+1) + ' on ' + host);
    sources.append(source);
  });
  const actions = el('div', '', 'mc-actions');
  const flip = el('button', 'Open the case');
  flip.setAttribute('aria-expanded', 'false');
  back.id = 'case-' + m.id;
  flip.setAttribute('aria-controls', back.id);
  flip.onclick = () => {
    front.hidden = !front.hidden;
    back.hidden = !front.hidden;
    flip.setAttribute('aria-expanded', String(front.hidden));
    flip.textContent = front.hidden ? 'Close the case' : 'Open the case';
  };
  actions.append(flip);
  card.append(date, title, front, back, sources, actions);
  addCheck(card, m, actions);
  return card;
}

export function mountCards(root, {memories}) {
  const filters = el('div', '', 'mc-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Filter memories by month');
  const count = el('span');
  count.setAttribute('role', 'status');
  root.append(el('p', 'Thaw to compare a local copy with the original claim and receipt URLs using SHA-256. This checks for changes, not truth. It’s not a blockchain, a digital signature or proof that anyone signed.', 'mc-help'), filters);
  const groups = new Map();
  const buttons = new Map();
  function select(month) {
    let total = 0;
    groups.forEach((group, name) => {
      group.hidden = month !== 'All' && month !== name;
      if (!group.hidden) total += group.lastChild.childElementCount;
    });
    buttons.forEach((button, name) => button.setAttribute('aria-pressed', String(month === name)));
    count.textContent = total + ' memories';
  }
  for (const m of memories) {
    if (!groups.has(m.month)) {
      const group = el('div', '', 'mc-group');
      group.append(el('h3', m.month + ' 2026'), el('div', '', 'mc-grid'));
      groups.set(m.month, group);
      root.append(group);
    }
    groups.get(m.month).lastChild.append(makeCard(m));
  }
  for (const month of ['All', ...groups.keys()]) {
    const button = el('button', month);
    buttons.set(month, button);
    filters.append(button);
    button.onclick = () => select(month);
  }
  filters.append(count);
  select('All');
  function locate() {
    const m = memories.find(item => '#' + item.id === location.hash);
    if (!m) return;
    if (groups.get(m.month).hidden) select(m.month);
    const card = document.getElementById(m.id);
    card.focus({preventScroll:true});
    card.scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange', locate);
  document.addEventListener('click', event => {
    const anchor = event.target.closest('a');
    if (anchor && anchor.href === location.href) locate();
  });
  locate();
}
