// quests.js — the seed sets exactly one quest. Three kinds, each with a
// true clue the hermit knows, a false rumour the signposts spread, and a
// different shape of return journey when the storm collects its debt.

export const QUESTS = {
  relic: {
    kind: 'relic', title: 'Recover the Sun Relic',
    brief: 'The Sun Relic sleeps in the summit shrine. Bring it down to the village.',
    objective: 'Take the Sun Relic from the summit shrine (region 9) and carry it home.',
    clue: 'The relic is heavy with light: wraiths will hunt its glow on the way down. A lantern dims it; silver answers them.',
    rumour: 'Signpost rumour: "The relic makes you invisible." (It does the opposite.)',
    doneWhen: 'relicCarried',
    returnTwist: 'The relic\u2019s glow draws wraiths through the storm.',
  },
  curse: {
    kind: 'curse', title: 'Break the Bell Curse',
    brief: 'Three curse stones ring the pass. Break them in the order the clue names.',
    objective: 'Break the 3 curse stones ◆ in the true order, then come home.',
    clue: 'Break them low to high, as the bells would fall: the order is carved on the hermit\u2019s doorpost.',
    rumour: 'Signpost rumour: "Any order works, stones are stones." (Wrong order wakes the mist.)',
    doneWhen: 'stonesBroken',
    returnTwist: 'Each broken stone thins the mist — but the storm thickens to fill it.',
  },
  beast: {
    kind: 'beast', title: 'Drive Out the Pale Beast',
    brief: 'The Pale Beast Ω has taken the high pass. Drive it beyond the summit.',
    objective: 'Drive out the Pale Beast: three wounds, a baited trap ◉, or silver — then come home.',
    clue: 'It fears fire and respects silver, but dried meat on the old trap ends it without a fight.',
    rumour: 'Signpost rumour: "Shout at it. It hates shouting." (It does not.)',
    doneWhen: 'beastDriven',
    returnTwist: 'Driven off, it circles below you in the storm, testing the trail home.',
  },
};

export function questForSeed(rng) {
  return QUESTS[rng.pick(['relic', 'curse', 'beast'])];
}

export function questHeadline(quest) {
  return quest.title + ' — ' + quest.brief;
}
