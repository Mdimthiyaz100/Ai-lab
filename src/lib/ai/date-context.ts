function formatDateInTimezone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function getRuntimeDateContext(now: Date = new Date()): string {
  const utc = formatDateInTimezone(now, 'UTC');
  const dubai = formatDateInTimezone(now, 'Asia/Dubai');
  const chennai = formatDateInTimezone(now, 'Asia/Kolkata');
  const london = formatDateInTimezone(now, 'Europe/London');
  const newYork = formatDateInTimezone(now, 'America/New_York');

  return [
    `Current Runtime Date & Time (refreshed per request):`,
    `- UTC: ${utc}`,
    `- Dubai (Asia/Dubai): ${dubai}`,
    `- Chennai / India (Asia/Kolkata): ${chennai}`,
    `- London (Europe/London): ${london}`,
    `- New York (America/New_York): ${newYork}`,
  ].join('\n');
}
