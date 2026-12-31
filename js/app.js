(() => {
    const Samples = window.VectorForge.Samples;
    const Tracer = window.VectorForge.Tracer;

    const state = {
        sourceImage: null,
        sourceName: 'sample-crest',
        sourceBytes: 0,
        mode: 'bw',
        view: 'split',
        zoom: 1,
        splitPct: 50,
        width: 512,
        height: 512,
        layers: [],
        svgString: '',
        pathCount: 0,
        engineUsed: '-',
        traceToken: 0,
        debounceTimer: null
    };

    const els = {
        engineBadge: document.getElementById('engine-badge'),
        statusBadge: document.getElementById('status-badge'),
        imageMeta: document.getElementById('image-meta'),
        dropZone: document.getElementById('drop-zone'),
        fileInput: document.getElementById('file-input'),
        btnPickFile: document.getElementById('btn-pick-file'),
        sampleBtns: document.querySelectorAll('.sample-btn'),

        optMaxDim: document.getElementById('opt-max-dim'),
        lblMaxDim: document.getElementById('lbl-max-dim'),
        modeBtns: document.querySelectorAll('.mode-btn'),
        bwControls: document.getElementById('bw-controls'),
        colorControls: document.getElementById('color-controls'),

        optThreshold: document.getElementById('opt-threshold'),
        lblThreshold: document.getElementById('lbl-threshold'),
        optInvert: document.getElementById('opt-invert'),
        optBwFg: document.getElementById('opt-bw-fg'),
        lblBwFg: document.getElementById('lbl-bw-fg'),

        optColorCount: document.getElementById('opt-color-count'),
        lblColorCount: document.getElementById('lbl-color-count'),
        optStackMode: document.getElementById('opt-stack-mode'),
        optRemoveBg: document.getElementById('opt-remove-bg'),
        optSmoothNoise: document.getElementById('opt-smooth-noise'),

        optTurd: document.getElementById('opt-turd'),
        lblTurd: document.getElementById('lbl-turd'),
        optAlpha: document.getElementById('opt-alpha'),
        lblAlpha: document.getElementById('lbl-alpha'),
        optTolerance: document.getElementById('opt-tolerance'),
        lblTolerance: document.getElementById('lbl-tolerance'),
        optEngine: document.getElementById('opt-engine'),
        optBgMode: document.getElementById('opt-bg-mode'),
        bgColorWrap: document.getElementById('bg-color-wrap'),
        optBgColor: document.getElementById('opt-bg-color'),

        paletteList: document.getElementById('palette-list'),
        btnCopyPalette: document.getElementById('btn-copy-palette'),

        viewTabs: document.querySelectorAll('.view-tab'),
        stageBgBtns: document.querySelectorAll('.stage-bg-btn'),
        btnZoomOut: document.getElementById('btn-zoom-out'),
        lblZoom: document.getElementById('lbl-zoom'),
        btnZoomIn: document.getElementById('btn-zoom-in'),
        btnZoomFit: document.getElementById('btn-zoom-fit'),

        stageViewport: document.getElementById('stage-viewport'),
        stageInner: document.getElementById('stage-inner'),
        originalCanvas: document.getElementById('original-canvas'),
        vectorLayer: document.getElementById('vector-layer'),
        splitDivider: document.getElementById('split-divider'),

        statPaths: document.getElementById('stat-paths'),
        statSize: document.getElementById('stat-size'),
        statDims: document.getElementById('stat-dims'),
        statEngine: document.getElementById('stat-engine'),

        btnDlSvg: document.getElementById('btn-dl-svg'),
        btnCopySvg: document.getElementById('btn-copy-svg'),
        optPngScale: document.getElementById('opt-png-scale'),
        btnDlPng: document.getElementById('btn-dl-png'),
        btnToggleCode: document.getElementById('btn-toggle-code'),
        rawCodePanel: document.getElementById('raw-code-panel'),
        rawCodeOutput: document.getElementById('raw-code-output'),
        btnCopyRaw: document.getElementById('btn-copy-raw'),

        toast: document.getElementById('toast')
    };

    function showToast(msg) {
        els.toast.textContent = msg;
        els.toast.classList.remove('hidden');
        clearTimeout(showToast.t);
        showToast.t = setTimeout(() => els.toast.classList.add('hidden'), 2400);
    }

    function setStatus(msg, active = false) {
        els.statusBadge.textContent = msg;
        els.statusBadge.className = active
            ? 'bg-[#FFC93C] text-[#2B2D31] px-3 py-2 rounded-lg font-bold'
            : 'bg-[#232529] border border-[#383A40] px-3 py-2 rounded-lg text-[#FFC93C] font-semibold';
    }

    function formatBytes(bytes) {
        if (!bytes || bytes < 1024) return `${bytes || 0} B`;
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    function syncLabels() {
        els.lblMaxDim.textContent = `${els.optMaxDim.value}px`;
        els.lblThreshold.textContent = els.optThreshold.value;
        els.lblBwFg.textContent = els.optBwFg.value.toUpperCase();
        els.lblColorCount.textContent = els.optColorCount.value;
        els.lblTurd.textContent = els.optTurd.value;
        els.lblAlpha.textContent = Number(els.optAlpha.value).toFixed(2);
        els.lblTolerance.textContent = Number(els.optTolerance.value).toFixed(2);
        els.bgColorWrap.classList.toggle('hidden', els.optBgMode.value !== 'solid');
    }

    function setMode(mode) {
        state.mode = mode;
        els.modeBtns.forEach(b => {
            const act = b.dataset.mode === mode;
            b.className = act
                ? 'mode-btn px-3 py-1 rounded-md bg-[#FFC93C] text-[#2B2D31] text-xs font-bold transition-colors'
                : 'mode-btn px-3 py-1 rounded-md text-[#D9DADC] hover:text-white text-xs font-semibold transition-colors';
        });
        els.bwControls.classList.toggle('hidden', mode !== 'bw');
        els.colorControls.classList.toggle('hidden', mode !== 'color');
    }

    function updateStageSizing() {
        const aspect = state.width / Math.max(1, state.height);
        const maxBase = Math.min(460, Math.max(240, els.stageViewport.clientWidth - 40));
        let baseW = maxBase;
        let baseH = maxBase / aspect;
        if (baseH > 460) {
            baseH = 460;
            baseW = 460 * aspect;
        }
        els.stageInner.style.width = `${Math.round(baseW * state.zoom)}px`;
        els.stageInner.style.height = `${Math.round(baseH * state.zoom)}px`;
        els.lblZoom.textContent = `${Math.round(state.zoom * 100)}%`;
    }

    function applyViewMode() {
        els.viewTabs.forEach(t => {
            const act = t.dataset.view === state.view;
            t.className = act
                ? 'view-tab px-2.5 py-1.5 rounded-md bg-[#FFC93C] text-[#2B2D31] text-xs font-bold transition-colors'
                : 'view-tab px-2.5 py-1.5 rounded-md text-[#D9DADC] hover:text-white text-xs font-semibold transition-colors';
        });

        const v = state.view;
        els.originalCanvas.style.display = (v === 'split' || v === 'original') ? 'block' : 'none';
        els.vectorLayer.style.display = (v === 'split' || v === 'vector' || v === 'wireframe') ? 'block' : 'none';
        els.vectorLayer.classList.toggle('is-wireframe', v === 'wireframe');
        els.splitDivider.style.display = v === 'split' ? 'block' : 'none';

        if (v === 'split') {
            els.vectorLayer.style.clipPath = `inset(0 0 0 ${state.splitPct}%)`;
            els.splitDivider.style.left = `${state.splitPct}%`;
        } else {
            els.vectorLayer.style.clipPath = 'none';
        }
    }

    function drawOriginalPreview() {
        if (!state.sourceImage) return;
        const c = els.originalCanvas;
        c.width = state.width;
        c.height = state.height;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(state.sourceImage, 0, 0, c.width, c.height);
    }

    function refreshSvgOutputOnly() {
        const { svg, pathCount } = Tracer.assembleSvg(
            state.layers,
            state.width,
            state.height,
            els.optBgMode.value,
            els.optBgColor.value
        );
        state.svgString = svg;
        state.pathCount = pathCount;
        els.vectorLayer.innerHTML = svg;
        els.rawCodeOutput.value = svg;

        const svgBytes = new Blob([svg]).size;
        els.statPaths.textContent = String(pathCount);
        els.statSize.textContent = formatBytes(svgBytes);
        els.statDims.textContent = `${state.width}x${state.height}`;
        els.statEngine.textContent = state.engineUsed;
    }

    function renderPaletteList() {
        if (state.layers.length === 0) {
            els.paletteList.innerHTML = '<p class="text-xs text-[#94969C] py-2">No vector shapes found. Try adjusting Threshold or Turd Size.</p>';
            return;
        }

        els.paletteList.innerHTML = state.layers.map((layer, idx) => `
            <div class="flex items-center justify-between gap-2 bg-[#1E2024] border border-[#383A40] rounded-lg px-3 py-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    <input type="color" data-layer-idx="${idx}" value="${layer.color}" class="layer-color-input w-7 h-6 shrink-0" />
                    <button type="button" data-copy-hex="${layer.color}" class="hex-copy-btn text-xs font-mono text-white hover:text-[#FFC93C] transition-colors">${layer.color}</button>
                    <span class="text-[11px] font-mono text-[#94969C]">${layer.pct.toFixed(1)}%</span>
                </div>
                <button type="button" data-toggle-idx="${idx}" class="layer-toggle-btn text-[11px] font-mono px-2 py-0.5 rounded border ${layer.visible ? 'border-[#383A40] text-[#D9DADC] hover:border-[#FFC93C]' : 'border-rose-500/40 text-rose-300'}">
                    ${layer.visible ? 'Visible' : 'Hidden'}
                </button>
            </div>
        `).join('');
    }

    async function runTrace() {
        if (!state.sourceImage) return;
        const myToken = ++state.traceToken;
        setStatus('Tracing...', true);

        const opts = {
            mode: state.mode,
            maxDim: Number(els.optMaxDim.value),
            threshold: Number(els.optThreshold.value),
            invert: els.optInvert.checked,
            bwColor: els.optBwFg.value.toUpperCase(),
            colorCount: Number(els.optColorCount.value),
            stackMode: els.optStackMode.value,
            removeBg: els.optRemoveBg.checked,
            smoothNoise: els.optSmoothNoise.checked,
            turdSize: Number(els.optTurd.value),
            alphaMax: Number(els.optAlpha.value),
            optTolerance: Number(els.optTolerance.value),
            engine: els.optEngine.value,
            bgMode: els.optBgMode.value,
            bgColor: els.optBgColor.value.toUpperCase()
        };

        try {
            const result = await Tracer.traceImage(state.sourceImage, opts);
            if (myToken !== state.traceToken) return;

            state.width = result.width;
            state.height = result.height;
            state.layers = result.layers;
            state.engineUsed = result.engineUsed;

            drawOriginalPreview();
            updateStageSizing();
            refreshSvgOutputOnly();
            renderPaletteList();
            applyViewMode();
            setStatus('Ready');
        } catch (err) {
            if (myToken !== state.traceToken) return;
            setStatus('Error');
            showToast(err.message || 'Trace failed.');
        }
    }

    function scheduleTrace(delay = 90) {
        clearTimeout(state.debounceTimer);
        state.debounceTimer = setTimeout(runTrace, delay);
    }

    function loadSample(key) {
        const s = Samples.getSample(key);
        state.sourceImage = s.canvas;
        state.sourceName = s.name.replace(/\.[^.]+$/, '');
        state.sourceBytes = 0;
        els.imageMeta.textContent = `${s.name} (${s.canvas.width}x${s.canvas.height})`;

        els.sampleBtns.forEach(b => {
            const act = b.dataset.sample === key;
            b.className = act
                ? 'sample-btn px-2.5 py-2 rounded-lg bg-[#1E2024] hover:bg-[#383A40] border border-[#FFC93C] text-[11px] font-semibold text-white transition-colors'
                : 'sample-btn px-2.5 py-2 rounded-lg bg-[#1E2024] hover:bg-[#383A40] border border-[#383A40] text-[11px] font-semibold text-[#D9DADC] transition-colors';
        });

        setMode(s.mode);
        scheduleTrace(10);
    }

    function loadImageFile(file) {
        if (!file || !file.type.startsWith('image/')) {
            showToast('Please choose a PNG, JPG, WebP, or BMP image.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                state.sourceImage = img;
                state.sourceName = (file.name || 'traced-image').replace(/\.[^.]+$/, '');
                state.sourceBytes = file.size || 0;
                els.imageMeta.textContent = `${img.naturalWidth}x${img.naturalHeight} (${formatBytes(file.size)})`;
                els.sampleBtns.forEach(b => {
                    b.className = 'sample-btn px-2.5 py-2 rounded-lg bg-[#1E2024] hover:bg-[#383A40] border border-[#383A40] text-[11px] font-semibold text-[#D9DADC] transition-colors';
                });
                scheduleTrace(10);
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function exportPng() {
        if (!state.svgString) return;
        const scale = Number(els.optPngScale.value) || 2;
        const outW = state.width * scale;
        const outH = state.height * scale;

        const svgBlob = new Blob([state.svgString], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();
        img.onload = () => {
            const c = document.createElement('canvas');
            c.width = outW;
            c.height = outH;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, outW, outH);
            URL.revokeObjectURL(url);
            c.toBlob((blob) => {
                if (blob) {
                    downloadBlob(blob, `${state.sourceName}-${scale}x.png`);
                    showToast(`Exported ${outW}x${outH} PNG.`);
                }
            }, 'image/png');
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            showToast('PNG export failed.');
        };
        img.src = url;
    }

    // Event bindings
    els.btnPickFile.addEventListener('click', (e) => {
        e.stopPropagation();
        els.fileInput.click();
    });
    els.dropZone.addEventListener('click', () => els.fileInput.click());
    els.fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) loadImageFile(e.target.files[0]);
        e.target.value = '';
    });

    ['dragenter', 'dragover'].forEach(ev => {
        els.dropZone.addEventListener(ev, (e) => {
            e.preventDefault();
            els.dropZone.classList.add('is-dragover');
        });
    });
    ['dragleave', 'drop'].forEach(ev => {
        els.dropZone.addEventListener(ev, (e) => {
            e.preventDefault();
            els.dropZone.classList.remove('is-dragover');
        });
    });
    els.dropZone.addEventListener('drop', (e) => {
        if (e.dataTransfer && e.dataTransfer.files[0]) loadImageFile(e.dataTransfer.files[0]);
    });

    window.addEventListener('paste', (e) => {
        const items = e.clipboardData && e.clipboardData.items;
        if (!items) return;
        for (const item of items) {
            if (item.type.startsWith('image/')) {
                const file = item.getAsFile();
                if (file) {
                    loadImageFile(file);
                    showToast('Image pasted from clipboard.');
                }
                break;
            }
        }
    });

    els.sampleBtns.forEach(btn => {
        btn.addEventListener('click', () => loadSample(btn.dataset.sample));
    });

    els.modeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (state.mode === btn.dataset.mode) return;
            setMode(btn.dataset.mode);
            scheduleTrace(20);
        });
    });

    // Live inputs that re-trace
    [
        els.optMaxDim, els.optThreshold, els.optInvert,
        els.optColorCount, els.optStackMode, els.optRemoveBg, els.optSmoothNoise,
        els.optTurd, els.optAlpha, els.optTolerance, els.optEngine
    ].forEach(el => {
        el.addEventListener('input', () => { syncLabels(); scheduleTrace(100); });
        el.addEventListener('change', () => { syncLabels(); scheduleTrace(40); });
    });

    // Live inputs that only recolor/update SVG without re-tracing
    els.optBwFg.addEventListener('input', () => {
        syncLabels();
        if (state.mode === 'bw' && state.layers[0]) {
            state.layers[0].color = els.optBwFg.value.toUpperCase();
            refreshSvgOutputOnly();
            renderPaletteList();
        }
    });

    els.optBgMode.addEventListener('change', () => {
        syncLabels();
        refreshSvgOutputOnly();
    });
    els.optBgColor.addEventListener('input', refreshSvgOutputOnly);

    // Palette swatch live recolor & visibility
    els.paletteList.addEventListener('input', (e) => {
        const input = e.target.closest('.layer-color-input');
        if (!input) return;
        const idx = Number(input.dataset.layerIdx);
        const hex = input.value.toUpperCase();
        if (state.layers[idx]) {
            state.layers[idx].color = hex;
            if (state.mode === 'bw' && idx === 0) {
                els.optBwFg.value = hex;
                els.lblBwFg.textContent = hex;
            }
            const hexBtn = input.parentElement.querySelector('.hex-copy-btn');
            if (hexBtn) {
                hexBtn.textContent = hex;
                hexBtn.dataset.copyHex = hex;
            }
            refreshSvgOutputOnly();
        }
    });

    els.paletteList.addEventListener('click', async (e) => {
        const hexBtn = e.target.closest('.hex-copy-btn');
        if (hexBtn) {
            try {
                await navigator.clipboard.writeText(hexBtn.dataset.copyHex);
                showToast(`Copied ${hexBtn.dataset.copyHex}`);
            } catch {
                showToast('Copy blocked by browser.');
            }
            return;
        }
        const toggleBtn = e.target.closest('.layer-toggle-btn');
        if (toggleBtn) {
            const idx = Number(toggleBtn.dataset.toggleIdx);
            if (state.layers[idx]) {
                state.layers[idx].visible = !state.layers[idx].visible;
                refreshSvgOutputOnly();
                renderPaletteList();
            }
        }
    });

    els.btnCopyPalette.addEventListener('click', async () => {
        const visible = state.layers.filter(l => l.visible);
        if (visible.length === 0) return;
        const css = `:root {\n${visible.map((l, i) => `  --vector-color-${i + 1}: ${l.color};`).join('\n')}\n}`;
        try {
            await navigator.clipboard.writeText(css);
            showToast('CSS palette copied.');
        } catch {
            showToast('Copy blocked by browser.');
        }
    });

    // Stage controls
    els.viewTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            state.view = tab.dataset.view;
            applyViewMode();
        });
    });

    els.stageBgBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            els.stageBgBtns.forEach(b => b.classList.remove('border-[#FFC93C]'));
            btn.classList.add('border-[#FFC93C]');
            const bg = btn.dataset.stageBg;
            els.stageViewport.classList.remove('checkerboard');
            els.stageViewport.style.backgroundColor = '';
            if (bg === 'checker') els.stageViewport.classList.add('checkerboard');
            else if (bg === 'dark') els.stageViewport.style.backgroundColor = '#141518';
            else els.stageViewport.style.backgroundColor = '#FFFFFF';
        });
    });

    els.btnZoomIn.addEventListener('click', () => { state.zoom = Math.min(3, state.zoom + 0.25); updateStageSizing(); });
    els.btnZoomOut.addEventListener('click', () => { state.zoom = Math.max(0.5, state.zoom - 0.25); updateStageSizing(); });
    els.btnZoomFit.addEventListener('click', () => { state.zoom = 1; updateStageSizing(); });

    // Split slider dragging (mouse + touch)
    let draggingSplit = false;
    const updateSplitFromEvent = (e) => {
        const rect = els.stageInner.getBoundingClientRect();
        if (rect.width <= 0) return;
        const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
        state.splitPct = pct;
        els.vectorLayer.style.clipPath = `inset(0 0 0 ${pct}%)`;
        els.splitDivider.style.left = `${pct}%`;
    };

    els.splitDivider.addEventListener('pointerdown', (e) => {
        draggingSplit = true;
        els.splitDivider.setPointerCapture(e.pointerId);
        updateSplitFromEvent(e);
    });
    els.splitDivider.addEventListener('pointermove', (e) => {
        if (draggingSplit) updateSplitFromEvent(e);
    });
    els.splitDivider.addEventListener('pointerup', () => { draggingSplit = false; });
    els.splitDivider.addEventListener('pointercancel', () => { draggingSplit = false; });

    // Exports
    els.btnDlSvg.addEventListener('click', () => {
        if (!state.svgString) return;
        const blob = new Blob([state.svgString], { type: 'image/svg+xml;charset=utf-8' });
        downloadBlob(blob, `${state.sourceName}.svg`);
        showToast('SVG downloaded.');
    });

    els.btnCopySvg.addEventListener('click', async () => {
        if (!state.svgString) return;
        try {
            await navigator.clipboard.writeText(state.svgString);
            showToast('SVG markup copied.');
        } catch {
            showToast('Copy blocked by browser.');
        }
    });

    els.btnCopyRaw.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(els.rawCodeOutput.value);
            showToast('Raw SVG copied.');
        } catch {
            els.rawCodeOutput.select();
            showToast('Select and copy manually.');
        }
    });

    els.btnToggleCode.addEventListener('click', () => {
        const hidden = els.rawCodePanel.classList.toggle('hidden');
        els.btnToggleCode.textContent = hidden ? 'View Raw SVG' : 'Hide Raw SVG';
    });

    els.btnDlPng.addEventListener('click', exportPng);

    // Boot
    syncLabels();
    loadSample('crest');
    Tracer.loadPotraceWasm().then(mod => {
        if (mod) {
            els.engineBadge.textContent = 'Engine: Potrace WASM Ready';
            if (els.optEngine.value === 'auto') scheduleTrace(40);
        } else {
            els.engineBadge.textContent = 'Engine: Built-in JS Mode';
        }
    });
})();