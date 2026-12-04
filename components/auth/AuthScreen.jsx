'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { APP_CONFIG } from '@/lib/constants';
import styles from './AuthScreen.module.css';

const NOIR_PURPLE_PARTICLES = [
  { bg: '#FAF5FF', glow: 'rgba(250, 245, 255, 0.5)' }, // off-white
  { bg: '#C084FC', glow: 'rgba(168, 85, 247, 0.5)' }, // soft amethyst purple
  { bg: '#A855F7', glow: 'rgba(147, 51, 234, 0.45)' }, // vibrant purple
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function CascadeWords({ text, baseDelay = 0, step = 22, className = '' }) {
  const words = text.split(' ');
  return words.map((word, idx) => (
    <React.Fragment key={`${word}-${idx}`}>
      <span
        className={`${styles.fadeCascadeWord} ${className}`.trim()}
        style={{ '--cascade-delay': `${baseDelay + idx * step}ms` }}
      >
        {word}
      </span>
      {idx < words.length - 1 ? ' ' : ''}
    </React.Fragment>
  ));
}

export default function AuthScreen() {
  const {
    signInWithPassword,
    signUpWithPassword,
    resendVerificationEmail,
    sendPasswordResetEmail,
  } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState('');
  const [linkCooldown, setLinkCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  // Refs for scoped ambient + interactive particle effects and sphere parallax
  const particlesContainerRef = useRef(null);
  const sphereParallaxRefs = useRef([]);

  useEffect(() => {
    const container = particlesContainerRef.current;
    if (!container) return undefined;

    let isMounted = true;
    const activeTimers = new Set();
    const particleCount = 120;
    let lastTrailTime = 0;

    const scheduleTimer = (fn, delayMs) => {
      const id = setTimeout(() => {
        activeTimers.delete(id);
        if (isMounted) fn();
      }, delayMs);
      activeTimers.add(id);
      return id;
    };

    const applyNoirPurpleTint = (particle) => {
      const tint = NOIR_PURPLE_PARTICLES[Math.floor(Math.random() * NOIR_PURPLE_PARTICLES.length)];
      particle.style.background = tint.bg;
      particle.style.boxShadow = `0 0 6px ${tint.glow}`;
    };

    const resetParticle = (particle) => {
      const posX = Math.random() * 100;
      const posY = Math.random() * 100;
      particle.style.transition = 'none';
      particle.style.left = `${posX}%`;
      particle.style.top = `${posY}%`;
      particle.style.opacity = '0';
      return { x: posX, y: posY };
    };

    const animateParticle = (particle, isInitial = false) => {
      if (!isMounted) return;
      const pos = resetParticle(particle);
      const duration = Math.random() * 10 + 10; // 10-20s
      const delay = isInitial ? Math.random() * 1.5 : Math.random() * 4;

      scheduleTimer(() => {
        particle.style.transition = `all ${duration}s linear`;
        particle.style.opacity = String(Math.random() * 0.34 + 0.18);

        const moveX = pos.x + (Math.random() * 20 - 10);
        const moveY = pos.y - Math.random() * 30;

        particle.style.left = `${moveX}%`;
        particle.style.top = `${moveY}%`;

        scheduleTimer(() => {
          animateParticle(particle, false);
        }, duration * 1000);
      }, delay * 1000);
    };

    // Create 120 black-noir purple/white ambient particles
    for (let i = 0; i < particleCount; i += 1) {
      const particle = document.createElement('div');
      particle.className = styles.particle;
      const size = Math.random() * 3 + 1;
      particle.style.width = `${size}px`;
      particle.style.height = `${size}px`;
      applyNoirPurpleTint(particle);
      resetParticle(particle);
      container.appendChild(particle);
      animateParticle(particle, true);
    }

    // Interactive mouse-trail particles + subtle sphere parallax
    const handleMouseMove = (e) => {
      if (!isMounted) return;

      const now = Date.now();
      const moveX = (e.clientX / window.innerWidth - 0.5) * 14;
      const moveY = (e.clientY / window.innerHeight - 0.5) * 14;

      sphereParallaxRefs.current.forEach((layer, idx) => {
        if (!layer) return;
        const depthFactor = idx === 0 ? 1 : idx === 1 ? -0.8 : 0.6;
        layer.style.transform = `translate3d(${moveX * depthFactor}px, ${moveY * depthFactor}px, 0)`;
      });

      if (now - lastTrailTime < 28 || container.childElementCount > 185) {
        return;
      }
      lastTrailTime = now;

      const mouseX = (e.clientX / window.innerWidth) * 100;
      const mouseY = (e.clientY / window.innerHeight) * 100;

      const trailParticle = document.createElement('div');
      trailParticle.className = styles.particle;
      const size = Math.random() * 4 + 2;
      trailParticle.style.width = `${size}px`;
      trailParticle.style.height = `${size}px`;
      applyNoirPurpleTint(trailParticle);
      trailParticle.style.left = `${mouseX}%`;
      trailParticle.style.top = `${mouseY}%`;
      trailParticle.style.opacity = '0.6';
      container.appendChild(trailParticle);

      scheduleTimer(() => {
        trailParticle.style.transition = 'all 2s ease-out';
        trailParticle.style.left = `${mouseX + (Math.random() * 10 - 5)}%`;
        trailParticle.style.top = `${mouseY + (Math.random() * 10 - 5)}%`;
        trailParticle.style.opacity = '0';

        scheduleTimer(() => {
          trailParticle.remove();
        }, 2000);
      }, 10);
    };

    document.addEventListener('mousemove', handleMouseMove, { passive: true });

    return () => {
      isMounted = false;
      document.removeEventListener('mousemove', handleMouseMove);
      activeTimers.forEach((id) => clearTimeout(id));
      activeTimers.clear();
      container.innerHTML = '';
    };
  }, []);

  // Read OAuth / callback query or hash errors, ?mode=forgot, and ?reset=success cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const urlMode = params.get('mode');
    const resetStatus = params.get('reset');
    const verifiedStatus = params.get('verified');
    const authError =
      params.get('auth_error') ||
      params.get('error_description') ||
      hashParams.get('error_description') ||
      hashParams.get('error');

    if (urlMode === 'forgot') {
      setMode('forgot');
    }
    if (resetStatus === 'success') {
      setMode('login');
      setSuccessNotice('Password changed! Sign in below with your email and new password.');
    } else if (verifiedStatus === '1') {
      setMode('login');
      setSuccessNotice('Email verified! Your Connor account is active — sign in below with your email and password.');
    }
    if (authError) {
      const normalized = authError.toLowerCase();
      setErrorMessage(
        normalized.includes('invalid or has expired')
          ? 'This email link is invalid or was already used (some email apps pre-scan links). Please request a fresh link.'
          : authError
      );
    }

    if (urlMode || resetStatus || verifiedStatus || params.get('auth_error') || params.get('error_description') || hashParams.get('error')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Cooldown timer for resending confirmation, sign-in, or password-reset links
  useEffect(() => {
    if (linkCooldown <= 0) return undefined;
    const timer = setTimeout(() => setLinkCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [linkCooldown]);

  // Auto-clear error when user modifies any input
  const handleInputChange = (setter) => (e) => {
    setter(e.target.value);
    if (errorMessage) {
      setErrorMessage('');
    }
  };

  // Switch between login, registration, and forgot-password cleanly
  const switchMode = (targetMode) => {
    setMode(targetMode);
    setErrorMessage('');
    setSuccessNotice('');
    setPendingConfirmationEmail('');
  };

  // Resend one-time confirmation email for pending signup
  const handleResendConfirmation = async () => {
    const targetEmail = (pendingConfirmationEmail || email).trim().toLowerCase();
    if (!targetEmail || linkCooldown > 0) return;

    setResendingConfirmation(true);
    setErrorMessage('');

    try {
      const result = await resendVerificationEmail(targetEmail);
      if (!result.success) {
        setErrorMessage(result.error || 'Could not resend confirmation link.');
      } else {
        setSuccessNotice(result.message);
        setLinkCooldown(30);
      }
    } catch (err) {
      setErrorMessage(err?.message || 'Failed to resend confirmation link.');
    } finally {
      setResendingConfirmation(false);
    }
  };

  // Validate and submit form (auth, one-time links & forgot password)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessNotice('');
    setPendingConfirmationEmail('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (mode === 'forgot') {
      if (!cleanEmail) {
        setErrorMessage('Please enter your email address.');
        return;
      }
      if (!EMAIL_REGEX.test(cleanEmail)) {
        setErrorMessage('Please enter a valid email address (e.g. your.name@gmail.com).');
        return;
      }

      setSubmitting(true);
      try {
        const result = await sendPasswordResetEmail(cleanEmail);
        if (!result.success) {
          setErrorMessage(result.error || 'Could not send reset link.');
        } else {
          setSuccessNotice(result.message);
          setLinkCooldown(30);
        }
      } catch (err) {
        setErrorMessage(err?.message || 'Unexpected error sending reset email.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      const cleanName = name.trim();
      if (!cleanName) {
        setErrorMessage('Please enter your full name.');
        return;
      }
      if (cleanName.length < 2) {
        setErrorMessage('Name must be at least 2 characters long.');
        return;
      }
    }

    if (!cleanEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMessage('Please enter a valid email address (e.g. your.name@gmail.com).');
      return;
    }

    if (!cleanPassword) {
      setErrorMessage('Please enter your password.');
      return;
    }

    if (cleanPassword.length < 6) {
      setErrorMessage('Password must contain at least 6 characters.');
      return;
    }

    if (mode === 'register') {
      if (cleanPassword !== confirmPassword.trim()) {
        setErrorMessage('Passwords do not match. Please verify both fields.');
        return;
      }
    }

    setSubmitting(true);

    try {
      if (mode === 'login') {
        const result = await signInWithPassword({
          email: cleanEmail,
          password: cleanPassword,
        });

        if (!result.success) {
          setErrorMessage(result.error || 'Failed to sign in. Please verify your credentials.');
          if (result.needsEmailConfirmation && result.email) {
            setPendingConfirmationEmail(result.email);
          }
        }
      } else {
        const result = await signUpWithPassword({
          name: name.trim(),
          email: cleanEmail,
          password: cleanPassword,
        });

        if (!result.success) {
          setErrorMessage(result.error || 'Failed to create account.');
        } else if (result.requiresEmailVerification) {
          setSuccessNotice(result.message);
          setPendingConfirmationEmail(result.email || cleanEmail);
          setLinkCooldown(30);
          setPassword('');
          setConfirmPassword('');
          setMode('login');
        } else if (result.message) {
          setSuccessNotice(result.message);
          setMode('login');
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`${styles.authRoot} ${styles.minimalRound} selection:bg-[#9333EA]/35 selection:text-[#F3E8FF]`}>
      {/* Scoped Obsidian & Luminous Purple Animated "Bends the Light" Backdrop + Floating Particles */}
      <div className={styles.gradientBackground} aria-hidden="true">
        <div
          ref={(el) => {
            sphereParallaxRefs.current[0] = el;
          }}
          className={styles.sphereParallax}
        >
          <div className={styles.lightBeamSource} />
          <div className={styles.lightBeamOrigin}>
            <div className={styles.lightBeamCone} />
            <div className={styles.lightBeamCore} />
          </div>
        </div>

        <div
          ref={(el) => {
            sphereParallaxRefs.current[1] = el;
          }}
          className={styles.sphereParallax}
        >
          <div className={styles.planetHorizon}>
            <div className={styles.horizonHotspot} />
            <div className={styles.horizonSentinel}>
              <div className={styles.figureHalo} />
              <div className={styles.figureRays} />
              <svg
                viewBox="0 0 64 96"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className={styles.figureSvg}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="sentinelKeyRim" x1="18" y1="6" x2="52" y2="88" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="45%" stopColor="#E9D5FF" />
                    <stop offset="100%" stopColor="#A855F7" stopOpacity="0.45" />
                  </linearGradient>
                </defs>
                {/* Luminous rim-lit halo silhouette offset subtly toward top-right beam */}
                <path
                  d="M34 11C39 11 43 15 43 20C43 24.5 39.8 28 35.5 29L43.5 34.5C46.5 36.8 48.2 40.5 48.5 45L51 74L44.5 74L43 92H23L21.5 74L16 74L18.5 45C18.8 40.5 20.5 36.8 23.5 34.5L31.5 29C27.2 28 24 24.5 24 20C24 15 28 11 34 11Z"
                  fill="url(#sentinelKeyRim)"
                  opacity="0.72"
                  transform="translate(1.4, -0.8)"
                />
                {/* Deep obsidian foreground silhouette */}
                <path
                  d="M32 12C36.8 12 40.5 15.6 40.5 20.3C40.5 24.4 37.6 27.8 33.8 28.6L41.8 34.2C44.6 36.3 46.3 39.8 46.6 44.2L49 74L42.8 74L41.2 92H22.8L21.2 74L15 74L17.4 44.2C17.7 39.8 19.4 36.3 22.2 34.2L30.2 28.6C26.4 27.8 23.5 24.4 23.5 20.3C23.5 15.6 27.2 12 32 12Z"
                  fill="#050309"
                />
                {/* Razor rim highlight along crown, face, and right shoulder facing spotlight */}
                <path
                  d="M33.2 12.2C37.6 12.5 40.5 16 40.4 20.4C40.3 23.8 38.2 26.8 35.1 28.1M35.8 30.2L42.1 34.4C44.7 36.4 46.2 39.7 46.5 44L48.4 69"
                  stroke="#FAF5FF"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className={styles.gridOverlay} />
        <div className={styles.noiseOverlay} />
        <div ref={particlesContainerRef} className={styles.particlesContainer} />
      </div>

      {/* Main Responsive Split-Screen Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-10 my-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 xl:gap-16 items-center">
          {/* Left Column: Minimal Round Sans Hero with Text-Only Fade Cascade */}
          <div className="order-1 lg:col-span-7 lg:self-start lg:pt-2 lg:pr-8 text-center lg:text-left">
            {/* Minimal Eyebrow Tag */}
            <div className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#9333EA]/[0.12] border border-[#A855F7]/25 backdrop-blur-md mb-6 sm:mb-7">
              <span
                className={`${styles.fadeCascadeItem} text-[11px] font-normal tracking-[0.14em] uppercase text-[#E9D5FF]`}
                style={{ '--cascade-delay': '40ms' }}
              >
                AI Cybercrime Guidance Platform
              </span>
            </div>

            <h1 className={`${styles.minimalRoundDisplay} leading-[1.02]`}>
              <span
                className="block text-2xl sm:text-3xl lg:text-[2.25rem] font-light tracking-[-0.02em] text-zinc-300/95 mb-1.5"
              >
                <CascadeWords text="Calm defense," baseDelay={90} step={55} />
              </span>
              <span
                className="block text-[3.5rem] sm:text-[4.5rem] lg:text-[5rem] xl:text-[5.5rem] leading-[0.98] tracking-[-0.03em]"
              >
                <CascadeWords
                  text="Meet"
                  baseDelay={180}
                  step={55}
                  className="font-semibold text-white/95"
                />{' '}
                <CascadeWords
                  text={APP_CONFIG.name}
                  baseDelay={245}
                  step={55}
                  className={`font-light ${styles.heroHeading} pr-2`}
                />
              </span>
            </h1>

            {/* Subtle cool-purple horizontal accent rule */}
            <div className="w-20 h-[2px] rounded-full bg-gradient-to-r from-[#A855F7] via-[#C084FC] to-transparent mx-auto lg:mx-0 my-6 sm:my-7" />

            <p className={`text-base sm:text-lg xl:text-[1.18rem] font-light max-w-2xl mx-auto lg:mx-0 leading-[1.75] ${styles.heroSummary}`}>
              <CascadeWords
                text="Intelligent cybercrime triage built for speed and trust. Navigate UPI fraud, phishing threats, and compromised accounts with step-by-step guidance grounded in Indian cyber law—keeping your conversations private and your credentials strictly yours."
                baseDelay={360}
                step={18}
              />
            </p>

            {/* Clean Hairline-Separated Metric Strip (Visible on sm+ & Desktop) */}
            <div className="mt-8 sm:mt-10 pt-6 border-t border-[#A855F7]/15 hidden sm:flex flex-wrap items-center justify-center lg:justify-start gap-6 sm:gap-10 max-w-2xl mx-auto lg:mx-0">
              <div className={styles.fadeCascadeItem} style={{ '--cascade-delay': '780ms' }}>
                <div className={`${styles.minimalRoundDisplay} text-2xl sm:text-[1.75rem] font-semibold text-[#F3E8FF] tracking-[-0.02em] leading-none`}>53+</div>
                <div className="text-[11px] font-light text-[#A1A1AA] uppercase tracking-[0.1em] mt-1.5">
                  IT Act Provisions
                </div>
              </div>
              <div className="hidden sm:block h-7 w-px bg-[#A855F7]/20" />
              <div className={styles.fadeCascadeItem} style={{ '--cascade-delay': '880ms' }}>
                <div className={`${styles.minimalRoundDisplay} text-2xl sm:text-[1.75rem] font-semibold text-[#F3E8FF] tracking-[-0.02em] leading-none`}>6-Stage</div>
                <div className="text-[11px] font-light text-[#A1A1AA] uppercase tracking-[0.1em] mt-1.5">
                  LangGraph Triage
                </div>
              </div>
              <div className="hidden sm:block h-7 w-px bg-[#A855F7]/20" />
              <div className={styles.fadeCascadeItem} style={{ '--cascade-delay': '980ms' }}>
                <div className={`${styles.minimalRoundDisplay} text-2xl sm:text-[1.75rem] font-medium text-[#C084FC] tracking-[-0.02em] leading-none`}>1930</div>
                <div className="text-[11px] font-light text-[#A1A1AA] uppercase tracking-[0.1em] mt-1.5">
                  Golden Hour Ready
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Translucent Matte Card (steady container, subtle cascade on heading copy only) */}
          <div className="order-2 lg:col-span-5 w-full max-w-md mx-auto lg:max-w-none">
            <div className="relative overflow-hidden rounded-[14px] bg-gradient-to-b from-[#171320]/[0.48] to-[#0D0A14]/[0.58] backdrop-blur-md border border-[#A855F7]/25 shadow-[0_20px_50px_rgba(0,0,0,0.72),0_0_40px_rgba(147,51,234,0.08)] p-6 sm:p-7">
              {/* Subtle top hairline & soft corner ambient wash inside the card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C084FC]/55 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#9333EA]/[0.12] blur-3xl"
              />
              {/* Editorial Header Microcopy */}
              <div key={mode} className="relative mb-5">
                {mode === 'forgot' && (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="inline-flex items-center text-[11px] font-medium text-[#C084FC] hover:text-[#E9D5FF] mb-3 transition-colors focus:outline-none"
                  >
                    <span>Back to Sign In</span>
                  </button>
                )}

                <h2
                  className={`${styles.fadeCascadeItem} ${styles.minimalRoundDisplay} text-xl sm:text-[1.45rem] font-semibold text-white tracking-[-0.025em] leading-tight`}
                  style={{ '--cascade-delay': '80ms' }}
                >
                  {mode === 'login'
                    ? 'Welcome back'
                    : mode === 'register'
                      ? 'Create your safe space'
                      : 'Reset your password'}
                </h2>
                <p
                  className={`${styles.fadeCascadeItem} text-xs text-[#A1A1AA] mt-1`}
                  style={{ '--cascade-delay': '160ms' }}
                >
                  {mode === 'login'
                    ? 'Sign in with your verified email address and password.'
                    : mode === 'register'
                      ? 'Set your password and activate your account with a one-time Gmail link.'
                      : 'Enter your registered email address and we will send a password reset link.'}
                </p>
              </div>

              {/* Segmented Tab Switcher (Translucent Dark Recess + Subtle Plum Active Tab) */}
              {mode !== 'forgot' && (
                <div className="relative grid grid-cols-2 p-1 rounded-[8px] bg-[#0D0B12]/55 border border-white/[0.08] mb-5">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`py-2 text-xs rounded-[6px] transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C084FC]/50 ${
                      mode === 'login'
                        ? 'bg-[#261E35]/75 text-white font-semibold border border-[#A855F7]/30'
                        : 'text-[#A1A1AA] hover:text-white font-medium border border-transparent'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className={`py-2 text-xs rounded-[6px] transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C084FC]/50 ${
                      mode === 'register'
                        ? 'bg-[#261E35]/75 text-white font-semibold border border-[#A855F7]/30'
                        : 'text-[#A1A1AA] hover:text-white font-medium border border-transparent'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              )}

              {/* Success Banner */}
              {successNotice && (
                <div className="mb-3.5 p-3 rounded-[8px] bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs animate-fade-in">
                  <div className="space-y-1.5">
                    <p>{successNotice}</p>
                    {pendingConfirmationEmail && (
                      <button
                        type="button"
                        onClick={handleResendConfirmation}
                        disabled={resendingConfirmation || linkCooldown > 0}
                        className="text-[11px] font-medium text-emerald-200 hover:text-white underline underline-offset-2 disabled:opacity-50"
                      >
                        {resendingConfirmation
                          ? 'Resending...'
                          : linkCooldown > 0
                            ? `Resend confirmation link in ${linkCooldown}s`
                            : 'Resend confirmation link'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Error Banner */}
              {errorMessage && (
                <div className="mb-3.5 p-3 rounded-[8px] bg-red-500/15 border border-red-500/35 text-red-200 text-xs animate-fade-in">
                  <div className="space-y-1.5">
                    <p>{errorMessage}</p>
                    {pendingConfirmationEmail && (
                      <button
                        type="button"
                        onClick={handleResendConfirmation}
                        disabled={resendingConfirmation || linkCooldown > 0}
                        className="text-[11px] font-medium text-red-100 hover:text-white underline underline-offset-2 disabled:opacity-50"
                      >
                        {resendingConfirmation
                          ? 'Resending...'
                          : linkCooldown > 0
                            ? `Resend confirmation link in ${linkCooldown}s`
                            : 'Resend confirmation link'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-xs font-medium text-white mb-1.5"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={handleInputChange(setName)}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full px-3.5 py-2.5 text-xs rounded-[8px] bg-[#0D0B12]/55 border border-white/[0.12] text-white placeholder-[#71717A] focus:outline-none focus:ring-0 focus:border-[#A855F7]/65 transition-colors"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-white mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="text"
                    inputMode="email"
                    value={email}
                    onChange={handleInputChange(setEmail)}
                    placeholder="your.name@gmail.com"
                    autoComplete="email"
                    className="w-full px-3.5 py-2.5 text-xs rounded-[8px] bg-[#0D0B12]/55 border border-white/[0.12] text-white placeholder-[#71717A] focus:outline-none focus:ring-0 focus:border-[#A855F7]/65 transition-colors"
                  />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium text-white"
                      >
                        Password
                      </label>
                      {mode === 'login' ? (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-medium text-[#C084FC] hover:text-[#E9D5FF] transition-colors focus:outline-none focus-visible:underline"
                        >
                          Forgot password?
                        </button>
                      ) : (
                        password.length > 0 && (
                          <span
                            className={`text-[10px] font-mono ${
                              password.length >= 6 ? 'text-emerald-400' : 'text-[#A1A1AA]'
                            }`}
                          >
                            {password.length >= 6
                              ? `${password.length} chars (valid)`
                              : `${password.length}/6 chars (min 6)`}
                          </span>
                        )
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={handleInputChange(setPassword)}
                        placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                        className="w-full pl-3.5 pr-14 py-2.5 text-xs rounded-[8px] bg-[#0D0B12]/55 border border-white/[0.12] text-white placeholder-[#71717A] focus:outline-none focus:ring-0 focus:border-[#A855F7]/65 transition-colors"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 text-[11px] font-medium text-[#A1A1AA] hover:text-[#D8B4FE] transition-colors px-1.5 py-0.5 focus:outline-none focus-visible:text-[#D8B4FE]"
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      <p className="text-[11px] text-[#71717A]">
                        {mode === 'login'
                          ? 'Encrypted Supabase session • Never share banking OTPs or PINs.'
                          : 'A one-time activation link will be emailed to verify your inbox.'}
                      </p>
                      {mode === 'login' && password.length > 0 && (
                        <span
                          className={`text-[10px] font-mono shrink-0 ${
                            password.length >= 6 ? 'text-emerald-400' : 'text-[#A1A1AA]'
                          }`}
                        >
                          {password.length >= 6 ? 'valid' : `${password.length}/6`}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {mode === 'register' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-confirm-password"
                        className="block text-xs font-medium text-white"
                      >
                        Confirm Password
                      </label>
                      {confirmPassword.length > 0 && (
                        <span
                          className={`text-[10px] font-mono ${
                            password === confirmPassword ? 'text-emerald-400' : 'text-[#A1A1AA]'
                          }`}
                        >
                          {password === confirmPassword ? 'Passwords match' : 'Must match password'}
                        </span>
                      )}
                    </div>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={handleInputChange(setConfirmPassword)}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      className="w-full px-3.5 py-2.5 text-xs rounded-[8px] bg-[#0D0B12]/55 border border-white/[0.12] text-white placeholder-[#71717A] focus:outline-none focus:ring-0 focus:border-[#A855F7]/65 transition-colors"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || (mode === 'forgot' && linkCooldown > 0)}
                  className="w-full mt-2 flex items-center justify-center h-[42px] px-4 rounded-[8px] bg-[#F4F4F5] hover:bg-[#FAF5FF] text-[#09090B] font-medium text-xs sm:text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C084FC]/60 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    <span>
                      {mode === 'forgot'
                        ? 'Sending Reset Link...'
                        : mode === 'login'
                          ? 'Verifying Session...'
                          : 'Sending Activation Link...'}
                    </span>
                  ) : mode === 'forgot' ? (
                    <span>
                      {linkCooldown > 0
                        ? `Resend Link in ${linkCooldown}s`
                        : successNotice
                          ? 'Resend Reset Link'
                          : 'Send Password Reset Link'}
                    </span>
                  ) : (
                    <span>{mode === 'login' ? 'Continue to Workspace' : 'Create Account & Send Activation Link'}</span>
                  )}
                </button>
              </form>

              {/* Clean Monochrome Switch Link with Subtle Purple Accent */}
              <div className="mt-4 text-center">
                {mode === 'forgot' ? (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-xs text-[#A1A1AA] hover:text-white transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C084FC]/50 rounded px-1"
                  >
                    Remembered your password?{' '}
                    <span className="text-[#C084FC] hover:text-[#D8B4FE] font-medium underline-offset-4 hover:underline transition-colors">
                      Back to Sign In
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                    className="text-xs text-[#A1A1AA] hover:text-white transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C084FC]/50 rounded px-1"
                  >
                    {mode === 'login' ? (
                      <>
                        New here?{' '}
                        <span className="text-[#C084FC] hover:text-[#D8B4FE] font-medium underline-offset-4 hover:underline transition-colors">
                          Create an account
                        </span>
                      </>
                    ) : (
                      <>
                        Already have an account?{' '}
                        <span className="text-[#C084FC] hover:text-[#D8B4FE] font-medium underline-offset-4 hover:underline transition-colors">
                          Sign in instead
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Privacy & RLS Assurance */}
              <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#A1A1AA]">
                <span>Row-Level Security Active</span>
                <span>Zero FIR Drafting</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
