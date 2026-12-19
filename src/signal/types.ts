export interface Profile {
  username: string;
  npm: string[];
  crates: string[];
  contributions: string[];
  interests: string[];
  jobsEnabled: boolean;
}
export const DEFAULT_PROFILE: Profile = {
  username: "Dantusaikamal",
  npm: ["emf-to-png"],
  crates: [
    "metafile",
    "metafile-core",
    "metafile-dib",
    "metafile-svg",
    "metafile-emf",
    "metafile-emfplus",
    "metafile-wmf",
  ],
  contributions: ["https://github.com/flutter/flutter/pull/193673"],
  interests: [
    "Backend",
    "Full-stack",
    "AI infrastructure",
    "Developer tooling",
    "Rust",
    "WebAssembly",
    "Flutter",
    "Distributed systems",
    "Cloud",
    "Open source",
    "Startups",
    "Technical conference speaking",
  ],
  jobsEnabled: true,
};
export interface Resource<T> {
  data?: T;
  loading: boolean;
  error?: string;
  updatedAt?: string;
}
export interface Repo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  fork: boolean;
  archived: boolean;
  pushed_at: string;
}
export interface GitHubData {
  name: string;
  login: string;
  avatar_url: string;
  html_url: string;
  repos: Repo[];
  stars: number;
  forks: number;
  issues: number;
  prs: number;
  countsError?: string;
}
export interface Activity {
  id: string;
  type: string;
  repo: { name: string };
  created_at: string;
  payload: { action?: string; ref?: string };
}
export interface Day {
  day: string;
  downloads: number;
}
export interface PackageData {
  name: string;
  ecosystem: "npm" | "crates.io";
  url: string;
  days: Day[];
  total: number;
  start: string;
  end: string;
  lifetime?: number;
}
export interface Contribution {
  url: string;
  title: string;
  repo: string;
  number: number;
  state: "open" | "closed" | "merged";
  draft: boolean;
  comments: number;
  reviewComments: number;
  updatedAt: string;
  reviews?: { user: string; state: string; submittedAt?: string }[];
  author?: string;
  createdAt?: string;
  requestedReviewers?: string[];
  requestedTeams?: string[];
  checks?: string;
  ci?: string;
  detailsError?: string;
}
export const CATEGORIES = [
  "All",
  "Jobs",
  "Conference CFPs",
  "Hackathons",
  "Cloud credits",
  "Startup grants",
  "Developer benefits",
  "Open-source bounties",
] as const;
export type Category = (typeof CATEGORIES)[number];
export interface Opportunity {
  id: string;
  title: string;
  company: string;
  url: string;
  category: Category;
  tags: string[];
  location: string;
  remote: boolean;
  source: string;
  publishedAt: string;
  deadline?: string;
  eligibility: string;
}
