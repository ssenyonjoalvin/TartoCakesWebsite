// Store each receipt separately: concurrent clicks cannot overwrite one another.
export function notificationReadPrefix(userId: string) {
  return `notification-read:${userId}:`;
}

export function notificationReadKey(userId: string, notificationId: string) {
  return `${notificationReadPrefix(userId)}${notificationId}`;
}

export function readNotificationIds(userId: string, keys: string[], type: "inquiry" | "review") {
  const prefix = `${notificationReadPrefix(userId)}${type}-`;
  return keys.filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
}
