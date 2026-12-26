/** Is the page dark now (chosen, or as Windows says)? Written on <html> before the first paint (web/appearance-boot.ts). */
export const isDarkPage = (): boolean => document.documentElement.dataset['theme'] === 'dark';

export const pageTheme = (): 'dark' | 'light' => (isDarkPage() ? 'dark' : 'light');
