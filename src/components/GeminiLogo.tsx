import React, { useId } from 'react';

interface GeminiLogoProps {
  size?: number;
  glow?: boolean;
  animated?: boolean;
  className?: string;
}

export const GeminiLogo: React.FC<GeminiLogoProps> = ({
  size = 40,
  glow = false,
  animated = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `gemini_star_${uid}`;
  const glowId = `gemini_glow_${uid}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {glow && (
        <div
          className={`absolute inset-0 rounded-full blur-xl opacity-55 ${
            animated ? 'animate-pulse-aura' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(96,165,250,0.65) 0%, rgba(124,92,255,0.45) 45%, rgba(168,85,247,0) 75%)',
          }}
        />
      )}
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`relative z-10 ${animated ? 'animate-float-slow' : ''}`}
      >
        <defs>
          <linearGradient id={gradId} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="48%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#C084FC" />
          </linearGradient>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path
          d="M32 4C33.8 20.6 43.4 30.2 60 32C43.4 33.8 33.8 43.4 32 60C30.2 43.4 20.6 33.8 4 32C20.6 30.2 30.2 20.6 32 4Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M32 17C33.1 25.4 38.6 30.9 47 32C38.6 33.1 33.1 38.6 32 47C30.9 38.6 25.4 33.1 17 32C25.4 30.9 30.9 25.4 32 17Z"
          fill={`url(#${glowId})`}
          opacity="0.72"
        />
      </svg>
    </div>
  );
};
