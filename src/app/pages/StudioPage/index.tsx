import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import {
  ClassExportPeek,
  colorOptions,
  currentYearMonths,
  formatBytes,
  generateReportPdf,
  isClassExport,
  monthLabel,
  monthsBetween,
  peekClassExport,
  reportErrorMessage,
} from 'app/report';
import './studio.css';

gsap.registerPlugin(useGSAP, SplitText, CustomEase);
CustomEase.create('studio', '0.16, 1, 0.3, 1');

const STEPS = [
  'intro',
  'welcome',
  'file',
  'fileSeen',
  'klass',
  'classSeen',
  'from',
  'to',
  'period',
  'color',
  'review',
  'finale',
] as const;

type StepId = typeof STEPS[number];

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const GENERATE_LINES = [
  'Reading the class export',
  'Matching competencies to the period',
  'Composing each student page',
  'Binding the PDF',
];

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function questionNumber(step: StepId) {
  const numbered = STEPS.filter(id => id !== 'intro' && id !== 'finale');
  const index = numbered.indexOf(step as typeof numbered[number]);
  if (index < 0) return null;
  return String(index + 1).padStart(2, '0');
}

function parseMonth(value: string) {
  const [year, month] = value.split('-').map(Number);
  return { year, month };
}

function toMonthValue(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function StudioPage() {
  const defaults = currentYearMonths();
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const unlockTimer = useRef<number | null>(null);
  const wipeRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const cursorDotRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const classInputRef = useRef<HTMLInputElement>(null);
  const transitioning = useRef(false);
  const introPlayed = useRef(false);

  const [step, setStep] = useState<StepId>('intro');
  const [file, setFile] = useState<File | null>(null);
  const [peek, setPeek] = useState<ClassExportPeek | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [klass, setKlass] = useState('');
  const [startMonth, setStartMonth] = useState(defaults.startMonth);
  const [endMonth, setEndMonth] = useState(defaults.endMonth);
  const [fromYear, setFromYear] = useState(
    parseMonth(defaults.startMonth).year,
  );
  const [toYear, setToYear] = useState(parseMonth(defaults.endMonth).year);
  const [color, setColor] = useState(colorOptions[0].value);
  const [error, setError] = useState<string | null>(null);
  const [finale, setFinale] = useState<'idle' | 'working' | 'done' | 'error'>(
    'idle',
  );
  const [statusLine, setStatusLine] = useState(GENERATE_LINES[0]);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  const selectedColor = colorOptions.find(
    option => option.value.toLowerCase() === color.toLowerCase(),
  );
  const periodMonths = useMemo(
    () =>
      startMonth && endMonth && startMonth <= endMonth
        ? monthsBetween(startMonth, endMonth)
        : [],
    [startMonth, endMonth],
  );
  const stepIndex = STEPS.indexOf(step);
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  const unlock = useCallback(() => {
    transitioning.current = false;
  }, []);

  const goTo = useCallback(
    (next: StepId) => {
      if (transitioning.current || next === step) return;
      const root = rootRef.current;
      const inner = innerRef.current;
      const wipe = wipeRef.current;
      if (!root || !inner || prefersReducedMotion()) {
        setError(null);
        setStep(next);
        return;
      }

      transitioning.current = true;
      timelineRef.current?.kill();
      gsap.killTweensOf(inner);
      const goingForward = STEPS.indexOf(next) > STEPS.indexOf(step);
      const tl = gsap.timeline({
        onComplete: unlock,
        onInterrupt: unlock,
      });
      timelineRef.current = tl;

      tl.to(inner, {
        y: goingForward ? -48 : 48,
        autoAlpha: 0,
        duration: 0.38,
        ease: 'power2.in',
      })
        .set(wipe, {
          backgroundColor:
            getComputedStyle(root).getPropertyValue('--studio-accent'),
          transformOrigin: goingForward ? 'bottom center' : 'top center',
        })
        .to(wipe, { scaleY: 1, duration: 0.34, ease: 'studio' }, '-=0.12')
        .add(() => {
          setError(null);
          setStep(next);
        })
        .set(inner, {
          y: goingForward ? 56 : -56,
        })
        .to(wipe, {
          scaleY: 0,
          duration: 0.5,
          ease: 'studio',
          transformOrigin: goingForward ? 'top center' : 'bottom center',
        })
        .to(
          inner,
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.7,
            ease: 'studio',
          },
          '-=0.28',
        );

      if (unlockTimer.current) window.clearTimeout(unlockTimer.current);
      unlockTimer.current = window.setTimeout(unlock, 2200);
    },
    [step, unlock],
  );

  const canAdvance = useCallback(() => {
    if (step === 'file' && !file) {
      setError('Drop the class CSV to continue.');
      return false;
    }
    if (step === 'klass' && !klass.trim()) {
      setError('Name the class.');
      return false;
    }
    if (step === 'to' && startMonth > endMonth) {
      setError('The end month needs to land after the start.');
      return false;
    }
    return true;
  }, [step, file, klass, startMonth, endMonth]);

  const next = useCallback(() => {
    if (step === 'finale') return;
    if (!canAdvance()) return;
    const upcoming = STEPS[stepIndex + 1];
    if (upcoming) goTo(upcoming);
  }, [step, stepIndex, canAdvance, goTo]);

  const back = useCallback(() => {
    if (step === 'intro' || finale === 'working') return;
    const previous = STEPS[stepIndex - 1];
    if (previous) goTo(previous);
  }, [step, stepIndex, finale, goTo]);

  async function acceptFile(nextFile?: File | null) {
    if (!nextFile) return;
    if (!isClassExport(nextFile)) {
      setError('Please choose a CSV or TXT file.');
      return;
    }
    const text = await nextFile.text();
    setFile(nextFile);
    setPeek(peekClassExport(text));
    setError(null);
  }

  async function generate() {
    if (!file || !klass.trim()) return;
    setFinale('working');
    setPdfUrl(null);
    setError(null);
    goTo('finale');

    const started = Date.now();
    try {
      const url = await generateReportPdf({
        file,
        color,
        year: klass.trim(),
        startMonth,
        endMonth,
      });
      const wait = Math.max(0, 2400 - (Date.now() - started));
      await new Promise(resolve => setTimeout(resolve, wait));
      setPdfUrl(url);
      setFinale('done');
      window.open(url, '_blank');
    } catch (err: any) {
      setFinale('error');
      setError(reportErrorMessage(err));
    }
  }

  useEffect(() => {
    const previous = document.body.style.background;
    const previousOverflow = document.body.style.overflow;
    document.body.style.background = '#0b0908';
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.background = previous;
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      const typing =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';

      if (event.key === 'Enter' && !event.shiftKey) {
        if (step === 'review') {
          event.preventDefault();
          generate();
          return;
        }
        if (step === 'finale') return;
        event.preventDefault();
        next();
      }

      if (
        (event.key === 'Backspace' && !typing) ||
        event.key === 'ArrowUp' ||
        (event.key === 'Enter' && event.shiftKey)
      ) {
        event.preventDefault();
        back();
      }

      if (event.key === 'ArrowDown' && !typing) {
        event.preventDefault();
        next();
      }
    }

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      gsap.to(progressRef.current, {
        width: `${progress}%`,
        duration: 0.7,
        ease: 'studio',
      });

      gsap.to(root, {
        '--studio-accent': color,
        duration: 0.8,
        ease: 'studio',
      });
    },
    { dependencies: [progress, color], scope: rootRef },
  );

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root || prefersReducedMotion()) return;

      const orbs = root.querySelectorAll('.studio-orb');
      orbs.forEach((orb, index) => {
        gsap.to(orb, {
          x: index % 2 === 0 ? 40 : -50,
          y: index % 2 === 0 ? 30 : -24,
          duration: 7 + index * 1.4,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      });

      const cursor = cursorRef.current;
      const dot = cursorDotRef.current;
      if (!cursor || !dot || window.matchMedia('(pointer: coarse)').matches) {
        return;
      }

      const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
      const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
      const dxTo = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3' });
      const dyTo = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3' });

      function move(event: PointerEvent) {
        xTo(event.clientX);
        yTo(event.clientY);
        dxTo(event.clientX);
        dyTo(event.clientY);
      }

      function grow() {
        gsap.to(cursor, { scale: 1.55, duration: 0.25, ease: 'studio' });
      }

      function shrink() {
        gsap.to(cursor, { scale: 1, duration: 0.25, ease: 'studio' });
      }

      root.addEventListener('pointermove', move);
      root.querySelectorAll('button, a, label, input').forEach(node => {
        node.addEventListener('pointerenter', grow);
        node.addEventListener('pointerleave', shrink);
      });

      return () => {
        root.removeEventListener('pointermove', move);
      };
    },
    { scope: rootRef },
  );

  useGSAP(
    () => {
      const stage = stageRef.current;
      if (!stage) return;

      const reduced = prefersReducedMotion();
      const heading = stage.querySelector('.studio-question');
      const bits = stage.querySelectorAll(
        '.studio-kicker, .studio-copy, .studio-actions, .studio-drop, .studio-field, .studio-roster, .studio-months, .studio-swatches, .studio-review, .studio-year, .studio-timeline, .studio-hint, .studio-custom, .studio-intro-line, .studio-rings',
      );

      if (reduced) {
        gsap.set(stage, { autoAlpha: 1, y: 0, filter: 'none' });
        return;
      }

      let split: SplitText | null = null;
      const tl = gsap.timeline({ defaults: { ease: 'studio' } });

      if (step === 'intro' && heading && !introPlayed.current) {
        introPlayed.current = true;
        split = SplitText.create(heading, {
          type: 'chars,words',
          mask: 'chars',
        });
        tl.from('.studio-intro-line', {
          scaleY: 0,
          duration: 0.7,
        })
          .from('.studio-intro-kicker', { autoAlpha: 0, y: 12, duration: 0.5 })
          .from(
            split.chars,
            {
              yPercent: 120,
              rotate: 8,
              autoAlpha: 0,
              stagger: 0.035,
              duration: 0.8,
            },
            '-=0.2',
          )
          .from(
            bits,
            { autoAlpha: 0, y: 18, stagger: 0.08, duration: 0.55 },
            '-=0.3',
          );
      } else if (heading) {
        split = SplitText.create(heading, {
          type: 'chars,words',
          mask: 'chars',
        });
        tl.from(split.chars, {
          yPercent: 110,
          autoAlpha: 0,
          stagger: 0.016,
          duration: 0.7,
        }).from(
          bits,
          { autoAlpha: 0, y: 22, stagger: 0.06, duration: 0.55 },
          '-=0.4',
        );
      }

      const chips = stage.querySelectorAll(
        '.studio-chip, .studio-month, .studio-swatch, .studio-review article, .studio-timeline span',
      );
      if (chips.length) {
        tl.from(
          chips,
          {
            autoAlpha: 0,
            y: 16,
            scale: 0.96,
            stagger: 0.035,
            duration: 0.45,
          },
          '-=0.25',
        );
      }

      if (step === 'classSeen') {
        tl.from('.studio-ghost-word', {
          autoAlpha: 0,
          x: 40,
          duration: 0.8,
        });
      }

      if (step === 'finale' && finale === 'working') {
        gsap.to('.studio-rings i', {
          rotate: 360,
          duration: 8,
          repeat: -1,
          ease: 'none',
          stagger: 0.4,
        });
        gsap.fromTo(
          '.studio-rings i',
          { scale: 0.86, autoAlpha: 0.2 },
          {
            scale: 1.08,
            autoAlpha: 0.7,
            duration: 1.4,
            repeat: -1,
            yoyo: true,
            stagger: 0.18,
            ease: 'sine.inOut',
          },
        );
      }

      return () => {
        split?.revert();
      };
    },
    { dependencies: [step, finale], scope: stageRef, revertOnUpdate: true },
  );

  useEffect(() => {
    if (finale !== 'working') return;
    let index = 0;
    const timer = window.setInterval(() => {
      index = (index + 1) % GENERATE_LINES.length;
      setStatusLine(GENERATE_LINES[index]);
    }, 900);
    return () => window.clearInterval(timer);
  }, [finale]);

  useGSAP(
    () => {
      if (finale !== 'done' || prefersReducedMotion()) return;
      const burst = rootRef.current?.querySelectorAll('.studio-burst i');
      if (!burst?.length) return;
      gsap.fromTo(
        burst,
        { x: 0, y: 0, scale: 0.2, autoAlpha: 1 },
        {
          x: () => gsap.utils.random(-280, 280),
          y: () => gsap.utils.random(-220, 220),
          scale: () => gsap.utils.random(0.4, 1.6),
          autoAlpha: 0,
          duration: 1.4,
          stagger: 0.02,
          ease: 'studio',
        },
      );
    },
    { dependencies: [finale], scope: rootRef },
  );

  useEffect(() => {
    if (step === 'klass') {
      classInputRef.current?.focus();
    }
  }, [step]);

  const q = questionNumber(step);

  return (
    <div className="studio-root" ref={rootRef}>
      <Helmet>
        <title>Kanjer · Studio</title>
        <meta
          name="description"
          content="A guided studio for generating Kanjer competency PDF reports."
        />
      </Helmet>

      <div className="studio-orbs" aria-hidden="true">
        <div className="studio-orb studio-orb-a" />
        <div className="studio-orb studio-orb-b" />
        <div className="studio-orb studio-orb-c" />
      </div>
      <div className="studio-vignette" />
      <div className="studio-grain" />
      <div className="studio-wipe" ref={wipeRef} />
      <div className="studio-cursor" ref={cursorRef} />
      <div className="studio-cursor-dot" ref={cursorDotRef} />

      {finale === 'done' && (
        <div className="studio-burst" aria-hidden="true">
          {Array.from({ length: 28 }).map((_, index) => (
            <i key={index} />
          ))}
        </div>
      )}

      {step === 'classSeen' && (
        <div className="studio-ghost-word" aria-hidden="true">
          {klass}
        </div>
      )}

      <div className="studio-shell">
        <header className="studio-top">
          <div className="studio-brand">
            Kanjer <em>Studio</em>
          </div>
          <Link to="/" className="studio-ghost">
            Classic form
          </Link>
        </header>
        <div className="studio-progress" aria-hidden="true">
          <span ref={progressRef} />
        </div>

        <div className="studio-stage">
          <div className="studio-step" ref={stageRef}>
            <div className="studio-step-inner" ref={innerRef}>
              {step === 'intro' && (
                <div className="studio-intro">
                  <div className="studio-intro-line" />
                  <p className="studio-intro-kicker">Competency reports</p>
                  <h1 className="studio-question">
                    Make the class <em>shine.</em>
                  </h1>
                  <p className="studio-copy">
                    A slower, more deliberate way to turn a CSV into printed
                    student reports.
                  </p>
                  <div
                    className="studio-actions"
                    style={{ justifyContent: 'center' }}
                  >
                    <button type="button" className="studio-ok" onClick={next}>
                      Begin <small>Enter</small>
                    </button>
                  </div>
                </div>
              )}

              {step === 'welcome' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> Welcome
                  </p>
                  <h1 className="studio-question">
                    Ten questions. Then the <em>PDF.</em>
                  </h1>
                  <p className="studio-copy">
                    We will take the class export, the period, and the
                    competency color one beat at a time.
                  </p>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                  </div>
                </>
              )}

              {step === 'file' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> The export
                  </p>
                  <h1 className="studio-question">
                    Drop the class <em>CSV.</em>
                  </h1>
                  <p className="studio-copy">
                    The same file the classic form expects. CSV or TXT, straight
                    from the class sheet.
                  </p>
                  <label
                    className={`studio-drop${isDragging ? ' is-hot' : ''}${
                      file ? ' has-file' : ''
                    }`}
                    onDragEnter={event => {
                      event.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragOver={event => {
                      event.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={event => {
                      event.preventDefault();
                      setIsDragging(false);
                    }}
                    onDrop={event => {
                      event.preventDefault();
                      setIsDragging(false);
                      acceptFile(event.dataTransfer.files?.[0]);
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.txt,text/csv,text/plain"
                      onChange={event => acceptFile(event.target.files?.[0])}
                    />
                    <span className="studio-drop-mark">
                      <svg
                        viewBox="0 0 24 24"
                        width="26"
                        height="26"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      >
                        <path
                          d="M12 16V5m0 0 4 4m-4-4-4 4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M5 16.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                    {file ? (
                      <>
                        <strong>{file.name}</strong>
                        <p>
                          {formatBytes(file.size)} · drop another to replace
                        </p>
                      </>
                    ) : (
                      <>
                        <strong>Release the file here</strong>
                        <p>or click to browse</p>
                      </>
                    )}
                  </label>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                  </div>
                </>
              )}

              {step === 'fileSeen' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> The roster
                  </p>
                  <h1 className="studio-question">
                    {peek?.students.length || 0} students. <em>Ready.</em>
                  </h1>
                  <p className="studio-copy">
                    {peek?.category
                      ? `${peek.category} · ${peek.competencyCount} competencies in the sheet.`
                      : 'The export is in. We will print a page for every name we find.'}
                  </p>
                  <div className="studio-roster">
                    {(peek?.students || []).slice(0, 18).map(student => (
                      <span className="studio-chip" key={student}>
                        {student}
                      </span>
                    ))}
                    {(peek?.students.length || 0) > 18 && (
                      <span className="studio-chip">
                        +{(peek?.students.length || 0) - 18} more
                      </span>
                    )}
                  </div>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                  </div>
                </>
              )}

              {step === 'klass' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> The class
                  </p>
                  <h1 className="studio-question">
                    What should we <em>call them?</em>
                  </h1>
                  <p className="studio-copy">
                    This is the class name printed on every report.
                  </p>
                  <label className="studio-field">
                    <input
                      ref={classInputRef}
                      type="text"
                      value={klass}
                      placeholder="3A"
                      onChange={event => {
                        setKlass(event.target.value);
                        if (error) setError(null);
                      }}
                    />
                  </label>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                  </div>
                  <p className="studio-hint">
                    Type the class, then press <kbd>Enter</kbd>
                  </p>
                </>
              )}

              {step === 'classSeen' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> Confirmed
                  </p>
                  <h1 className="studio-question">
                    Reports for <em>{klass}.</em>
                  </h1>
                  <p className="studio-copy">
                    Every page will carry that name. If it looks wrong, go back
                    and rewrite it.
                  </p>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                    <button
                      type="button"
                      className="studio-ghost"
                      onClick={back}
                    >
                      Edit class
                    </button>
                  </div>
                </>
              )}

              {step === 'from' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> Period start
                  </p>
                  <h1 className="studio-question">
                    When does the story <em>begin?</em>
                  </h1>
                  <p className="studio-copy">
                    Competencies before this month stay off the report.
                  </p>
                  <div className="studio-year">
                    <button
                      type="button"
                      className="studio-navbtn"
                      onClick={() => setFromYear(year => year - 1)}
                    >
                      ←
                    </button>
                    <strong>{fromYear}</strong>
                    <button
                      type="button"
                      className="studio-navbtn"
                      onClick={() => setFromYear(year => year + 1)}
                    >
                      →
                    </button>
                  </div>
                  <div className="studio-months">
                    {MONTHS.map((label, index) => {
                      const value = toMonthValue(fromYear, index + 1);
                      return (
                        <button
                          key={label}
                          type="button"
                          className={`studio-month${
                            startMonth === value ? ' is-active' : ''
                          }`}
                          onClick={() => {
                            setStartMonth(value);
                            if (endMonth < value) setEndMonth(value);
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                  </div>
                </>
              )}

              {step === 'to' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> Period end
                  </p>
                  <h1 className="studio-question">
                    And when does it <em>close?</em>
                  </h1>
                  <p className="studio-copy">
                    The last month that still belongs in this printing.
                  </p>
                  <div className="studio-year">
                    <button
                      type="button"
                      className="studio-navbtn"
                      onClick={() => setToYear(year => year - 1)}
                    >
                      ←
                    </button>
                    <strong>{toYear}</strong>
                    <button
                      type="button"
                      className="studio-navbtn"
                      onClick={() => setToYear(year => year + 1)}
                    >
                      →
                    </button>
                  </div>
                  <div className="studio-months">
                    {MONTHS.map((label, index) => {
                      const value = toMonthValue(toYear, index + 1);
                      return (
                        <button
                          key={label}
                          type="button"
                          className={`studio-month${
                            endMonth === value ? ' is-active' : ''
                          }`}
                          onClick={() => setEndMonth(value)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                  </div>
                </>
              )}

              {step === 'period' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> The window
                  </p>
                  <h1 className="studio-question">
                    {periodMonths.length} months of <em>work.</em>
                  </h1>
                  <p className="studio-copy">
                    From {monthLabel(startMonth)} through {monthLabel(endMonth)}
                    .
                  </p>
                  <div className="studio-timeline">
                    {periodMonths.map(month => (
                      <span className="is-on" key={month}>
                        {monthLabel(month)}
                      </span>
                    ))}
                  </div>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                  </div>
                </>
              )}

              {step === 'color' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> Competency
                  </p>
                  <h1 className="studio-question">
                    Which color tells the <em>story?</em>
                  </h1>
                  <p className="studio-copy">
                    {selectedColor
                      ? selectedColor.label
                      : 'A custom ink for this printing.'}
                  </p>
                  <div className="studio-swatches">
                    {colorOptions.map(option => (
                      <button
                        key={option.value}
                        type="button"
                        className={`studio-swatch${
                          option.value.toLowerCase() === color.toLowerCase()
                            ? ' is-active'
                            : ''
                        }`}
                        onClick={() => setColor(option.value)}
                      >
                        <i style={{ background: option.value }} />
                        <span>
                          <b>{option.short}</b>
                          <small>{option.label}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                  <label className="studio-custom">
                    <input
                      type="color"
                      value={color}
                      onChange={event => setColor(event.target.value)}
                      aria-label="Custom color"
                    />
                    Custom color
                  </label>
                  <div className="studio-actions">
                    <button type="button" className="studio-ok" onClick={next}>
                      Continue <small>Enter</small>
                    </button>
                  </div>
                </>
              )}

              {step === 'review' && (
                <>
                  <p className="studio-kicker">
                    <span>{q}</span> Review
                  </p>
                  <h1 className="studio-question">
                    Shall we <em>print?</em>
                  </h1>
                  <p className="studio-copy">
                    One last look, then the reports are composed.
                  </p>
                  <div className="studio-review">
                    <article>
                      <span>File</span>
                      <strong>{file?.name}</strong>
                    </article>
                    <article>
                      <span>Class</span>
                      <strong>{klass}</strong>
                    </article>
                    <article>
                      <span>Period</span>
                      <strong>
                        {monthLabel(startMonth)} — {monthLabel(endMonth)}
                      </strong>
                    </article>
                    <article>
                      <span>Color</span>
                      <strong>
                        {selectedColor ? selectedColor.label : color}
                      </strong>
                    </article>
                  </div>
                  <div className="studio-actions">
                    <button
                      type="button"
                      className="studio-ok"
                      onClick={generate}
                    >
                      Generate reports <small>Enter</small>
                    </button>
                  </div>
                </>
              )}

              {step === 'finale' && (
                <div className="studio-finale">
                  <div className="studio-rings" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                  {finale === 'working' && (
                    <>
                      <h1 className="studio-question">
                        Composing the <em>pages.</em>
                      </h1>
                      <p className="studio-status">{statusLine}</p>
                    </>
                  )}
                  {finale === 'done' && (
                    <>
                      <h1 className="studio-question">
                        The reports are <em>ready.</em>
                      </h1>
                      <p
                        className="studio-copy"
                        style={{ margin: '18px auto 0' }}
                      >
                        The PDF opened in a new tab. If it did not, use the link
                        below.
                      </p>
                      {pdfUrl && (
                        <a
                          className="studio-success-link"
                          href={pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Download the PDF
                        </a>
                      )}
                      <div
                        className="studio-actions"
                        style={{ justifyContent: 'center' }}
                      >
                        <button
                          type="button"
                          className="studio-ok"
                          onClick={() => {
                            introPlayed.current = false;
                            setFinale('idle');
                            goTo('intro');
                          }}
                        >
                          Make another
                        </button>
                      </div>
                    </>
                  )}
                  {finale === 'error' && (
                    <>
                      <h1 className="studio-question">
                        That printing <em>failed.</em>
                      </h1>
                      <p className="studio-error">{error}</p>
                      <div
                        className="studio-actions"
                        style={{ justifyContent: 'center' }}
                      >
                        <button
                          type="button"
                          className="studio-ok"
                          onClick={() => {
                            setFinale('idle');
                            goTo('review');
                          }}
                        >
                          Back to review
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {error && step !== 'finale' && (
                <p className="studio-error">{error}</p>
              )}
            </div>
          </div>
        </div>

        <footer className="studio-footer">
          <span>
            {step === 'intro'
              ? 'Studio'
              : `${Math.min(stepIndex, STEPS.length - 2)} / ${
                  STEPS.length - 2
                }`}
          </span>
          <div className="studio-footer-nav">
            <button
              type="button"
              className="studio-navbtn"
              onClick={back}
              disabled={step === 'intro' || finale === 'working'}
              aria-label="Previous question"
            >
              ↑
            </button>
            <button
              type="button"
              className="studio-navbtn"
              onClick={step === 'review' ? generate : next}
              disabled={step === 'finale'}
              aria-label="Next question"
            >
              ↓
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
