import { useEffect, useRef } from 'react';
import { editionFromPath } from '../lib/edition';

const ParticleField = ({ count = 40 }) => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const isMobile = window.matchMedia('(max-width: 768px)').matches;
        // With reduced motion, draw one still frame instead of animating
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const particleCount = isMobile ? Math.min(count, 10) : Math.min(count, 32);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const ctx = canvas.getContext('2d', { alpha: true });
        let animationId;
        let isVisible = true;

        const resize = () => {
            const w = canvas.offsetWidth;
            const h = canvas.offsetHeight;
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.scale(dpr, dpr);
        };
        resize();

        const onResize = () => {
            resize();
            if (reduceMotion) draw(0);
        };
        window.addEventListener('resize', onResize, { passive: true });

        // Calm, refined particles: soft emerald-sage with occasional warm beige-gold glints
        const particles = [];
        for (let i = 0; i < particleCount; i++) {
            const isWarm = i % 5 === 0;
            particles.push({
                x: Math.random() * canvas.offsetWidth,
                y: Math.random() * canvas.offsetHeight,
                vx: (Math.random() - 0.5) * (isMobile ? 0.14 : 0.2),
                vy: (Math.random() - 0.5) * (isMobile ? 0.14 : 0.2),
                size: Math.random() * 1.3 + 0.5,
                opacity: isWarm ? (Math.random() * 0.22 + 0.08) : (Math.random() * 0.24 + 0.06),
                pulseSpeed: Math.random() * 0.008 + 0.003,
                pulseOffset: Math.random() * Math.PI * 2,
                color: editionFromPath(window.location.pathname) === '2.0'
                    ? (isWarm ? '34, 197, 94' : '0, 255, 136')
                    : (isWarm ? '216, 183, 116' : '109, 196, 158'),
            });
        }

        const CONNECTION_DIST = isMobile ? 0 : 110;

        const draw = (time) => {
            if (!isVisible && !reduceMotion) {
                animationId = requestAnimationFrame(draw);
                return;
            }

            const w = canvas.offsetWidth;
            const h = canvas.offsetHeight;
            ctx.clearRect(0, 0, w, h);

            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                if (!reduceMotion) {
                    p.x += p.vx;
                    p.y += p.vy;
                }
                if (p.x < 0) p.x = w;
                if (p.x > w) p.x = 0;
                if (p.y < 0) p.y = h;
                if (p.y > h) p.y = 0;

                const pulse = Math.sin(time * p.pulseSpeed + p.pulseOffset) * 0.25 + 0.75;
                const alpha = p.opacity * pulse;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${p.color}, ${alpha})`;
                ctx.fill();

                if (CONNECTION_DIST > 0) {
                    for (let j = i + 1; j < particles.length; j++) {
                        const p2 = particles[j];
                        const dx = p.x - p2.x;
                        const dy = p.y - p2.y;
                        const dist = Math.sqrt(dx * dx + dy * dy);
                        if (dist < CONNECTION_DIST) {
                            ctx.beginPath();
                            ctx.moveTo(p.x, p.y);
                            ctx.lineTo(p2.x, p2.y);
                            ctx.strokeStyle = `rgba(109, 196, 158, ${(1 - dist / CONNECTION_DIST) * 0.06})`;
                            ctx.lineWidth = 0.5;
                            ctx.stroke();
                        }
                    }
                }
            }

            if (!reduceMotion) animationId = requestAnimationFrame(draw);
        };

        const observer = new IntersectionObserver(
            ([entry]) => { isVisible = entry.isIntersecting; },
            { threshold: 0 }
        );
        observer.observe(canvas);

        animationId = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(animationId);
            window.removeEventListener('resize', onResize);
            observer.disconnect();
        };
    }, [count]);

    return (
        <canvas
            ref={canvasRef}
            style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 1,
                willChange: 'transform',
            }}
        />
    );
};

export default ParticleField;
