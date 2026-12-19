const AP_ICONS = {
    file: '<svg viewBox="0 0 32 40" aria-hidden="true"><defs><linearGradient id="apf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb4d6"/><stop offset="1" stop-color="#4f7498"/></linearGradient></defs><path d="M3 1h18l8 8v29a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z" fill="url(#apf)" stroke="#2c4660"/><path d="M21 1v8h8z" fill="#d3e4f3" stroke="#2c4660"/><path d="M9 21v6h4l5 4V17l-5 4z" fill="#fff"/><path d="M21 20a5 5 0 0 1 0 8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="#e8e8e8"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="#e8e8e8"/></svg>',
    volume: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z" fill="#d0d0d0"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#d0d0d0" stroke-width="2" stroke-linecap="round"/></svg>',
    muted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z" fill="#d0d0d0"/><path d="M16 9l6 6M22 9l-6 6" fill="none" stroke="#d0d0d0" stroke-width="2" stroke-linecap="round"/></svg>'
};

let apCurrent = null;

function apFormatTime(seconds) {
    if (!isFinite(seconds)) return '-:--';
    const total = Math.floor(seconds);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function apFormatSize(bytes) {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function buildAudioPlayer(host) {
    const src = host.dataset.src;
    const name = decodeURIComponent(src.split('/').pop());

    host.innerHTML = `
        <div class="ap-file">
            <span class="ap-icon">${AP_ICONS.file}</span>
            <span class="ap-meta">
                <a class="ap-name" download></a>
                <span class="ap-size" hidden></span>
            </span>
        </div>
        <div class="ap-controls">
            <button type="button" class="ap-play" aria-label="Play">${AP_ICONS.play}</button>
            <span class="ap-time">-:-- / -:--</span>
            <div class="ap-track" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                <div class="ap-fill"></div>
                <div class="ap-knob"></div>
            </div>
            <button type="button" class="ap-mute" aria-label="Mute">${AP_ICONS.volume}</button>
        </div>`;

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = encodeURI(src);

    const link = host.querySelector('.ap-name');
    link.textContent = name;
    link.href = audio.src;
    link.download = name;

    const play = host.querySelector('.ap-play');
    const mute = host.querySelector('.ap-mute');
    const time = host.querySelector('.ap-time');
    const track = host.querySelector('.ap-track');
    const fill = host.querySelector('.ap-fill');
    const knob = host.querySelector('.ap-knob');
    const size = host.querySelector('.ap-size');

    fetch(audio.src, { method: 'HEAD', cache: 'no-cache' })
        .then(response => {
            const bytes = Number(response.headers.get('content-length'));
            if (response.ok && bytes) {
                size.textContent = apFormatSize(bytes);
                size.hidden = false;
            }
        })
        .catch(() => {});

    const render = () => {
        const ratio = audio.duration ? audio.currentTime / audio.duration : 0;
        const percent = `${(ratio * 100).toFixed(2)}%`;
        fill.style.width = percent;
        knob.style.left = percent;
        track.setAttribute('aria-valuenow', Math.round(ratio * 100));
        time.textContent = audio.duration
            ? `${apFormatTime(audio.currentTime)} / ${apFormatTime(audio.duration)}`
            : '-:-- / -:--';
    };

    const seekTo = event => {
        if (!audio.duration) return;
        const box = track.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
        audio.currentTime = ratio * audio.duration;
        render();
    };

    play.onclick = () => {
        if (audio.paused) audio.play().catch(() => {});
        else audio.pause();
    };
    mute.onclick = () => {
        audio.muted = !audio.muted;
        mute.innerHTML = audio.muted ? AP_ICONS.muted : AP_ICONS.volume;
        mute.setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute');
    };

    track.onpointerdown = event => {
        track.setPointerCapture(event.pointerId);
        track.dragging = true;
        seekTo(event);
    };
    track.onpointermove = event => { if (track.dragging) seekTo(event); };
    track.onpointerup = track.onpointercancel = () => { track.dragging = false; };
    track.onkeydown = event => {
        const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[event.key];
        if (step === undefined || !audio.duration) return;
        event.preventDefault();
        audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + step));
        render();
    };

    audio.onloadedmetadata = audio.ondurationchange = audio.ontimeupdate = render;
    audio.onplay = () => {
        if (apCurrent && apCurrent !== audio) apCurrent.pause();
        apCurrent = audio;
        play.innerHTML = AP_ICONS.pause;
        play.setAttribute('aria-label', 'Pause');
    };
    audio.onpause = () => {
        play.innerHTML = AP_ICONS.play;
        play.setAttribute('aria-label', 'Play');
    };
    audio.onended = () => {
        audio.currentTime = 0;
        render();
    };
    audio.onerror = () => {
        time.textContent = 'Could not load audio';
        play.disabled = true;
    };
}

function hydrateAudioPlayers(root) {
    root.querySelectorAll('.audio-player[data-src]').forEach(buildAudioPlayer);
}
