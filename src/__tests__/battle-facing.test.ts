import { describe, expect, it } from 'vitest';
import { artworkFacing } from '../battle-facing';
import { ROSTER } from '../game-view';
import { MONSTER_CATALOG } from '../monsters';
import { BATTLE_SPRITES } from '../battle-assets';

describe('native stage artwork direction', () => {
  it('keeps the dawn dragon facing left against a right-facing companion', () => {
    expect(artworkFacing('w6-dawnsteelwyrm')).toBe('left');
    expect(artworkFacing('tideglow')).toBe('right');
  });
  it('keeps captured monsters consistent with their wild art', () => {
    for (const monster of MONSTER_CATALOG) expect(artworkFacing(monster.id)).toBe('left');
    for (const id of Object.keys(BATTLE_SPRITES)) expect(artworkFacing(id)).toBe('right');
  });
  it('requires a direction review when more species ship', () => {
    expect(ROSTER).toHaveLength(375);
    expect(ROSTER.filter(pet => artworkFacing(pet.id) === 'right')).toHaveLength(100);
  });
});
