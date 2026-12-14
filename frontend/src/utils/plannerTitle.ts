// The backend's title rule (titleSchema): 3 to 150 characters once trimmed
export const TITLE_MIN_LENGTH = 3
export const TITLE_MAX_LENGTH = 150

export function isValidTitle(title: string) {
  const length = title.trim().length
  return length >= TITLE_MIN_LENGTH && length <= TITLE_MAX_LENGTH
}

// An edited title: kept unchanged it is always fine (an imported title may be
// shorter than a new one); changed, it must follow the rule
export function isValidTitleEdit(title: string, original: string) {
  return title.trim() === original.trim() || isValidTitle(title)
}
