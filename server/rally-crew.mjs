export const rallyCrew = [
  { id: 'lan', name: '岑嵐', role: '斥候', icon: '🧭', greeting: '我去看潮流，你準備好再叫我出發。', ready: '航道探明了，等你發令。', unit: '探潮燕' },
  { id: 'he', name: '阿禾', role: '補給員', icon: '📦', greeting: '我先搬一箱補給上船。', ready: '補給都綁好了，出發吧！' },
  { id: 'yan', name: '小硯', role: '守衛', icon: '🛡️', greeting: '船尾交給我，你專心整備。', ready: '船尾已就位，我跟上你。', unit: '礁岩蟹' },
  { id: 'lu', name: '露露', role: '引航員', icon: '🏮', greeting: '我提著燈，在碼頭等你。', ready: '看見燈塔了，我來帶路。', unit: '引路螢' },
];

export const findRallyCrew = id => rallyCrew.find(crew => crew.id === id);

export function rallyCrewSeat(id) {
  const crew = findRallyCrew(id);
  if (!crew) return [];
  return [{
    seat: 4, name: crew.name, npc: true,
    unit: crew.unit ? {id: crew.id, name: crew.unit, power: 1} : null,
    crates: crew.unit ? 0 : 1,
  }];
}
