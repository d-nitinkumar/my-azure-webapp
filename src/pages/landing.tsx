import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Compass,
  Globe2,
  Network,
  UsersRound,
} from "lucide-react";
import { useEffect, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Link } from "wouter";
import { EmailSignInForm } from "../authentication/components/email-sign-in-form";
import { ensureForegroundContrast, mixWithWhite } from "../branding/contrast";
import { brandingConfig, resolveBrandAsset } from "../branding/branding";
import "./landing.css";

function NetworkArtwork({
  primaryColor,
  accentColor,
}: {
  primaryColor: string;
  accentColor: string;
}) {
  return (
    <svg className="landing-network-art" viewBox="0 0 720 680" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="landing-orbit-stroke" x1="108" y1="82" x2="580" y2="594" gradientUnits="userSpaceOnUse">
          <stop stopColor={accentColor} stopOpacity=".78" />
          <stop offset=".52" stopColor={primaryColor} stopOpacity=".48" />
          <stop offset="1" stopColor={primaryColor} stopOpacity=".14" />
        </linearGradient>
        <radialGradient id="landing-core-fill" cx="0" cy="0" r="1" gradientTransform="matrix(204 198 -190 196 351 335)" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F8FBFD" />
          <stop offset="1" stopColor="#E8F0F6" />
        </radialGradient>
        <pattern id="landing-dot-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill={primaryColor} fillOpacity=".2" />
        </pattern>
      </defs>
      <circle cx="360" cy="340" r="286" fill="url(#landing-dot-grid)" opacity=".44" />
      <circle cx="360" cy="340" r="246" stroke="url(#landing-orbit-stroke)" strokeWidth="1.2" />
      <circle cx="360" cy="340" r="190" stroke={primaryColor} strokeOpacity=".35" strokeDasharray="3 9" />
      <ellipse cx="360" cy="340" rx="278" ry="122" transform="rotate(-34 360 340)" stroke="url(#landing-orbit-stroke)" strokeWidth="1.4" />
      <ellipse cx="360" cy="340" rx="260" ry="110" transform="rotate(42 360 340)" stroke={primaryColor} strokeOpacity=".4" />
      <path d="M112 456 232 388 310 222 442 172 572 238M232 388l199 120 141-65M310 222l150 206 112-190M158 251l152-29 78 232 184 43" stroke={primaryColor} strokeOpacity=".56" strokeWidth="1.25" />
      <path d="m112 456 47-205 151-29 132-50 130 66 130 105-42 200-199 45-199-120-120-12Z" stroke={accentColor} strokeOpacity=".56" strokeWidth="1" />
      <circle cx="360" cy="340" r="136" fill="url(#landing-core-fill)" stroke={primaryColor} strokeOpacity=".24" strokeWidth="1.2" />
      <circle cx="360" cy="340" r="108" stroke={accentColor} strokeOpacity=".48" />
      <path d="m360 287 46 27v53l-46 27-46-27v-53l46-27Z" stroke={primaryColor} strokeWidth="1.4" />
      <path d="M360 287v107m-46-80 92 53m0-53-92 53" stroke={primaryColor} strokeOpacity=".64" strokeWidth="1" />
      <circle cx="360" cy="340" r="21" stroke={accentColor} strokeWidth="1.4" />
      <circle cx="360" cy="340" r="5" fill={accentColor} />
      <circle cx="112" cy="456" r="7" fill={accentColor} stroke="#F1F6FA" strokeWidth="4" />
      <circle cx="232" cy="388" r="6" fill={primaryColor} stroke="#F1F6FA" strokeWidth="4" />
      <circle cx="310" cy="222" r="7" fill={accentColor} stroke="#F1F6FA" strokeWidth="4" />
      <circle cx="442" cy="172" r="6" fill={primaryColor} stroke="#F1F6FA" strokeWidth="4" />
      <circle cx="572" cy="238" r="8" fill={accentColor} stroke="#F1F6FA" strokeWidth="4" />
      <circle cx="572" cy="443" r="6" fill={primaryColor} stroke="#F1F6FA" strokeWidth="4" />
      <circle cx="431" cy="508" r="7" fill={accentColor} stroke="#F1F6FA" strokeWidth="4" />
      <circle cx="158" cy="251" r="5" fill={primaryColor} stroke="#F1F6FA" strokeWidth="3" />
      <circle cx="460" cy="428" r="5" fill={primaryColor} stroke="#F1F6FA" strokeWidth="3" />
      <circle cx="112" cy="456" r="20" stroke={accentColor} strokeOpacity=".42" />
      <circle cx="572" cy="238" r="22" stroke={accentColor} strokeOpacity=".36" />
    </svg>
  );
}

function SectionEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="landing-eyebrow">
      <span aria-hidden="true" />
      {children}
    </p>
  );
}

function JoinCommunityLink({
  children,
  className,
  onJoinCommunity,
  testId,
}: {
  children: ReactNode;
  className: string;
  onJoinCommunity?: () => void;
  testId?: string;
}) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      !onJoinCommunity ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    onJoinCommunity();
  };

  return (
    <Link
      href="/?registration=1"
      className={className}
      onClick={handleClick}
      aria-haspopup={onJoinCommunity ? "dialog" : undefined}
      data-testid={testId}
    >
      {children}
    </Link>
  );
}

export function LandingPage({
  onJoinCommunity,
}: {
  onJoinCommunity?: () => void;
} = {}) {
  useEffect(() => {
    if (window.location.hash !== "#member-login-email") return;
    requestAnimationFrame(() => {
      document.getElementById("member-login-email")?.focus();
    });
  }, []);

  const primaryColor = brandingConfig.primaryColor;
  const accentColor = brandingConfig.accentColor;
  const pageStyle = {
    "--landing-primary": primaryColor,
    "--landing-accent": accentColor,
    "--landing-primary-soft": mixWithWhite(primaryColor, 0.88),
    "--landing-primary-pale": mixWithWhite(primaryColor, 0.95),
    "--landing-primary-border": mixWithWhite(primaryColor, 0.72),
    "--landing-accent-text": ensureForegroundContrast(accentColor, "#F1F6FA").color,
  } as CSSProperties;

  return (
    <div className="landing-page" style={pageStyle}>
      <header className="landing-header">
        <div className="landing-wrap landing-header__inner">
          <Link
            href="/"
            aria-label={`${brandingConfig.organizationName} home`}
            className="landing-brand"
            data-testid="link-landing-brand"
          >
            <img src={resolveBrandAsset(brandingConfig.logoPath)} alt={brandingConfig.organizationName} />
          </Link>
          <nav className="landing-nav" aria-label="Main navigation and member sign-in">
            <a href="#community" data-testid="link-about-community">The community</a>
            <a href="#how-it-works" data-testid="link-how-it-works">How it works</a>
            <EmailSignInForm className="landing-header-signin" />
          </nav>
          <JoinCommunityLink
            className="landing-nav__join"
            onJoinCommunity={onJoinCommunity}
            testId="link-landing-join-header"
          >
            Join the community <ArrowRight size={14} aria-hidden="true" />
          </JoinCommunityLink>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-wrap landing-hero__grid">
            <div className="landing-hero__copy">
              <SectionEyebrow>A global network, rooted in purpose</SectionEyebrow>
              <h1 className="landing-display">
                Exceptional students.
                <em>A community for life.</em>
              </h1>
              <p className="landing-hero__intro">
                The {brandingConfig.shortName} experience is bigger than a scholarship. A place for
                Scholars and Alumni to find each other, share what they know, and keep growing—together.
              </p>
              <div className="landing-actions">
                <JoinCommunityLink
                  className="landing-button"
                  onJoinCommunity={onJoinCommunity}
                  testId="link-landing-join"
                >
                  Join the {brandingConfig.shortName} community <ArrowRight size={16} aria-hidden="true" />
                </JoinCommunityLink>
                <a href="#member-login-email" className="landing-text-link" data-testid="link-landing-member-login">
                  Member login <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              </div>
              <div className="landing-note">
                <span className="landing-note__mark"><Globe2 size={15} aria-hidden="true" /></span>
                For current Scholars and Alumni, wherever life takes you.
              </div>
            </div>
            <div
              className="landing-art"
              role="img"
              aria-label="Abstract network diagram showing connections across a global academic community"
            >
              <NetworkArtwork primaryColor={primaryColor} accentColor={accentColor} />
              <span className="landing-art__label landing-art__label--one">Ideas in motion</span>
              <span className="landing-art__label landing-art__label--two">Connection across chapters</span>
              <span className="landing-art__caption">
                A constellation of lived experience, shared knowledge, and new possibilities.
              </span>
            </div>
          </div>
          <a className="landing-scroll" href="#community">
            Explore the community <ArrowDownRight size={13} aria-hidden="true" />
          </a>
        </section>

        <section className="landing-community" id="community">
          <div className="landing-wrap landing-community__grid">
            <div>
              <SectionEyebrow>Belonging, built over time</SectionEyebrow>
              <h2 className="landing-display">
                Good things happen when {brandingConfig.shortName} people connect.
              </h2>
              <p className="landing-community__intro">
                Different paths. Shared perspective. A network that becomes more meaningful with every conversation.
              </p>
              <JoinCommunityLink className="landing-inline-link" onJoinCommunity={onJoinCommunity}>
                Find your place here <ArrowRight size={15} aria-hidden="true" />
              </JoinCommunityLink>
            </div>
            <div className="landing-principles">
              <article className="landing-principle">
                <div className="landing-principle__top">
                  <span>01 / PEOPLE</span>
                  <span className="landing-principle__icon"><UsersRound size={18} aria-hidden="true" /></span>
                </div>
                <h3>Find your people</h3>
                <p>Meet Scholars and Alumni who share your interests, questions, and sense of possibility.</p>
              </article>
              <article className="landing-principle">
                <div className="landing-principle__top">
                  <span>02 / EXCHANGE</span>
                  <span className="landing-principle__icon"><Network size={18} aria-hidden="true" /></span>
                </div>
                <h3>Keep the conversation going</h3>
                <p>Trade advice, celebrate milestones, and make the kind of connections that stay with you.</p>
              </article>
              <article className="landing-principle">
                <div className="landing-principle__top">
                  <span>03 / POSSIBILITY</span>
                  <span className="landing-principle__icon"><Compass size={18} aria-hidden="true" /></span>
                </div>
                <h3>Make what’s next yours</h3>
                <p>Explore gatherings, resources, and opportunities shaped around the journeys Scholars take.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-journey" id="how-it-works">
          <div className="landing-wrap landing-journey__grid">
            <div>
              <SectionEyebrow>One community, many chapters</SectionEyebrow>
              <h2 className="landing-display">
                The {brandingConfig.shortName} story doesn’t stop at graduation.
              </h2>
              <p className="landing-journey__copy">
                From your first Scholar connections to the people you’ll call years from now, the community grows with you.
                Come as you are; bring what you’ve learned.
              </p>
              <div className="landing-chapters">
                <span>Current Scholars</span>
                <span>{brandingConfig.shortName} Alumni</span>
                <span>Everywhere you’re headed</span>
              </div>
              <JoinCommunityLink className="landing-inline-link" onJoinCommunity={onJoinCommunity}>
                Continue your {brandingConfig.shortName} journey <ArrowRight size={15} aria-hidden="true" />
              </JoinCommunityLink>
            </div>
            <div
              className="landing-map-card"
              role="img"
              aria-label="Abstract diagram of Scholar and Alumni connections extending across the community"
            >
              <span className="landing-map-card__coord">COMMUNITY / 01—∞</span>
              <span className="landing-map-card__orbit" />
              <span className="landing-map-card__orbit landing-map-card__orbit--second" />
              <span className="landing-map-card__node landing-map-card__node--one" />
              <span className="landing-map-card__node landing-map-card__node--two" />
              <span className="landing-map-card__node landing-map-card__node--three" />
              <span className="landing-map-card__node landing-map-card__node--four" />
              <span className="landing-map-card__node landing-map-card__node--five" />
              <div className="landing-map-card__center">
                <div><Network size={22} aria-hidden="true" /><small>{brandingConfig.shortName}, together</small></div>
              </div>
              <div className="landing-map-card__key">
                <span><i />Scholar</span>
                <span><i />Alumni</span>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-gather">
          <div className="landing-wrap landing-gather__inner">
            <div className="landing-gather__heading">
              <div>
                <SectionEyebrow>Make room for what’s next</SectionEyebrow>
                <h2 className="landing-display">A little closer, a little more connected.</h2>
              </div>
              <p>
                A thoughtful home base for the people, ideas, and moments that make the {brandingConfig.shortName} network feel like yours.
              </p>
            </div>
            <div className="landing-gather__panels">
              <article className="landing-panel">
                <span className="landing-panel__mark"><CalendarDays size={20} aria-hidden="true" /></span>
                <div className="landing-panel__content">
                  <div className="landing-panel__kicker">Gather, learn, celebrate</div>
                  <h3>Find the moments that bring us together.</h3>
                  <p>
                    Reconnect at a {brandingConfig.shortName} gathering, join a conversation, or discover a new way to show up for one another.
                  </p>
                  <a href="#member-login-email" className="landing-panel__link">
                    Explore member events <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </div>
              </article>
              <article className="landing-panel landing-panel--secondary">
                <span className="landing-panel__mark"><BookOpen size={20} aria-hidden="true" /></span>
                <div className="landing-panel__content">
                  <div className="landing-panel__kicker">Shared knowledge</div>
                  <h3>What you learn can open a door for someone else.</h3>
                  <p>
                    Pass along the perspective that helped you. Find insight from people who have walked a similar path.
                  </p>
                  <JoinCommunityLink className="landing-panel__link" onJoinCommunity={onJoinCommunity}>
                    Join the community <ArrowRight size={14} aria-hidden="true" />
                  </JoinCommunityLink>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-access" id="member-access">
          <div className="landing-wrap landing-access__inner">
            <div>
              <SectionEyebrow>Your next conversation starts here</SectionEyebrow>
              <h2 className="landing-display">A network for every chapter ahead.</h2>
              <p className="landing-access__copy">
                Join the Scholars and Alumni who make the {brandingConfig.shortName} community a source of perspective,
                connection, and possibility—long after the scholarship.
              </p>
              <div className="landing-actions">
                <JoinCommunityLink
                  className="landing-button"
                  onJoinCommunity={onJoinCommunity}
                  testId="link-bottom-join"
                >
                  Join the community <ArrowRight size={16} aria-hidden="true" />
                </JoinCommunityLink>
                <a href="#member-login-email" className="landing-text-link">
                  Already a member? Member login <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
            <EmailSignInForm
              idPrefix="member-access"
              variant="panel"
              showAuthError={false}
              className="landing-email-card"
              panelHint={(
                <>
                  For current Scholars and Alumni. New to the community?{" "}
                  <JoinCommunityLink className="" onJoinCommunity={onJoinCommunity}>
                    Start with membership.
                  </JoinCommunityLink>
                </>
              )}
            />
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-wrap">
          <div className="landing-footer__top">
            <Link
              href="/"
              className="landing-footer__brand"
              aria-label={`${brandingConfig.organizationName} home`}
            >
              <img src={resolveBrandAsset(brandingConfig.logoPath)} alt={brandingConfig.organizationName} />
            </Link>
            <nav className="landing-footer__nav" aria-label="Footer navigation">
              <a href="#community">Our community</a>
              <a href="#how-it-works">How it works</a>
              <a href="#member-login-email">Member login</a>
              <JoinCommunityLink className="" onJoinCommunity={onJoinCommunity}>Join</JoinCommunityLink>
            </nav>
          </div>
          <div className="landing-footer__bottom">
            <span>Exceptional students. A community for life.</span>
            <span>© {new Date().getFullYear()} {brandingConfig.organizationName}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
