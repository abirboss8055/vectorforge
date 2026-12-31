window.VectorForge = window.VectorForge || {};

window.VectorForge.Samples = (() => {
    function makeCanvas(w, h) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return { canvas: c, ctx: c.getContext('2d') };
    }

    function generateCrest() {
        const { canvas, ctx } = makeCanvas(512, 512);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 512, 512);

        // Outer hexagon shield
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        const cx = 256, cy = 256, r = 205;
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i - Math.PI / 2;
            const x = cx + Math.cos(a) * r;
            const y = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();

        // Inner cut ring
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(cx, cy, 134, 0, Math.PI * 2);
        ctx.stroke();

        // Bold geometric V monogram
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(182, 186);
        ctx.lineTo(222, 186);
        ctx.lineTo(256, 286);
        ctx.lineTo(290, 186);
        ctx.lineTo(330, 186);
        ctx.lineTo(274, 336);
        ctx.lineTo(238, 336);
        ctx.closePath();
        ctx.fill();

        // Corner diamond accents
        ctx.fillStyle = '#FFFFFF';
        ctx.save();
        ctx.translate(cx, 108);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-10, -10, 20, 20);
        ctx.restore();

        ctx.save();
        ctx.translate(cx, 404);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-10, -10, 20, 20);
        ctx.restore();

        return canvas;
    }

    function generateBadge() {
        const { canvas, ctx } = makeCanvas(512, 512);
        // Clean flat cream backdrop for auto-remove border demo
        ctx.fillStyle = '#F5F2EA';
        ctx.fillRect(0, 0, 512, 512);

        // Outer charcoal disk
        ctx.fillStyle = '#232529';
        ctx.beginPath();
        ctx.arc(256, 256, 198, 0, Math.PI * 2);
        ctx.fill();

        // Warm gold ring
        ctx.strokeStyle = '#FFC93C';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(256, 256, 166, 0, Math.PI * 2);
        ctx.stroke();

        // Crimson sun half
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(256, 266, 106, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();

        // Gold horizontal bar rays
        ctx.fillStyle = '#FFC93C';
        ctx.fillRect(142, 278, 228, 16);
        ctx.fillRect(164, 308, 184, 14);
        ctx.fillRect(194, 336, 124, 12);

        // Subtle charcoal peak overlay
        ctx.fillStyle = '#232529';
        ctx.beginPath();
        ctx.moveTo(156, 266);
        ctx.lineTo(222, 194);
        ctx.lineTo(266, 240);
        ctx.lineTo(304, 182);
        ctx.lineTo(360, 266);
        ctx.closePath();
        ctx.fill();

        // Cream snow caps
        ctx.fillStyle = '#F5F2EA';
        ctx.beginPath();
        ctx.moveTo(222, 194);
        ctx.lineTo(202, 216);
        ctx.lineTo(224, 210);
        ctx.lineTo(240, 216);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(304, 182);
        ctx.lineTo(286, 208);
        ctx.lineTo(306, 200);
        ctx.lineTo(324, 212);
        ctx.closePath();
        ctx.fill();

        return canvas;
    }

    function generateBotanical() {
        const { canvas, ctx } = makeCanvas(512, 512);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 512, 512);

        // Circular ink stamp frame
        ctx.strokeStyle = '#18181B';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(256, 256, 190, 0, Math.PI * 2);
        ctx.stroke();

        // Curved stem
        ctx.lineCap = 'round';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(232, 392);
        ctx.quadraticCurveTo(256, 268, 286, 134);
        ctx.stroke();

        // Leaves
        const leaves = [
            { x: 254, y: 204, rot: -0.75, rx: 68, ry: 28 },
            { x: 274, y: 238, rot: 0.72, rx: 64, ry: 26 },
            { x: 242, y: 286, rot: -0.82, rx: 74, ry: 30 },
            { x: 258, y: 318, rot: 0.80, rx: 66, ry: 28 }
        ];
        ctx.fillStyle = '#18181B';
        leaves.forEach(l => {
            ctx.save();
            ctx.translate(l.x, l.y);
            ctx.rotate(l.rot);
            ctx.translate(l.rx * 0.78, 0);
            ctx.beginPath();
            ctx.ellipse(0, 0, l.rx, l.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Tip leaf
        ctx.save();
        ctx.translate(294, 128);
        ctx.rotate(-1.3);
        ctx.beginPath();
        ctx.ellipse(0, 0, 42, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Subtle ink speckles to showcase Turd Size slider
        const dots = [[102, 120, 2], [408, 132, 2], [116, 396, 1.5], [392, 384, 2]];
        dots.forEach(([x, y, r]) => {
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        });

        return canvas;
    }

    function getSample(name) {
        if (name === 'badge') return { name: 'sample-badge.png', mode: 'color', canvas: generateBadge() };
        if (name === 'botanical') return { name: 'sample-sketch.png', mode: 'bw', canvas: generateBotanical() };
        return { name: 'sample-crest.png', mode: 'bw', canvas: generateCrest() };
    }

    return { getSample };
})();