window.VectorForge = window.VectorForge || {};

window.VectorForge.Tracer = (() => {
    let wasmMod = null;
    let wasmPromise = null;
    let wasmFailed = false;

    async function loadPotraceWasm() {
        if (wasmMod) return wasmMod;
        if (wasmFailed) return null;
        if (wasmPromise) return wasmPromise;

        wasmPromise = (async () => {
            const urls = [
                'https://cdn.jsdelivr.net/npm/esm-potrace-wasm@0.5.1/+esm',
                'https://esm.sh/esm-potrace-wasm@0.5.1'
            ];
            for (const url of urls) {
                try {
                    const mod = await import(url);
                    if (typeof mod.init === 'function') {
                        await mod.init();
                    }
                    if (typeof mod.potrace === 'function') {
                        wasmMod = mod;
                        return wasmMod;
                    }
                } catch {
                    // Try next CDN URL
                }
            }
            wasmFailed = true;
            return null;
        })();

        return wasmPromise;
    }

    function clamp(v, lo, hi) {
        return v < lo ? lo : v > hi ? hi : v;
    }

    function fmt(n) {
        return Number(n.toFixed(1));
    }

    function rgbToHex(r, g, b) {
        const h = x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0');
        return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
    }

    function mulberry32(seed) {
        let a = seed >>> 0;
        return () => {
            a += 0x6D2B79F5;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function colorDistSq(a, b) {
        const dr = a[0] - b[0];
        const dg = a[1] - b[1];
        const db = a[2] - b[2];
        return dr * dr + dg * dg + db * db;
    }

    // Light 3x3 box blur to tame JPEG compression artifacts
    function boxBlurRgba(src, w, h) {
        const out = new Uint8ClampedArray(src.length);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let r = 0, g = 0, b = 0, a = 0, n = 0;
                for (let dy = -1; dy <= 1; dy++) {
                    const ny = y + dy;
                    if (ny < 0 || ny >= h) continue;
                    for (let dx = -1; dx <= 1; dx++) {
                        const nx = x + dx;
                        if (nx < 0 || nx >= w) continue;
                        const idx = (ny * w + nx) * 4;
                        if (src[idx + 3] >= 128) {
                            r += src[idx];
                            g += src[idx + 1];
                            b += src[idx + 2];
                            n++;
                        }
                        a += src[idx + 3];
                    }
                }
                const dst = (y * w + x) * 4;
                out[dst + 3] = src[dst + 3];
                if (n > 0) {
                    out[dst] = r / n;
                    out[dst + 1] = g / n;
                    out[dst + 2] = b / n;
                }
            }
        }
        return out;
    }

    function prepareSourceCanvas(source, maxDim, smoothNoise) {
        const sw = source.naturalWidth || source.width;
        const sh = source.naturalHeight || source.height;
        const scale = Math.min(1, maxDim / Math.max(sw, sh));
        const w = Math.max(16, Math.round(sw * scale));
        const h = Math.max(16, Math.round(sh * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(source, 0, 0, w, h);

        let imgData = ctx.getImageData(0, 0, w, h);
        if (smoothNoise) {
            const blurred = boxBlurRgba(imgData.data, w, h);
            imgData = new ImageData(blurred, w, h);
            ctx.putImageData(imgData, 0, 0);
        }
        return { canvas, ctx, imgData, w, h };
    }

    // Deterministic K-Means++ palette quantizer
    function quantizeColors(data, w, h, k) {
        const samples = [];
        const totalPx = w * h;
        const stride = Math.max(1, Math.floor(totalPx / 9000));
        for (let i = 0; i < totalPx; i += stride) {
            const idx = i * 4;
            if (data[idx + 3] >= 128) {
                samples.push([data[idx], data[idx + 1], data[idx + 2]]);
            }
        }
        if (samples.length === 0) return { centers: [], labels: new Int16Array(totalPx).fill(-1), counts: [] };

        const targetK = Math.min(k, samples.length);
        const rng = mulberry32(42071);
        const centers = [samples[Math.floor(rng() * samples.length)].slice()];

        while (centers.length < targetK) {
            const dists = new Float64Array(samples.length);
            let total = 0;
            for (let i = 0; i < samples.length; i++) {
                let best = Infinity;
                for (let c = 0; c < centers.length; c++) {
                    const d = colorDistSq(samples[i], centers[c]);
                    if (d < best) best = d;
                }
                dists[i] = best;
                total += best;
            }
            if (total === 0) break;
            let pick = rng() * total;
            let chosen = 0;
            for (let i = 0; i < samples.length; i++) {
                pick -= dists[i];
                if (pick <= 0) { chosen = i; break; }
            }
            centers.push(samples[chosen].slice());
        }

        const actualK = centers.length;
        const sums = Array.from({ length: actualK }, () => [0, 0, 0, 0]);
        for (let iter = 0; iter < 10; iter++) {
            for (let c = 0; c < actualK; c++) sums[c].fill(0);
            for (let i = 0; i < samples.length; i++) {
                const p = samples[i];
                let bestC = 0, bestD = Infinity;
                for (let c = 0; c < actualK; c++) {
                    const d = colorDistSq(p, centers[c]);
                    if (d < bestD) { bestD = d; bestC = c; }
                }
                sums[bestC][0] += p[0];
                sums[bestC][1] += p[1];
                sums[bestC][2] += p[2];
                sums[bestC][3]++;
            }
            for (let c = 0; c < actualK; c++) {
                if (sums[c][3] > 0) {
                    centers[c][0] = sums[c][0] / sums[c][3];
                    centers[c][1] = sums[c][1] / sums[c][3];
                    centers[c][2] = sums[c][2] / sums[c][3];
                }
            }
        }

        // Assign every pixel
        const labels = new Int16Array(totalPx);
        const counts = new Int32Array(actualK);
        for (let i = 0; i < totalPx; i++) {
            const idx = i * 4;
            if (data[idx + 3] < 128) {
                labels[i] = -1;
                continue;
            }
            const p = [data[idx], data[idx + 1], data[idx + 2]];
            let bestC = 0, bestD = Infinity;
            for (let c = 0; c < actualK; c++) {
                const d = colorDistSq(p, centers[c]);
                if (d < bestD) { bestD = d; bestC = c; }
            }
            labels[i] = bestC;
            counts[bestC]++;
        }

        return { centers, labels, counts };
    }

    function detectBorderBackgroundCluster(labels, w, h, k) {
        const edgeCounts = new Int32Array(k);
        let transparentCount = 0;
        let total = 0;

        const tally = (x, y) => {
            total++;
            const lbl = labels[y * w + x];
            if (lbl < 0) transparentCount++;
            else edgeCounts[lbl]++;
        };

        for (let x = 0; x < w; x++) {
            tally(x, 0);
            tally(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
            tally(0, y);
            tally(w - 1, y);
        }

        // If the border is already predominantly transparent, keep all opaque clusters
        if (transparentCount > total * 0.4) return -1;

        let bestC = -1, bestCount = 0;
        for (let c = 0; c < k; c++) {
            if (edgeCounts[c] > bestCount) {
                bestCount = edgeCounts[c];
                bestC = c;
            }
        }
        return bestCount > total * 0.35 ? bestC : -1;
    }

    // ---------------------------------------------------------
    // Built-in Pure JS Hole-Aware Contour Tracer
    // ---------------------------------------------------------
    function signedArea(pts) {
        let sum = 0;
        const n = pts.length;
        for (let i = 0; i < n; i++) {
            const a = pts[i];
            const b = pts[(i + 1) % n];
            sum += a.x * b.y - b.x * a.y;
        }
        return sum * 0.5;
    }

    function perpDistSq(p, a, b) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx === 0 && dy === 0) {
            const ex = p.x - a.x, ey = p.y - a.y;
            return ex * ex + ey * ey;
        }
        const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
        const px = a.x + t * dx;
        const py = a.y + t * dy;
        return (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py);
    }

    function rdpOpen(pts, eps) {
        const n = pts.length;
        if (n <= 2) return pts.slice();
        const epsSq = eps * eps;
        const keep = new Uint8Array(n);
        keep[0] = 1;
        keep[n - 1] = 1;

        const stack = [[0, n - 1]];
        while (stack.length > 0) {
            const [lo, hi] = stack.pop();
            let maxD = 0, idx = lo;
            for (let i = lo + 1; i < hi; i++) {
                const d = perpDistSq(pts[i], pts[lo], pts[hi]);
                if (d > maxD) {
                    maxD = d;
                    idx = i;
                }
            }
            if (maxD > epsSq && idx !== lo) {
                keep[idx] = 1;
                if (idx - lo > 1) stack.push([lo, idx]);
                if (hi - idx > 1) stack.push([idx, hi]);
            }
        }

        const out = [];
        for (let i = 0; i < n; i++) {
            if (keep[i]) out.push(pts[i]);
        }
        return out;
    }

    function simplifyClosedLoop(rawPts, eps) {
        // Remove strictly collinear vertices first
        const col = [];
        const m = rawPts.length;
        for (let i = 0; i < m; i++) {
            const a = rawPts[(i - 1 + m) % m];
            const b = rawPts[i];
            const c = rawPts[(i + 1) % m];
            const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
            if (cross !== 0) col.push(b);
        }
        if (col.length < 3) return null;

        // Split closed ring at farthest pair
        let farIdx = 1, maxD = -1;
        for (let i = 1; i < col.length; i++) {
            const dx = col[i].x - col[0].x;
            const dy = col[i].y - col[0].y;
            const d = dx * dx + dy * dy;
            if (d > maxD) { maxD = d; farIdx = i; }
        }
        const half1 = rdpOpen(col.slice(0, farIdx + 1), eps);
        const half2 = rdpOpen(col.slice(farIdx).concat([col[0]]), eps);
        const merged = half1.slice(0, -1).concat(half2.slice(0, -1));
        return merged.length >= 3 ? merged : null;
    }

    function loopToSvgPath(pts, alphaMax) {
        const n = pts.length;
        if (n < 3) return '';

        const smooth = new Uint8Array(n);
        const threshold = alphaMax <= 0.02
            ? -2
            : Math.cos(Math.PI - (clamp(alphaMax, 0, 1.334) / 1.334) * (Math.PI * 0.85));

        for (let i = 0; i < n; i++) {
            const prev = pts[(i - 1 + n) % n];
            const curr = pts[i];
            const next = pts[(i + 1) % n];
            const v1x = prev.x - curr.x, v1y = prev.y - curr.y;
            const v2x = next.x - curr.x, v2y = next.y - curr.y;
            const l1 = Math.hypot(v1x, v1y);
            const l2 = Math.hypot(v2x, v2y);
            if (l1 > 0 && l2 > 0) {
                const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
                if (dot < threshold) smooth[i] = 1;
            }
        }

        const mids = new Array(n);
        for (let i = 0; i < n; i++) {
            const a = pts[i];
            const b = pts[(i + 1) % n];
            mids[i] = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
        }

        const startAtMid = Boolean(smooth[0] || smooth[n - 1]);
        const startPt = startAtMid ? mids[n - 1] : pts[0];
        let d = `M${fmt(startPt.x)} ${fmt(startPt.y)}`;

        for (let i = 0; i < n; i++) {
            if (smooth[i]) {
                d += `Q${fmt(pts[i].x)} ${fmt(pts[i].y)} ${fmt(mids[i].x)} ${fmt(mids[i].y)}`;
            } else {
                if (!(i === 0 && !startAtMid)) {
                    d += `L${fmt(pts[i].x)} ${fmt(pts[i].y)}`;
                }
                if (smooth[(i + 1) % n]) {
                    d += `L${fmt(mids[i].x)} ${fmt(mids[i].y)}`;
                }
            }
        }
        return d + 'Z';
    }

    function traceBinaryMaskJS(mask, w, h, opts, colorHex, layerId) {
        const stride = w + 1;
        const edgeMap = new Map();
        let edgeCount = 0;

        const addEdge = (x1, y1, x2, y2) => {
            const k1 = y1 * stride + x1;
            const k2 = y2 * stride + x2;
            let list = edgeMap.get(k1);
            if (!list) {
                list = [];
                edgeMap.set(k1, list);
            }
            list.push(k2);
            edgeCount++;
        };

        for (let y = 0; y < h; y++) {
            const rowOff = y * w;
            for (let x = 0; x < w; x++) {
                if (!mask[rowOff + x]) continue;
                if (y === 0 || !mask[rowOff - w + x]) addEdge(x, y, x + 1, y);
                if (x === w - 1 || !mask[rowOff + x + 1]) addEdge(x + 1, y, x + 1, y + 1);
                if (y === h - 1 || !mask[rowOff + w + x]) addEdge(x + 1, y + 1, x, y + 1);
                if (x === 0 || !mask[rowOff + x - 1]) addEdge(x, y + 1, x, y);
            }
        }

        if (edgeCount === 0) return null;

        const popNext = (fromKey, prevKey) => {
            const list = edgeMap.get(fromKey);
            if (!list || list.length === 0) return -1;
            let pickIdx = 0;
            if (list.length > 1 && prevKey !== -1) {
                const fx = fromKey % stride;
                const fy = (fromKey - fx) / stride;
                const px = prevKey % stride;
                const py = (prevKey - px) / stride;
                const rx = -(fy - py);
                const ry = fx - px;
                for (let i = 0; i < list.length; i++) {
                    const tx = list[i] % stride;
                    const ty = (list[i] - tx) / stride;
                    if (tx - fx === rx && ty - fy === ry) {
                        pickIdx = i;
                        break;
                    }
                }
            }
            const nextKey = list.splice(pickIdx, 1)[0];
            if (list.length === 0) edgeMap.delete(fromKey);
            return nextKey;
        };

        const eps = 0.45 + opts.optTolerance * 2.15;
        const maxGuard = edgeCount + 8;
        let dCombined = '';

        while (edgeMap.size > 0) {
            const startKey = edgeMap.keys().next().value;
            const rawPts = [];
            let prevKey = -1;
            let curKey = startKey;
            let steps = 0;

            while (steps++ < maxGuard) {
                const x = curKey % stride;
                const y = (curKey - x) / stride;
                rawPts.push({ x, y });
                const nextKey = popNext(curKey, prevKey);
                if (nextKey === -1 || nextKey === startKey) break;
                prevKey = curKey;
                curKey = nextKey;
            }

            if (rawPts.length >= 4 && Math.abs(signedArea(rawPts)) >= opts.turdSize) {
                const simplified = simplifyClosedLoop(rawPts, eps);
                if (simplified) {
                    const sub = loopToSvgPath(simplified, opts.alphaMax);
                    if (sub) dCombined += sub;
                }
            }
        }

        if (!dCombined) return null;
        return `<g data-layer="${layerId}" stroke="none"><path d="${dCombined}" fill="${colorHex}" fill-rule="evenodd" /></g>`;
    }

    // ---------------------------------------------------------
    // Potrace WASM Mask Wrapper
    // ---------------------------------------------------------
    function maskToCanvas(mask, w, h) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(w, h);
        const d = img.data;
        for (let i = 0; i < w * h; i++) {
            const v = mask[i] ? 0 : 255;
            const o = i * 4;
            d[o] = v;
            d[o + 1] = v;
            d[o + 2] = v;
            d[o + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        return c;
    }

    function extractWasmLayerMarkup(svgStr, colorHex, layerId) {
        if (!svgStr || typeof svgStr !== 'string') return null;
        const parser = new DOMParser();
        const doc = parser.parseFromString(svgStr, 'image/svg+xml');
        const svgEl = doc.querySelector('svg');
        if (!svgEl) return null;

        const isWhiteFill = (val) => {
            if (!val) return false;
            const v = val.trim().toLowerCase();
            return v === 'none' || v === '#fff' || v === '#ffffff' || v === 'white' || v === 'rgb(255,255,255)' || v === 'rgb(255, 255, 255)';
        };

        const topGroups = Array.from(svgEl.children).filter(el => el.tagName.toLowerCase() === 'g');
        if (topGroups.length > 0) {
            const groupsMarkup = topGroups.map(g => {
                const tf = g.getAttribute('transform') || '';
                const gFill = g.getAttribute('fill') || '';
                const paths = Array.from(g.querySelectorAll('path'))
                    .filter(p => {
                        const pf = p.getAttribute('fill') || gFill;
                        return !isWhiteFill(pf) && Boolean(p.getAttribute('d'));
                    })
                    .map(p => `<path d="${p.getAttribute('d')}" fill="${colorHex}" />`)
                    .join('');
                if (!paths) return '';
                return tf
                    ? `<g data-layer="${layerId}" transform="${tf}" stroke="none">${paths}</g>`
                    : `<g data-layer="${layerId}" stroke="none">${paths}</g>`;
            }).filter(Boolean).join('');
            return groupsMarkup || null;
        }

        const paths = Array.from(svgEl.querySelectorAll('path'))
            .filter(p => !isWhiteFill(p.getAttribute('fill')) && Boolean(p.getAttribute('d')))
            .map(p => `<path d="${p.getAttribute('d')}" fill="${colorHex}" />`)
            .join('');
        return paths ? `<g data-layer="${layerId}" stroke="none">${paths}</g>` : null;
    }

    async function traceMask(mask, w, h, opts, colorHex, layerId, engineChoice) {
        let activeWasm = null;
        if (engineChoice === 'auto' || engineChoice === 'wasm') {
            activeWasm = await loadPotraceWasm();
        }
        if (activeWasm) {
            try {
                const mc = maskToCanvas(mask, w, h);
                const svgOut = await activeWasm.potrace(mc, {
                    turdsize: opts.turdSize,
                    turnpolicy: 4,
                    alphamax: opts.alphaMax,
                    opticurve: 1,
                    opttolerance: opts.optTolerance,
                    pathonly: false,
                    extractcolors: false,
                    posterizelevel: 2
                });
                const markup = extractWasmLayerMarkup(svgOut, colorHex, layerId);
                return { markup, engineUsed: 'Potrace WASM' };
            } catch {
                if (engineChoice === 'wasm') {
                    // Fall through to JS engine gracefully
                }
            }
        }
        return {
            markup: traceBinaryMaskJS(mask, w, h, opts, colorHex, layerId),
            engineUsed: 'Built-in JS'
        };
    }

    // Build final SVG string from cached layers (used for instant recoloring and export)
    function assembleSvg(layers, w, h, bgMode, bgColor) {
        const bgRect = bgMode === 'solid'
            ? `<rect width="${w}" height="${h}" fill="${bgColor}" />`
            : '';

        const body = layers
            .filter(l => l.visible && l.markup)
            .map(l => l.markup.replace(/fill="[^"]*"/g, `fill="${l.color}"`))
            .join('\n  ');

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n  ${bgRect}${bgRect && body ? '\n  ' : ''}${body}\n</svg>`;
        const pathCount = (body.match(/<path\b/g) || []).length;
        return { svg, pathCount };
    }

    async function traceImage(source, opts) {
        const { imgData, w, h } = prepareSourceCanvas(source, opts.maxDim, opts.mode === 'color' && opts.smoothNoise);
        const data = imgData.data;
        const total = w * h;
        const layers = [];
        let engineUsed = 'Built-in JS';

        if (opts.mode === 'bw') {
            const mask = new Uint8Array(total);
            let pxCount = 0;
            for (let i = 0; i < total; i++) {
                const o = i * 4;
                if (data[o + 3] < 128) continue;
                const lum = 0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2];
                const fg = opts.invert ? lum >= opts.threshold : lum < opts.threshold;
                if (fg) { mask[i] = 1; pxCount++; }
            }
            if (pxCount > 0) {
                const res = await traceMask(mask, w, h, opts, opts.bwColor, 'layer-0', opts.engine);
                engineUsed = res.engineUsed;
                if (res.markup) {
                    layers.push({
                        id: 'layer-0',
                        color: opts.bwColor,
                        visible: true,
                        pixels: pxCount,
                        pct: (pxCount / total) * 100,
                        markup: res.markup
                    });
                }
            }
        } else {
            const { centers, labels, counts } = quantizeColors(data, w, h, opts.colorCount);
            const bgCluster = opts.removeBg ? detectBorderBackgroundCluster(labels, w, h, centers.length) : -1;

            // Sort kept clusters largest area first (bottom layer -> top detail)
            const order = centers
                .map((rgb, idx) => ({ idx, hex: rgbToHex(rgb[0], rgb[1], rgb[2]), count: counts[idx] }))
                .filter(c => c.count > 0 && c.idx !== bgCluster)
                .sort((a, b) => b.count - a.count);

            const mask = new Uint8Array(total);
            for (let k = 0; k < order.length; k++) {
                const clusterSet = new Set();
                if (opts.stackMode === 'stacked') {
                    for (let j = k; j < order.length; j++) clusterSet.add(order[j].idx);
                } else {
                    clusterSet.add(order[k].idx);
                }

                mask.fill(0);
                for (let i = 0; i < total; i++) {
                    if (clusterSet.has(labels[i])) mask[i] = 1;
                }

                const lid = `layer-${k}`;
                const res = await traceMask(mask, w, h, opts, order[k].hex, lid, opts.engine);
                engineUsed = res.engineUsed;
                if (res.markup) {
                    layers.push({
                        id: lid,
                        color: order[k].hex,
                        visible: true,
                        pixels: order[k].count,
                        pct: (order[k].count / total) * 100,
                        markup: res.markup
                    });
                }
            }
        }

        const { svg, pathCount } = assembleSvg(layers, w, h, opts.bgMode, opts.bgColor);
        return { svg, layers, width: w, height: h, pathCount, engineUsed };
    }

    return {
        loadPotraceWasm,
        traceImage,
        assembleSvg
    };
})();