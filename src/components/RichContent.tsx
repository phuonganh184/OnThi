import React from 'react';

interface RichContentProps {
  text: string;
  imageClassName?: string;
  onImageClick?: (src: string) => void;
}

export const RichContent: React.FC<RichContentProps> = ({
  text,
  imageClassName = 'max-h-[340px] max-w-full rounded-[14px] border-2 border-[#f5dcd2] dark:border-[#4c3b41] bg-white my-2.5 mx-auto block object-contain cursor-zoom-in',
  onImageClick,
}) => {
  const parts = text.split(/\[\[IMG:([^\]]+)\]\]/);

  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 1) {
          return (
            <img
              key={i}
              src={part}
              alt="Hình minh họa"
              referrerPolicy="no-referrer"
              className={imageClassName}
              onClick={(e) => {
                if (onImageClick) {
                  e.stopPropagation();
                  onImageClick(part);
                }
              }}
            />
          );
        }

        let segment = part;
        if (i > 0) segment = segment.replace(/^\s+/, '');
        if (i < parts.length - 1) segment = segment.replace(/\s+$/, '');
        if (!segment) return null;

        return <React.Fragment key={i}>{segment}</React.Fragment>;
      })}
    </>
  );
};
