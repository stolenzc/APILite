export interface ThemeColors {
  '--bg-primary': string;
  '--bg-secondary': string;
  '--bg-tertiary': string;
  '--bg-input': string;
  '--border-color': string;
  '--text-primary': string;
  '--text-secondary': string;
  '--text-muted': string;
  '--accent': string;
  '--accent-hover': string;
  '--success': string;
  '--warning': string;
  '--error': string;
  '--syntax-keyword': string;
  '--syntax-property': string;
  '--syntax-string': string;
  '--syntax-number': string;
  '--syntax-bool': string;
  '--syntax-comment': string;
  '--syntax-bracket': string;
  '--syntax-def': string;
}

const syntax = {
  dark: {
    '--syntax-keyword': '#56b6c2',
    '--syntax-property': '#e06c75',
    '--syntax-string': '#98c379',
    '--syntax-number': '#d19a66',
    '--syntax-bool': '#56b6c2',
    '--syntax-comment': '#6a6a7a',
    '--syntax-bracket': '#a0a0b0',
    '--syntax-def': '#61afef',
  },
  light: {
    '--syntax-keyword': '#0550ae',
    '--syntax-property': '#953800',
    '--syntax-string': '#0a3069',
    '--syntax-number': '#0550ae',
    '--syntax-bool': '#0550ae',
    '--syntax-comment': '#6e7781',
    '--syntax-bracket': '#57606a',
    '--syntax-def': '#8250df',
  },
  nord: {
    '--syntax-keyword': '#81a1c1',
    '--syntax-property': '#8fbcbb',
    '--syntax-string': '#a3be8c',
    '--syntax-number': '#b48ead',
    '--syntax-bool': '#81a1c1',
    '--syntax-comment': '#616e88',
    '--syntax-bracket': '#d8dee9',
    '--syntax-def': '#88c0d0',
  },
  solarized: {
    '--syntax-keyword': '#268bd2',
    '--syntax-property': '#2aa198',
    '--syntax-string': '#859900',
    '--syntax-number': '#d33682',
    '--syntax-bool': '#268bd2',
    '--syntax-comment': '#586e75',
    '--syntax-bracket': '#839496',
    '--syntax-def': '#b58900',
  },
  monokai: {
    '--syntax-keyword': '#f92672',
    '--syntax-property': '#a6e22e',
    '--syntax-string': '#e6db74',
    '--syntax-number': '#ae81ff',
    '--syntax-bool': '#66d9ef',
    '--syntax-comment': '#75715e',
    '--syntax-bracket': '#f8f8f2',
    '--syntax-def': '#66d9ef',
  },
  eyecare: {
    '--syntax-keyword': '#2b6e8a',
    '--syntax-property': '#8b5e3c',
    '--syntax-string': '#5a7a4a',
    '--syntax-number': '#a67c52',
    '--syntax-bool': '#2b6e8a',
    '--syntax-comment': '#9a9288',
    '--syntax-bracket': '#7a7268',
    '--syntax-def': '#4a7d9a',
  },
} as const;

export const themes: Record<string, { label: string; colors: ThemeColors }> = {
  dark: {
    label: 'Dark',
    colors: {
      '--bg-primary': '#18181b',
      '--bg-secondary': '#27272a',
      '--bg-tertiary': '#3f3f46',
      '--bg-input': '#2d2d30',
      '--border-color': '#3f3f46',
      '--text-primary': '#e4e4e7',
      '--text-secondary': '#a1a1aa',
      '--text-muted': '#71717a',
      '--accent': '#6366f1',
      '--accent-hover': '#818cf8',
      '--success': '#22c55e',
      '--warning': '#eab308',
      '--error': '#ef4444',
      ...syntax.dark,
    },
  },
  light: {
    label: 'Light',
    colors: {
      '--bg-primary': '#fafafa',
      '--bg-secondary': '#ffffff',
      '--bg-tertiary': '#f4f4f5',
      '--bg-input': '#f4f4f5',
      '--border-color': '#e4e4e7',
      '--text-primary': '#18181b',
      '--text-secondary': '#52525b',
      '--text-muted': '#a1a1aa',
      '--accent': '#6366f1',
      '--accent-hover': '#4f46e5',
      '--success': '#16a34a',
      '--warning': '#ca8a04',
      '--error': '#dc2626',
      ...syntax.light,
    },
  },
  nord: {
    label: 'Nord',
    colors: {
      '--bg-primary': '#2e3440',
      '--bg-secondary': '#3b4252',
      '--bg-tertiary': '#434c5e',
      '--bg-input': '#4c566a',
      '--border-color': '#4c566a',
      '--text-primary': '#eceff4',
      '--text-secondary': '#d8dee9',
      '--text-muted': '#7b88a1',
      '--accent': '#88c0d0',
      '--accent-hover': '#8fbcbb',
      '--success': '#a3be8c',
      '--warning': '#ebcb8b',
      '--error': '#bf616a',
      ...syntax.nord,
    },
  },
  solarized: {
    label: 'Solarized Dark',
    colors: {
      '--bg-primary': '#002b36',
      '--bg-secondary': '#073642',
      '--bg-tertiary': '#586e75',
      '--bg-input': '#0a4050',
      '--border-color': '#586e75',
      '--text-primary': '#93a1a1',
      '--text-secondary': '#839496',
      '--text-muted': '#586e75',
      '--accent': '#268bd2',
      '--accent-hover': '#2aa198',
      '--success': '#859900',
      '--warning': '#b58900',
      '--error': '#dc322f',
      ...syntax.solarized,
    },
  },
  monokai: {
    label: 'Monokai',
    colors: {
      '--bg-primary': '#272822',
      '--bg-secondary': '#3e3d32',
      '--bg-tertiary': '#49483e',
      '--bg-input': '#3e3d32',
      '--border-color': '#49483e',
      '--text-primary': '#f8f8f2',
      '--text-secondary': '#e6db74',
      '--text-muted': '#75715e',
      '--accent': '#f92672',
      '--accent-hover': '#ff6b81',
      '--success': '#a6e22e',
      '--warning': '#e6db74',
      '--error': '#f92672',
      ...syntax.monokai,
    },
  },
  eyecare: {
    label: 'Eye Care',
    colors: {
      '--bg-primary': '#e8e4d8',
      '--bg-secondary': '#f2efe6',
      '--bg-tertiary': '#ddd8ca',
      '--bg-input': '#eae6dc',
      '--border-color': '#d4cdc0',
      '--text-primary': '#3d3830',
      '--text-secondary': '#5c564c',
      '--text-muted': '#8a8278',
      '--accent': '#5a8f7b',
      '--accent-hover': '#4a7d6a',
      '--success': '#6b9b6e',
      '--warning': '#b8956a',
      '--error': '#c45c5c',
      ...syntax.eyecare,
    },
  },
};

export function applyTheme(name: string) {
  const theme = themes[name];
  if (!theme) return;
  const root = document.documentElement;
  for (const [key, value] of Object.entries(theme.colors)) {
    root.style.setProperty(key, value);
  }
}
