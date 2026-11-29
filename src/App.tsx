import { useCallback, useEffect, useState } from 'react';
import { SearchHome } from './components/SearchHome';
import { Stadium404Scene } from './components/Stadium404Scene';
import { HauntedTransition, TransitionMode } from './components/HauntedTransition';
import { HorrorRunnerGame } from './components/HorrorRunnerGame';
import { AppScreen, BrokenUrlContext, GoalChoice, RunnerVariant } from './types/app';

function getInitialBrokenContext(): BrokenUrlContext | null {
  if (typeof window === 'undefined') return null;
  const pathname = window.location.pathname;
  if (pathname && pathname !== '/' && pathname !== '/index.html') {
    return {
      url: pathname + window.location.search,
      reason: `Route "${pathname}" not found (404).`,
      status: 404,
    };
  }
  const hash = window.location.hash;
  if (hash && hash.startsWith('#/') && hash !== '#/') {
    const hashPath = hash.slice(1);
    return {
      url: hashPath,
      reason: `Route "${hashPath}" not found (404).`,
      status: 404,
    };
  }
  return null;
}

export default function App() {
  const initialBroken = getInitialBrokenContext();
  const [screen, setScreen] = useState<AppScreen>(initialBroken ? '404-stadium' : 'search');
  const [brokenContext, setBrokenContext] = useState<BrokenUrlContext>(
    initialBroken || {
      url: '/missing-page',
      reason: 'Destination not found (404).',
      status: 404,
    }
  );
  const [runnerVariant, setRunnerVariant] = useState<RunnerVariant>('crypt');

  const [transitionConfig, setTransitionConfig] = useState<{
    mode: TransitionMode;
    title: string;
    subtitle: string;
    targetScreen: AppScreen;
  } | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const ctx = getInitialBrokenContext();
      if (ctx) {
        setBrokenContext(ctx);
        setScreen('404-stadium');
      } else {
        setScreen('search');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleTrigger404 = useCallback((ctx: BrokenUrlContext) => {
    setBrokenContext(ctx);
    try {
      const isSingleLeadingSlash = ctx.url.startsWith('/') && !ctx.url.startsWith('//');
      const nextPath = isSingleLeadingSlash ? ctx.url : `/404?url=${encodeURIComponent(ctx.url)}`;
      window.history.pushState({}, '', nextPath);
    } catch {
      // ignore history errors in sandboxed frames
    }
    setTransitionConfig(null);
    setScreen('404-stadium');
  }, []);

  const handleGoalScored = useCallback((goal: GoalChoice) => {
    if (goal === 'home') {
      setTransitionConfig({
        mode: 'to-home',
        title: '404',
        subtitle: 'The shadows watch you leave the pitch...',
        targetScreen: 'search',
      });
      setScreen('haunted-transition');
    } else if (goal === 'crypt-run') {
      setRunnerVariant('crypt');
      setTransitionConfig({
        mode: 'to-game',
        title: 'CRYPT RUN',
        subtitle: 'Do not look behind you...',
        targetScreen: 'horror-runner',
      });
      setScreen('haunted-transition');
    } else {
      setRunnerVariant('inferno');
      setTransitionConfig({
        mode: 'to-game',
        title: 'INFERNO RUN',
        subtitle: 'Outrun what stalks the ashes...',
        targetScreen: 'horror-runner',
      });
      setScreen('haunted-transition');
    }
  }, []);

  const handleDiedInRunner = useCallback(() => {
    setTransitionConfig({
      mode: 'to-home',
      title: 'CONSUMED',
      subtitle: 'Dragged back from the cursed track...',
      targetScreen: 'search',
    });
    setScreen('haunted-transition');
  }, []);

  const handleTransitionComplete = useCallback(() => {
    if (!transitionConfig) {
      setScreen('search');
      return;
    }
    if (transitionConfig.targetScreen === 'search') {
      try {
        window.history.pushState({}, '', '/');
      } catch {
        // ignore
      }
    }
    const next = transitionConfig.targetScreen;
    setTransitionConfig(null);
    setScreen(next);
  }, [transitionConfig]);

  return (
    <>
      {screen === 'search' && <SearchHome onTrigger404={handleTrigger404} />}

      {screen === '404-stadium' && (
        <Stadium404Scene brokenContext={brokenContext} onGoalScored={handleGoalScored} />
      )}

      {screen === 'horror-runner' && (
        <HorrorRunnerGame variant={runnerVariant} onDiedReturnHome={handleDiedInRunner} />
      )}

      {screen === 'haunted-transition' && transitionConfig && (
        <HauntedTransition
          mode={transitionConfig.mode}
          title={transitionConfig.title}
          subtitle={transitionConfig.subtitle}
          onComplete={handleTransitionComplete}
        />
      )}
    </>
  );
}
