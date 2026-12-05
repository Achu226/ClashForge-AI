import { forwardRef } from 'react';

export const StoryClouds = forwardRef<HTMLDivElement>((_, ref) => {
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-80 overflow-hidden select-none"
    >
      {/* Far Cloud Layer */}
      <svg
        viewBox="0 0 1440 280"
        className="animate-cloud-slow absolute -top-6 left-[-6%] w-[112%] opacity-30"
        fill="none"
      >
        <path
          d="M90 140c0-24 20-44 44-44 8-20 28-34 51-34 30 0 54 24 56 54 18 5 31 21 31 40 0 23-19 42-42 42H130c-22 0-40-18-40-40z"
          fill="url(#cloudGrad1)"
        />
        <path
          d="M620 96c0-20 16-36 36-36 7-16 23-28 42-28 25 0 45 19 46 44 15 4 26 17 26 33 0 19-16 34-35 34H654c-19 0-34-15-34-34z"
          fill="url(#cloudGrad2)"
        />
        <path
          d="M1080 148c0-22 18-40 40-40 7-18 25-30 46-30 27 0 49 21 50 48 16 4 28 19 28 36 0 21-17 38-38 38h-90c-20 0-36-16-36-36z"
          fill="url(#cloudGrad1)"
        />
        <defs>
          <linearGradient id="cloudGrad1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="cloudGrad2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#e2e8f0" stopOpacity="0.1" />
          </linearGradient>
        </defs>
      </svg>

      {/* Near Cloud Layer */}
      <svg
        viewBox="0 0 1440 240"
        className="animate-cloud-mid absolute top-8 right-[-4%] w-[108%] opacity-20"
        fill="none"
      >
        <path
          d="M340 124c0-18 15-33 33-33 6-15 21-25 38-25 22 0 40 17 41 39 14 3 23 15 23 30 0 17-14 31-31 31H370c-16 0-30-14-30-30z"
          fill="#ffffff"
        />
        <path
          d="M900 104c0-19 16-35 35-35 7-16 23-27 42-27 25 0 45 19 46 43 15 4 26 17 26 32 0 19-16 34-34 34h-81c-19 0-34-15-34-33z"
          fill="#fde68a"
        />
      </svg>
    </div>
  );
});

StoryClouds.displayName = 'StoryClouds';
