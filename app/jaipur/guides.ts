export const guides = ['whisky', 'beer', 'vodka', 'rum', 'gin', 'wine', 'brandy', 'tequila', 'rtd'] as const
export const guidePath = (kind: typeof guides[number]) => `/jaipur/${kind === 'rtd' ? 'ready-to-drink' : kind}-prices`
export const guideLabel = (kind: typeof guides[number]) => kind === 'rtd' ? 'Ready to drink' : kind === 'tequila' ? 'Tequila and agave spirits' : kind[0].toUpperCase() + kind.slice(1)
export const guideFor = (path: string) => guides.find(kind => guidePath(kind) === path)
