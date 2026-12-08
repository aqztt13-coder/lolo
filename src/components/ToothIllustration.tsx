export function GlowingToothHero({ className = 'w-52 h-52' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="شعار سن مضيء ثلاثي الأبعاد لعيادة لؤلؤة الابتسامة"
    >
      <defs>
        <radialGradient id="toothHalo" cx="50%" cy="48%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#A5EBF8" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#35B8D4" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="toothBodyGrad" x1="65" y1="38" x2="195" y2="218" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#F2FBFE" />
          <stop offset="82%" stopColor="#D4F0F7" />
          <stop offset="100%" stopColor="#AEE0EC" />
        </linearGradient>

        <linearGradient id="toothInnerShade" x1="130" y1="62" x2="178" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#CBEBF4" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#77C9DC" stopOpacity="0.55" />
        </linearGradient>

        <linearGradient id="toothHighlight" x1="82" y1="62" x2="112" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#0F586B" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* Ambient pearl halo rings */}
      <circle cx="130" cy="128" r="118" fill="url(#toothHalo)" />
      <circle
        cx="130"
        cy="128"
        r="92"
        stroke="#FFFFFF"
        strokeOpacity="0.16"
        strokeWidth="1.5"
        strokeDasharray="6 6"
      />
      <circle
        cx="130"
        cy="128"
        r="74"
        fill="#FFFFFF"
        fillOpacity="0.1"
      />

      {/* Ground floating shadow */}
      <ellipse cx="130" cy="222" rx="46" ry="9" fill="#0B4F60" fillOpacity="0.24" />

      {/* Main 3D sculpted tooth */}
      <g filter="url(#softGlow)">
        <path
          d="M92 54C71 54 55 71 55 95C55 117 64 134 69 154C74 174 79 203 93 206C106 209 112 186 118 171C121.5 162 125.5 159 130 159C134.5 159 138.5 162 142 171C148 186 154 209 167 206C181 203 186 174 191 154C196 134 205 117 205 95C205 71 189 54 168 54C153 54 143 62 130 62C117 62 107 54 92 54Z"
          fill="url(#toothBodyGrad)"
        />

        {/* Right volumetric contour shade */}
        <path
          d="M168 54C154 54 144 61 132 62C155 67 174 83 175 109C176 133 166 155 159 180C156 191 157 203 166 206C180 204 186 174 191 154C196 134 205 117 205 95C205 71 189 54 168 54Z"
          fill="url(#toothInnerShade)"
        />

        {/* Crown subtle dimple curve */}
        <path
          d="M107 72C115 77 123 79 130 79C137 79 145 77 153 72"
          stroke="#A6DCE9"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />

        {/* Glossy pearl specular reflection */}
        <path
          d="M89 70C77 73 70 84 71 99C71.5 107 74 116 78 125C82 110 86 96 95 85C100 79 97 68 89 70Z"
          fill="url(#toothHighlight)"
        />
        <ellipse cx="94" cy="79" rx="7" ry="4" transform="rotate(-24 94 79)" fill="#FFFFFF" fillOpacity="0.95" />
      </g>

      {/* Clean crisp 4-point pearl shine stars */}
      <path
        d="M204 64L207 73L216 76L207 79L204 88L201 79L192 76L201 73L204 64Z"
        fill="#FFFFFF"
        fillOpacity="0.95"
      />
      <path
        d="M54 146L56.2 152.5L62.5 154.5L56.2 156.5L54 163L51.8 156.5L45.5 154.5L51.8 152.5L54 146Z"
        fill="#FFFFFF"
        fillOpacity="0.82"
      />
      <circle cx="195" cy="176" r="4" fill="#FFFFFF" fillOpacity="0.65" />
      <circle cx="62" cy="64" r="3" fill="#FFFFFF" fillOpacity="0.55" />
    </svg>
  );
}

export function ToothEmblem({
  className = 'w-7 h-7',
  variant = 'teal',
}: {
  className?: string;
  variant?: 'teal' | 'white';
}) {
  const isWhite = variant === 'white';
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12.2 6.5C8.9 6.5 6.5 9.2 6.5 12.9C6.5 16.3 7.9 18.9 8.7 22C9.5 25.1 10.3 29.5 12.4 29.9C14.3 30.3 15.2 26.8 16.2 24.5C16.7 23.2 17.3 22.8 18 22.8C18.7 22.8 19.3 23.2 19.8 24.5C20.8 26.8 21.7 30.3 23.6 29.9C25.7 29.5 26.5 25.1 27.3 22C28.1 18.9 29.5 16.3 29.5 12.9C29.5 9.2 27.1 6.5 23.8 6.5C21.5 6.5 20 7.7 18 7.7C16 7.7 14.5 6.5 12.2 6.5Z"
        fill={isWhite ? '#FFFFFF' : 'url(#emblemGrad)'}
      />
      <path
        d="M11.6 10.2C10.2 10.7 9.4 12 9.6 13.8"
        stroke={isWhite ? '#25A4C0' : '#FFFFFF'}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeOpacity={isWhite ? '0.45' : '0.85'}
      />
      {!isWhite && (
        <defs>
          <linearGradient id="emblemGrad" x1="7" y1="6.5" x2="29" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#35B8D4" />
            <stop offset="100%" stopColor="#1A7F96" />
          </linearGradient>
        </defs>
      )}
    </svg>
  );
}
