import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar } from 'lucide-react';
import { STUDIO_ARTICLES, type StudioArticle } from '../data/studioData';
import { SafeImage } from './SafeImage';

interface ArticleReaderProps {
  article: StudioArticle;
  onClose: () => void;
  onSelectArticle: (slug: string) => void;
  onBookService: (serviceId: string) => void;
}

export function ArticleReader({
  article,
  onClose,
  onSelectArticle,
  onBookService,
}: ArticleReaderProps) {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [article.slug]);

  useEffect(() => {
    const onScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(100);
        return;
      }
      setScrollProgress(Math.min(100, Math.round((window.scrollY / docHeight) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [article.slug]);

  const currentIdx = STUDIO_ARTICLES.findIndex((a) => a.slug === article.slug);
  const prevArticle =
    currentIdx > 0 ? STUDIO_ARTICLES[currentIdx - 1] : STUDIO_ARTICLES[STUDIO_ARTICLES.length - 1];
  const nextArticle =
    currentIdx < STUDIO_ARTICLES.length - 1 ? STUDIO_ARTICLES[currentIdx + 1] : STUDIO_ARTICLES[0];

  return (
    <article className="min-h-screen bg-[#F8F9F8] pb-24">
      {/* Subtle reading progress indicator */}
      <div className="sticky top-16 md:top-[72px] z-30 h-[2px] w-full bg-[#E1E6E3]">
        <div
          className="h-full bg-[#14533C] transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${scrollProgress / 100})` }}
        />
      </div>

      <div className="max-w-[920px] mx-auto px-5 md:px-8 pt-10 md:pt-14">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#4A5852] hover:text-[#111A17] transition-colors mb-10 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Zpět na přehled článků
        </button>

        {/* Clean unboxed editorial metadata */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs md:text-sm text-[#4A5852] mb-4">
          <span className="font-medium text-[#14533C]">{article.category}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{article.readMinutes} min čtení</span>
          <span aria-hidden="true">·</span>
          <span>{article.author}</span>
        </div>

        <h1 className="font-editorial text-[32px] sm:text-5xl md:text-[56px] font-medium leading-[1.08] tracking-tight text-[#111A17] mb-6 sm:mb-8">
          {article.title}
        </h1>

        <p className="text-base sm:text-lg md:text-xl text-[#4A5852] leading-relaxed mb-8 sm:mb-10 max-w-3xl">
          {article.excerpt}
        </p>

        {/* Editorial visual header */}
        <div className="mb-10 sm:mb-12 border border-[#E1E6E3] bg-white overflow-hidden">
          {article.image ? (
            <SafeImage
              src={article.image}
              alt={article.imageAlt}
              className="w-full aspect-[16/9] object-cover"
              fallbackTitle={article.cardTitle}
              fallbackSubtitle={article.category}
            />
          ) : (
            <div className="min-h-[240px] sm:aspect-[16/9] bg-gradient-to-br from-[#111A17] via-[#162822] to-[#14533C] p-6 sm:p-10 md:p-16 flex flex-col justify-between gap-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-white/70">
                <span>Masáže na Ládví · Odborný magazín</span>
                <span>{article.category}</span>
              </div>
              <div className="max-w-2xl">
                <p className="font-editorial text-2xl sm:text-3xl md:text-5xl italic leading-tight text-white/95">
                  „{article.pullQuote}“
                </p>
              </div>
              <div className="h-[1px] w-full bg-white/15" />
            </div>
          )}
        </div>

        {/* Long-form article body in comfortable 65ch measure */}
        <div className="max-w-[68ch] mx-auto space-y-6 text-[16px] md:text-[17px] leading-[1.8] text-[#1F2C27]">
          {article.paragraphs.map((paragraph, idx) => (
            <div key={idx}>
              <p className={idx === 0 ? 'text-[18px] text-[#111A17] leading-[1.75]' : ''}>
                {paragraph}
              </p>

              {/* Insert editorial pull quote after paragraph 2 for visual rhythm */}
              {idx === 1 && (
                <blockquote className="my-10 py-7 border-y border-[#D6DFDA]">
                  <p className="font-editorial text-2xl md:text-3xl italic leading-snug text-[#111A17]">
                    „{article.pullQuote}“
                  </p>
                </blockquote>
              )}
            </div>
          ))}
        </div>

        {/* Direct Therapy Conversion Block */}
        <div className="mt-14 sm:mt-16 bg-[#111A17] text-white p-6 sm:p-8 md:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6 md:gap-8">
          <div className="max-w-xl">
            <p className="text-xs font-mono text-[#9EC3B4] mb-2">
              Individuální péče · Praha 8 — OD Ládví
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl md:text-4xl font-medium text-white mb-3">
              Vyzkoušejte účinky terapie na vlastní kůži
            </h2>
            <p className="text-sm md:text-base text-white/75 leading-relaxed">
              Vyberte si konkrétní den a hodinu v našem online rezervačním kalendáři až měsíc dopředu,
              nebo nám zavolejte pro nezávaznou konzultaci.
            </p>
          </div>
          <div className="w-full md:w-auto md:shrink-0">
            <button
              type="button"
              onClick={() => onBookService(article.relatedServiceId)}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2.5 px-5 sm:px-6 py-3.5 text-sm font-medium bg-white text-[#111A17] hover:bg-[#EDF4F1] transition-colors text-center whitespace-normal sm:whitespace-nowrap cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#14533C] shrink-0" />
              <span>{article.relatedServiceLabel}</span>
            </button>
          </div>
        </div>

        {/* Next / Previous Article Navigation */}
        <div className="mt-14 pt-8 border-t border-[#E1E6E3] grid grid-cols-1 sm:grid-cols-2 gap-6">
          <button
            type="button"
            onClick={() => onSelectArticle(prevArticle.slug)}
            className="group text-left p-6 bg-white border border-[#E1E6E3] hover:border-[#14533C]/40 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 text-xs text-[#4A5852] mb-2">
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
              Předchozí článek
            </span>
            <p className="font-editorial text-2xl font-medium text-[#111A17]">
              {prevArticle.cardTitle}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectArticle(nextArticle.slug)}
            className="group text-left sm:text-right p-6 bg-white border border-[#E1E6E3] hover:border-[#14533C]/40 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center sm:justify-end gap-1.5 text-xs text-[#4A5852] mb-2 w-full">
              Další článek
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
            </span>
            <p className="font-editorial text-2xl font-medium text-[#111A17]">
              {nextArticle.cardTitle}
            </p>
          </button>
        </div>
      </div>
    </article>
  );
}
