const key = new URLSearchParams(location.search).get('title');
const content = document.getElementById('content');

function slug(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function buildShowcases(root) {
    const nextInStrip = img => {
        let node = img.nextSibling;
        let gap = '';
        while (node && node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
            gap += node.textContent;
            node = node.nextSibling;
        }
        return node && node.nodeName === 'IMG' && !/\n\s*\n/.test(gap) ? node : null;
    };

    const grouped = new Set();
    root.querySelectorAll('img').forEach(first => {
        if (grouped.has(first) || !nextInStrip(first)) return;

        const images = [first];
        for (let img = nextInStrip(first); img; img = nextInStrip(img)) images.push(img);

        const strip = document.createElement('div');
        strip.className = 'showcase';
        strip.tabIndex = 0;
        strip.setAttribute('role', 'region');
        strip.setAttribute('aria-label', 'Image showcase');
        first.before(strip);
        images.forEach(img => {
            grouped.add(img);
            strip.append(img);
        });
    });
}

async function load() {
    const list = await (await fetch('articles/articles.json', { cache: 'no-cache' })).json();
    const entry = list[key];
    if (!entry) {
        content.textContent = 'Article not found.';
        return;
    }
    document.title = entry.title + ' - Portal: BetaHub';
    document.getElementById('article-title').textContent = entry.title;

    let md = await (await fetch(entry.file, { cache: 'no-cache' })).text();

    md = md.replace(/^\[audio=\{(.+?)\}\][ \t]*$/gm, (match, path) =>
        `\n<div class="audio-player" data-src="${path.replace(/"/g, '&quot;')}"></div>\n`);

    const refs = [];
    const uses = [];
    md = md.replace(/\[citation=\{(.+?)\}\]/g, (match, source) => {
        let n = refs.indexOf(source) + 1;
        if (!n) { refs.push(source); n = refs.length; }
        uses[n] = (uses[n] || 0) + 1;
        return `<sup class="cite"><a id="cite-${n}-${uses[n]}" href="#ref-${n}">[${n}]</a></sup>`;
    });

    let html = marked.parse(md);

    if (refs.length) {
        html += '<h2>References</h2><ol class="references">' + refs.map((source, i) => {
            const n = i + 1;
            const back = Array.from({ length: uses[n] }, (_, k) =>
                `<a href="#cite-${n}-${k + 1}">^</a>`).join(' ');
            const text = source.replace(/(https?:\/\/[^\s)]+)/g, '<a href="$1">$1</a>');
            return `<li id="ref-${n}">${back} ${text}</li>`;
        }).join('') + '</ol>';
    }
    content.innerHTML = html;
    buildShowcases(content);
    hydrateAudioPlayers(content);

    const toc = document.getElementById('toc');
    let items = '';
    content.querySelectorAll('h2, h3').forEach(h => {
        h.id = slug(h.textContent);
        items += `<li class="${h.tagName.toLowerCase()}"><a href="#${h.id}">${h.textContent}</a></li>`;
    });
    toc.innerHTML = '<h2>Contents</h2><ul>' + items + '</ul>';

    if (location.hash) {
        const target = document.getElementById(location.hash.slice(1));
        if (target) target.scrollIntoView();
    }
}

load().catch(() => { content.textContent = 'Could not load the article.'; });
