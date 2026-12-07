/** The id of the group of one question of the public survey; a key is unique within a version. */
export const questionGroupId = (questionKey: string) => `${questionKey}-group`
