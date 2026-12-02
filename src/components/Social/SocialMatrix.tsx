import React, { useState } from 'react';
import {
  VscRepo,
  VscStarFull,
  VscHistory,
  VscCircleFilled,
  VscLinkExternal,
  VscPulse,
} from 'react-icons/vsc';
import { useSocialDataUplink, TelemetryNode } from './useSocialDataUplink';
import { useFilteredTiles } from './useFilteredTiles';
import { useIsMobile } from '../../hooks/useIsMobile';
import { colors } from '../../theme/colors';
import './SocialMatrix.css';
import {
  SiGithub,
  SiSubstack,
  SiDevdotto,
  SiLinkedin,
  SiMedium,
  SiGitlab,
  SiDuolingo,
  SiX,
  SiVenmo,
  SiReddit,
  SiSteam,
  SiEpicgames,
  SiStackoverflow,
  SiDigitalocean,
  SiNamecheap,
  SiLeetcode,
  SiMeetup,
  SiMonkeytype,
} from 'react-icons/si';
import { TbBrandZwift } from 'react-icons/tb';

const IconMap: Record<string, React.ReactNode> = {
  github: <SiGithub />,
  gitlab: <SiGitlab />,
  digitalocean: <SiDigitalocean />,
  leetcode: <SiLeetcode />,
  namecheap: <SiNamecheap />,
  devto: <SiDevdotto />,
  stackoverflow: <SiStackoverflow />,
  linkedin: <SiLinkedin />,
  twitter: <SiX />,
  substack: <SiSubstack />,
  reddit: <SiReddit />,
  medium: <SiMedium />,
  meetup: <SiMeetup />,
  steam: <SiSteam />,
  epic: <SiEpicgames />,
  zwift: <TbBrandZwift />,
  duolingo: <SiDuolingo />,
  monkeytype: <SiMonkeytype />,
  venmo: <SiVenmo />,
};

interface SocialMatrixProps {
  lightMode: boolean;
}

const DEFAULT_NODE: TelemetryNode = {
  status: 'OFFLINE',
  code: 0,
  auth: 'STANDBY',
  main: 'Connecting to feed...',
  sub: '',
};

export default function SocialMatrix({ lightMode }: SocialMatrixProps): React.JSX.Element {
  const telemetry = useSocialDataUplink();
  const [activeFilter, setActiveFilter] = useState<string>('ALL');
  const processedTiles = useFilteredTiles(activeFilter, telemetry);
  const isMobile = useIsMobile();

  const theme = {
    cardBg: lightMode ? 'rgba(255, 255, 255, 0.92)' : 'rgba(16, 19, 26, 0.88)',
    heroBg: lightMode
      ? '#ffffff'
      : 'linear-gradient(145deg, rgba(22, 27, 38, 0.96), rgba(12, 15, 22, 0.96))',
    border: lightMode ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.1)',
    accent: lightMode ? '#d96500' : colors.primary,
    secondary: lightMode ? '#0284c7' : colors.cyberCyan,
  };

  return (
    <div
      className="bento-wrapper"
      style={
        {
          '--theme-border': theme.border,
          '--theme-accent': theme.accent,
          '--theme-secondary': theme.secondary,
        } as React.CSSProperties
      }
    >
      <header className="bento-intro">
        <p className="bento-subtitle">
          Live dispatches &amp; digital outposts — most recent activity surfaces first. Tap any island to connect.
        </p>
      </header>

      <nav className="matrix-filters" aria-label="Filter digital channels">
        {['ALL', 'SOCIAL', 'TECH', 'GAMES', 'LEARNING', 'DONATE'].map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={activeFilter === cat}
            onClick={() => setActiveFilter(cat)}
            className={activeFilter === cat ? 'active' : ''}
          >
            {cat}
          </button>
        ))}
      </nav>

      <div className="bento-grid">
        {processedTiles.map(
          (tile: { id: string; url: string; iconName: string; name: string }, index: number) => {
            const rawNode = telemetry[tile.id];
            const liveData: TelemetryNode =
              typeof rawNode === 'object' && rawNode !== null
                ? (rawNode as TelemetryNode)
                : DEFAULT_NODE;

            const isOnline = liveData.status === 'ONLINE';
            const total = processedTiles.length;

            // Top row asymmetry: Hero is index 0; alternates Left vs Right placement based on active platform
            const heroOnRight = isOnline && total >= 2 && tile.id.length % 2 === 1;
            const isHero = index === 0 && isOnline;

            // Closing row asymmetry: In a 3-column desktop grid, if the final row only has 2 items,
            // stretch the final tile to span 2 so the grid finishes flush on a Small + Big pair
            const effectiveUnitsBeforeLast = total > 1 ? total : 0;
            const hasTwoItemClosingRow = total >= 3 && effectiveUnitsBeforeLast % 3 === 2;
            const isTailWide = index === total - 1 && hasTwoItemClosingRow;

            const spanClass = isHero
              ? `bento-hero bento-span-2 ${heroOnRight ? 'bento-hero-right' : ''}`
              : isTailWide
              ? 'bento-span-2 bento-tail-wide'
              : '';

            const resolvedUrl = tile.id === 'substack' ? 'https://substack.com/@sodvm' : tile.url;

            return (
              <a
                key={tile.id}
                href={resolvedUrl}
                target={isMobile ? undefined : '_blank'}
                rel={isMobile ? undefined : 'noreferrer'}
                className={`bento-tile ${spanClass} ${
                  isOnline ? 'tile-online' : 'tile-standby'
                }`}
                style={{
                  background: isHero ? theme.heroBg : theme.cardBg,
                  borderColor: isHero ? theme.accent : theme.border,
                }}
              >
                <div className="tile-header">
                  <span
                    className="tile-icon"
                    style={{ color: isOnline ? theme.accent : theme.secondary }}
                  >
                    {IconMap[tile.iconName] || <VscCircleFilled />}
                  </span>
                  <div className="tile-label">
                    <span className="label-name">{tile.name}</span>
                    <span className="label-status">
                      {isOnline ? (
                        <>
                          <VscPulse style={{ color: '#10b981' }} /> LATEST • {liveData.relativeTime || 'LIVE'}
                        </>
                      ) : (
                        liveData.auth
                      )}
                    </span>
                  </div>
                  <span className="tile-launch-icon" aria-hidden="true">
                    <VscLinkExternal />
                  </span>
                </div>

                <div className="tile-body">
                  {tile.id === 'github' && isOnline ? (
                    <div className="github-native-content">
                      <div className="gh-identity-row">
                        <div className="gh-repo-main">
                          <VscRepo className="gh-repo-icon" />
                          <span className="gh-repo-name">{liveData.sub}</span>
                        </div>
                        <span className="gh-privacy-tag">PUBLIC REPO</span>
                      </div>

                      <div className="gh-commit-row">
                        <VscHistory className="gh-history-icon" />
                        <span className="gh-commit-msg">{liveData.main}</span>
                      </div>

                      <div className="gh-metrics-row">
                        <span className="metric-item">
                          <VscCircleFilled style={{ color: '#f1e05a' }} />{' '}
                          {liveData.language || 'TYPESCRIPT'}
                        </span>
                        <span className="metric-item">
                          <VscStarFull /> {liveData.stars || 0}
                        </span>
                        <span className="metric-item">24H EVENTS: {liveData.velocity || 0}</span>
                        <span className="metric-item">REPOS: {liveData.repos || 0}</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="main-text">{liveData.main || 'Connecting...'}</div>
                      <div className="sub-text">{liveData.sub}</div>
                    </>
                  )}
                </div>

                <div className="tile-footer">
                  <span>{isHero ? 'MOST RECENT ACTIVITY' : isOnline ? 'LIVE STREAM' : 'PROFILE OUTPOST'}</span>
                  <span>{isMobile ? 'OPEN IN APP →' : 'OPEN CHANNEL →'}</span>
                </div>
              </a>
            );
          }
        )}
      </div>
    </div>
  );
}