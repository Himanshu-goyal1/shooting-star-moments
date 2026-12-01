export const DEMO_USERS = {
  lyra: {
    key: 'lyra',
    name: 'Lyra',
    planetName: 'Aurelia Prime',
    tagline: 'Keeper of Warm Sunsets',
    position: [-20, 4, -22],
    radius: 2.25,
    surfacePrimary: '#F59E0B',
    surfaceSecondary: '#7C2D12',
    surfaceHighlight: '#FEF3C7',
    atmosphereColor: '#FBBF24',
    ringColor: '#FDE68A',
    ringTilt: [0.42, 0.18, -0.25],
    moonColor: '#FFE9B8',
    cameraOffset: [4.5, 3.2, 10.5],
  },
  orion: {
    key: 'orion',
    name: 'Orion',
    planetName: 'Celestia IX',
    tagline: 'Navigator of Midnight Tides',
    position: [22, -2, -28],
    radius: 2.45,
    surfacePrimary: '#0EA5E9',
    surfaceSecondary: '#312E81',
    surfaceHighlight: '#A5F3FC',
    atmosphereColor: '#818CF8',
    ringColor: '#C4B5FD',
    ringTilt: [-0.35, -0.22, 0.3],
    moonColor: '#BDE0FE',
    cameraOffset: [-4.8, 3.0, 11.2],
  },
};

export const DEMO_USER_LIST = [DEMO_USERS.lyra, DEMO_USERS.orion];

export const OVERVIEW_CAMERA = {
  target: [0, 0, -24],
  position: [0, 5, 22],
};

/**
 * Resolves which planet a moment comet originates from and orbits before straying off.
 * @param {{ author_name?: string | null, moment_id?: number }} moment
 * @param {'lyra' | 'orion'} fallbackKey
 */
export function resolvePlanetForMoment(moment, fallbackKey = 'lyra') {
  const author = (moment?.author_name || '').trim().toLowerCase();
  if (author === 'lyra') return DEMO_USERS.lyra;
  if (author === 'orion') return DEMO_USERS.orion;

  if (typeof moment?.moment_id === 'number') {
    return moment.moment_id % 2 === 1 ? DEMO_USERS.lyra : DEMO_USERS.orion;
  }
  return DEMO_USERS[fallbackKey] || DEMO_USERS.lyra;
}
