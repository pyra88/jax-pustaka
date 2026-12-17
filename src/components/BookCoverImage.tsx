import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { isSafeAssetUrl } from '../utils/formatters';

interface BookCoverImageProps {
  src: string;
  title: string;
  author: string;
  className?: string;
}

export function BookCoverImage({ src, title, author, className = '' }: BookCoverImageProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  const validSrc = isSafeAssetUrl(src) ? src : '';

  if (!validSrc || failed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#EFF7FC] via-[#E0F0FA] to-[#F3ECDE] flex flex-col justify-between p-5 border border-[#CBE0EE] ${className}`}
      >
        <div className="flex items-center justify-between text-[#475569]">
          <span className="text-[11px] font-mono tracking-wider uppercase font-medium text-[#0369A1]">
            Tatang Lib
          </span>
          <BookOpen className="w-4 h-4 text-[#B91C1C]" />
        </div>
        <div className="space-y-2">
          <p className="font-serif text-base font-semibold text-[#0F2740] leading-snug line-clamp-3">
            {title}
          </p>
          <p className="text-xs text-[#475569] truncate">{author}</p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={`Sampul buku ${title} karya ${author}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
