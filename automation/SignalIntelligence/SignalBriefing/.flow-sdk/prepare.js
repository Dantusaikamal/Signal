// Runs inside UiPath's script runtime. No network calls, Node APIs or fabricated defaults.
const snapshot = JSON.parse($vars.start.output.snapshotJson);
if (!snapshot || snapshot.schemaVersion !== 1 || !snapshot.profile || typeof snapshot.profile.username !== 'string') throw new Error('Unsupported Signal snapshot.');
if (!Array.isArray(snapshot.packages) || !Array.isArray(snapshot.opportunities)) throw new Error('Missing snapshot collections.');
const requestKey = String($vars.start.output.requestKey || '');
if (!/^[a-zA-Z0-9-]{8,80}$/.test(requestKey)) throw new Error('Invalid request key.');
const evidence = [];
const missing = Array.isArray(snapshot.missingSources) ? snapshot.missingSources.map(String).slice(0,40) : [];
const add = (id, text, url) => evidence.push({id, text: String(text).slice(0,1200), url: typeof url === 'string' && /^https:\/\//.test(url) ? url : ''});
let downloads = 0;
snapshot.packages.slice(0,30).forEach((p,i) => {
  if (!Number.isFinite(p.total) || p.total < 0) throw new Error('Invalid package download count.');
  downloads += p.total;
  add('package-'+i, p.ecosystem+' package '+p.name+': '+p.total+' downloads from '+p.start+' through '+p.end+' inclusive (UTC). Downloads are not unique users.', p.url);
  const days = Array.isArray(p.days) ? p.days : [];
  const completeDays = days.length === 30 && days.every(d => Number.isFinite(d.downloads) && d.downloads >= 0);
  const first = Number.isFinite(p.firstHalfDownloads) ? p.firstHalfDownloads : completeDays ? days.slice(0,15).reduce((s,d)=>s+d.downloads,0) : null;
  const last = Number.isFinite(p.secondHalfDownloads) ? p.secondHalfDownloads : completeDays ? days.slice(15).reduce((s,d)=>s+d.downloads,0) : null;
  if (first !== null && last !== null) {
    add('trend-'+i,p.name+': first 15 days of this window '+first+' downloads; last 15 days '+last+'. This is a within-window comparison, not month-over-month growth.',p.url);
  }
});
if (snapshot.packages.length) add('adoption-total', 'Combined downloads across '+snapshot.packages.length+' successfully loaded packages: '+downloads+' for '+snapshot.window.start+' through '+snapshot.window.end+'. Missing sources are excluded. Package dependencies may overlap; this is not unique users.', 'https://www.npmjs.com/');
const gh = snapshot.github;
if (gh && gh.available === true) {
  if (Number.isFinite(gh.stars)) add('github-stars',gh.stars+' stars across '+gh.repositoryCount+' owned public repositories.',gh.url);
  if (Number.isFinite(gh.openIssues)) add('github-issues',gh.openIssues+' open issues in owned repositories, excluding PRs.',gh.url);
  if (Number.isFinite(gh.incomingPullRequests)) add('github-prs',gh.incomingPullRequests+' open incoming pull requests in owned repositories.',gh.url);
} else missing.push('GitHub repository metrics unavailable. Do not infer stars, issues, PR counts or inactivity.');
(snapshot.activity || []).slice(0,12).forEach((a,i)=>add('activity-'+i,a.type+' in '+a.repo+' at '+a.createdAt,a.url));
(snapshot.contributions || []).slice(0,15).forEach((p,i)=>add('contribution-'+i,p.repo+' #'+p.number+' '+p.title+': '+p.state+'; '+p.comments+' discussion comments, '+p.reviewComments+' inline review comments; commit status '+(p.ci || 'unavailable')+'; updated '+p.updatedAt+'. Comment counts do not imply unresolved work. Commit statuses are not all GitHub Checks.',p.url));
const opportunities = snapshot.opportunities.slice(0,15).map((p,i)=>({ id:'opportunity-'+i, title:String(p.title).slice(0,200), url:p.url, category:p.category, source:p.source, tags:p.tags, eligibility:p.eligibility, deadline:p.deadline || null, location:p.location }));
opportunities.forEach(p=>{ if (!/^https:\/\//.test(p.url)) throw new Error('Opportunity requires an HTTPS source.'); add(p.id,p.title+' | '+p.category+' | '+p.location+' | Eligibility: '+p.eligibility+' | Deadline: '+(p.deadline || 'not supplied')+' | Source: '+p.source,p.url); });
if (!opportunities.length) missing.push('No opportunity records supplied. Do not invent offers, deadlines, grants or jobs.');
missing.push('No prior saved snapshot was supplied. Do not claim newly crossed milestones or historical changes.');
const grounding = { username:snapshot.profile.username, interests:snapshot.profile.interests, window:snapshot.window, capturedAt:snapshot.capturedAt, evidence, opportunities, limitations:missing };
return { username:snapshot.profile.username, requestKey, groundingJson:JSON.stringify(grounding), evidenceJson:JSON.stringify(evidence), opportunitiesJson:JSON.stringify(opportunities), limitationsJson:JSON.stringify(missing), capturedAt:snapshot.capturedAt };
