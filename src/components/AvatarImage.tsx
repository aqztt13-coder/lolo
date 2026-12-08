import { useState } from 'react';
import { User } from 'lucide-react';

interface AvatarImageProps {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  fallbackText?: string;
}

export function AvatarImage({
  src,
  alt,
  className = 'w-14 h-14 rounded-2xl',
  imageClassName = 'w-full h-full object-cover object-top scale-115 origin-top',
  fallbackText,
}: AvatarImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-gradient-to-br from-[#D9F1F7] to-[#B7E4EF] text-[#1A7F96] font-bold shrink-0`}
        aria-label={alt}
      >
        {fallbackText ? (
          <span className="text-sm">{fallbackText}</span>
        ) : (
          <User className="w-6 h-6" aria-hidden="true" />
        )}
      </div>
    );
  }

  return (
    <div
      className={`${className} overflow-hidden bg-[#E6F5F9] shrink-0`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imageClassName}
      />
    </div>
  );
}
