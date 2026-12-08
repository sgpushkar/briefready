'use client';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { useEffect } from 'react';

export default function AmbientBackground() {
  const reduced = useReducedMotion();
  const mouseX = useMotionValue(-1000);
  const mouseY = useMotionValue(-1000);
  const smoothX = useSpring(mouseX, { stiffness: 120, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 120, damping: 24 });

  useEffect(() => {
    if (reduced) return;
    const onMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [reduced, mouseX, mouseY]);

  const spotlight = useMotionTemplate`radial-gradient(520px circle at ${smoothX}px ${smoothY}px, rgba(129, 140, 248, 0.13), transparent 70%)`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#050507]"
    >
      {/* Crisp subtle hairline grid faded smoothly toward corners */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255, 255, 255, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.045) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 25%, #000 35%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 25%, #000 35%, transparent 100%)',
        }}
      />

      {/* Interactive cursor spotlight */}
      {!reduced && <motion.div className="absolute inset-0" style={{ background: spotlight }} />}

      {/* Flowing dark aurora waves */}
      <motion.div
        className="absolute -top-48 left-1/2 h-[540px] w-[900px] -translate-x-1/2 rounded-full blur-[110px]"
        style={{
          background:
            'conic-gradient(from 90deg at 50% 50%, rgba(99, 102, 241, 0.24), rgba(16, 185, 129, 0.18), rgba(139, 92, 246, 0.22), rgba(99, 102, 241, 0.24))',
        }}
        animate={
          reduced
            ? undefined
            : {
                rotate: [0, 360],
                scale: [1, 1.08, 0.96, 1],
              }
        }
        transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
      />

      <motion.div
        className="absolute -bottom-44 left-[15%] h-[420px] w-[520px] rounded-full blur-[100px]"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.16) 0%, rgba(16, 185, 129, 0) 70%)',
        }}
        animate={
          reduced
            ? undefined
            : {
                x: [0, 80, -30, 0],
                y: [0, -40, 20, 0],
              }
        }
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.div
        className="absolute top-[30%] right-[-8%] h-[420px] w-[420px] rounded-full blur-[100px]"
        style={{
          background:
            'radial-gradient(circle, rgba(139, 92, 246, 0.16) 0%, rgba(139, 92, 246, 0) 70%)',
        }}
        animate={
          reduced
            ? undefined
            : {
                x: [0, -60, 20, 0],
                y: [0, 50, -30, 0],
              }
        }
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}
