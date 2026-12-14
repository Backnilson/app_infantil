import { useObjectUrl } from '../utils/mediaUtils';

export interface ItemMediaProps {
  src: string | Blob;
  alt: string;
  className?: string;
  silhouette?: boolean;
}

export function ItemMedia({
  src,
  alt,
  className = '',
  silhouette = false,
}: ItemMediaProps) {
  const url = useObjectUrl(src);

  if (!url) {
    return null;
  }

  const classes = [
    'select-none pointer-events-none',
    silhouette
      ? typeof src === 'string'
        ? 'brightness-0 opacity-75'
        : 'rounded-2xl brightness-[0.18] contrast-125 blur-[1.5px]'
      : typeof src !== 'string'
        ? 'rounded-xl'
        : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return <img src={url} alt={alt} draggable={false} className={classes} />;
}
