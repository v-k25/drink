export const guides = ['whisky', 'beer', 'vodka', 'rum'] as const
export const guidePath = (kind: typeof guides[number]) => `/jaipur/${kind}-prices`
export const guideFor = (path: string) => guides.find(kind => guidePath(kind) === path)
