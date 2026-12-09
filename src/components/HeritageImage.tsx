import { ImageOff } from 'lucide-react';
import { useEffect, useState } from 'react';

interface HeritageImageProps {
  src: string;
  alt: string;
  title?: string;
  category?: string;
  imageType?: 'photograph' | 'ai_illustration';
  showLabel?: boolean;
  compact?: boolean;
  className?: string;
}

export function HeritageImage({
  src,
  alt,
  title,
  category,
  imageType = 'ai_illustration',
  showLabel = true,
  compact = false,
  className = 'w-full h-48 object-cover',
}: HeritageImageProps) {
  const isUnavailable = !src || src.startsWith('illustration://');
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
  }, [src]);

  const isAiGenerated = imageType !== 'photograph' || isUnavailable;

  if (isUnavailable || hasError) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-[#2C241E] to-[#1F1A17] text-[#EAE2D6] text-center select-none overflow-hidden ${
          compact ? 'p-1.5' : 'px-4 py-5'
        } ${className}`}
        role="img"
        aria-label={alt}
      >
        {showLabel && !compact && isAiGenerated && (
          <span className="absolute top-2.5 right-2.5 rounded bg-[#1F1A17]/85 border border-white/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#FCFBF7]">
            AI-Generated Image
          </span>
        )}
        <ImageOff
          className={compact ? 'w-4 h-4 text-[#D6C8B8]' : 'w-6 h-6 text-[#D6C8B8] mb-2'}
          aria-hidden="true"
        />
        {!compact && (
          <>
            <p className="text-[11px] font-medium text-[#EAE2D6] leading-snug max-w-[240px]">
              Image Unavailable
            </p>
            {(title || category) && (
              <p className="text-[11px] text-[#BFB2A3] mt-0.5 truncate max-w-[240px]">
                {title || category}
              </p>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#F7F4EB] ${className}`}>
      {!isLoaded && (
        <div
          className="absolute inset-0 animate-pulse bg-gradient-to-r from-[#F7F4EB] via-[#EFEBE4] to-[#F7F4EB]"
          aria-hidden="true"
        />
      )}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover transition-opacity duration-200 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {showLabel && isAiGenerated && (
        <span
          className={`pointer-events-none absolute rounded bg-[#1F1A17]/80 backdrop-blur-[2px] text-[#FCFBF7] font-semibold tracking-wide ${
            compact
              ? 'bottom-1 right-1 px-1 py-0.5 text-[8px] leading-none'
              : 'top-2.5 right-2.5 px-2 py-0.5 text-[10px]'
          }`}
          title="AI-Generated Image"
        >
          AI-Generated Image
        </span>
      )}
    </div>
  );
}
