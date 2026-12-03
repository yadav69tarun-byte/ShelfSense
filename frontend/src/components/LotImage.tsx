import React, { useState } from 'react';
import { Package2 } from 'lucide-react';

interface LotImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const LotImage: React.FC<LotImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-surface-container flex flex-col items-center justify-center gap-2 p-4 text-center text-on-surface-variant">
        <Package2 className="w-7 h-7 text-primary/70" aria-hidden="true" />
        <span className="text-[12px] leading-[16px] font-medium line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
