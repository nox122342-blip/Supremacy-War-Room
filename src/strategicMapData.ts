export type Coordinates = [latitude: number, longitude: number]
export type HexTone = 'blue' | 'red' | 'green'
export type TagTone = 'gold' | 'red' | 'blue'

export type Country = {
  name: string
  label: string
  coordinates: Coordinates
  tone: HexTone
  army: string
  air: string
  intel: string
  supply: string
  tag: string
  tagTone: TagTone
  command: string
  objective: string
  time: string
}

export const MAP_WIDTH = 1540
export const MAP_HEIGHT = 1000
export const HEX_WIDTH = 54
export const HEX_HEIGHT = 46
export const SOURCE_MAP_WIDTH = 950
export const SOURCE_MAP_HEIGHT = 620

const playableCountries: Record<string, Coordinates> = {
  Afghanistan: [34.5, 69.2], Algeria: [36.7, 3.1], Angola: [-8.8, 13.2], Argentina: [-34.6, -58.4],
  Australia: [-25.3, 133.8], Austria: [48.2, 16.4], Belarus: [53.9, 27.6], Bolivia: [-16.5, -68.1],
  Brazil: [-15.8, -47.9], Cameroon: [3.9, 11.5], Canada: [56.1, -106.3], Chad: [12.1, 15.1],
  Chile: [-33.4, -70.7], China: [35.9, 104.2], Colombia: [4.7, -74.1], Cuba: [23.1, -82.4],
  'DR Congo': [-4.3, 15.3], Egypt: [30.0, 31.2], Ethiopia: [9.0, 38.8], Finland: [60.2, 24.9],
  France: [46.2, 2.2], Germany: [51.2, 10.5], Greece: [39.1, 21.8], India: [22.6, 79.0],
  Indonesia: [-2.5, 118.0], Iran: [32.4, 53.7], Iraq: [33.3, 44.4], Israel: [31.8, 35.2],
  Italy: [41.9, 12.6], Japan: [36.2, 138.3], Kazakhstan: [48.0, 67.0], Kenya: [0.2, 37.9],
  Libya: [26.3, 17.2], Mali: [17.6, -4.0], Mexico: [23.6, -102.6], Mongolia: [46.9, 103.8],
  Morocco: [31.8, -7.1], Mozambique: [-18.7, 35.5], Myanmar: [21.9, 95.9], Namibia: [-22.6, 17.1],
  'New Zealand': [-41.3, 174.8], Nigeria: [9.1, 8.7], 'North Korea': [40.3, 127.5], Norway: [60.5, 8.5],
  Pakistan: [30.4, 69.3], Peru: [-9.2, -75.0], Philippines: [12.9, 121.8], Poland: [52.0, 19.1],
  Romania: [45.9, 24.9], Russia: [61.5, 105.3], 'Saudi Arabia': [23.9, 45.1], Serbia: [44.0, 21.0],
  'South Africa': [-30.6, 22.9], 'South Korea': [36.5, 127.9], Spain: [40.3, -3.7], Sweden: [62.0, 15.0],
  Syria: [35.0, 38.0], Thailand: [15.9, 100.9], Trinidad: [10.7, -61.2], Turkey: [39.0, 35.2],
  Ukraine: [48.4, 31.2], 'United Kingdom': [55.4, -3.4], 'United States': [39.8, -98.6],
  Venezuela: [7.1, -66.2], Vietnam: [14.1, 108.3],
}

const markerLabels: Record<string, string> = {
  Afghanistan: 'Afghan.', Argentina: 'Arg.', Kazakhstan: 'Kazakh.', Mozambique: 'Mozamb.',
  'New Zealand': 'N. Zealand', 'North Korea': 'N. Korea', 'Saudi Arabia': 'Saudi', 'South Africa': 'S. Africa',
  'South Korea': 'S. Korea', 'United Kingdom': 'UK', 'United States': 'USA',
}

type Detail = [
  tone: HexTone, army: string, air: string, intel: string, supply: string,
  tag: string, tagTone: TagTone, command: string, objective: string, time: string, label?: string,
]

const detailedCountries: Record<string, Detail> = {
  Canada: ['blue', '26k', '12', '91%', '74%', 'Priority', 'gold', 'Alpha', 'Secure Harbor', '12:00'],
  'United States': ['red', '18k', '9', '68%', '62%', 'Pressure', 'red', 'Bravo', 'Cut Supply', '08:40', 'USA'],
  Mexico: ['blue', '15k', '9', '69%', '72%', 'Support', 'blue', 'Alpha', 'Secure Transit', '11:45'],
  Brazil: ['blue', '17k', '10', '70%', '71%', 'Support', 'blue', 'Alpha', 'Block Invasion', '10:50'],
  'United Kingdom': ['blue', '22k', '16', '87%', '79%', 'Support', 'blue', 'Alpha', 'Hold Rail Line', '11:10', 'UK'],
  France: ['green', '16k', '7', '71%', '66%', 'Neutral', 'gold', 'Gamma', 'Reinforce Line', '09:15'],
  Germany: ['blue', '20k', '12', '80%', '74%', 'Priority', 'blue', 'Alpha', 'Hold Front', '10:15'],
  Italy: ['green', '18k', '10', '75%', '71%', 'Neutral', 'gold', 'Gamma', 'Reinforce Line', '09:45'],
  Egypt: ['red', '24k', '13', '83%', '58%', 'Threat', 'red', 'Bravo', 'Intercept Airlift', '10:25'],
  Nigeria: ['red', '16k', '9', '72%', '60%', 'Threat', 'red', 'Delta', 'Cut Coastal Line', '08:05'],
  'Saudi Arabia': ['green', '19k', '10', '75%', '71%', 'Neutral', 'gold', 'Gamma', 'Hold Desert Arc', '09:45', 'Saudi'],
  Kazakhstan: ['green', '19k', '10', '74%', '82%', 'Resupply', 'gold', 'Delta', 'Open Corridor', '13:55'],
  Russia: ['red', '24k', '12', '82%', '81%', 'Priority', 'red', 'Bravo', 'Hold Front', '09:20'],
  India: ['blue', '27k', '15', '88%', '76%', 'Priority', 'blue', 'Alpha', 'Protect Logistics', '12:40'],
  China: ['blue', '21k', '14', '79%', '72%', 'Support', 'blue', 'Echo', 'Stabilize Front', '11:50'],
  'South Korea': ['green', '18k', '10', '72%', '70%', 'Neutral', 'gold', 'Delta', 'Watch Sea', '11:30', 'Korea'],
  Japan: ['red', '28k', '17', '86%', '63%', 'Threat', 'red', 'Bravo', 'Break Network', '09:05'],
  Indonesia: ['green', '17k', '11', '73%', '77%', 'Neutral', 'gold', 'Gamma', 'Monitor Border', '10:10'],
  Australia: ['blue', '14k', '8', '76%', '69%', 'Support', 'blue', 'Echo', 'Defend Harbor', '13:30'],
  'South Africa': ['blue', '15k', '8', '74%', '68%', 'Support', 'blue', 'Echo', 'Defend Coast', '12:50'],
  Morocco: ['red', '20k', '12', '80%', '56%', 'Pressure', 'red', 'Delta', 'Cut Route', '08:55'],
  Myanmar: ['green', '13k', '8', '70%', '73%', 'Resupply', 'gold', 'Echo', 'Protect Convoy', '14:20'],
  Finland: ['blue', '17k', '8', '70%', '76%', 'Support', 'blue', 'Alpha', 'Defend Pass', '13:00'],
  Mongolia: ['green', '15k', '10', '78%', '75%', 'Neutral', 'gold', 'Delta', 'Reassess Front', '09:50'],
}

export const countries: Country[] = Object.entries(playableCountries).map(([name, coordinates]) => {
  const detail = detailedCountries[name]
  if (!detail) {
    return {
      name, label: markerLabels[name] ?? name, coordinates, tone: 'green', army: '12k', air: '6',
      intel: '64%', supply: '68%', tag: 'Playable', tagTone: 'gold', command: 'Reserve',
      objective: 'Monitor Border', time: '14:00',
    }
  }
  const [tone, army, air, intel, supply, tag, tagTone, command, objective, time, label] = detail
  return {
    name, label: label ?? markerLabels[name] ?? name, coordinates, tone, army, air, intel, supply,
    tag, tagTone, command, objective, time,
  }
})

export const pathAliases: Record<string, string> = {
  Afghanistan: 'afghanistan', Algeria: 'algeria', Angola: 'angola', Argentina: 'argentina',
  Australia: 'australia', Austria: 'austria', Belarus: 'belarus', Bolivia: 'bolivia', Brazil: 'brazil',
  Cameroon: 'cameroon', Canada: 'canada', Chad: 'chad', Chile: 'chile', China: 'china', Colombia: 'colombia',
  Cuba: 'cuba', 'DR Congo': 'drc', Egypt: 'egypt', Ethiopia: 'ethiopia', Finland: 'finland', France: 'france',
  Germany: 'germany', Greece: 'greece', India: 'india', Indonesia: 'sumatra', Iran: 'iran', Iraq: 'iraq',
  Israel: 'israel', Italy: 'italy', Japan: 'honshu', Kazakhstan: 'kazakhstan', Kenya: 'kenya', Libya: 'libya',
  Mali: 'mali', Mexico: 'mexico', Mongolia: 'mongolia', Morocco: 'morocco', Mozambique: 'mozambique',
  Myanmar: 'burma', Namibia: 'namibia', 'New Zealand': 'new zealand north island', Nigeria: 'nigeria',
  'North Korea': 'north korea', Norway: 'norway', Pakistan: 'pakistan', Peru: 'peru', Philippines: 'luzon',
  Poland: 'poland', Romania: 'romania', Russia: 'russia', 'Saudi Arabia': 'saudi', Serbia: 'serbia',
  'South Africa': 'south africa', 'South Korea': 'south korea', Spain: 'spain', Sweden: 'sweden', Syria: 'syria',
  Thailand: 'thailand', Trinidad: 'trinidad', Turkey: 'turkey', Ukraine: 'ukraine', 'United Kingdom': 'britain',
  'United States': 'usa', Venezuela: 'venezuela', Vietnam: 'vietnam',
}

export type HexPosition = { left: number; top: number }

export function projectCountry([latitude, longitude]: Coordinates): HexPosition {
  const isAfrica = longitude >= -20 && longitude <= 55 && latitude >= -35 && latitude <= 36
  const isMiddleEast = longitude > 25 && longitude <= 65 && latitude > 15 && latitude <= 42
  const isSouthAsia = longitude > 65 && longitude <= 105 && latitude >= 5 && latitude <= 40
  const regionalYOffset = isAfrica ? 30 : isMiddleEast || isSouthAsia ? 26 : 0
  return {
    left: ((longitude + 180) / 360) * MAP_WIDTH - 27,
    top: ((90 - latitude) / 180) * MAP_HEIGHT - 23 + regionalYOffset,
  }
}

export const connections = [
  { tone: 'blue', left: 218, top: 182, width: 214, angle: 12 },
  { tone: 'blue', left: 536, top: 190, width: 154, angle: 32 },
  { tone: 'red', left: 560, top: 320, width: 170, angle: 8 },
  { tone: 'blue', left: 642, top: 222, width: 300, angle: 18 },
  { tone: 'blue', left: 918, top: 226, width: 238, angle: -10 },
  { tone: 'red', left: 900, top: 420, width: 228, angle: -14 },
] as const

export const strategyOptions = ['Assault', 'Hold Position', 'Reconnaissance', 'Defend', 'Support', 'Breakthrough', 'Encirclement', 'Airborne'] as const
export const troopOptions = ['Infantry', 'Armored', 'Mechanized', 'Artillery', 'Special Forces', 'Air Wing', 'Naval Task Force'] as const

export type Strategy = (typeof strategyOptions)[number]
export type Troop = (typeof troopOptions)[number]
export type MarkerType = 'attack' | 'defend' | 'support' | 'friendly' | 'enemy' | 'hq'
export type Mode = 'select' | MarkerType

export const modes: { mode: Mode; label: string }[] = [
  { mode: 'select', label: 'Select' },
  { mode: 'attack', label: 'Attack' },
  { mode: 'defend', label: 'Defend' },
  { mode: 'support', label: 'Support' },
  { mode: 'friendly', label: 'Friendly' },
  { mode: 'enemy', label: 'Enemy' },
  { mode: 'hq', label: 'HQ' },
]

export const routeColors: Record<MarkerType, string> = {
  attack: '#ff8d7a', defend: '#95d6ff', support: '#96f0bf', friendly: '#4aa9ff', enemy: '#e34c3c', hq: '#f7d580',
}

export const themeTokens = {
  orange: ['#f28b2e', '#ffc078', '242, 139, 46'],
  blue: ['#3f9de8', '#9bd5ff', '63, 157, 232'],
  green: ['#36b979', '#9af0bf', '54, 185, 121'],
  red: ['#df5a54', '#ffaaa0', '223, 90, 84'],
} as const

export type ThemeName = keyof typeof themeTokens
