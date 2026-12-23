// Plain words for the reasons the rules give. Unknown reasons still say something true.
export const REASONS = {
  water: 'That’s open water.', slope: 'Too steep to build on.', off_map: 'That’s off the map.', no_ground: 'Too little flat ground here.',
};
export const reason = (code) => REASONS[code] ?? 'You can’t do that there.';
