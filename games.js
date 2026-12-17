const params = new URLSearchParams(location.search);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
}

function formatDate(date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    return m ? `${+m[3]} ${MONTHS[m[2] - 1]}, ${m[1]}` : date || '';
}

function smooth(img) {
    img.onload = null;
    const scale = Math.max(img.clientWidth / img.naturalWidth, img.clientHeight / img.naturalHeight) * devicePixelRatio;
    if (!scale || scale >= 1) return;
    const targetW = Math.round(img.naturalWidth * scale);
    const targetH = Math.round(img.naturalHeight * scale);

    const draw = (source, width, height) => {
        const canvas = el('canvas', { width, height });
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(source, 0, 0, width, height);
        return canvas;
    };
    let source = img;
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    while (width / 2 > targetW) {
        width = Math.round(width / 2);
        height = Math.round(height / 2);
        source = draw(source, width, height);
    }
    try {
        img.src = draw(source, targetW, targetH).toDataURL();
    } catch (error) {
        console.warn(error);
    }
}

function picture(src, alt, className) {
    const missing = () => el('div', { className: `${className} no-image`, textContent: 'No image' });
    if (!src) return missing();
    const img = el('img', { src, alt, className });
    img.onerror = () => img.replaceWith(missing());
    if (className !== 'shot') img.onload = () => smooth(img);
    return img;
}

const gameUrl = id => 'appgame.html?id=' + encodeURIComponent(id);
const listUrl = id => 'gamelisting.html?list=' + encodeURIComponent(id);

function showList({ lists, games }) {
    const container = document.getElementById('game-list');
    const list = lists[params.get('list')];
    const search = document.getElementById('search');
    if (!list) {
        search.hidden = true;
        container.textContent = 'List not found.';
        return;
    }
    document.title = list.title + ' - Portal: BetaHub';
    document.getElementById('list-title').textContent = list.title;

    const rows = list.items.filter(id => games[id]).map(id => {
        const game = games[id];
        const row = el('a', { className: 'game-row', href: gameUrl(id) },
            picture(game.capsule, '', 'capsule'),
            el('span', { className: 'info' },
                el('span', { className: 'name', textContent: game.title }),
                el('span', { className: 'creator', textContent: game.creator })),
            el('span', { className: 'side' },
                el('span', { className: 'short', textContent: game.shortDescription || '' }),
                el('span', { className: 'date', textContent: formatDate(game.releaseDate) })));
        return { row, text: `${game.title} ${game.creator}`.toLowerCase() };
    });

    const empty = el('p', { textContent: 'No mods match your search.' });
    const filter = () => {
        const query = search.value.trim().toLowerCase();
        rows.forEach(r => r.row.hidden = !r.text.includes(query));
        empty.hidden = rows.some(r => !r.row.hidden);
    };
    container.replaceChildren(...rows.map(r => r.row), empty);
    search.oninput = filter;
    filter();
}

function gallery(game) {
    const shots = game.screenshots || [];
    const stage = el('div', { className: 'stage' });
    if (!shots.length) {
        stage.append(picture('', '', 'shot'));
        return el('div', { className: 'gallery' }, stage);
    }
    let current = 0;
    const thumbs = shots.map((src, i) => el('button', {
        type: 'button', ariaLabel: `Screenshot ${i + 1}`, onclick: () => select(i)
    }, picture(src, '', 'thumb')));
    const strip = el('div', { className: 'thumbs' }, ...thumbs);

    function select(i) {
        current = (i + shots.length) % shots.length;
        stage.replaceChildren(picture(shots[current], `${game.title} screenshot ${current + 1}`, 'shot'));
        thumbs.forEach((t, n) => t.classList.toggle('active', n === current));
        const t = thumbs[current];
        strip.scrollLeft = t.offsetLeft - (strip.clientWidth - t.clientWidth) / 2;
    }
    const arrow = (label, text, step) =>
        el('button', { type: 'button', className: 'arrow', ariaLabel: label, textContent: text, onclick: () => select(current + step) });

    select(0);
    return el('div', { className: 'gallery' }, stage, strip,
        el('div', { className: 'arrows' }, arrow('Previous screenshot', '‹', -1), arrow('Next screenshot', '›', 1)));
}

function showGame({ lists, games }) {
    const page = document.getElementById('game');
    const id = params.get('id');
    const game = games[id];
    if (!game) {
        page.textContent = 'Mod not found.';
        return;
    }
    document.title = game.title + ' - Portal: BetaHub';

    const listId = Object.keys(lists).find(key => lists[key].items.includes(id));
    const crumbs = el('nav', { className: 'crumbs' }, el('a', { href: 'index.html', textContent: 'Home' }));
    if (listId) crumbs.append(' > ', el('a', { href: listUrl(listId), textContent: lists[listId].title }));
    crumbs.append(' > ' + game.title);

    const facts = el('dl', {},
        el('dt', { textContent: 'Release date:' }), el('dd', { textContent: formatDate(game.releaseDate) || 'Unknown' }),
        el('dt', { textContent: 'Developer:' }), el('dd', { textContent: game.creator || 'Unknown' }));

    const links = (game.links || []).map(link =>
        el('a', { className: 'link', href: link.url, textContent: link.label, target: '_blank', rel: 'noopener' }));

    page.replaceChildren(
        el('div', { className: 'game-top' },
            crumbs,
            el('h1', { textContent: game.title }),
            el('div', { className: 'game-body' },
                gallery(game),
                el('aside', {},
                    picture(game.capsule, '', 'header-image'),
                    el('p', { textContent: game.description }),
                    facts))),
        links.length ? el('section', { className: 'game-links' }, el('h2', { textContent: 'Links:' }), ...links) : '');
}

fetch('games.json')
    .then(response => response.json())
    .then(data => document.getElementById('game') ? showGame(data) : showList(data))
    .catch(error => {
        console.error(error);
        (document.getElementById('game') || document.getElementById('game-list')).textContent =
            'Could not load games.json.';
    });
