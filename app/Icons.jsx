const P = {
  linkedin: <path fill="currentColor" stroke="none" d="M4.5 9.5h3v10h-3zM6 4.5a1.75 1.75 0 110 3.5 1.75 1.75 0 010-3.5zM10 9.5h2.9v1.4c.5-.9 1.6-1.6 3.1-1.6 3 0 3.5 2 3.5 4.5v5.7h-3v-5c0-1.2 0-2.7-1.7-2.7s-1.9 1.3-1.9 2.6v5.1h-3z" />,
  pin: <><path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  share: <path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5" />,
  card: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></>,
  book: <><path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3z" /><path d="M5 17a3 3 0 013-3h10" /></>,
  send: <path d="M4 12l16-8-6 16-3-7z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
};
export const Ico = ({ n }) => (
  <svg className="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
);
export const IL = ({ href, n, label, ...r }) => <a className="ib" href={href} aria-label={label} title={label} {...r}><Ico n={n} /></a>;
