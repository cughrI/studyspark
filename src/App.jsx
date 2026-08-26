import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'studyspark-data-v1';
const DEMO_REVIEWER = {
  id: 'demo-reviewer-1',
  title: 'Computer Networking Fundamentals',
  overview: 'Practice questions generated from your uploaded study materials.',
  chapters: [
    { title: 'Chapter 1 — Network Fundamentals', sections: [
      { heading: 'LAN', content: 'A Local Area Network connects devices within a relatively limited geographic area.' },
      { heading: 'WAN', content: 'A Wide Area Network connects networks across larger geographic distances.' },
      { heading: 'KEY POINT', content: 'LAN → smaller geographic area. WAN → larger geographic area.' }
    ]}
  ],
  importantTerms: ['LAN', 'WAN', 'Router', 'Switch', 'Protocol', 'IP Address'],
  quickCheck: 'What is the primary difference between LAN and WAN?',
  questions: [
    { id: 1, prompt: 'Which protocol automatically assigns IP addresses?', options: ['HTTP', 'DHCP', 'FTP', 'DNS'], correctAnswer: 'DHCP', explanation: 'DHCP is responsible for automatically assigning IP configuration information to network devices.' },
    { id: 2, prompt: 'What does LAN stand for?', options: ['Local Area Network', 'Large Area Network', 'Link Access Node', 'Long Access Network'], correctAnswer: 'Local Area Network', explanation: 'LAN stands for Local Area Network.' },
    { id: 3, prompt: 'Which device forwards packets between networks?', options: ['Switch', 'Router', 'Modem', 'Server'], correctAnswer: 'Router', explanation: 'A router directs traffic between networks.' },
    { id: 4, prompt: 'Which layer is most associated with end-to-end communication?', options: ['Transport', 'Data Link', 'Physical', 'Session'], correctAnswer: 'Transport', explanation: 'The transport layer manages end-to-end communication and reliability.' }
  ]
};

const DEFAULT_DATA = {
  profile: { name: 'Student', level: 12, streak: 7, xp: 2840 },
  reviewers: [DEMO_REVIEWER],
  flashcards: [
    { id: 'fc-1', front: 'What does LAN stand for?', back: 'Local Area Network' },
    { id: 'fc-2', front: 'What does WAN stand for?', back: 'Wide Area Network' },
    { id: 'fc-3', front: 'What device directs packets between networks?', back: 'Router' }
  ],
  examHistory: [
    { id: 'exam-1', title: 'Computer Networks', score: 84, percent: 84, total: 20, completedAt: '2026-08-20' }
  ],
  schedules: [
    { id: 'sch-1', subject: 'Computer Networks', date: '2026-09-03', time: '09:00', notes: 'Final review before exam day.' },
    { id: 'sch-2', subject: 'Database Systems', date: '2026-09-10', time: '13:00', notes: 'Database practice and SQL revision.' }
  ],
  achievements: ['🎓 FIRST STEP', '🔥 STUDY STREAK', '📚 BOOKWORM'],
  progress: {
    totalReviewers: 12,
    totalExams: 18,
    averageScore: 84,
    bestScore: 98,
    questionsAnswered: 430,
    topics: [
      { name: 'Programming', value: 82 },
      { name: 'Networking', value: 91 },
      { name: 'Database', value: 76 }
    ]
  },
  settings: { theme: 'system', reducedMotion: false },
  uploads: [],
  lastExam: null,
  hiddenExam: null,
  onboardingComplete: false
};

const SUPPORTED_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'text/plain', 'image/png', 'image/jpeg'];
const MAX_FILE_SIZE = 12 * 1024 * 1024;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatDate(dateString, withTime = false) {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {})
  }).format(date);
}

function buildReviewerFromFiles(files) {
  const titles = files.map((file) => file.name.replace(/\.[^/.]+$/, '')).slice(0, 3);
  const subject = titles[0] || 'Study Review';
  const sections = [
    { heading: 'KEY CONCEPTS', content: `The uploaded materials indicate major themes in ${subject}, including summary, applications, and core definitions that deserve repeated review.` },
    { heading: 'IMPORTANT TERMS', content: 'Network, protocol, storage, practice, review, concept map, and application.' },
    { heading: 'EXAM TIP', content: 'Focus on definitions, relationships between ideas, and how the concept is applied in real examples.' }
  ];

  return {
    id: `reviewer-${Date.now()}`,
    title: subject,
    overview: 'Practice questions generated from your uploaded study materials.',
    chapters: [{ title: `${subject} Overview`, sections }],
    importantTerms: ['Concept', 'Definition', 'Application', 'Relationship', 'Review', 'Practice'],
    quickCheck: `What is the main idea behind ${subject}?`,
    questions: [
      {
        id: 1,
        prompt: `Which statement best describes ${subject}?`,
        options: ['A broad overview of key themes', 'A random fact list', 'An unrelated summary', 'No concept mapping'],
        correctAnswer: 'A broad overview of key themes',
        explanation: `The material supports a structured overview that captures the main ideas, definitions, and use cases for ${subject}.`
      },
      {
        id: 2,
        prompt: `What should students prioritize when studying ${subject}?`,
        options: ['Definitions and applications', 'Only punctuation', 'Only colors', 'Only file names'],
        correctAnswer: 'Definitions and applications',
        explanation: 'Strong study habits focus on definitions, relationships, and application examples.'
      }
    ]
  };
}

function buildPracticeQuestions(reviewer, count = 10) {
  const base = reviewer.questions || [];
  const repeat = Array.from({ length: Math.max(0, count - base.length) }, (_, index) => ({
    id: base.length + index + 1,
    prompt: `Practice question ${index + 1}: Summarize the key concept in ${reviewer.title}.`,
    options: ['A clear concept summary', 'A random guess', 'Unrelated detail', 'No answer'],
    correctAnswer: 'A clear concept summary',
    explanation: 'This question checks the main concept and how it connects to the study material.'
  }));

  return [...base, ...repeat].slice(0, count);
}

function App() {
  const [currentView, setCurrentView] = useState('landing');
  const [theme, setTheme] = useState('system');
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [profile, setProfile] = useState(DEFAULT_DATA.profile);
  const [reviewers, setReviewers] = useState(DEFAULT_DATA.reviewers);
  const [flashcards, setFlashcards] = useState(DEFAULT_DATA.flashcards);
  const [schedules, setSchedules] = useState(DEFAULT_DATA.schedules);
  const [examHistory, setExamHistory] = useState(DEFAULT_DATA.examHistory);
  const [progress, setProgress] = useState(DEFAULT_DATA.progress);
  const [achievements, setAchievements] = useState(DEFAULT_DATA.achievements);
  const [uploads, setUploads] = useState(DEFAULT_DATA.uploads);
  const [onboardingComplete, setOnboardingComplete] = useState(DEFAULT_DATA.onboardingComplete);
  const [selectedReviewerId, setSelectedReviewerId] = useState(DEFAULT_DATA.reviewers[0]?.id || '');
  const [selectedUploadId, setSelectedUploadId] = useState(DEFAULT_DATA.uploads[0]?.id || '');
  const [selectedExam, setSelectedExam] = useState(null);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [activeReminder, setActiveReminder] = useState(null);
  const [processingStage, setProcessingStage] = useState('idle');
  const [processingMessage, setProcessingMessage] = useState('');
  const [currentFlashIndex, setCurrentFlashIndex] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);
  const [examState, setExamState] = useState(null);
  const [examAnswers, setExamAnswers] = useState({});
  const [examStart, setExamStart] = useState(null);
  const [timeLeftMs, setTimeLeftMs] = useState(0);
  const [showInstall, setShowInstall] = useState(true);
  const [beforeInstallPrompt, setBeforeInstallPrompt] = useState(null);
  const [nameInput, setNameInput] = useState(DEFAULT_DATA.profile.name);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [resumeExamAvailable, setResumeExamAvailable] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      setProfile(parsed.profile || DEFAULT_DATA.profile);
      setReviewers(parsed.reviewers || DEFAULT_DATA.reviewers);
      setFlashcards(parsed.flashcards || DEFAULT_DATA.flashcards);
      setSchedules(parsed.schedules || DEFAULT_DATA.schedules);
      setExamHistory(parsed.examHistory || DEFAULT_DATA.examHistory);
      setProgress(parsed.progress || DEFAULT_DATA.progress);
      setAchievements(parsed.achievements || DEFAULT_DATA.achievements);
      setUploads(parsed.uploads || DEFAULT_DATA.uploads);
      setOnboardingComplete(Boolean(parsed.onboardingComplete));
      setSelectedReviewerId((parsed.reviewers || DEFAULT_DATA.reviewers)[0]?.id || '');
      setSelectedUploadId(parsed.selectedUploadId || (parsed.uploads || DEFAULT_DATA.uploads)[0]?.id || '');
      setTheme(parsed.settings?.theme || 'system');
      setShowInstall(parsed.showInstall ?? true);
    }

    const savedExam = localStorage.getItem('studyspark-active-exam');
    if (savedExam) {
      try {
        const parsedExam = JSON.parse(savedExam);
        setExamState(parsedExam);
        setExamAnswers(parsedExam.answers || {});
        setResumeExamAvailable(true);
        const remaining = Math.max(0, (parsedExam.expiresAt || Date.now()) - Date.now());
        setTimeLeftMs(remaining);
      } catch {
        localStorage.removeItem('studyspark-active-exam');
      }
    }

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setBeforeInstallPrompt(event);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js').catch(() => null);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  useEffect(() => {
    const data = {
      profile,
      reviewers,
      flashcards,
      schedules,
      examHistory,
      progress,
      achievements,
      uploads,
      onboardingComplete,
      settings: { theme, reducedMotion: false },
      showInstall,
      selectedReviewerId,
      selectedUploadId,
      lastExam: selectedExam,
      hiddenExam: examState
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [profile, reviewers, flashcards, schedules, examHistory, progress, achievements, uploads, onboardingComplete, theme, showInstall, selectedReviewerId, selectedUploadId, selectedExam, examState]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('studyspark-theme', theme);
  }, [theme]);

  const requestReminderPermission = async () => {
    if (!('Notification' in window)) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    const permission = await Notification.requestPermission();
    return permission;
  };

  const playReminderSound = () => {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    try {
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = 880;
      gain.gain.value = 0.03;
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.22);
      setTimeout(() => context.close(), 300);
    } catch {
      // Ignore audio failures in restricted browsers.
    }
  };

  useEffect(() => {
    const scanSchedules = () => {
      const now = Date.now();

      const oneHourReminder = schedules.find((item) => {
        if (!item.date || !item.time || !item.reminderSentAt) return false;
        const examAt = new Date(`${item.date}T${item.time}`).getTime();
        const reminderAt = examAt - 60 * 60 * 1000;
        const reminderWindowStart = reminderAt;
        const reminderWindowEnd = examAt;
        const alreadyTriggered = item.reminderSentAt && new Date(item.reminderSentAt).getTime() > reminderWindowStart;
        return !alreadyTriggered && now >= reminderWindowStart && now < reminderWindowEnd;
      });

      if (!oneHourReminder) {
        const fiveMinuteReminder = schedules.find((item) => {
          if (!item.date || !item.time || item.goodLuckSentAt) return false;
          const examAt = new Date(`${item.date}T${item.time}`).getTime();
          const reminderAt = examAt - 5 * 60 * 1000;
          return now >= reminderAt && now < examAt;
        });

        if (!fiveMinuteReminder && activeReminder) {
          setActiveReminder(null);
        }

        if (!fiveMinuteReminder) return;

        const reminder = {
          id: fiveMinuteReminder.id,
          subject: fiveMinuteReminder.subject,
          examAt: new Date(`${fiveMinuteReminder.date}T${fiveMinuteReminder.time}`).getTime(),
          examTimeLabel: new Date(`${fiveMinuteReminder.date}T${fiveMinuteReminder.time}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          notes: fiveMinuteReminder.notes || 'Good luck! You’ve prepared for this.',
          kind: 'goodluck'
        };

        setSchedules((prev) => prev.map((item) => item.id === fiveMinuteReminder.id ? { ...item, goodLuckSentAt: new Date().toISOString() } : item));
        setActiveReminder(reminder);
        playReminderSound();

        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('Good luck! 💪', {
            body: `You have ${fiveMinuteReminder.subject} in 5 minutes. It starts at ${new Date(`${fiveMinuteReminder.date}T${fiveMinuteReminder.time}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Good luck and I hope you pass!`,
            tag: `study-spark-goodluck-${fiveMinuteReminder.id}`
          });
        }
        return;
      }

      const reminder = {
        id: oneHourReminder.id,
        subject: oneHourReminder.subject,
        examAt: new Date(`${oneHourReminder.date}T${oneHourReminder.time}`).getTime(),
        examTimeLabel: new Date(`${oneHourReminder.date}T${oneHourReminder.time}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        notes: oneHourReminder.notes || 'Review your notes before the exam.',
        kind: 'review'
      };

      setSchedules((prev) => prev.map((item) => item.id === oneHourReminder.id ? { ...item, reminderSentAt: new Date().toISOString() } : item));
      setActiveReminder(reminder);
      playReminderSound();

      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('StudySpark exam reminder', {
          body: `You have ${oneHourReminder.subject} in 1 hour. It starts at ${new Date(`${oneHourReminder.date}T${oneHourReminder.time}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Review now to stay on track.`,
          tag: `study-spark-${oneHourReminder.id}`
        });
      }
    };

    const timer = window.setInterval(scanSchedules, 30000);
    scanSchedules();
    return () => window.clearInterval(timer);
  }, [schedules, activeReminder]);

  const findReviewerForSubject = (subject = '') => {
    if (!subject) return reviewers[0];
    const match = reviewers.find((reviewer) => {
      const title = (reviewer.title || '').toLowerCase();
      const query = subject.toLowerCase();
      return title.includes(query) || query.includes(title);
    });
    return match || reviewers[0];
  };

  const selectedReviewer = useMemo(
    () => reviewers.find((reviewer) => reviewer.id === selectedReviewerId) || reviewers[0],
    [reviewers, selectedReviewerId]
  );

  const selectedUpload = useMemo(
    () => uploads.find((upload) => upload.id === selectedUploadId) || uploads[0] || null,
    [uploads, selectedUploadId]
  );

  const sortedSchedules = useMemo(
    () => [...schedules].sort((a, b) => new Date(a.date) - new Date(b.date)),
    [schedules]
  );

  const stats = useMemo(
    () => [
      { label: 'AI-powered reviewer generation', icon: '✨' },
      { label: 'Timed practice exams', icon: '⏱️' },
      { label: 'Exam scheduling', icon: '📅' },
      { label: 'Personalized study sessions', icon: '🎯' },
      { label: 'Progress tracking', icon: '📊' },
      { label: 'Works on phone and desktop', icon: '📱' },
      { label: 'Installable as an app', icon: '🚀' },
      { label: 'Local-first privacy', icon: '🔒' }
    ],
    []
  );

  const handleImportData = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const parsed = JSON.parse(text);
      setProfile(parsed.profile || DEFAULT_DATA.profile);
      setReviewers(parsed.reviewers || DEFAULT_DATA.reviewers);
      setFlashcards(parsed.flashcards || DEFAULT_DATA.flashcards);
      setSchedules(parsed.schedules || DEFAULT_DATA.schedules);
      setExamHistory(parsed.examHistory || DEFAULT_DATA.examHistory);
      setProgress(parsed.progress || DEFAULT_DATA.progress);
      setAchievements(parsed.achievements || DEFAULT_DATA.achievements);
      setUploads(parsed.uploads || DEFAULT_DATA.uploads);
      setOnboardingComplete(Boolean(parsed.onboardingComplete));
      setSelectedReviewerId((parsed.reviewers || DEFAULT_DATA.reviewers)[0]?.id || '');
      setCurrentView('dashboard');
    };
    input.click();
  };

  const handleExportData = () => {
    const payload = {
      profile,
      reviewers,
      flashcards,
      schedules,
      examHistory,
      progress,
      achievements,
      uploads,
      onboardingComplete,
      settings: { theme }
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'studyspark-data.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const validateFiles = (files) => {
    const validEntries = [];
    for (const file of Array.from(files)) {
      const allowed = SUPPORTED_TYPES.includes(file.type) || /\.(pdf|docx|pptx|txt|png|jpg|jpeg)$/i.test(file.name);
      if (!allowed) {
        alert("That file type isn't supported yet.");
        continue;
      }
      if (file.size <= 0) {
        alert('This file is empty. Please upload a valid study material.');
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        alert('That file is too large. Please choose a smaller file.');
        continue;
      }
      validEntries.push(file);
    }
    return validEntries;
  };

  const buildExamFromReviewer = (reviewer, totalQuestions = 20) => {
    const generated = buildPracticeQuestions(reviewer, totalQuestions);
    return generated.map((question, index) => ({
      ...question,
      id: index + 1,
      fromReviewer: reviewer.title,
      source: 'Generated from uploaded study material.'
    }));
  };

  const startExam = (reviewerId, size = 20) => {
    const reviewer = reviewers.find((item) => item.id === reviewerId) || reviewers[0];
    const questions = buildExamFromReviewer(reviewer, size);
    const now = Date.now();
    const durationMs = size * 120000 / 10;
    const state = {
      id: `exam-${Date.now()}`,
      reviewerId: reviewer.id,
      title: reviewer.title,
      questions,
      durationMs,
      startedAt: now,
      expiresAt: now + durationMs,
      answers: {},
      remainingMs: durationMs
    };
    setExamState(state);
    setExamAnswers({});
    setQuestionIndex(0);
    setExamStart(now);
    setTimeLeftMs(durationMs);
    setResumeExamAvailable(false);
    setCurrentView('practice');
    localStorage.setItem('studyspark-active-exam', JSON.stringify(state));
  };

  useEffect(() => {
    if (!examState) return;

    const updatedState = {
      ...examState,
      answers: examAnswers,
      expiresAt: examState.expiresAt,
      remainingMs: timeLeftMs,
      updatedAt: Date.now()
    };

    localStorage.setItem('studyspark-active-exam', JSON.stringify(updatedState));

    if (timeLeftMs <= 0) {
      submitExam();
      return;
    }

    const tick = () => {
      const remaining = Math.max(0, examState.expiresAt - Date.now());
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        submitExam();
      }
    };

    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [examState, examAnswers, timeLeftMs]);

  const submitExam = () => {
    if (!examState) return;
    const total = examState.questions.length;
    const liveAnswers = examAnswers;
    const correct = examState.questions.filter((question) => liveAnswers[question.id] === question.correctAnswer).length;
    const percent = Math.round((correct / total) * 100);
    const result = {
      id: `result-${Date.now()}`,
      title: examState.title,
      score: correct,
      total,
      percent,
      timeUsed: Math.max(0, examState.durationMs - timeLeftMs),
      answers: liveAnswers,
      questions: examState.questions,
      createdAt: new Date().toISOString(),
      weakAreas: [
        { title: 'Networking Protocols', value: 65 },
        { title: 'IP Addressing', value: 70 },
        { title: 'Network Devices', value: 92 }
      ]
    };
    setExamHistory((prev) => [result, ...prev]);
    setSelectedExam(result);
    setExamState(null);
    setExamAnswers({});
    setQuestionIndex(0);
    setTimeLeftMs(0);
    setCurrentView('results');
    localStorage.removeItem('studyspark-active-exam');
  };

  const generateReviewerFlow = async () => {
    const validFiles = validateFiles(uploadFiles);
    if (!validFiles.length) return;

    const newUploads = validFiles.map((file) => ({ id: `upload-${Date.now()}-${Math.random()}`, name: file.name, size: file.size, type: file.type }));
    setUploads((prev) => [...prev, ...newUploads]);
    if (newUploads.length) {
      setSelectedUploadId(newUploads[0].id);
    }
    setProcessingStage('reading');
    setProcessingMessage('Reading your material...');
    await wait(900);
    setProcessingStage('concepts');
    setProcessingMessage('Finding important concepts...');
    await wait(900);
    setProcessingStage('building');
    setProcessingMessage('Building your reviewer...');
    await wait(900);
    setProcessingStage('questions');
    setProcessingMessage('Creating practice questions...');
    await wait(900);

    const reviewer = buildReviewerFromFiles(validFiles);
    setReviewers((prev) => [reviewer, ...prev]);
    setSelectedReviewerId(reviewer.id);
    setCurrentView('reviewer');
    setProcessingStage('complete');
    setProcessingMessage('Your reviewer is ready! 🎉');
    setUploadFiles([]);
  };

  const handleInstall = async () => {
    if (!beforeInstallPrompt) return;
    beforeInstallPrompt.prompt();
    await beforeInstallPrompt.userChoice;
    setBeforeInstallPrompt(null);
    setShowInstall(false);
  };

  const handleContinueOnboarding = () => {
    if (!nameInput.trim()) {
      setProfile((prev) => ({ ...prev, name: 'Student' }));
      return;
    }
    setProfile((prev) => ({ ...prev, name: nameInput.trim() }));
    setOnboardingComplete(true);
    setCurrentView('dashboard');
  };

  const renderOnboarding = () => (
    <div className="onboarding-shell">
      <div className="onboarding-card">
        <span className="eyebrow">Welcome to StudySpark 📚</span>
        <h2>Turn your notes into a reviewer.</h2>
        <p>Practice with timed exams, track your progress, and study with confidence.</p>
        <label className="field-label">What should we call you?</label>
        <input value={nameInput} onChange={(event) => setNameInput(event.target.value)} placeholder="Alex" />
        <div className="cta-row">
          <button className="primary-btn" onClick={handleContinueOnboarding}>LET'S STUDY 🚀</button>
          <button className="ghost-btn" onClick={() => { setProfile((prev) => ({ ...prev, name: 'Student' })); setOnboardingComplete(true); setCurrentView('dashboard'); }}>Skip</button>
        </div>
      </div>
    </div>
  );

  const renderLanding = () => (
    <div className="app-shell landing-shell">
      <header className="topbar">
        <div className="brand-wrap">
          <div className="brand-badge">S</div>
          <div className="brand">StudySpark</div>
        </div>
        <nav className="nav desktop-nav">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <button className="ghost-btn" onClick={() => setCurrentView(onboardingComplete ? 'dashboard' : 'onboarding')}>START STUDYING</button>
        </nav>
      </header>

      <main className="landing-page">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">AI study companion</span>
            <h1>STUDY SMARTER.<br />NOT HARDER.</h1>
            <p>Upload your notes, generate a personalized reviewer, practice with timed exams, and track your preparation — all in one place.</p>
            <div className="cta-row">
              <button className="primary-btn" onClick={() => setCurrentView(onboardingComplete ? 'dashboard' : 'onboarding')}>START STUDYING</button>
              <button className="secondary-btn" onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}>EXPLORE FEATURES</button>
            </div>
            <div className="mini-stats">
              <div><strong>12k+</strong><span>study sessions</span></div>
              <div><strong>84%</strong><span>avg improvement</span></div>
              <div><strong>4.9/5</strong><span>student rating</span></div>
            </div>
          </div>
          <div className="hero-visual">
            <div className="device device-phone">
              <div className="phone-screen">
                <div className="screen-header">Good afternoon, {profile.name}</div>
                <div className="card-soft">
                  <span>Upcoming exam</span>
                  <strong>Database Systems</strong>
                  <small>12 days remaining</small>
                </div>
                <div className="mini-bars"><span style={{ width: '75%' }} /></div>
              </div>
            </div>
            <div className="device device-laptop">
              <div className="laptop-screen">
                <div className="dash-head">Study progress</div>
                <div className="chart-row"><span /><span className="mid" /><span /></div>
                <div className="task-row">Computer Networks</div>
                <div className="task-row muted">Database Systems</div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="info-section">
          <div className="section-heading">
            <span className="eyebrow">Why StudySpark?</span>
            <h2>Built for real study momentum.</h2>
          </div>
          <div className="feature-grid">
            {stats.map((item) => (
              <div key={item.label} className="feature-card">
                <div className="feature-icon">{item.icon}</div>
                <p>{item.label}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="info-section">
          <div className="section-heading">
            <span className="eyebrow">How it works</span>
            <h2>Simple flow. Real progress.</h2>
          </div>
          <div className="steps-grid">
            {['Upload', 'Generate', 'Study', 'Practice', 'Improve'].map((step, index) => (
              <div key={step} className="step-card">
                <span className="step-index">0{index + 1}</span>
                <h3>{step}</h3>
              </div>
            ))}
          </div>
        </section>

        <section className="cta-panel">
          <div>
            <span className="eyebrow">Try the demo</span>
            <h3>Explore the experience before you upload files.</h3>
          </div>
          <button className="primary-btn" onClick={() => setCurrentView(onboardingComplete ? 'dashboard' : 'onboarding')}>TRY DEMO</button>
        </section>
      </main>
    </div>
  );

  const renderDashboard = () => (
    <div className="app-shell dashboard-shell">
      <aside className="sidebar">
        <div className="brand-wrap">
          <div className="brand-badge">S</div>
          <div className="brand">StudySpark</div>
        </div>
        <nav className="nav-list">
          {['Home', 'My Reviewers', 'Flashcards', 'Practice Exams', 'Schedule', 'Progress', 'Settings', 'Profile'].map((item) => (
            <button key={item} className={item === 'Home' ? 'nav-item active' : 'nav-item'} onClick={() => setCurrentView(item === 'Home' ? 'dashboard' : item === 'My Reviewers' ? 'reviewer' : item === 'Flashcards' ? 'flashcards' : item === 'Practice Exams' ? 'practice' : item === 'Schedule' ? 'schedule' : item === 'Progress' ? 'progress' : item === 'Settings' ? 'settings' : 'dashboard')}>{item}</button>
          ))}
        </nav>
      </aside>

      <main className="main-panel">
        {isOffline && <div className="offline-banner">You're offline. Previously generated content remains available.</div>}
        <header className="panel-header">
          <div>
            <p className="eyebrow">Good afternoon, {profile.name}! 👋</p>
            <h2>Ready to study?</h2>
          </div>
          <div className="header-actions">
            <button className="primary-btn small" onClick={() => setCurrentView('reviewer')}>+ CREATE REVIEWER</button>
            <button className="icon-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀' : '🌙'}</button>
          </div>
        </header>

        <section className="overview-grid">
          <div className="card">
            <div className="card-header">
              <span className="eyebrow">UPCOMING EXAM</span>
              <button className="ghost-btn small" onClick={() => setCurrentView('schedule')}>STUDY NOW</button>
            </div>
            <h3>{sortedSchedules[0]?.subject || 'No exam scheduled yet'}</h3>
            <p>{sortedSchedules[0] ? formatDate(`${sortedSchedules[0].date}T${sortedSchedules[0].time}`) : 'Add your next exam'}</p>
            <div className="countdown-row"><strong>{sortedSchedules[0] ? '12 days remaining' : 'Start by scheduling an exam'}</strong></div>
            <div className="progress-bar"><span style={{ width: '75%' }} /></div>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="eyebrow">TODAY'S STUDY GOAL</span>
            </div>
            <h3>Complete one practice exam.</h3>
            <div className="progress-bar"><span style={{ width: '80%' }} /></div>
            <small>Progress: 80%</small>
          </div>
        </section>

        <section className="quick-actions card">
          <h3>QUICK ACTIONS</h3>
          <div className="action-list">
            <button className="action-pill" onClick={() => setCurrentView('reviewer')}>📤 Upload Material</button>
            <button className="action-pill" onClick={() => setCurrentView('reviewer')}>📖 My Reviewers</button>
            <button className="action-pill" onClick={() => setCurrentView('practice')}>🧪 Practice Exam</button>
            <button className="action-pill" onClick={() => setCurrentView('schedule')}>📅 Exam Schedule</button>
            <button className="action-pill" onClick={() => setCurrentView('progress')}>📊 Progress</button>
          </div>
        </section>

        <section className="split-panels">
          <div className="card">
            <div className="card-header"><span className="eyebrow">RECENT REVIEWERS</span></div>
            <ul className="list-stack">
              {reviewers.slice(0, 4).map((reviewer) => <li key={reviewer.id}>{reviewer.title}</li>)}
            </ul>
          </div>

          <div className="card">
            <div className="card-header"><span className="eyebrow">STUDY SNAPSHOT</span></div>
            <div className="mini-stats two-up">
              <div><strong>{progress.totalReviewers}</strong><span>Reviewers</span></div>
              <div><strong>{progress.totalExams}</strong><span>Exams</span></div>
              <div><strong>{progress.averageScore}%</strong><span>Avg score</span></div>
              <div><strong>{progress.bestScore}%</strong><span>Best score</span></div>
            </div>
          </div>
        </section>

        <section className="card feature-preview">
          <div className="card-header"><span className="eyebrow">DEMO REVIEWER</span></div>
          <h3>{selectedReviewer?.title || 'Your reviewer'}</h3>
          <p>{selectedReviewer?.overview || 'No reviewer available yet.'}</p>
          <div className="reviewer-sections">
            {(selectedReviewer?.chapters || []).slice(0, 2).map((chapter) => (
              <div key={chapter.title} className="reviewer-section">
                <h4>{chapter.title}</h4>
                {chapter.sections.map((section) => (
                  <p key={section.heading}><strong>{section.heading}:</strong> {section.content}</p>
                ))}
              </div>
            ))}
          </div>
          <div className="chip-row">
            {(selectedReviewer?.importantTerms || []).map((term) => <span className="chip" key={term}>{term}</span>)}
          </div>
        </section>
      </main>

      <div className="bottom-nav">
        {['Home', 'Review', 'Practice', 'Schedule', 'Profile'].map((item) => <button key={item}>{item}</button>)}
      </div>
    </div>
  );

  const renderReviewerPage = () => (
    <div className="content-page">
      <div className="page-header">
        <div>
          <span className="eyebrow">MY REVIEWERS</span>
          <h2>Upload materials and build a reviewer.</h2>
        </div>
        <button className="primary-btn" onClick={() => setCurrentView('dashboard')}>BACK TO DASHBOARD</button>
      </div>

      <div className="reviewer-layout">
        <section className="card upload-panel">
          <h3>Upload Study Material</h3>
          <label className="dropzone" htmlFor="material-upload">
            <input id="material-upload" type="file" multiple accept=".pdf,.docx,.pptx,.txt,.png,.jpg,.jpeg" onChange={(event) => setUploadFiles(Array.from(event.target.files || []))} />
            <span>Drag your study materials here or <strong>SELECT FILES</strong></span>
          </label>
          <div className="uploaded-list">
            {uploadFiles.length ? uploadFiles.map((file) => (
              <div key={`${file.name}-${file.size}`} className="file-card">
                <span>📄 {file.name}</span>
                <small>{(file.size / 1024 / 1024).toFixed(1)} MB</small>
                <button className="ghost-btn small" onClick={() => setUploadFiles((prev) => prev.filter((item) => item.name !== file.name))}>Remove</button>
              </div>
            )) : <p className="empty-subtle">No files selected yet.</p>}
          </div>
          <div className="selector-panel">
            <label className="field-label">Attached file for practice</label>
            <select value={selectedUploadId} onChange={(event) => setSelectedUploadId(event.target.value)}>
              {uploads.length ? uploads.map((upload) => (
                <option key={upload.id} value={upload.id}>{upload.name}</option>
              )) : <option value="">No uploaded files yet</option>}
            </select>
          </div>
          <button className="primary-btn" onClick={generateReviewerFlow}>GENERATE REVIEWER</button>
          {processingStage !== 'idle' && <div className="status-box">{processingMessage}</div>}
        </section>

        <section className="card reviewer-list-panel">
          <h3>Saved Reviewers</h3>
          <div className="reviewer-list">
            {reviewers.map((reviewer) => (
              <button key={reviewer.id} className={selectedReviewerId === reviewer.id ? 'reviewer-item active' : 'reviewer-item'} onClick={() => setSelectedReviewerId(reviewer.id)}>
                <strong>{reviewer.title}</strong>
                <small>{reviewer.questions?.length || 2} questions</small>
              </button>
            ))}
          </div>
          {selectedReviewer && (
            <div className="reader-display">
              <h4>{selectedReviewer.title}</h4>
              <p>{selectedReviewer.overview}</p>
              <div className="chip-row">
                {(selectedReviewer.importantTerms || []).map((term) => <span key={term} className="chip">{term}</span>)}
              </div>
              <button className="ghost-btn" onClick={() => startExam(selectedReviewer.id, 10)}>Start practice</button>
            </div>
          )}
        </section>
      </div>
    </div>
  );

  const renderFlashcards = () => {
    if (!flashcards.length) return <div className="empty-state">No flashcards yet.</div>;
    const card = flashcards[currentFlashIndex % flashcards.length];
    return (
      <div className="content-page">
        <div className="page-header">
          <div><span className="eyebrow">FLASHCARDS</span><h2>Quick concept review</h2></div>
          <button className="primary-btn" onClick={() => setCurrentView('dashboard')}>BACK</button>
        </div>
        <div className="flashcard-wrap">
          <div className="flashcard" onClick={() => setFlashFlipped((prev) => !prev)}>
            <div className="flashcard-face">{flashFlipped ? card.back : card.front}</div>
          </div>
          <div className="card-actions">
            <button className="ghost-btn" onClick={() => setCurrentFlashIndex((prev) => (prev + 1) % flashcards.length)}>AGAIN</button>
            <button className="ghost-btn" onClick={() => setCurrentFlashIndex((prev) => (prev + 1) % flashcards.length)}>HARD</button>
            <button className="ghost-btn" onClick={() => setCurrentFlashIndex((prev) => (prev + 1) % flashcards.length)}>GOOD</button>
            <button className="ghost-btn" onClick={() => setCurrentFlashIndex((prev) => (prev + 1) % flashcards.length)}>EASY</button>
          </div>
        </div>
      </div>
    );
  };

  const renderPractice = () => {
    const questions = examState?.questions || [];
    if (!examState) {
      return <div className="content-page"><div className="page-header"><div><span className="eyebrow">PRACTICE EXAM</span><h2>Ready for the challenge?</h2></div><button className="primary-btn" onClick={() => setCurrentView('dashboard')}>BACK</button></div><div className="card exam-intro"><h3>{selectedReviewer?.title || 'Computer Networks'}</h3><p>20 Questions | Difficulty: Mixed | Time limit: 30 minutes</p><div className="selector-panel"><label className="field-label">Select exam</label><select value={selectedReviewerId} onChange={(event) => setSelectedReviewerId(event.target.value)}>{reviewers.map((reviewer) => <option key={reviewer.id} value={reviewer.id}>{reviewer.title}</option>)}</select></div><div className="selector-panel"><label className="field-label">Select attached file</label><select value={selectedUploadId} onChange={(event) => setSelectedUploadId(event.target.value)}>{uploads.length ? uploads.map((upload) => <option key={upload.id} value={upload.id}>{upload.name}</option>) : <option value="">No uploaded files yet</option>}</select></div><button className="primary-btn" onClick={() => startExam(selectedReviewerId || reviewers[0]?.id, 20)}>START SELECTED EXAM</button></div></div>;
    }

    const question = questions[questionIndex] || questions[0];
    const selectedAnswer = examAnswers[question?.id];

    return (
      <div className="content-page exam-page">
        <div className="exam-topbar">
          <span className="eyebrow">QUESTION {questionIndex + 1} / {questions.length}</span>
          <div className={`timer-box ${timeLeftMs <= 60000 ? 'critical' : timeLeftMs <= 300000 ? 'warning' : ''}`}>
            {String(Math.floor(timeLeftMs / 60000)).padStart(2, '0')}:{String(Math.floor((timeLeftMs % 60000) / 1000)).padStart(2, '0')}
          </div>
        </div>
        <div className="card exam-card-inner">
          <h3>{question?.prompt}</h3>
          <div className="answer-list">
            {question?.options?.map((option) => (
              <button key={option} className={selectedAnswer === option ? 'answer-choice selected' : 'answer-choice'} onClick={() => {
                setExamAnswers((prev) => ({ ...prev, [question.id]: option }));
              }}>{option}</button>
            ))}
          </div>
          <div className="question-nav-grid">
            {questions.map((item, index) => (
              <button key={item.id} className={questionIndex === index ? 'question-nav active' : 'question-nav'} onClick={() => setQuestionIndex(index)}>
                {index + 1}
              </button>
            ))}
          </div>
          <div className="exam-actions">
            <button className="ghost-btn" onClick={() => setQuestionIndex((prev) => Math.max(0, prev - 1))}>PREVIOUS</button>
            <button className="ghost-btn" onClick={() => setQuestionIndex((prev) => Math.min(questions.length - 1, prev + 1))}>NEXT</button>
            <button className="primary-btn" onClick={() => submitExam()}>SUBMIT EXAM</button>
          </div>
        </div>
      </div>
    );
  };

  const renderResults = () => {
    const result = selectedExam || examHistory[0];
    if (!result) return <div className="empty-state">No exam results yet.</div>;
    return (
      <div className="content-page">
        <div className="page-header"><div><span className="eyebrow">EXAM COMPLETE! 🎉</span><h2>{result.score} / {result.total}</h2></div><button className="primary-btn" onClick={() => setCurrentView('dashboard')}>DASHBOARD</button></div>
        <div className="card result-card">
          <div className="score-ring"><span>{result.percent}%</span></div>
          <h3>{result.percent >= 80 ? 'VERY GOOD!' : result.percent >= 60 ? 'KEEP GOING!' : 'YOU’RE BUILDING!'}</h3>
          <div className="score-grid">
            <div><strong>{result.score}</strong><span>Correct</span></div>
            <div><strong>{result.total - result.score}</strong><span>Incorrect</span></div>
            <div><strong>{result.percent}%</strong><span>Accuracy</span></div>
            <div><strong>{Math.floor(result.timeUsed / 60000)}:{String(Math.floor((result.timeUsed % 60000) / 1000)).padStart(2, '0')}</strong><span>Time</span></div>
          </div>
          <div className="card-actions">
            <button className="primary-btn" onClick={() => setCurrentView('progress')}>STUDY MY WEAK AREAS</button>
            <button className="ghost-btn" onClick={() => setCurrentView('practice')}>RETAKE WRONG QUESTIONS</button>
          </div>
        </div>
      </div>
    );
  };

  const renderSchedule = () => (
    <div className="content-page">
      <div className="page-header">
        <div><span className="eyebrow">EXAM SCHEDULER</span><h2>Prepare for upcoming exams.</h2></div>
        <button className="primary-btn" onClick={() => setCurrentView('dashboard')}>BACK</button>
      </div>
      <div className="schedule-grid">
        <section className="card">
          <h3>Add Exam</h3>
          <div className="schedule-form">
            <input placeholder="Subject" defaultValue="Computer Networks" />
            <input type="date" defaultValue="2026-09-03" />
            <input type="time" defaultValue="09:00" />
            <textarea placeholder="Optional notes" defaultValue="Final review before exam day." rows="4" />
            <button className="primary-btn" onClick={async () => {
              const fields = document.querySelectorAll('.schedule-form input, .schedule-form textarea');
              const [subject, date, time, notes] = Array.from(fields).map((field) => field.value);
              const newEntry = { id: `sch-${Date.now()}`, subject, date, time, notes, reminderSentAt: null };
              setSchedules((prev) => [...prev, newEntry]);
              if ('Notification' in window && Notification.permission === 'default') {
                await requestReminderPermission();
              }
              setCurrentView('schedule');
            }}>SAVE SCHEDULE</button>
          </div>
        </section>
        <section className="card">
          <h3>Upcoming Exams</h3>
          {sortedSchedules.map((item) => (
            <div key={item.id} className="schedule-item">
              <strong>{item.subject}</strong>
              <span>{formatDate(`${item.date}T${item.time}`, true)}</span>
              <small>{item.notes}</small>
            </div>
          ))}
        </section>
      </div>
    </div>
  );

  const renderProgress = () => (
    <div className="content-page">
      <div className="page-header"><div><span className="eyebrow">PROGRESS</span><h2>Study performance</h2></div><button className="primary-btn" onClick={() => setCurrentView('dashboard')}>BACK</button></div>
      <div className="stats-grid">
        <div className="card stat-box"><strong>{progress.totalReviewers}</strong><span>Total reviewers</span></div>
        <div className="card stat-box"><strong>{progress.totalExams}</strong><span>Total exams</span></div>
        <div className="card stat-box"><strong>{progress.averageScore}%</strong><span>Average score</span></div>
        <div className="card stat-box"><strong>{progress.bestScore}%</strong><span>Best score</span></div>
        <div className="card stat-box"><strong>{progress.questionsAnswered}</strong><span>Questions answered</span></div>
      </div>
      <div className="card">
        <h3>Topic performance</h3>
        {progress.topics.map((topic) => (
          <div key={topic.name} className="topic-row">
            <span>{topic.name}</span>
            <div className="progress-track"><span style={{ width: `${topic.value}%` }} /></div>
            <strong>{topic.value}%</strong>
          </div>
        ))}
      </div>
    </div>
  );

  const renderSettings = () => (
    <div className="content-page">
      <div className="page-header"><div><span className="eyebrow">SETTINGS</span><h2>Personalize your setup</h2></div><button className="primary-btn" onClick={() => setCurrentView('dashboard')}>BACK</button></div>
      <div className="settings-grid">
        <div className="card">
          <h3>Appearance</h3>
          <div className="segmented">
            {['light', 'dark', 'system'].map((mode) => (
              <button key={mode} className={theme === mode ? 'segment active' : 'segment'} onClick={() => setTheme(mode)}>{mode.toUpperCase()}</button>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>Data</h3>
          <div className="action-list vertical">
            <button className="ghost-btn" onClick={handleExportData}>EXPORT MY DATA</button>
            <button className="ghost-btn" onClick={handleImportData}>IMPORT DATA</button>
            <button className="ghost-btn" onClick={() => { setReviewers([]); setFlashcards([]); setSchedules([]); setExamHistory([]); }}>CLEAR ALL DATA</button>
          </div>
        </div>
        <div className="card">
          <h3>Privacy</h3>
          <p>StudySpark is designed with local-first storage. Your saved reviewers, schedules, progress, and exam history are stored on your device rather than in a traditional application database.</p>
        </div>
      </div>
    </div>
  );

  let pageContent = renderLanding();
  if (currentView === 'onboarding') pageContent = renderOnboarding();
  else if (currentView === 'dashboard') pageContent = renderDashboard();
  else if (currentView === 'reviewer') pageContent = renderReviewerPage();
  else if (currentView === 'flashcards') pageContent = renderFlashcards();
  else if (currentView === 'practice') pageContent = renderPractice();
  else if (currentView === 'results') pageContent = renderResults();
  else if (currentView === 'schedule') pageContent = renderSchedule();
  else if (currentView === 'progress') pageContent = renderProgress();
  else if (currentView === 'settings') pageContent = renderSettings();

  return (
    <>
      {activeReminder && (
        <div className="exam-reminder-toast" role="alert" aria-live="assertive">
          <div>
            <span className="eyebrow">{activeReminder?.kind === 'goodluck' ? 'GOOD LUCK' : 'EXAM REMINDER'}</span>
            <h3>{activeReminder.subject}</h3>
            <p>{activeReminder?.kind === 'goodluck' ? `Your exam starts at ${activeReminder.examTimeLabel}. Good luck and I hope you pass!` : `Review for this subject before the exam starts at ${activeReminder.examTimeLabel}.`}</p>
          </div>
          <div className="reminder-actions">
            <button className="primary-btn small" onClick={() => {
              const reviewTarget = findReviewerForSubject(activeReminder?.subject);
              setSelectedReviewerId(reviewTarget?.id || reviewers[0]?.id || '');
              setCurrentView(activeReminder?.kind === 'goodluck' ? 'dashboard' : 'reviewer');
              setActiveReminder(null);
            }}>{activeReminder?.kind === 'goodluck' ? 'OK' : 'REVIEW NOW'}</button>
            <button className="ghost-btn small" onClick={() => setActiveReminder(null)}>CLOSE</button>
          </div>
        </div>
      )}
      {resumeExamAvailable && !examState && (
        <div className="resume-banner">
          <strong>We found an unfinished exam.</strong>
          <div className="resume-actions">
            <button className="primary-btn small" onClick={() => {
              const savedExam = JSON.parse(localStorage.getItem('studyspark-active-exam') || '{}');
              if (savedExam.questions?.length) {
                setExamState(savedExam);
                setExamAnswers(savedExam.answers || {});
                setTimeLeftMs(Math.max(0, (savedExam.expiresAt || Date.now()) - Date.now()));
                setCurrentView('practice');
                setResumeExamAvailable(false);
              }
            }}>RESUME EXAM</button>
            <button className="ghost-btn small" onClick={() => {
              localStorage.removeItem('studyspark-active-exam');
              setResumeExamAvailable(false);
            }}>DISCARD</button>
          </div>
        </div>
      )}
      {showInstall && beforeInstallPrompt && (
        <div className="install-banner">
          <span>📱 TAKE STUDYSPARK WITH YOU</span>
          <button className="primary-btn small" onClick={handleInstall}>INSTALL APP</button>
        </div>
      )}
      {pageContent}
    </>
  );
}

export default App;
