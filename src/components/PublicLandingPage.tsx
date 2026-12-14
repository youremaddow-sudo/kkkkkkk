import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ASSETS } from '../data/seedData';
import { UI_COPY } from '../utils/i18n';

export default function PublicLandingPage() {
  const {
    lang,
    setLang,
    calendar,
    toggleCalendar,
    darkMode,
    toggleDarkMode,
    setRoute,
    submitOnlineAdmission,
  } = useSchool();

  const t = UI_COPY[lang];

  const [studentName, setStudentName] = useState('');
  const [dob, setDob] = useState('');
  const [gradeApplying, setGradeApplying] = useState('');
  const [shift, setShift] = useState<'Morning' | 'Afternoon'>('Morning');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !gradeApplying || !parentName.trim() || !parentPhone.trim()) return;
    setSubmitting(true);
    try {
      await submitOnlineAdmission({
        studentName: studentName.trim(),
        dob,
        gradeApplying,
        shift,
        parentName: parentName.trim(),
        parentPhone: parentPhone.trim(),
        parentEmail: parentEmail.trim(),
      });
      setSubmitted(true);
      setStudentName('');
      setDob('');
      setGradeApplying('');
      setShift('Morning');
      setParentName('');
      setParentPhone('');
      setParentEmail('');
    } catch {
      // SchoolContext toast already reports the error
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface dark:bg-inverse-surface dark:text-inverse-on-surface transition-colors duration-200">
      {/* TopNavBar */}
      <header className="sticky top-0 z-40 border-b border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface">
        <div className="flex items-center justify-between w-full max-w-7xl mx-auto px-6 py-3 gap-4">
          {/* Brand Logo */}
          <a className="flex items-center gap-3 shrink-0" href="#home">
            <img
              alt="Fatuga School Crest"
              className="w-10 h-10 rounded-lg object-cover border border-outline-variant dark:border-outline bg-white"
              src={ASSETS.crest}
            />
            <div className="flex flex-col">
              <span className="font-display font-bold text-[20px] leading-none text-primary dark:text-inverse-primary whitespace-nowrap">
                {t.schoolName}
              </span>
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/80 mt-0.5 whitespace-nowrap">
                Jigjiga, Ethiopia
              </span>
            </div>
          </a>

          {/* Desktop Navigation Links */}
          <nav aria-label="Main Navigation" className="hidden md:flex items-center gap-6">
            <a
              className="text-sm font-bold text-primary dark:text-inverse-primary border-b-2 border-primary dark:border-inverse-primary pb-1 whitespace-nowrap"
              href="#home"
            >
              {t.home}
            </a>
            <a
              className="text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low dark:hover:bg-surface-container/20 hover:text-primary dark:hover:text-inverse-primary px-2 py-1 rounded-lg transition-colors whitespace-nowrap"
              href="#features"
            >
              {t.features}
            </a>
            <a
              className="text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low dark:hover:bg-surface-container/20 hover:text-primary dark:hover:text-inverse-primary px-2 py-1 rounded-lg transition-colors whitespace-nowrap"
              href="#admissions"
            >
              {t.admissions}
            </a>
            <a
              className="text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low dark:hover:bg-surface-container/20 hover:text-primary dark:hover:text-inverse-primary px-2 py-1 rounded-lg transition-colors whitespace-nowrap"
              href="#contact"
            >
              {t.contact}
            </a>
          </nav>

          {/* Trailing Utility Controls & Login */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Language Switcher (EN / SO / AR) */}
            <div
              aria-label="Language switcher"
              className="hidden sm:flex items-center bg-surface-container-low dark:bg-on-background/40 rounded-full p-1 border border-outline-variant dark:border-outline"
              role="group"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-on-surface-variant dark:text-inverse-on-surface text-[16px] px-1.5">
                translate
              </span>
              {(['EN', 'SO', 'AR'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                    lang === code
                      ? 'bg-secondary-container text-on-secondary-fixed'
                      : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-primary'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Calendar Toggle */}
            <button
              type="button"
              onClick={toggleCalendar}
              title="Toggle Calendar (Gregorian / Ethiopian)"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low dark:bg-on-background/40 border border-outline-variant dark:border-outline text-on-surface dark:text-inverse-on-surface hover:border-secondary transition-colors"
            >
              <span className="material-symbols-outlined text-[16px] text-secondary dark:text-secondary-fixed-dim">
                calendar_month
              </span>
              <span className="text-[11px] font-semibold whitespace-nowrap">{calendar}</span>
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              aria-label="Toggle dark mode"
              onClick={toggleDarkMode}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-surface-container-low dark:bg-on-background/40 border border-outline-variant dark:border-outline text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">
                {darkMode ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            {/* Login Button */}
            <button
              type="button"
              onClick={() => setRoute('login')}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary active:scale-95 transition-all duration-150 shadow-sm whitespace-nowrap"
            >
              {t.login}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-primary-container text-on-primary py-16 lg:py-24" id="home">
          <div className="absolute inset-0 opacity-10 pointer-events-none bg-gradient-to-br from-primary-fixed via-transparent to-secondary-container" />
          <div className="relative max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-semibold">
                <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                <span>{t.heroBadge}</span>
              </div>
              <h1 className="font-display text-3xl md:text-[40px] md:leading-[48px] font-bold text-on-primary tracking-tight text-balance">
                {t.heroTitle}
              </h1>
              <p className="text-base leading-6 text-primary-fixed max-w-2xl">
                {t.heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-secondary-container text-on-secondary-fixed text-base font-semibold hover:bg-secondary-fixed-dim active:scale-95 transition-all duration-150 shadow-md"
                  href="#admissions"
                >
                  <span>{t.applyCta}</span>
                  <span className="material-symbols-outlined">arrow_forward</span>
                </a>
                <a
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-primary-fixed-dim text-on-primary text-base font-semibold hover:bg-primary active:scale-95 transition-all duration-150"
                  href="#features"
                >
                  <span>{t.exploreCta}</span>
                </a>
              </div>

              {/* Quick Trust Metrics */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-surface-tint/40 max-w-lg tabular-nums">
                <div>
                  <p className="font-display text-2xl font-bold text-secondary-fixed">1,200+</p>
                  <p className="text-xs text-primary-fixed">Enrolled Students</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-secondary-fixed">98%</p>
                  <p className="text-xs text-primary-fixed">National Exam Pass</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-secondary-fixed">KG–12</p>
                  <p className="text-xs text-primary-fixed">Complete Pathway</p>
                </div>
              </div>
            </div>

            {/* Right Visual Card */}
            <div className="lg:col-span-5 relative">
              <div className="rounded-xl overflow-hidden border border-primary-fixed-dim/30 bg-surface-container-lowest shadow-xl">
                <img
                  alt="Fatuga School Campus in Jigjiga, Ethiopia"
                  className="w-full h-80 lg:h-96 object-cover"
                  src={ASSETS.campusHero}
                />
                <div className="p-5 bg-surface-container-lowest dark:bg-inverse-surface text-on-surface dark:text-inverse-on-surface flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined">verified</span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Accredited K–12 Campus</p>
                      <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/80">
                        Qabale 04, Jigjiga City
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold whitespace-nowrap">
                    Morning &amp; Afternoon
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* School Features Section */}
        <section className="py-16 lg:py-24 bg-surface dark:bg-inverse-surface" id="features">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <span className="text-xs font-semibold text-secondary dark:text-secondary-fixed-dim uppercase tracking-wider">
                Why Fatuga School
              </span>
              <h2 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface mt-2">
                Built for Academic Rigor &amp; Everyday Peace of Mind
              </h2>
              <p className="text-base text-on-surface-variant dark:text-inverse-on-surface/80 mt-3">
                Every detail of our curriculum and campus operations is designed to help students thrive and keep parents informed.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  icon: 'menu_book',
                  tone: 'bg-primary-fixed text-on-primary-fixed',
                  title: 'Academic Excellence',
                  desc: 'Structured STEM, humanities, and national exam preparation led by experienced, certified educators.',
                },
                {
                  icon: 'translate',
                  tone: 'bg-secondary-fixed text-on-secondary-fixed',
                  title: 'Bilingual & Arabic Support',
                  desc: 'Balanced instruction in English and Somali with dedicated Arabic language and cultural literacy tracks.',
                },
                {
                  icon: 'devices',
                  tone: 'bg-primary-fixed text-on-primary-fixed',
                  title: 'Digital Parent Portal',
                  desc: 'Real-time attendance alerts, term grade reports, and transparent fee tracking from any phone.',
                },
                {
                  icon: 'verified_user',
                  tone: 'bg-secondary-fixed text-on-secondary-fixed',
                  title: 'Safe Campus',
                  desc: 'Gated campus with trained security, clean drinking water, shaded play areas, and dedicated health support.',
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className="rounded-xl bg-surface-container-lowest dark:bg-on-background/60 p-6 border border-outline-variant dark:border-outline flex flex-col justify-between hover:border-primary transition-colors"
                >
                  <div>
                    <div className={`w-12 h-12 rounded-xl ${feat.tone} flex items-center justify-center mb-5`}>
                      <span className="material-symbols-outlined">{feat.icon}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-on-surface dark:text-inverse-on-surface mb-2">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Online Admission Form Section */}
        <section className="py-16 lg:py-24 bg-surface-container-low dark:bg-on-background/40" id="admissions">
          <div className="max-w-5xl mx-auto px-6">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-xs font-semibold text-secondary dark:text-secondary-fixed-dim uppercase tracking-wider">
                Online Admission
              </span>
              <h2 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface mt-2">
                Apply for 2025/2026 Enrollment
              </h2>
              <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80 mt-2">
                Complete the student and parent details below. Our admissions office in Jigjiga will contact you within 2 business days.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="rounded-xl bg-surface-container-lowest dark:bg-inverse-surface border border-outline-variant dark:border-outline p-6 md:p-8 shadow-sm space-y-8"
            >
              {/* Student Details */}
              <div>
                <div className="flex items-center justify-between border-b border-outline-variant dark:border-outline pb-3 mb-5">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary dark:text-inverse-primary">person</span>
                    <h3 className="font-display text-lg font-semibold text-on-surface dark:text-inverse-on-surface">
                      Student Details
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-surface-container-low dark:bg-on-background/40 text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface">
                    Calendar: {calendar}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label
                      className="block text-xs font-medium text-on-surface dark:text-inverse-on-surface mb-1.5"
                      htmlFor="studentName"
                    >
                      Full Name *
                    </label>
                    <input
                      id="studentName"
                      type="text"
                      required
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="e.g., Abdirahman Hassan Ali"
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background/30 text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label
                      className="block text-xs font-medium text-on-surface dark:text-inverse-on-surface mb-1.5"
                      htmlFor="studentDob"
                    >
                      Date of Birth ({calendar}) *
                    </label>
                    <input
                      id="studentDob"
                      type="date"
                      required
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background/30 text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label
                      className="block text-xs font-medium text-on-surface dark:text-inverse-on-surface mb-1.5"
                      htmlFor="gradeApplying"
                    >
                      Grade Applying For *
                    </label>
                    <select
                      id="gradeApplying"
                      required
                      value={gradeApplying}
                      onChange={(e) => setGradeApplying(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background/30 text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="">Select Grade</option>
                      {[
                        'KG-1',
                        'KG-2',
                        'Grade 1',
                        'Grade 2',
                        'Grade 3',
                        'Grade 4',
                        'Grade 5',
                        'Grade 6',
                        'Grade 7',
                        'Grade 8',
                        'Grade 9',
                        'Grade 10',
                        'Grade 11',
                        'Grade 12',
                      ].map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-on-surface dark:text-inverse-on-surface mb-1.5">
                      Shift Preference *
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      {(['Morning', 'Afternoon'] as const).map((s) => (
                        <label
                          key={s}
                          className="flex items-center gap-2 h-10 px-3 rounded-lg border border-outline-variant dark:border-outline cursor-pointer hover:bg-surface-container-low dark:hover:bg-on-background/30"
                        >
                          <input
                            type="radio"
                            name="shift"
                            value={s}
                            checked={shift === s}
                            onChange={() => setShift(s)}
                            className="text-primary focus:ring-primary"
                          />
                          <span className="text-sm">{s} Shift</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Parent/Guardian Details */}
              <div>
                <div className="flex items-center gap-2 border-b border-outline-variant dark:border-outline pb-3 mb-5">
                  <span className="material-symbols-outlined text-primary dark:text-inverse-primary">
                    family_restroom
                  </span>
                  <h3 className="font-display text-lg font-semibold text-on-surface dark:text-inverse-on-surface">
                    Parent / Guardian Details
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label
                      className="block text-xs font-medium text-on-surface dark:text-inverse-on-surface mb-1.5"
                      htmlFor="parentName"
                    >
                      Parent / Guardian Name *
                    </label>
                    <input
                      id="parentName"
                      type="text"
                      required
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      placeholder="e.g., Halima Mohamed"
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background/30 text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label
                      className="block text-xs font-medium text-on-surface dark:text-inverse-on-surface mb-1.5"
                      htmlFor="parentPhone"
                    >
                      Phone Number *
                    </label>
                    <input
                      id="parentPhone"
                      type="tel"
                      required
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      placeholder="+251 91 234 5678"
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background/30 text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label
                      className="block text-xs font-medium text-on-surface dark:text-inverse-on-surface mb-1.5"
                      htmlFor="parentEmail"
                    >
                      Email Address
                    </label>
                    <input
                      id="parentEmail"
                      type="email"
                      value={parentEmail}
                      onChange={(e) => setParentEmail(e.target.value)}
                      placeholder="parent@example.com"
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background/30 text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              </div>

              {/* Submit Button & Feedback */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/80">
                  By submitting, you agree to Fatuga School’s admissions review process.
                </p>
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary-container text-on-primary text-base font-semibold hover:bg-primary active:scale-95 transition-all duration-150 shadow-sm"
                >
                  <span>Submit Application</span>
                  <span className="material-symbols-outlined">send</span>
                </button>
              </div>

              {submitted && (
                <div className="rounded-lg bg-primary-fixed text-on-primary-fixed p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined">check_circle</span>
                    <p className="text-sm font-medium">
                      Application received! Added to Admin Pending Approvals for Jigjiga Admissions Office review.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoute('login')}
                    className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary transition-colors"
                  >
                    Open Staff Portal →
                  </button>
                </div>
              )}
            </form>
          </div>
        </section>

        {/* Contact Section */}
        <section className="py-16 lg:py-20 bg-surface dark:bg-inverse-surface" id="contact">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="text-xs font-semibold text-secondary dark:text-secondary-fixed-dim uppercase tracking-wider">
                  Visit Us
                </span>
                <h2 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface mt-2">
                  Contact Fatuga School
                </h2>
                <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80 mt-2">
                  Our campus office is open Saturday through Thursday, 7:30 AM – 4:30 PM.
                </p>
              </div>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-surface-container-low dark:bg-on-background/40 flex items-center justify-center text-primary dark:text-inverse-primary shrink-0">
                    <span className="material-symbols-outlined">location_on</span>
                  </div>
                  <div>
                    <p className="text-base font-semibold">Jigjiga Campus</p>
                    <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
                      Qabale 04, Near Main University Road, Jigjiga, Somali Region, Ethiopia
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-surface-container-low dark:bg-on-background/40 flex items-center justify-center text-primary dark:text-inverse-primary shrink-0">
                    <span className="material-symbols-outlined">call</span>
                  </div>
                  <div>
                    <p className="text-base font-semibold">Phone</p>
                    <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80 tabular-nums">
                      +251 25 775 4321 / +251 91 500 8899
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-surface-container-low dark:bg-on-background/40 flex items-center justify-center text-primary dark:text-inverse-primary shrink-0">
                    <span className="material-symbols-outlined">mail</span>
                  </div>
                  <div>
                    <p className="text-base font-semibold">Email</p>
                    <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
                      admissions@fatugaschool.edu.et
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="lg:col-span-7">
              <div className="rounded-xl overflow-hidden border border-outline-variant dark:border-outline bg-surface-container-lowest shadow-sm">
                <img
                  alt="Map of Qabale 04, Jigjiga, Ethiopia"
                  className="w-full h-72 object-cover"
                  src={ASSETS.jigjigaMap}
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface">
        <div className="flex flex-col md:flex-row items-center justify-between w-full max-w-7xl mx-auto px-6 py-8 gap-4">
          <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/80">
            © 2025 Fatuga School Management System. Jigjiga, Ethiopia.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <a
              className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
              href="#features"
            >
              About Us
            </a>
            <a
              className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
              href="#admissions"
            >
              Admissions
            </a>
            <a
              className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
              href="#contact"
            >
              Contact
            </a>
            <button
              type="button"
              onClick={() => setRoute('login')}
              className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
            >
              Staff &amp; Family Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
