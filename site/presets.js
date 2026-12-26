// Stable entry IDs are shared by the HTML previews and saved browser lists.
export const presets = {
  roulette: [
    { theme: 'menu', values: ['피자', '햄버거', '초밥', '치킨', '파스타', '떡볶이'] },
    { theme: 'cafe', values: ['아메리카노', '카페라테', '말차라테', '밀크티', '레모네이드', '핫초코'] },
    { theme: 'choice', values: ['YES', 'NO'] },
  ],
  names: [
    { theme: 'personal', values: ['지민', '서연', '민준', '서준', '지우', '유진'] },
    { theme: 'group', values: ['1모둠', '2모둠', '3모둠', '4모둠', '5모둠', '6모둠'] },
    { theme: 'team', values: ['레드 팀', '블루 팀', '그린 팀', '옐로 팀'] },
    { theme: 'speech', values: ['발표자 1', '발표자 2', '발표자 3', '발표자 4'] },
  ],
};

export const rosterActions = { personal: 'pickName', group: 'pickGroup', team: 'pickTeam', speech: 'pickSpeaker' };
export const presetModes = Object.fromEntries(
  Object.entries(presets).flatMap(([mode, list]) => list.map(({theme}) => [theme, mode]))
);
