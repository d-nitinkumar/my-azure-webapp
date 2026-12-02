import type { DirectoryMember, Event, Job, Profile } from '../api-client';

export const fallbackProfile: Profile = {
  id: 'member-you',
  name: 'Maya Okafor',
  role: 'Community Researcher',
  location: 'Oakland, CA',
  bio: 'I study how neighborhoods share resources and make room for more people to belong.',
  interests: ['Community design', 'Public libraries', 'Mutual aid'],
  graduationYear: 2021,
  avatarUrl: null,
  completion: 82,
  context: 'Recent alum',
};

export const fallbackMembers: DirectoryMember[] = [
  { id: 'm1', name: 'Maya Okafor', role: 'Community Researcher', location: 'Oakland, CA', bio: 'Building better ways for neighbors to share resources.', graduationYear: 2021, avatarUrl: null, verified: true, latitude: 37.8044, longitude: -122.2712, distance: 2.1, focus: ['Community design', 'Research'] },
  { id: 'm2', name: 'Jon Bell', role: 'Product Designer', location: 'San Francisco, CA', bio: 'Designing tools that help people find their people.', graduationYear: 2018, avatarUrl: null, verified: true, latitude: 37.7749, longitude: -122.4194, distance: 9.8, focus: ['Design systems', 'Civic tech'] },
  { id: 'm3', name: 'Priya Shah', role: 'PhD Candidate', location: 'Berkeley, CA', bio: 'Looking at the relationship between climate and public health.', graduationYear: 2024, avatarUrl: null, verified: true, latitude: 37.8715, longitude: -122.2730, distance: 4.3, focus: ['Climate', 'Public health'] },
  { id: 'm4', name: 'Theo Mensah', role: 'Partnerships Lead', location: 'Richmond, CA', bio: 'Connecting mission-led teams with uncommon collaborators.', graduationYear: 2016, avatarUrl: null, verified: false, latitude: 37.9358, longitude: -122.3477, distance: 13.2, focus: ['Partnerships', 'Education'] },
];

type FallbackEvent = Pick<Event,
  'id' | 'title' | 'type' | 'date' | 'time' | 'location' | 'isVirtual' |
  'description' | 'attendees' | 'registrationEnabled' | 'accent'
>;

export const fallbackEvents: FallbackEvent[] = [
  { id: 'e1', title: 'Making space for better questions', type: 'Conversation', date: '2026-09-03', time: '6:00 PM', location: 'The Commons, Chicago', isVirtual: false, description: 'A small-group evening on asking the questions that make collaborative work more honest.', attendees: 28, registrationEnabled: true, accent: 'coral' },
  { id: 'e2', title: 'Portfolio office hours', type: 'Workshop', date: '2026-09-10', time: '12:30 PM', location: 'Online', isVirtual: true, description: 'Bring one project, one stuck point, and leave with a sharper story.', attendees: 46, registrationEnabled: true, accent: 'teal' },
  { id: 'e3', title: 'Fall welcome supper', type: 'Gathering', date: '2026-09-19', time: '5:30 PM', location: 'The Commons, Chicago', isVirtual: false, description: 'A long table, good food, and an easy way to meet the newest members.', attendees: 63, registrationEnabled: true, accent: 'sand' },
];

export const fallbackJobs: Job[] = [
  { id: 'j1', title: 'Community Programs Manager', company: 'Civic Thread', companyLogoUrl: null, category: 'Community', location: 'Oakland, CA · Hybrid', type: 'Full-time', workMode: 'HYBRID', posted: '2 days ago', publishedAt: '2026-11-18T00:00:00.000Z', summary: 'Lead programs that turn local knowledge into practical support for the people who need it most.', description: 'Lead programs that turn local knowledge into practical support for the people who need it most.', responsibilities: [], requiredSkills: ['Community', 'Programs', 'Strategy'], education: null, minExperienceYears: null, maxExperienceYears: null, salaryMin: null, salaryMax: null, salaryCurrency: null, benefits: [], vacancies: null, applicationStartDate: null, applicationDeadline: null, applicationUrl: 'https://example.com/apply', contactEmail: null, applicationInstructions: null, status: 'PUBLISHED', featured: false, tags: ['Community', 'Programs', 'Strategy'], logo: 'CT', createdAt: '2026-11-18T00:00:00.000Z', createdBy: null, updatedAt: '2026-11-18T00:00:00.000Z', updatedBy: null },
  { id: 'j2', title: 'Research Fellow, Public Futures', company: 'Northstar Institute', companyLogoUrl: null, category: 'Research', location: 'Remote · US', type: 'Fellowship', workMode: 'REMOTE', posted: '5 days ago', publishedAt: '2026-11-18T00:00:00.000Z', summary: 'A nine-month fellowship for researchers who want to make public-facing work with real community partners.', description: 'A nine-month fellowship for researchers who want to make public-facing work with real community partners.', responsibilities: [], requiredSkills: ['Research', 'Writing', 'Civic life'], education: null, minExperienceYears: null, maxExperienceYears: null, salaryMin: null, salaryMax: null, salaryCurrency: null, benefits: [], vacancies: null, applicationStartDate: null, applicationDeadline: null, applicationUrl: 'https://example.com/apply', contactEmail: null, applicationInstructions: null, status: 'PUBLISHED', featured: false, tags: ['Research', 'Writing', 'Civic life'], logo: 'NI', createdAt: '2026-11-18T00:00:00.000Z', createdBy: null, updatedAt: '2026-11-18T00:00:00.000Z', updatedBy: null },
  { id: 'j3', title: 'Partnerships Designer', company: 'Field Notes Studio', companyLogoUrl: null, category: 'Design', location: 'San Francisco, CA', type: 'Contract', workMode: 'ON_SITE', posted: '1 week ago', publishedAt: '2026-11-18T00:00:00.000Z', summary: 'Shape the rituals, tools, and spaces that help unusual teams do their best work together.', description: 'Shape the rituals, tools, and spaces that help unusual teams do their best work together.', responsibilities: [], requiredSkills: ['Design', 'Facilitation'], education: null, minExperienceYears: null, maxExperienceYears: null, salaryMin: null, salaryMax: null, salaryCurrency: null, benefits: [], vacancies: null, applicationStartDate: null, applicationDeadline: null, applicationUrl: 'https://example.com/apply', contactEmail: null, applicationInstructions: null, status: 'PUBLISHED', featured: false, tags: ['Design', 'Facilitation'], logo: 'FN', createdAt: '2026-11-18T00:00:00.000Z', createdBy: null, updatedAt: '2026-11-18T00:00:00.000Z', updatedBy: null },
];