import type * as React from 'react';

type MdProps = React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
  type?: string;
  disabled?: boolean;
  [key: string]: unknown;
};

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'md-elevated-card': MdProps;
      'md-filled-button': MdProps;
      'md-filled-tonal-button': MdProps;
      'md-outlined-text-field': MdProps;
      'md-outlined-select': MdProps;
      'md-select-option': MdProps;
    }
  }
}

export {};
