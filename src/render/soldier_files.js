// The baked soldiers, riders and townsfolk, inside the page itself (scripts/build.mjs turns .bin into bytes).
import footJson from '../../vendor/3d_engine/kits/castle/soldiers/assets/army.json';
import footBin from '../../vendor/3d_engine/kits/castle/soldiers/assets/army.bin';
import ridersJson from '../../vendor/3d_engine/kits/castle/soldiers/cavalry/assets/cavalry.json';
import ridersBin from '../../vendor/3d_engine/kits/castle/soldiers/cavalry/assets/cavalry.bin';
import peopleJson from '../../vendor/3d_engine/kits/castle/soldiers/people/assets/people.json';
import peopleBin from '../../vendor/3d_engine/kits/castle/soldiers/people/assets/people.bin';

const whole = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
export const SOLDIER_DATA = { foot: [footJson, whole(footBin)], riders: [ridersJson, whole(ridersBin)], people: [peopleJson, whole(peopleBin)] };
