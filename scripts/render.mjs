// Renders assets/neofetch.svg and assets/projects.svg.
// With GITHUB_TOKEN set it first refreshes assets/stats.json from the GitHub API.
import { readFileSync, writeFileSync } from 'node:fs'

const LOGIN = 'homoki-denis'
const path = (f) => new URL(`../assets/${f}`, import.meta.url)

async function fetchStats(token) {
  const query = `query($login:String!){user(login:$login){createdAt followers{totalCount} following{totalCount}
    repositories(ownerAffiliations:OWNER,privacy:PUBLIC,first:100){totalCount nodes{stargazerCount}}
    contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  })
  const json = await res.json()
  if (!res.ok || json.errors || !json.data?.user) throw new Error(`GitHub API: ${JSON.stringify(json.errors ?? json)}`)
  const u = json.data.user
  const cal = u.contributionsCollection.contributionCalendar
  const days = cal.weeks.flatMap((w) => w.contributionDays).map((d) => d.contributionCount)
  let best = 0, run = 0
  for (const n of days) { run = n ? run + 1 : 0; best = Math.max(best, run) }
  // A day with no commits yet does not break the current streak.
  const past = days.at(-1) ? days : days.slice(0, -1)
  let streak = 0
  while (streak < past.length && past[past.length - 1 - streak]) streak++
  return {
    createdAt: u.createdAt, repos: u.repositories.totalCount,
    stars: u.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0),
    followers: u.followers.totalCount, following: u.following.totalCount,
    contributions: cal.totalContributions, activeDays: days.filter(Boolean).length, streak, bestStreak: best,
  }
}

if (process.env.GITHUB_TOKEN) writeFileSync(path('stats.json'), JSON.stringify(await fetchStats(process.env.GITHUB_TOKEN), null, 2) + '\n')
const s = JSON.parse(readFileSync(path('stats.json'), 'utf8'))
const portrait = readFileSync(path('portrait.txt'), 'utf8').replace(/\n$/, '').split('\n')

const now = new Date(), born = new Date(s.createdAt)
const months = (now.getUTCFullYear() - born.getUTCFullYear()) * 12 + now.getUTCMonth() - born.getUTCMonth() - (now.getUTCDate() < born.getUTCDate() ? 1 : 0)
const count = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const uptime = `${count(Math.floor(months / 12), 'year')}, ${count(months % 12, 'month')} on GitHub`

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const CH = 7.2 // width of one 12px monospace character, pinned with textLength
const put = (x, y, t, cls, cw = CH) => `<text x="${x.toFixed(1)}" y="${y}" class="${cls}" textLength="${(t.length * cw).toFixed(1)}" lengthAdjust="spacingAndGlyphs">${esc(t)}</text>`
const line = (x, y, parts) => parts.map(([t, c]) => { const r = put(x, y, t, c); x += t.length * CH; return r }).join('')
const css = `text{font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;white-space:pre}
.k{fill:#58a6ff}.v{fill:#f0f6fc;font-weight:600}.d{fill:#6e7a88}.g{fill:#3fb950}.h{fill:#58a6ff;font-weight:700}.m{fill:#9aa7b4}
.row{animation:in .35s ease-out backwards}@keyframes in{from{opacity:0}}
.cur{animation:bl 1.1s steps(1) infinite}@keyframes bl{50%{opacity:0}}
@media(prefers-reduced-motion:reduce){.row,.cur{animation:none}}`
const svg = (w, h, title, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t"><title id="t">${esc(title)}</title><style>${css}${extra}</style><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="10" fill="#0d1117" stroke="#30363d"/>${body}</svg>\n`

// ---------- neofetch ----------
{
  const W = 860, X = 382, N = 63, PW = 4.5, PH = 8.6
  const prompt = (y, cmd) => line(24, y, [[`${LOGIN}@github`, 'h'], [':~$ ', 'm'], [cmd, 'v']])
  const head = (t) => [[`${t} `, 'h'], ['─'.repeat(N - t.length - 1), 'd']]
  const pair = (k, v, n) => { v = String(v); return [[`${k}: `, 'k'], ['.'.repeat(n - k.length - v.length - 3) + ' ', 'd'], [v, 'v']] }
  const two = (a, b, c, d) => [...pair(a, b, 30), [' | ', 'd'], ...pair(c, d, 30)]
  const rows = [
    head(`${LOGIN}@github`),
    pair('Name', 'Homoki Denis', N), pair('Role', 'Full-stack developer', N), pair('Location', 'Arad, Romania', N),
    pair('Uptime', uptime, N), pair('Education', 'MSc Informatics, UAV Arad', N), pair('Previously', 'The Sandbox (via QED)', N), null,
    head('Stack'),
    pair('Front end', 'TypeScript, React, Next.js, Three.js', N), pair('Back end', 'Node.js, Express, Prisma, PostgreSQL', N),
    pair('Delivery', 'Docker, AWS, GitHub Actions', N), pair('Learning', 'AI engineering, RAG, LangChain', N), null,
    head('GitHub stats'),
    two('Repos', s.repos, 'Stars', s.stars), two('Followers', s.followers, 'Following', s.following),
    two('Contributions', s.contributions, 'Active days', s.activeDays), two('Streak', `${s.streak}d`, 'Best streak', `${s.bestStreak}d`),
  ]
  const top = 66
  const art = portrait.map((r, i) => `<g class="row" style="animation-delay:${(i * 0.035).toFixed(2)}s">${put(24, +(top + i * PH).toFixed(1), r, 'a', PW)}</g>`).join('')
  const info = rows.map((r, i) => r && `<g class="row" style="animation-delay:${(0.3 + i * 0.06).toFixed(2)}s">${line(X, top + 12 + i * 18.2, r)}</g>`).filter(Boolean).join('')
  const end = Math.round(top + portrait.length * PH + 20)
  const cx = 24 + (LOGIN.length + 7 + 4) * CH
  const body = prompt(32, 'neofetch') + art + info + prompt(end, '') .replace(/<text[^>]*textLength="0.0"[^>]*><\/text>/, '') + `<rect class="cur" x="${cx.toFixed(1)}" y="${end - 11}" width="8" height="14" fill="#58a6ff"/>`
  writeFileSync(path('neofetch.svg'), svg(W, end + 22, `Terminal running neofetch for Homoki Denis, full-stack developer in Arad, Romania, next to an ASCII portrait`, body,
    `.a{font-size:7.5px;font-weight:700;fill:url(#p)}`).replace('</style>', `</style><defs><linearGradient id="p" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="420"><stop stop-color="#7ee787"/><stop offset="1" stop-color="#2ea043"/></linearGradient></defs>`))
}

// ---------- ls ~/projects ----------
{
  const projects = [
    ['vireo-logistic-park', 'TS', '3D warehouse map with live activity'],
    ['helpdesk', 'TS', 'Support desk with roles and auth, in progress'],
    ['jobpilot', 'TS', 'AI job-hunting assistant, in progress'],
    ['evento', 'TS', 'Browse events by city'],
    ['rmtdev', 'TS', 'Job board with search and bookmarks'],
    ['trekbag', 'JS', 'Packing list manager'],
  ]
  const W = 860, RH = 38, y0 = 108
  const dots = ['#ff5f57', '#febc2e', '#28c840'].map((c, i) => `<circle cx="${24 + i * 18}" cy="17" r="5.5" fill="${c}"/>`).join('')
  const body = `<path d="M1 34V11A10 10 0 0 1 11 1H849A10 10 0 0 1 859 11V34Z" fill="#161b22"/>${dots}` + line(30, 64, [['$ ', 'g'], ['ls ~/projects', 'v']]) +
    projects.map(([n, l, d], i) => {
      const y = y0 + i * RH, js = l === 'JS'
      return `<g class="row" style="animation-delay:${(0.2 + i * 0.1).toFixed(1)}s">${put(30, y, 'drwx', 'g')}<rect x="84" y="${y - 13}" width="20" height="18" rx="4" fill="${js ? '#f7df1e' : '#3178c6'}"/><text x="94" y="${y}" text-anchor="middle" style="font-size:10px;font-weight:700;fill:${js ? '#111' : '#fff'}">${l}</text>${put(116, y, `${n}/`, 'h')}${put(W - 30 - d.length * CH, y, d, 'm')}${i < projects.length - 1 ? `<path d="M30 ${y + 14.5}H830" stroke="#21262d"/>` : ''}</g>`
    }).join('')
  writeFileSync(path('projects.svg'), svg(W, y0 + projects.length * RH - 8, `Projects: ${projects.map((p) => p[0]).join(', ')}`, body))
}
