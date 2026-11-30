export type PageObjectDestination = 'layers' | 'properties';

export interface PageObjectRequest {
  readonly destination: PageObjectDestination;
  readonly trigger: HTMLButtonElement;
}

export interface PageObjectWorkbenchBinding {
  readonly nativeLabel?: string | undefined;
  readonly onOpen: (destination: PageObjectDestination, trigger: HTMLButtonElement) => void;
}
