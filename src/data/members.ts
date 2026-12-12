import people from "./people.json";
import type { Member } from "./types";

export type { Member, MemberId } from "./types";
export { avatarOf, DEFAULT_AVATAR } from "./types";

// Se edita desde el panel de admin (/admin) o a mano en people.json
export const members: Member[] = people;
