const KEY_PREFIX = "habitare-avatar:";
export const AVATAR_CHANGED_EVENT = "habitare:avatar-changed";

export function avatarStorageKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export function loadUserAvatar(userId: string | null | undefined): string | null {
  if (!userId) return null;
  return localStorage.getItem(avatarStorageKey(userId));
}

function notifyAvatarChanged(userId: string): void {
  window.dispatchEvent(
    new CustomEvent(AVATAR_CHANGED_EVENT, { detail: { userId } }),
  );
}

export function saveUserAvatar(userId: string, dataUrl: string): void {
  localStorage.setItem(avatarStorageKey(userId), dataUrl);
  notifyAvatarChanged(userId);
}

export function clearUserAvatar(userId: string): void {
  localStorage.removeItem(avatarStorageKey(userId));
  notifyAvatarChanged(userId);
}
