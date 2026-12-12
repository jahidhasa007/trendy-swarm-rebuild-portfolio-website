export const THEMES = [
  { id: 'lime', label: 'Signal Lime', swatch: ['#15171c', '#2a3a12', '#6f9a1f', '#c8f542', '#e9ffb0'] },
  { id: 'lavender', label: 'Lavender', swatch: ['#4b2e83', '#6c44d9', '#9671f6', '#bca6ff', '#ddd0ff'] },
  { id: 'cherry', label: 'Cherry Cola', swatch: ['#2b010b', '#540012', '#8f001a', '#d4193c', '#ff6b7a'] },
  { id: 'cyan', label: 'Electric Cyan', swatch: ['#001f2e', '#003e5c', '#007ea7', '#00c2ff', '#7befff'] },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

export const THEME_KEY = 'portfolio-theme'

/**
 * Runs before paint so the saved or ?theme= palette applies without a flash. It also marks the
 * page when the agent intro will be skipped (already seen this session, or a #section link). On a
 * first visit it holds the page hidden until the agents take over, so the content does not flash
 * and then vanish; after 4s it lets go in case the JS never runs.
 */
export const themeBootScript = `(function(){try{var ids=${JSON.stringify(THEMES.map((t) => t.id))};var q=new URLSearchParams(location.search).get('theme');var s=localStorage.getItem('${THEME_KEY}');var t=ids.indexOf(q)>-1?q:ids.indexOf(s)>-1?s:ids[0];document.documentElement.dataset.theme=t;}catch(e){}try{if(sessionStorage.getItem('portfolio:intro-seen')==='1'||(location.hash&&location.hash!=='#top'))document.documentElement.dataset.introSkip='';else{document.documentElement.dataset.introWait='';setTimeout(function(){delete document.documentElement.dataset.introWait},4000)}}catch(e){}})();`
