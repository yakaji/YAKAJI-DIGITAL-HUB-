import type { SocialPlatformId } from '../utils/socialMediaListing';
import { getSocialPlatformMeta } from '../utils/socialMediaListing';

interface SocialPlatformIconProps {
  platform: SocialPlatformId | string;
  size?: 'sm' | 'md' | 'lg';
  customName?: string;
}

export function SocialPlatformIcon({
  platform,
  size = 'md',
  customName,
}: SocialPlatformIconProps) {
  const meta = getSocialPlatformMeta(platform, customName);

  function renderSvg() {
    switch (meta.id) {
      case 'instagram':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
            <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.3" cy="6.8" r="1.1" fill="currentColor" stroke="none" />
          </svg>
        );
      case 'youtube':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8ZM10 15.2V8.8l5.3 3.2-5.3 3.2Z"
            />
          </svg>
        );
      case 'tiktok':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#25F4EE"
              d="M16.4 6.2a4.4 4.4 0 0 1-2-3.4h-2.5v11.6a2.3 2.3 0 1 1-2.3-2.3c.2 0 .5 0 .7.1V9.6a4.9 4.9 0 0 0-.7-.1 4.9 4.9 0 1 0 4.9 4.9V8.4a6.9 6.9 0 0 0 3.9 1.2V7.1c-.8 0-1.4-.3-2-.9Z"
            />
            <path
              fill="#FE2C55"
              d="M17.2 6.8a4.4 4.4 0 0 1-2-3.4h-2v11.6a2.3 2.3 0 1 1-2.3-2.3c.2 0 .5 0 .7.1v-2.6a4.9 4.9 0 0 0-.7-.1 4.9 4.9 0 1 0 4.9 4.9V9a6.9 6.9 0 0 0 3.9 1.2V7.7c-.9 0-1.9-.3-2.5-.9Z"
              opacity="0.88"
            />
            <path
              fill="currentColor"
              d="M16.8 6.5a4.4 4.4 0 0 1-2-3.4h-2.3v11.6a2.3 2.3 0 1 1-2.3-2.3c.2 0 .5 0 .7.1V9.9a4.9 4.9 0 0 0-.7-.1 4.9 4.9 0 1 0 4.9 4.9V8.7a6.9 6.9 0 0 0 3.9 1.2V7.4c-.8 0-1.6-.3-2.2-.9Z"
            />
          </svg>
        );
      case 'facebook':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 4v2.2H8v3h2.5V21h3Z"
            />
          </svg>
        );
      case 'whatsapp':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12.04 2a9.92 9.92 0 0 0-8.46 15.1L2 22l5.06-1.52A9.93 9.93 0 1 0 12.04 2Zm5.75 14.08c-.24.68-1.4 1.3-1.93 1.38-.5.07-1.13.1-1.82-.12-.42-.14-.96-.31-1.65-.61-2.9-1.26-4.79-4.18-4.93-4.38-.14-.2-1.18-1.57-1.18-3s.75-2.12 1.02-2.41c.26-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.59.82 2.04.9 2.19.07.15.12.33.02.52-.1.2-.14.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.77 1.27 1.65 2.05 1.13 1.01 2.08 1.32 2.38 1.47.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.96.3.15.5.22.57.34.07.13.07.72-.17 1.4Z"
            />
          </svg>
        );
      case 'telegram':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M20.6 4.4 3.5 11c-.8.3-.8 1.4 0 1.7l4.3 1.4 1.7 5.2c.2.6 1 .8 1.5.3l2.4-2.3 4.6 3.4c.6.4 1.5.1 1.7-.7L22 5.7c.2-.9-.6-1.6-1.4-1.3ZM9.3 13.7l8-5.1-6.4 6.2-.3 3-1.3-4.1Z"
            />
          </svg>
        );
      case 'x_twitter':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M18.2 3h3l-6.6 7.5L22.3 21h-6l-4.7-6.2L6.2 21H3.1l7-8L2.7 3h6.2l4.2 5.6L18.2 3Zm-1 16.2h1.7L7.9 4.7H6.1l11.1 14.5Z"
            />
          </svg>
        );
      case 'snapchat':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 3.2c-2.6 0-4.6 1.9-4.6 4.6 0 .8.1 1.7.2 2.3-.5.2-1 .1-1.3-.1-.3-.2-.8-.1-1 .2-.2.3-.1.8.3 1 .5.3 1.1.5 1.5.7-.3 1.2-1.4 2.5-3.1 3.1-.5.2-.7.7-.4 1.1.3.4.9.6 1.8.8.2.5.4 1.1.7 1.3.4.3 1 .1 1.7 0 .6-.1 1.3.2 2.1.6.7.4 1.4.8 2.1.8s1.4-.4 2.1-.8c.8-.4 1.5-.7 2.1-.6.7.1 1.3.3 1.7 0 .3-.2.5-.8.7-1.3.9-.2 1.5-.4 1.8-.8.3-.4.1-.9-.4-1.1-1.7-.6-2.8-1.9-3.1-3.1.4-.2 1-.4 1.5-.7.4-.2.5-.7.3-1-.2-.3-.7-.4-1-.2-.3.2-.8.3-1.3.1.1-.6.2-1.5.2-2.3 0-2.7-2-4.6-4.6-4.6Z"
            />
          </svg>
        );
      case 'linkedin':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M6.5 8.5a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6ZM4.9 10h3.2v9.5H4.9V10Zm5.2 0h3v1.3h.1c.5-.9 1.6-1.6 3.1-1.6 3.1 0 3.8 2 3.8 4.7v5.1h-3.2V15c0-1.1 0-2.5-1.5-2.5s-1.8 1.2-1.8 2.4v4.6h-3.5V10Z"
            />
          </svg>
        );
      case 'threads':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16.5 9.2c-.3-2.3-1.9-3.7-4.4-3.7-2.8 0-4.8 2-4.8 5.2v2.6c0 3.2 2 5.2 4.9 5.2 2.2 0 3.8-.9 4.6-2.4" />
            <path d="M14.7 12.2c0-1.7-1.1-2.8-2.7-2.8-1.5 0-2.6 1.1-2.6 2.6 0 1.6 1.1 2.6 2.6 2.6 1.7 0 2.7-1.1 2.7-2.4Zm0 0c.2 1.8 1.2 2.7 2.4 2.7 1.3 0 2.2-1 2.2-2.9 0-3.8-2.9-6.5-7-6.5" />
          </svg>
        );
      case 'pinterest':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12.2 3C7.2 3 4.5 6.4 4.5 9.7c0 1.8.8 3.4 2.2 4 .2.1.4 0 .4-.2l.3-1.2c.1-.2 0-.3-.1-.5-.5-.6-.8-1.4-.8-2.3 0-2.9 2.2-5.4 5.6-5.4 3 0 4.8 1.8 4.8 4.4 0 3.2-1.5 5.9-3.7 5.9-1.2 0-2.1-1-1.8-2.2.3-1.4 1-2.9 1-3.9 0-.9-.5-1.6-1.5-1.6-1.2 0-2.2 1.2-2.2 2.9 0 1 .4 1.8.4 1.8l-1.5 6.2c-.4 1.7-.1 3.7 0 3.9 0 .1.2.2.3.1.1-.2 1.7-2.2 2.2-4l.8-3.1c.5.9 1.8 1.6 3.1 1.6 4.1 0 6.8-3.7 6.8-8.5C20.2 6.1 16.8 3 12.2 3Z"
            />
          </svg>
        );
      case 'twitch':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M4.5 3 3 6.8V19h4.8v2.2h2.3l2.2-2.2h3.5L21 13.8V3H4.5Zm14.7 9.9-2.8 2.8H12l-2.3 2.3v-2.3H6.4V4.8h12.8v8.1Zm-3.6-5.3v4.5h-1.8V7.6h1.8Zm-4.5 0v4.5H9.3V7.6h1.8Z"
            />
          </svg>
        );
      case 'discord':
        return (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M19.5 6.2A14.5 14.5 0 0 0 15.8 5l-.2.4a13.4 13.4 0 0 1 3.4 1.7 11.4 11.4 0 0 0-7-1.4 11.4 11.4 0 0 0-7 1.4A13.4 13.4 0 0 1 8.4 5.4L8.2 5a14.5 14.5 0 0 0-3.7 1.2C2.2 9.7 1.6 13.1 1.9 16.5a14.8 14.8 0 0 0 4.5 2.3l1-1.6c-.5-.2-1-.5-1.5-.8.1-.1.3-.2.4-.3 2.9 1.3 6.1 1.3 9 0l.4.3c-.5.3-1 .6-1.5.8l1 1.6a14.8 14.8 0 0 0 4.5-2.3c.4-3.9-.6-7.3-2.2-10.3ZM9.4 14.4c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Zm5.2 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Z"
            />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 0 0 18M12 3a14 14 0 0 1 0 18" />
          </svg>
        );
    }
  }

  return (
    <span
      className={`social-platform-icon is-${size}`}
      style={{ background: meta.bg, color: meta.color }}
      aria-hidden="true"
    >
      {renderSvg()}
    </span>
  );
}
