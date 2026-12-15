import { useCallback, useEffect, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { Navbar } from './components/Navbar';
import { SafeImage } from './components/SafeImage';
import { ArticleReader } from './components/ArticleReader';
import { BookingSystem } from './components/BookingSystem';
import {
  CONTRAINDICATIONS,
  FEATURED_TECHNIQUES,
  STUDIO_ARTICLES,
  STUDIO_CONTACT,
  STUDIO_IMAGES,
  STUDIO_SERVICES,
  THERAPISTS,
  type TherapistId,
} from './data/studioData';

type GuidanceGoal = 'stress' | 'spine' | 'sport';

const GUIDANCE_OPTIONS: Record<
  GuidanceGoal,
  {
    tabLabel: string;
    heading: string;
    description: string;
    recommendedServiceId: string;
    recommendedServiceName: string;
    recommendedTherapist: TherapistId;
    therapistLabel: string;
    details: string;
  }
> = {
  stress: {
    tabLabel: 'Ztuhlá záda a stres',
    heading: 'Hluboká uvolňující masáž (60 min) + případné baňkování',
    description:
      'Ideální při sedavém zaměstnání, bolestech krční páteře, napětí v trapézech a psychické únavě. Pomalé hloubkové hmaty uvolní svalové uzly a aktivují regeneraci.',
    recommendedServiceId: 'uvolnujici-60',
    recommendedServiceName: 'Uvolňující masáž 60 min.',
    recommendedTherapist: 'vaclav',
    therapistLabel: 'Václav nebo Honza',
    details: '60 min · 800 Kč',
  },
  spine: {
    tabLabel: 'Blokády páteře a bolesti zad',
    heading: 'Odblokování bolesti, SM systém nebo metoda „Vykřupávání“',
    description:
      'Při chronickém přetížení zad, skolióze nebo pocitu skříplých svalů kombinujeme jemné mobilizační prvky chiropraxe, dekompresi páteře a cvičení SM systému.',
    recommendedServiceId: 'odblokovani-bolesti',
    recommendedServiceName: 'Odblokování bolesti',
    recommendedTherapist: 'honza',
    therapistLabel: 'Honza nebo Václav',
    details: '60 min · 1 500 Kč',
  },
  sport: {
    tabLabel: 'Sportovní výkon a regenerace',
    heading: 'Sportovní masáž (60 min) pro rychlé odplavení únavy',
    description:
      'Cílená intenzivní stimulace prokrvení, uvolnění svalových adhezí po náročném tréninku a účinná prevence přetížení svalových úponů i zranění.',
    recommendedServiceId: 'sportovni-60',
    recommendedServiceName: 'Sportovní masáž 60 min.',
    recommendedTherapist: 'vaclav',
    therapistLabel: 'Václav nebo Honza',
    details: '60 min · 1 000 Kč',
  },
};

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function App() {
  const [activeArticleSlug, setActiveArticleSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const match = window.location.hash.match(/^#clanek\/([a-z0-9-]+)$/i);
    if (match && STUDIO_ARTICLES.some((a) => a.slug === match[1])) {
      return match[1];
    }
    return null;
  });

  const [guidanceGoal, setGuidanceGoal] = useState<GuidanceGoal>('stress');
  const [preselectedServiceId, setPreselectedServiceId] = useState<string | null>(null);
  const [preselectedTherapistId, setPreselectedTherapistId] =
    useState<TherapistId | null>(null);

  // Sync browser back/forward navigation for articles
  useEffect(() => {
    const onHashChange = () => {
      const match = window.location.hash.match(/^#clanek\/([a-z0-9-]+)$/i);
      if (match && STUDIO_ARTICLES.some((a) => a.slug === match[1])) {
        setActiveArticleSlug(match[1]);
      } else if (activeArticleSlug) {
        setActiveArticleSlug(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [activeArticleSlug]);

  const scrollToElement = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleNavigateSection = useCallback(
    (sectionId: string) => {
      if (activeArticleSlug) {
        setActiveArticleSlug(null);
        window.history.replaceState(null, '', `#${sectionId}`);
        window.setTimeout(() => scrollToElement(sectionId), 60);
      } else {
        scrollToElement(sectionId);
      }
    },
    [activeArticleSlug, scrollToElement]
  );

  const handleOpenArticle = useCallback((slug: string) => {
    setActiveArticleSlug(slug);
    window.history.pushState(null, '', `#clanek/${slug}`);
  }, []);

  const handleCloseArticle = useCallback(() => {
    setActiveArticleSlug(null);
    window.history.replaceState(null, '', '#clanky');
    window.setTimeout(() => scrollToElement('clanky'), 60);
  }, [scrollToElement]);

  const handleBookService = useCallback(
    (serviceId: string, therapistId?: TherapistId) => {
      setPreselectedServiceId(serviceId);
      if (therapistId) setPreselectedTherapistId(therapistId);
      if (activeArticleSlug) {
        setActiveArticleSlug(null);
        window.history.replaceState(null, '', '#rezervace');
        window.setTimeout(() => scrollToElement('rezervace'), 80);
      } else {
        scrollToElement('rezervace');
      }
    },
    [activeArticleSlug, scrollToElement]
  );

  const handleBookTherapist = useCallback(
    (therapistId: TherapistId) => {
      setPreselectedTherapistId(therapistId);
      scrollToElement('rezervace');
    },
    [scrollToElement]
  );

  const clearPreselection = useCallback(() => {
    setPreselectedServiceId(null);
    setPreselectedTherapistId(null);
  }, []);

  const activeArticle = activeArticleSlug
    ? STUDIO_ARTICLES.find((a) => a.slug === activeArticleSlug) || null
    : null;

  const activeGuidance = GUIDANCE_OPTIONS[guidanceGoal];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8F9F8] text-[#111A17] flex flex-col overflow-x-clip">
        <Navbar
          onNavigateSection={handleNavigateSection}
          onStartBooking={() => handleNavigateSection('rezervace')}
        />

        {activeArticle ? (
          <main className="flex-1">
            <ArticleReader
              article={activeArticle}
              onClose={handleCloseArticle}
              onSelectArticle={handleOpenArticle}
              onBookService={(svcId) => handleBookService(svcId)}
            />
          </main>
        ) : (
          <main className="flex-1">
            {/* ==============================================================
                1. HERO SECTION — Asymmetric Editorial Split + Full-Width Proof Strip
               ============================================================== */}
            <section id="domu" className="pt-10 pb-14 md:pt-16 md:pb-20">
              <div className="max-w-[1200px] mx-auto px-5 md:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                  {/* Left: Editorial Proposition */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
                    className="lg:col-span-6 flex flex-col justify-between py-2 lg:py-4"
                  >
                    <div>
                      <p className="text-xs md:text-sm font-mono text-[#14533C] mb-5">
                        Praha 8 · OD Ládví · 16 let zkušeností
                      </p>

                      <h1 className="font-editorial text-[34px] sm:text-[48px] lg:text-[56px] font-medium leading-[1.06] tracking-tight text-[#111A17] mb-6">
                        Uvolňující cviky a kosterní manipulace, je základem bezbolestného života
                      </h1>

                      <p className="text-[15px] md:text-[17px] leading-[1.7] text-[#4A5852] max-w-xl mb-8 sm:mb-9">
                        16 let zkušeností. Objevte naše masérské techniky, které Vám uleví od
                        bolesti. Od sportovních masáží po hluboké uvolnění a komplexní terapii
                        pohybového aparátu. Vykřupávání, baňkování, prvky chiropraxe a fyzio
                        manipulace.
                      </p>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                        <button
                          type="button"
                          onClick={() => handleNavigateSection('rezervace')}
                          className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-sm font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Objednejte se hned
                          <ArrowRight className="w-4 h-4 shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleNavigateSection('sluzby')}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-medium text-[#111A17] border border-[#D4DCD7] bg-white hover:border-[#111A17] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Prohlédnout techniky
                        </button>
                      </div>
                    </div>

                    <div className="mt-8 sm:mt-10 pt-6 border-t border-[#E1E6E3] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#4A5852]">
                      <span>Václav: +420 727 977 073</span>
                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                      <span>Honza: +420 728 767 072</span>
                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                      <span>Střelničná 1660/31</span>
                    </div>
                  </motion.div>

                  {/* Right: Bespoke Daylight Studio Photography */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                    className="lg:col-span-6 relative overflow-hidden border border-[#E1E6E3] bg-white aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[500px]"
                  >
                    <SafeImage
                      src={STUDIO_IMAGES.hero}
                      alt="Interiér masérského a rehabilitačního studia Masáže na Ládví v Praze 8"
                      className="w-full h-full object-cover"
                      fallbackTitle="Masáže na Ládví"
                      fallbackSubtitle="Václav a Honza · Praha 8"
                    />
                  </motion.div>
                </div>

                {/* Full-width 4-Column Architectural Proof Strip */}
                <div className="mt-10 md:mt-14 grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E1E6E3] border border-[#E1E6E3]">
                  <div className="bg-white p-4 sm:p-5 md:p-6">
                    <p className="font-mono tabular-nums text-xl sm:text-2xl md:text-3xl font-medium text-[#111A17]">
                      16+ let
                    </p>
                    <p className="text-xs text-[#4A5852] mt-1.5 leading-relaxed">
                      Odborné masérské a rehabilitační praxe v Praze
                    </p>
                  </div>
                  <div className="bg-white p-4 sm:p-5 md:p-6">
                    <p className="font-mono tabular-nums text-xl sm:text-2xl md:text-3xl font-medium text-[#111A17]">
                      8 terapií
                    </p>
                    <p className="text-xs text-[#4A5852] mt-1.5 leading-relaxed">
                      Masáže, SM systém, baňkování, chiropraxe a vykřupávání
                    </p>
                  </div>
                  <div className="bg-white p-4 sm:p-5 md:p-6">
                    <p className="font-mono tabular-nums text-xl sm:text-2xl md:text-3xl font-medium text-[#111A17]">
                      30 dní
                    </p>
                    <p className="text-xs text-[#4A5852] mt-1.5 leading-relaxed">
                      Online rezervace konkrétních hodin měsíc dopředu
                    </p>
                  </div>
                  <div className="bg-white p-4 sm:p-5 md:p-6">
                    <p className="font-mono tabular-nums text-xl sm:text-2xl md:text-3xl font-medium text-[#111A17]">
                      Metro C
                    </p>
                    <p className="text-xs text-[#4A5852] mt-1.5 leading-relaxed">
                      Obchodní dům Ládví — pár kroků od výstupu z metra
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* ==============================================================
                2. SLUŽBY — Naše masérské techniky pro vaše zdraví
               ============================================================== */}
            <section id="sluzby" className="py-20 md:py-28 border-t border-[#E1E6E3]">
              <div className="max-w-[1200px] mx-auto px-5 md:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-14">
                  <div className="lg:col-span-7">
                    <p className="text-xs font-mono text-[#14533C] mb-3">
                      Naše masérské techniky
                    </p>
                    <h2 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#111A17]">
                      Naše masérské techniky pro vaše zdraví
                    </h2>
                  </div>
                  <div className="lg:col-span-5">
                    <p className="text-sm md:text-base text-[#4A5852] leading-relaxed">
                      V našem masérském studiu v Praze se specializujeme na celou škálu masérských
                      služeb, které vám pomohou zmírnit bolesti, zlepšit mobilitu a celkovou pohodu.
                      Každá technika je přizpůsobena vašim individuálním potřebám.
                    </p>
                  </div>
                </div>

                {/* Editorial 2-column rhythmic grid with bespoke photography */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {FEATURED_TECHNIQUES.map((tech, idx) => (
                    <motion.article
                      key={tech.id}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: '-60px' }}
                      transition={{ duration: 0.5, delay: idx * 0.06, ease: EASE_OUT_EXPO }}
                      className="group bg-white border border-[#E1E6E3] flex flex-col overflow-hidden"
                    >
                      <div className="overflow-hidden border-b border-[#E1E6E3] aspect-[4/3] bg-[#F2F5F3]">
                        <SafeImage
                          src={tech.image}
                          alt={tech.imageAlt}
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                          fallbackTitle={tech.title}
                          fallbackSubtitle={tech.subtitle}
                        />
                      </div>

                      <div className="p-6 md:p-8 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-mono text-[#4A5852] mb-3">
                            <span>{tech.index}</span>
                            <span>{tech.subtitle}</span>
                          </div>
                          <h3 className="font-editorial text-3xl font-medium text-[#111A17] mb-3">
                            {tech.title}
                          </h3>
                          <p className="text-sm md:text-[15px] text-[#4A5852] leading-relaxed mb-3">
                            {tech.description}
                          </p>
                          <p className="text-sm font-medium text-[#111A17] leading-relaxed">
                            {tech.highlight}
                          </p>
                        </div>

                        <div className="mt-7 pt-5 border-t border-[#E1E6E3] flex flex-wrap items-center justify-between gap-4">
                          <button
                            type="button"
                            onClick={() => handleBookService(tech.defaultServiceId)}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            Rezervovat
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenArticle(tech.articleSlug)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111A17] hover:text-[#14533C] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Více informací
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>

                {/* Interactive Therapy Selector Guide */}
                <div className="mt-14 bg-white border border-[#E1E6E3] p-6 md:p-10">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-5">
                      <p className="text-xs font-mono text-[#14533C] mb-2">
                        Průvodce výběrem terapie
                      </p>
                      <h3 className="font-editorial text-3xl font-medium text-[#111A17] mb-4">
                        Nevíte, která technika je pro vás nejvhodnější?
                      </h3>
                      <div className="flex flex-col gap-2" role="tablist" aria-label="Cíl návštěvy">
                        {(Object.keys(GUIDANCE_OPTIONS) as GuidanceGoal[]).map((key) => {
                          const active = guidanceGoal === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setGuidanceGoal(key)}
                              className={`text-left px-4 py-3 text-sm font-medium border transition-colors flex items-center justify-between cursor-pointer ${
                                active
                                  ? 'border-[#14533C] bg-[#EDF4F1] text-[#111A17]'
                                  : 'border-[#E1E6E3] bg-[#F8F9F8] text-[#4A5852] hover:text-[#111A17]'
                              }`}
                            >
                              <span>{GUIDANCE_OPTIONS[key].tabLabel}</span>
                              <ArrowRight
                                className={`w-4 h-4 transition-transform ${
                                  active ? 'text-[#14533C] translate-x-0.5' : 'opacity-40'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="lg:col-span-7 lg:pl-8 lg:border-l border-[#E1E6E3]">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#4A5852] mb-3">
                        <span className="text-[#14533C] font-medium">Doporučený postup</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeGuidance.details}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeGuidance.therapistLabel}</span>
                      </div>
                      <h4 className="font-editorial text-2xl md:text-3xl font-medium text-[#111A17] mb-3">
                        {activeGuidance.heading}
                      </h4>
                      <p className="text-sm md:text-[15px] text-[#4A5852] leading-relaxed mb-6">
                        {activeGuidance.description}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          handleBookService(
                            activeGuidance.recommendedServiceId,
                            activeGuidance.recommendedTherapist
                          )
                        }
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#111A17] text-white hover:bg-[#14533C] transition-colors text-center whitespace-normal sm:whitespace-nowrap cursor-pointer"
                      >
                        <span>Vybrat „{activeGuidance.recommendedServiceName}“ v kalendáři</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ==============================================================
                3. SIGNATURE METHOD SPOTLIGHT — Cvičební metoda „Vykřupávání“
               ============================================================== */}
            <section id="metoda" className="py-20 md:py-28 bg-[#111A17] text-white">
              <div className="max-w-[1200px] mx-auto px-5 md:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
                  <div className="lg:col-span-6 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-mono text-[#9EC3B4] tracking-wide mb-4">
                        Specializovaná manipulace · 60 min · 2 000 Kč
                      </p>
                      <h2 className="font-editorial text-3xl sm:text-4xl md:text-[50px] font-medium leading-[1.08] tracking-tight text-white mb-6">
                        Cvičební metoda „Vykřupávání“, manipulace pro úlevu
                      </h2>
                      <p className="text-[15px] md:text-[16px] leading-[1.8] text-white/80 tracking-[0.01em] mb-6">
                        <strong className="text-white font-semibold">
                          Objevte jedinečné cviky „vykřupávání“
                        </strong>
                        , které přináší okamžitou úlevu a dlouhodobé zlepšení pohybového aparátu.
                        Tato inovativní technika cviků zahrnuje precizní manipulaci s tělem,
                        využívající různé druhy povytažení a nadzvednutí celého těla. Cílem je
                        šetrné, ale{' '}
                        <strong className="text-white font-semibold">
                          účinné uvolnění skříplých svalů a úponů v mezikosterních prostorech
                        </strong>
                        .
                      </p>
                      <p className="text-[15px] md:text-[16px] leading-[1.8] text-white/80 tracking-[0.01em] mb-8">
                        Díky tomuto cílenému přístupu se redukuje napětí, zlepšuje se cirkulace a
                        obnovuje se přirozená pohyblivost kloubů,{' '}
                        <strong className="text-white font-semibold">
                          což vede k výrazné úlevě od bolesti a celkovému pocitu lehkosti
                        </strong>
                        . Tato metoda je zvláště účinná při{' '}
                        <strong className="text-white font-semibold">
                          řešení chronických bolestí zad, krku a kloubů
                        </strong>
                        , které jsou často způsobeny stlačením nebo nesprávnou polohou.
                      </p>
                    </div>

                    <div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 py-6 border-y border-white/15 mb-8">
                        <div>
                          <span className="font-mono text-xs text-[#9EC3B4]">01</span>
                          <p className="text-sm font-medium text-white mt-1">
                            Povytažení a dekomprese
                          </p>
                        </div>
                        <div>
                          <span className="font-mono text-xs text-[#9EC3B4]">02</span>
                          <p className="text-sm font-medium text-white mt-1">
                            Uvolnění svalových úponů
                          </p>
                        </div>
                        <div>
                          <span className="font-mono text-xs text-[#9EC3B4]">03</span>
                          <p className="text-sm font-medium text-white mt-1">
                            Přirozená hybnost kloubů
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleBookService('vykrupavani', 'honza')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-sm font-medium bg-white text-[#111A17] hover:bg-[#EDF4F1] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Vyzkoušejte tuto metodu
                        <ArrowRight className="w-4 h-4 text-[#14533C] shrink-0" />
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6 relative overflow-hidden border border-white/15 aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[320px]">
                    <SafeImage
                      src={STUDIO_IMAGES.manipulation}
                      alt="Ilustrace silové manipulace a šetrného uvolnění páteře"
                      className="w-full h-full object-cover"
                      fallbackTitle="Cvičební metoda Vykřupávání"
                      fallbackSubtitle="Kosterní manipulace pro úlevu"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* ==============================================================
                4. CONTRAINDICATIONS — Pro cvičení nesmíte mít tyto komplikace!
               ============================================================== */}
            <section id="komplikace" className="py-16 md:py-24 bg-[#F8F9F8]">
              <div className="max-w-[1200px] mx-auto px-5 md:px-8">
                <div className="max-w-2xl mb-12">
                  <p className="text-xs font-mono text-[#14533C] mb-3">
                    Bezpečnost na prvním místě
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#111A17]">
                    Pro cvičení nesmíte mít tyto komplikace!
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E1E6E3] bg-white divide-y md:divide-y-0 md:divide-x divide-[#E1E6E3]">
                  {CONTRAINDICATIONS.map((item) => (
                    <div key={item.index} className="p-7 md:p-9 flex flex-col justify-between">
                      <div>
                        <span className="font-mono text-2xl font-medium text-[#14533C]">
                          {item.index}
                        </span>
                        <h3 className="font-editorial text-2xl font-medium text-[#111A17] mt-4 mb-3">
                          {item.title}
                        </h3>
                        <p className="text-sm text-[#4A5852] leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      {item.index === '03' && (
                        <div className="mt-6 pt-5 border-t border-[#E1E6E3] flex flex-col gap-2 text-xs font-mono">
                          <a
                            href="tel:+420727977073"
                            className="inline-flex items-center gap-2 text-[#14533C] hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Václav: +420 727 977 073
                          </a>
                          <a
                            href="tel:+420728767072"
                            className="inline-flex items-center gap-2 text-[#14533C] hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Honza: +420 728 767 072
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ==============================================================
                5. ONLINE REZERVAČNÍ SYSTÉM (30 dní dopředu + hodiny + Firestore)
               ============================================================== */}
            <BookingSystem
              preselectedServiceId={preselectedServiceId}
              preselectedTherapistId={preselectedTherapistId}
              onClearPreselection={clearPreselection}
            />

            {/* ==============================================================
                6. CENÍK & PROVOZNÍ DOBA
               ============================================================== */}
            <section id="cenik" className="py-20 md:py-28 bg-[#F8F9F8]">
              <div className="max-w-[1200px] mx-auto px-5 md:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                  {/* Left: Complete Transparent Rate Card */}
                  <div className="lg:col-span-8">
                    <p className="text-xs font-mono text-[#14533C] mb-3">
                      Transparentní ceník procedur
                    </p>
                    <h2 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#111A17] mb-8">
                      Ceník masáží a rehabilitací
                    </h2>

                    <div className="border border-[#E1E6E3] bg-white divide-y divide-[#E1E6E3]">
                      {STUDIO_SERVICES.map((svc) => (
                        <div
                          key={svc.id}
                          className="p-5 md:px-7 md:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAF9] transition-colors"
                        >
                          <div className="min-w-0">
                            <h3 className="text-base font-semibold text-[#111A17]">
                              {svc.shortName}
                            </h3>
                            <p className="text-xs text-[#4A5852] mt-0.5">
                              {svc.durationMin} min ·{' '}
                              {svc.therapists.length === 2
                                ? 'Václav / Honza'
                                : svc.therapists[0] === 'vaclav'
                                  ? 'Václav'
                                  : 'Honza'}
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                            <span className="font-mono tabular-nums text-base md:text-lg font-medium text-[#111A17]">
                              {svc.priceLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleBookService(svc.id)}
                              className="px-3.5 py-2 text-xs font-medium border border-[#D4DCD7] text-[#111A17] hover:border-[#14533C] hover:bg-[#14533C] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Rezervovat
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: Opening Hours */}
                  <div className="lg:col-span-4 lg:mt-20">
                    <div className="border border-[#E1E6E3] bg-white p-7 md:p-8">
                      <p className="text-xs font-mono text-[#14533C] mb-2">Otevírací hodiny</p>
                      <h3 className="font-editorial text-3xl font-medium text-[#111A17] mb-6">
                        Provozní doba
                      </h3>

                      <dl className="divide-y divide-[#E1E6E3] text-sm">
                        {STUDIO_CONTACT.hours.map((row) => (
                          <div
                            key={row.days}
                            className="py-3.5 flex items-baseline justify-between gap-4"
                          >
                            <dt className="font-medium text-[#111A17]">{row.days}</dt>
                            <dd className="font-mono tabular-nums text-[#4A5852] text-right">
                              {row.time}
                            </dd>
                          </div>
                        ))}
                      </dl>

                      <p className="mt-6 pt-5 border-t border-[#E1E6E3] text-xs text-[#4A5852] leading-relaxed">
                        Doporučujeme rezervaci předem pro zajištění vašeho termínu. V pátek a o
                        víkendu přijímáme klienty po individuální domluvě.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ==============================================================
                7. AKTUALITY A ZAJÍMAVOSTI — All 6 Complete Editorial Articles
               ============================================================== */}
            <section
              id="clanky"
              className="py-20 md:py-28 bg-white border-y border-[#E1E6E3]"
            >
              <div className="max-w-[1200px] mx-auto px-5 md:px-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
                  <div className="max-w-2xl">
                    <p className="text-xs font-mono text-[#14533C] mb-3">
                      Odborný magazín · 6 kompletních článků
                    </p>
                    <h2 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#111A17] mb-3">
                      Aktuality a zajímavosti
                    </h2>
                    <p className="text-sm md:text-base text-[#4A5852]">
                      Přečtěte si nejnovější články a tipy ze světa masáží, rehabilitace a zdravého
                      pohybu.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {STUDIO_ARTICLES.map((article) => (
                    <article
                      key={article.slug}
                      onClick={() => handleOpenArticle(article.slug)}
                      className="group border border-[#E1E6E3] bg-[#F8F9F8] hover:border-[#14533C]/50 transition-colors flex flex-col cursor-pointer overflow-hidden"
                    >
                      {article.image ? (
                        <div className="aspect-[4/3] overflow-hidden border-b border-[#E1E6E3] bg-white">
                          <SafeImage
                            src={article.image}
                            alt={article.imageAlt}
                            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                            fallbackTitle={article.cardTitle}
                            fallbackSubtitle={article.category}
                          />
                        </div>
                      ) : (
                        <div className="aspect-[4/3] border-b border-[#E1E6E3] bg-gradient-to-br from-[#111A17] via-[#192D26] to-[#14533C] p-7 flex flex-col justify-between text-white">
                          <span className="text-[11px] font-mono text-[#9EC3B4]">
                            {article.category} · {article.readMinutes} min čtení
                          </span>
                          <p className="font-editorial text-2xl italic leading-snug text-white/95">
                            „Klíčem je nalezení rovnováhy mezi tělem a myslí.“
                          </p>
                          <div className="h-[1px] w-12 bg-white/30" />
                        </div>
                      )}

                      <div className="p-6 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#4A5852] mb-2.5">
                            <span>{article.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {article.readMinutes} min čtení
                            </span>
                          </div>
                          <h3 className="font-editorial text-2xl font-medium text-[#111A17] group-hover:text-[#14533C] transition-colors mb-2.5">
                            {article.cardTitle}
                          </h3>
                          <p className="text-sm text-[#4A5852] leading-relaxed">
                            {article.excerpt}
                          </p>
                        </div>

                        <div className="mt-6 pt-4 border-t border-[#E1E6E3]">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111A17] group-hover:text-[#14533C] transition-colors">
                            Číst článek
                            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            {/* ==============================================================
                8. O NÁS — Václav a Honza
               ============================================================== */}
            <section id="o-nas" className="py-20 md:py-28 bg-[#F8F9F8]">
              <div className="max-w-[1200px] mx-auto px-5 md:px-8">
                <div className="max-w-2xl mb-14">
                  <p className="text-xs font-mono text-[#14533C] mb-3">Tým masérny na Ládví</p>
                  <h2 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#111A17] mb-3">
                    O nás — služby, které Vám můžeme nabídnout
                  </h2>
                  <p className="text-sm md:text-base text-[#4A5852]">
                    Osobní přístup, letitá praxe a jasná specializace. Vyberte si terapeuta přesně
                    podle metody, kterou vaše tělo potřebuje.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {THERAPISTS.map((person) => (
                    <div
                      key={person.id}
                      className="bg-white border border-[#E1E6E3] p-6 sm:p-8 md:p-10 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-6 border-b border-[#E1E6E3]">
                          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                            <div className="w-14 h-14 sm:w-16 sm:h-16 bg-[#111A17] text-white flex items-center justify-center font-editorial text-2xl font-medium shrink-0">
                              {person.monogram}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#111A17]">
                                {person.name}
                              </h3>
                              <p className="text-xs text-[#4A5852] mt-0.5">{person.role}</p>
                            </div>
                          </div>
                          <a
                            href={person.phoneHref}
                            className="text-xs font-mono text-[#14533C] hover:underline whitespace-nowrap self-start sm:self-center"
                          >
                            {person.phone}
                          </a>
                        </div>

                        <p className="text-sm text-[#4A5852] leading-relaxed mt-6 mb-6">
                          {person.experienceNote}
                        </p>

                        <p className="text-xs font-mono text-[#4A5852] mb-3">
                          Prováděné techniky a terapie:
                        </p>
                        <ul className="divide-y divide-[#E1E6E3] border-y border-[#E1E6E3]">
                          {person.specialties.map((spec, idx) => (
                            <li
                              key={spec}
                              className="py-2.5 flex items-center justify-between text-sm text-[#111A17]"
                            >
                              <span>{spec}</span>
                              <span className="font-mono text-xs text-[#4A5852]">
                                0{idx + 1}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-7 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleBookTherapist(person.id)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Calendar className="w-4 h-4" />
                          Rezervovat u {person.id === 'vaclav' ? 'Václava' : 'Honzy'}
                        </button>
                        <a
                          href={person.phoneHref}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[#E1E6E3] text-[#111A17] hover:border-[#111A17] transition-colors whitespace-nowrap"
                        >
                          <Phone className="w-4 h-4 text-[#14533C]" />
                          Zavolat
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ==============================================================
                9. KONTAKT A MAPA — OD Ládví, Střelničná 1660/31
               ============================================================== */}
            <section
              id="kontakt"
              className="py-20 md:py-28 bg-white border-t border-[#E1E6E3]"
            >
              <div className="max-w-[1200px] mx-auto px-5 md:px-8">
                <div className="max-w-2xl mb-14">
                  <p className="text-xs font-mono text-[#14533C] mb-3">
                    Kde nás najdete · Metro C Ládví
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#111A17]">
                    Kontakt na naše masérské studio v Praze
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                  <div className="lg:col-span-5 border border-[#E1E6E3] bg-[#F8F9F8] p-6 sm:p-7 md:p-9 flex flex-col justify-between gap-8">
                    <div className="space-y-6">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-mono text-[#14533C] mb-2">
                          <MapPin className="w-4 h-4 shrink-0" />
                          Adresa studia
                        </div>
                        <p className="text-lg font-medium text-[#111A17]">
                          {STUDIO_CONTACT.addressLine1}
                        </p>
                        <p className="text-sm text-[#4A5852]">{STUDIO_CONTACT.addressLine2}</p>
                      </div>

                      <div className="pt-5 border-t border-[#E1E6E3] space-y-2.5">
                        <p className="text-xs font-mono text-[#14533C] mb-2">
                          Jak se objednat telefonicky nebo e-mailem
                        </p>
                        <a
                          href="tel:+420727977073"
                          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm text-[#111A17] hover:text-[#14533C] transition-colors"
                        >
                          <span className="inline-flex items-center gap-2 shrink-0">
                            <Phone className="w-4 h-4 text-[#14533C]" />
                            Telefon Václav
                          </span>
                          <span className="font-mono font-medium whitespace-nowrap">
                            +420 727 977 073
                          </span>
                        </a>
                        <a
                          href="tel:+420728767072"
                          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm text-[#111A17] hover:text-[#14533C] transition-colors"
                        >
                          <span className="inline-flex items-center gap-2 shrink-0">
                            <Phone className="w-4 h-4 text-[#14533C]" />
                            Telefon Honza
                          </span>
                          <span className="font-mono font-medium whitespace-nowrap">
                            +420 728 767 072
                          </span>
                        </a>
                        <a
                          href={`mailto:${STUDIO_CONTACT.email}`}
                          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm text-[#111A17] hover:text-[#14533C] transition-colors"
                        >
                          <span className="inline-flex items-center gap-2 shrink-0">
                            <Mail className="w-4 h-4 text-[#14533C]" />
                            E-mail
                          </span>
                          <span className="font-mono text-xs sm:text-sm break-all sm:break-normal">
                            {STUDIO_CONTACT.email}
                          </span>
                        </a>
                      </div>

                      <div className="pt-5 border-t border-[#E1E6E3]">
                        <p className="text-xs font-mono text-[#14533C] mb-2">Cesta od metra</p>
                        <p className="text-sm text-[#4A5852] leading-relaxed">
                          {STUDIO_CONTACT.directions}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleNavigateSection('rezervace')}
                      className="w-full py-3.5 px-5 text-sm font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors cursor-pointer"
                    >
                      Rezervovat online v kalendáři
                    </button>
                  </div>

                  {/* Interactive Google Maps Embed from original page */}
                  <div className="lg:col-span-7 border border-[#E1E6E3] bg-[#F2F5F3] min-h-[300px] sm:min-h-[380px] lg:min-h-[480px] overflow-hidden">
                    <iframe
                      title="Mapa masérského studia Masáže na Ládví, Střelničná 1660/31"
                      src={STUDIO_CONTACT.mapsEmbedUrl}
                      className="w-full h-full min-h-[300px] sm:min-h-[380px] lg:min-h-[480px] border-0"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                </div>
              </div>
            </section>
          </main>
        )}

        {/* Quiet Editorial Footer */}
        <footer className="bg-[#111A17] text-white/75 border-t border-white/10">
          <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <p className="font-editorial text-2xl font-medium text-white">
                Masáže na Ládví | Václav a Honza
              </p>
              <p className="text-xs text-white/60 mt-1.5">
                Střelničná 1660/31, 182 00 Praha 8 · Masáže | Václav a Honza © 2010–2026 Všechna
                práva vyhrazena.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
              <button
                type="button"
                onClick={() => handleNavigateSection('sluzby')}
                className="py-1 hover:text-white transition-colors cursor-pointer"
              >
                Služby
              </button>
              <button
                type="button"
                onClick={() => handleNavigateSection('rezervace')}
                className="py-1 hover:text-white transition-colors cursor-pointer"
              >
                Rezervace
              </button>
              <button
                type="button"
                onClick={() => handleNavigateSection('cenik')}
                className="py-1 hover:text-white transition-colors cursor-pointer"
              >
                Ceník
              </button>
              <button
                type="button"
                onClick={() => handleNavigateSection('clanky')}
                className="py-1 hover:text-white transition-colors cursor-pointer"
              >
                Články
              </button>
              <a
                href="https://share.google/1UW0yPwqjrmVjutNz"
                target="_blank"
                rel="noreferrer"
                className="py-1 text-white/55 hover:text-white transition-colors"
              >
                NR WEB MEDIA
              </a>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
