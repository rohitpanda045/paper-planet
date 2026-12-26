import { useState } from 'react';
import { BookOpen, Cpu, CircuitBoard, Code2 } from 'lucide-react';
import type { BusinessSegment } from '../types';

interface MediaBoxProps {
  src?: string;
  alt: string;
  aspectClass?: string;
  segment?: BusinessSegment | 'project';
  placeholderNote?: string;
  className?: string;
  eager?: boolean;
}

export function MediaBox({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  segment = 'iot',
  placeholderNote = 'Image to be supplied by administrator',
  className = '',
  eager = false,
}: MediaBoxProps) {
  const [failed, setFailed] = useState(false);

  const renderIcon = () => {
    if (segment === 'stationery') return <BookOpen className="w-7 h-7 text-[#64748B]" strokeWidth={1.5} />;
    if (segment === 'hardware') return <CircuitBoard className="w-7 h-7 text-[#64748B]" strokeWidth={1.5} />;
    if (segment === 'project') return <Code2 className="w-7 h-7 text-[#64748B]" strokeWidth={1.5} />;
    return <Cpu className="w-7 h-7 text-[#64748B]" strokeWidth={1.5} />;
  };

  const hasValidSrc = Boolean(src && src.trim().length > 0 && !failed);

  return (
    <div
      className={`relative overflow-hidden bg-[#F1F5F9] border-b border-[#E2E8F0] ${aspectClass} ${className}`}
    >
      {hasValidSrc ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading={eager ? 'eager' : 'lazy'}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-200 ease-out"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#F8FAFC]">
          <div className="w-12 h-12 rounded-lg border border-[#E2E8F0] bg-white flex items-center justify-center mb-3">
            {renderIcon()}
          </div>
          <p className="text-xs font-medium text-[#1E293B] max-w-[200px] truncate">{alt}</p>
          <p className="text-[11px] text-[#64748B] mt-1">{placeholderNote}</p>
        </div>
      )}
    </div>
  );
}
