export const readTitleTypeMessage = "personal-helper:read-title-type";

export function isReadTitleTypeMessage(message: unknown): boolean {
  if (typeof message !== "object" || message === null || !("type" in message)) {
    return false;
  }
  return message.type === readTitleTypeMessage;
}

export function titleTypeFromMessage(message: unknown): string | null {
  if (typeof message !== "object" || message === null || !("titleType" in message)) {
    return null;
  }
  const titleType = message.titleType;
  return typeof titleType === "string" ? titleType : null;
}
