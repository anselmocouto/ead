import DOMPurify from 'dompurify';
import { forwardRef, type CSSProperties, type ElementType } from 'react';

/** Renderiza trechos de HTML do conteúdo, sempre sanitizados. */
export const Html = forwardRef<HTMLElement, { html: string; as?: ElementType; className?: string; style?: CSSProperties }>(
  function Html({ html, as: Tag = 'span', className, style }, ref) {
    return <Tag ref={ref} className={className} style={style} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html, { ADD_ATTR: ['target'] }) }} />;
  },
);
