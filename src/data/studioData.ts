export type TherapistId = 'vaclav' | 'honza';

export interface StudioService {
  id: string;
  name: string;
  shortName: string;
  category: 'masaze' | 'rehabilitace';
  durationMin: 30 | 60;
  priceCzk: number;
  priceLabel: string;
  summary: string;
  therapists: TherapistId[];
  relatedArticleSlug?: string;
}

export interface FeaturedTechnique {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  description: string;
  highlight: string;
  image: string;
  imageAlt: string;
  articleSlug: string;
  defaultServiceId: string;
}

export interface ArticleParagraph {
  text: string;
  emphasis?: string;
}

export interface StudioArticle {
  slug: string;
  title: string;
  cardTitle: string;
  excerpt: string;
  category: string;
  readMinutes: number;
  author: string;
  image?: string;
  imageAlt: string;
  relatedServiceId: string;
  relatedServiceLabel: string;
  pullQuote: string;
  paragraphs: string[];
}

export interface TherapistProfile {
  id: TherapistId;
  name: string;
  fullName: string;
  monogram: string;
  role: string;
  phone: string;
  phoneHref: string;
  experienceNote: string;
  specialties: string[];
}

const BASE_URL = import.meta.env.BASE_URL || '/';

export const STUDIO_IMAGES = {
  hero: `${BASE_URL}src/assets/images/hero_massage_studio_1797348683328.jpg`,
  cupping: `${BASE_URL}src/assets/images/service_cupping_therapy_1797348682197.jpg`,
  smSystem: `${BASE_URL}src/assets/images/service_sm_system_1797348684720.jpg`,
  relaxation: `${BASE_URL}src/assets/images/service_relaxation_massage_1797348686116.jpg`,
  sports: `${BASE_URL}src/assets/images/sports_massage_therapy_1797355557719.jpg`,
  sportsArticle: `${BASE_URL}src/assets/images/article_sports_recovery_1797351858198.jpg`,
  manipulation: `${BASE_URL}src/assets/images/method_spinal_manipulation_1797348686115.jpg`,
} as const;

// Validation rules synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BOOKING_VALIDATION = {
  clientNameMin: 2,
  clientNameMax: 100,
  clientEmailMin: 5,
  clientEmailMax: 160,
  clientPhoneMin: 6,
  clientPhoneMax: 25,
  clientPhonePattern: /^[+0-9\s\-()]{6,25}$/,
  noteMax: 500,
} as const;

export const STUDIO_SERVICES: StudioService[] = [
  {
    id: 'uvolnujici-30',
    name: 'Uvolňující masáž (30 min)',
    shortName: 'Uvolňující masáž 30 min.',
    category: 'masaze',
    durationMin: 30,
    priceCzk: 450,
    priceLabel: '450 Kč',
    summary: 'Cílené uvolnění šíje, ramen nebo beder pro rychlou úlevu od napětí.',
    therapists: ['vaclav', 'honza'],
    relatedArticleSlug: 'uvolnujicimasaz',
  },
  {
    id: 'uvolnujici-60',
    name: 'Uvolňující masáž (60 min)',
    shortName: 'Uvolňující masáž 60 min.',
    category: 'masaze',
    durationMin: 60,
    priceCzk: 800,
    priceLabel: '800 Kč',
    summary: 'Hluboké uvolnění pro tělo i mysl, odbourání stresu a harmonizace svalů.',
    therapists: ['vaclav', 'honza'],
    relatedArticleSlug: 'uvolnujicimasaz',
  },
  {
    id: 'sportovni-30',
    name: 'Sportovní masáž (30 min)',
    shortName: 'Sportovní masáž 30 min.',
    category: 'masaze',
    durationMin: 30,
    priceCzk: 600,
    priceLabel: '600 Kč',
    summary: 'Intenzivní příprava nebo rychlá lokální regenerace přetížených partií.',
    therapists: ['vaclav', 'honza'],
    relatedArticleSlug: 'clanekprosportovce',
  },
  {
    id: 'sportovni-60',
    name: 'Sportovní masáž (60 min)',
    shortName: 'Sportovní masáž 60 min.',
    category: 'masaze',
    durationMin: 60,
    priceCzk: 1000,
    priceLabel: '1 000 Kč',
    summary: 'Komplexní sportovní masáž urychlující regeneraci a prevenci zranění.',
    therapists: ['vaclav', 'honza'],
    relatedArticleSlug: 'clanekprosportovce',
  },
  {
    id: 'odblokovani-bolesti',
    name: 'Odblokování bolesti a prvky chiropraxe',
    shortName: 'Odblokování bolesti',
    category: 'rehabilitace',
    durationMin: 60,
    priceCzk: 1500,
    priceLabel: '1 500 Kč',
    summary: 'Cílená chiropraktická mobilizace a fyzio manipulace při akutních i chronických blokádách.',
    therapists: ['vaclav', 'honza'],
    relatedArticleSlug: 'clanekchiropraxevsmasaz',
  },
  {
    id: 'vykrupavani',
    name: 'Cvičební metoda „Vykřupávání“',
    shortName: 'Cvičební metoda „Vykřupávání“',
    category: 'rehabilitace',
    durationMin: 60,
    priceCzk: 2000,
    priceLabel: '2 000 Kč',
    summary: 'Precizní kosterní manipulace, povytažení a uvolnění skříplých svalů v mezikosterních prostorech.',
    therapists: ['honza'],
    relatedArticleSlug: 'clanekchiropraxevsmasaz',
  },
  {
    id: 'bankovani',
    name: 'Baňkování (suché a masážní)',
    shortName: 'Baňkování',
    category: 'rehabilitace',
    durationMin: 30,
    priceCzk: 250,
    priceLabel: '250 Kč',
    summary: 'Podtlaková metoda pro hloubkové prokrvení tkání, uvolnění fascií a detoxikaci.',
    therapists: ['vaclav', 'honza'],
    relatedArticleSlug: 'silabankovani',
  },
  {
    id: 'sm-system',
    name: 'Rehabilitace SM systém (individuální terapie)',
    shortName: 'SM systém — spirální stabilizace',
    category: 'rehabilitace',
    durationMin: 60,
    priceCzk: 800,
    priceLabel: '800 Kč',
    summary: 'Individuální cvičení s elastickým lanem dle MUDr. Smíška pro zdravou páteř a držení těla.',
    therapists: ['vaclav'],
    relatedArticleSlug: 'claneksmsystem',
  },
];

export const FEATURED_TECHNIQUES: FeaturedTechnique[] = [
  {
    id: 'bankovani',
    index: '01',
    title: 'Baňkování',
    subtitle: 'Tradiční podtlaková terapie · 30 min · 250 Kč',
    description:
      'Baňkování je tradiční léčebná metoda, při níž se na kůži přikládají speciální baňky, které vytvářejí podtlak. Ten prokrvuje tkáně, uvolňuje svalové napětí a fascie, odstraňuje toxiny a mírní bolest.',
    highlight: 'Používá se k úlevě od bolesti zad, svalových problémů i detoxikaci.',
    image: STUDIO_IMAGES.cupping,
    imageAlt: 'Baňkování je tradiční léčebná metoda na zádech klienta',
    articleSlug: 'silabankovani',
    defaultServiceId: 'bankovani',
  },
  {
    id: 'sm-system',
    index: '02',
    title: 'SM systém',
    subtitle: 'Rehabilitace MUDr. Smíška · 60 min · 800 Kč',
    description:
      'SM systém je unikátní rehabilitační metoda MUDr. Smíška, zaměřená na zdravou páteř a svalovou rovnováhu. Pomocí speciálního lana aktivuje spirální svaly, které protahují páteř vzhůru.',
    highlight: 'Léčí bolesti zad, skoliózu a zlepšuje držení těla. Ideální pro prevenci i rehabilitaci.',
    image: STUDIO_IMAGES.smSystem,
    imageAlt: 'SM systém — rehabilitační cvičení s elastickým lanem',
    articleSlug: 'claneksmsystem',
    defaultServiceId: 'sm-system',
  },
  {
    id: 'uvolnujici-masaz',
    index: '03',
    title: 'Uvolňující masáž',
    subtitle: 'Hluboká relaxace · 30 / 60 min · od 450 Kč',
    description:
      'Hluboké uvolnění pro tělo i mysl. Tato masáž cílí na relaxaci svalů, odbourání stresu a navození pocitu klidu a harmonie.',
    highlight: 'Skvělá volba pro únik od každodenního shonu a hluboké zklidnění nervového systému.',
    image: STUDIO_IMAGES.relaxation,
    imageAlt: 'Uvolňující masáž pro tělo i mysl v klidném studiu',
    articleSlug: 'uvolnujicimasaz',
    defaultServiceId: 'uvolnujici-60',
  },
  {
    id: 'sportovni-masaz',
    index: '04',
    title: 'Sportovní masáž',
    subtitle: 'Regenerace & výkon · 30 / 60 min · od 600 Kč',
    description:
      'Sportovní masáž uvolňuje napjaté svaly po výkonu, připravuje tělo na další zátěž a urychluje regeneraci. Zvyšuje prokrvení tkání, zmírňuje bolest a předchází zraněním.',
    highlight: 'Ideální pro aktivní profesionály, hobby sportovce i fyzicky zatěžované jedince.',
    image: STUDIO_IMAGES.sports,
    imageAlt: 'Sportovní masáž pro aktivní profesionály i hobby sportovce',
    articleSlug: 'clanekprosportovce',
    defaultServiceId: 'sportovni-60',
  },
];

export const CONTRAINDICATIONS = [
  {
    index: '01',
    title: 'Strukturální / Traumatické',
    description:
      'Nedávné operace, zlomeniny, nestabilita, nádory páteře, těžká osteoporóza, akutní trauma.',
  },
  {
    index: '02',
    title: 'Neurologické / Zánětlivé',
    description:
      'Akutní výhřezy s neuro symptomy, infekce, záněty kloubů, neurologické poruchy.',
  },
  {
    index: '03',
    title: 'Zavolejte nám',
    description:
      'Je náprava vhodná právě pro vás? Zavolejte a zdarma probereme váš stav ještě před návštěvou.',
  },
] as const;

export const THERAPISTS: TherapistProfile[] = [
  {
    id: 'vaclav',
    name: 'Václav',
    fullName: 'Václav Kefurt',
    monogram: 'VK',
    role: 'Masér a terapeut SM systému',
    phone: '+420 727 977 073',
    phoneHref: 'tel:+420727977073',
    experienceNote:
      'Specializace na cílené uvolnění svalových řetězců, spirální stabilizaci páteře a individuální péči.',
    specialties: [
      'Sportovní masáž',
      'Uvolňující masáž',
      'SM systém',
      'Chiropraktická manipulace',
      'Baňkování',
    ],
  },
  {
    id: 'honza',
    name: 'Honza',
    fullName: 'Honza',
    monogram: 'HO',
    role: 'Masér a specialista kosterní manipulace',
    phone: '+420 728 767 072',
    phoneHref: 'tel:+420728767072',
    experienceNote:
      'Specializace na cvičební metodu kosterního „vykřupávání“, odblokování chronických bolestí a sportovní regeneraci.',
    specialties: [
      'Sportovní masáž',
      'Uvolňující masáž',
      'Baňkování',
      'Chiropraktická manipulace',
      'Kosterní „vykřupávání“',
    ],
  },
];

export const STUDIO_CONTACT = {
  addressLine1: 'Střelničná 1660/31',
  addressLine2: '182 00, Praha 8 — Ládví',
  email: 'vimtolipnezty@gmail.com',
  directions:
    'Najdete nás v malém a příjemném obchodním domě LÁDVÍ hned u silnice, kde je spousta malých obchůdků a služeb. Stačí vyjít po schodech z metra a u kašny se dát doleva. Uvidíte vstup mezi bistrem po levé straně a lékárnou po pravé. Pak už stačí jen pár kroků a vlevo najdete naši masérnu.',
  mapsEmbedUrl:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2557.8423234260285!2d14.466733810669345!3d50.1266724105069!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x470beb09b3d843b5%3A0x20ab771c299e000d!2zTWFzw6HFvmUgYSBrcmFuaW9zYWtyw6FsbsOtIHRlcmFwaWUgTMOhZHbDrQ!5e0!3m2!1scs!2scz!4v1781802386700!5m2!1scs!2scz',
  hours: [
    { days: 'Pondělí – Čtvrtek', time: '09:00 – 19:00', note: 'Běžná provozní doba' },
    { days: 'Pátek', time: 'Dle domluvy', note: 'Termíny na vyžádání' },
    { days: 'Sobota', time: 'Dle domluvy', note: 'Termíny na vyžádání' },
    { days: 'Neděle', time: 'Dle domluvy', note: 'Termíny na vyžádání' },
  ],
} as const;

export const STUDIO_ARTICLES: StudioArticle[] = [
  {
    slug: 'silabankovani',
    cardTitle: 'Síla baňkování',
    title: 'Síla Baňkování: Prastaré Tajemství Úlevy a Regenerace',
    excerpt:
      'Objevte prastaré tajemství úlevy od bolesti a relaxace díky baňkování a intenzivnímu prokrvení hlubokých tkání.',
    category: 'Terapeutické techniky',
    readMinutes: 4,
    author: 'Václav Kefurt',
    image: STUDIO_IMAGES.cupping,
    imageAlt: 'Baňkování na zádech v masérském studiu',
    relatedServiceId: 'bankovani',
    relatedServiceLabel: 'Rezervovat baňkování (250 Kč)',
    pullQuote:
      'Podtlak vytvořený baňkami působí jako jemná, ale silná masáž, která pomáhá rozptýlit stagnující krev a uvolnit hluboké svalové spasmy.',
    paragraphs: [
      'Baňkování, technika stará tisíce let, si v posledních desetiletích opět získává popularitu jako efektivní metoda pro úlevu od bolesti, zlepšení krevního oběhu a celkovou regeneraci těla. Tato prastará léčebná praxe, pocházející z tradiční čínské medicíny, spočívá v přikládání speciálních baněk na kůži, kde se vytváří podtlak. Tento podtlak vtáhne kůži a povrchové svaly do baňky, čímž dochází k intenzivnímu prokrvení a stimulaci podkožních tkání.',
      'Hlavním principem baňkování je zlepšení lokálního prokrvení. Když se krev a lymfa hromadí v určité oblasti, může to vést k bolesti a zánětu. Podtlak vytvořený baňkami působí jako jemná, ale silná masáž, která pomáhá rozptýlit stagnující krev a toxiny, které se v tkáních nahromadily. Tím se uvolňují svalové spasmy a napětí, což přináší okamžitou úlevu od bolesti. Mnozí klienti popisují pocit hlubokého uvolnění a lehkosti po sezení baňkování.',
      'Kromě úlevy od bolesti zad, krku a ramen je baňkování účinné i při řešení dalších problémů. Pomáhá zmírňovat bolesti hlavy a migrény, zlepšuje trávení a může být nápomocné při léčbě celulitidy. Díky stimulaci lymfatického systému podporuje detoxikaci organismu a posiluje imunitní systém. Pro sportovce je baňkování skvělým nástrojem pro rychlejší regeneraci svalů po intenzivním tréninku a pro prevenci zranění.',
      'Existují různé typy baňkování, včetně suchého baňkování (nejběžnější), mokrého baňkování (s drobnými řezy na kůži pro odstranění krve) a masážního baňkování, kde se baňky posouvají po kůži s olejem. V našem studiu se zaměřujeme na bezpečné a efektivní suché a masážní baňkování, které je vhodné pro většinu klientů.',
      'Ačkoli baňkování zanechává na kůži charakteristické kruhové modřiny, které mohou vypadat dramaticky, nejsou bolestivé a obvykle zmizí během několika dní. Tyto stopy jsou ve skutečnosti znakem toho, že se krev a toxiny uvolnily z hlubších tkání. Před každým sezením provádíme důkladnou konzultaci, abychom zajistili, že baňkování je pro vás vhodnou metodou a abychom vyloučili případné kontraindikace.',
      'Pokud hledáte přírodní a osvědčenou metodu pro úlevu od bolesti, zlepšení vitality a celkovou pohodu, baňkování může být přesně to, co potřebujete. Objevte sílu této prastaré techniky a zažijte hlubokou úlevu a regeneraci, kterou nabízí. Objednejte se ještě dnes a nechte se hýčkat v rukou zkušeného maséra Václava Kefurta.',
    ],
  },
  {
    slug: 'claneksmsystem',
    cardTitle: 'SM systém: Klíč k rovné páteři',
    title: 'SM systém: Klíč k rovné páteři',
    excerpt:
      'Jak cvičit SM systém pro zdravou páteř, odlehčení meziobratlových plotének a lepší držení těla.',
    category: 'Rehabilitace páteře',
    readMinutes: 4,
    author: 'Václav Kefurt',
    image: STUDIO_IMAGES.smSystem,
    imageAlt: 'SM systém — spirální stabilizace páteře elastickým lanem',
    relatedServiceId: 'sm-system',
    relatedServiceLabel: 'Rezervovat individuální SM systém (800 Kč)',
    pullQuote:
      'Spirální svalové řetězce táhnou tělo vzhůru, dekomprimují páteř a současně vytvářejí přirozenou oporu pro celé tělo.',
    paragraphs: [
      'SM systém, neboli Spirální stabilizace, je unikátní metoda cvičení, která se zaměřuje na rovnováhu a správné držení těla. Vyvinul ji český lékař MUDr. Richard Smíšek, aby pomohl lidem s bolestmi zad, skoliózou a jinými problémy páteře. Cvičení využívá speciální elastické lano k aktivaci svalových spirálních řetězců, které táhnou tělo vzhůru a odlehčují tak tlak na meziobratlové ploténky.',
      'Základem metody je zapojení spirálních svalových řetězců, které dekomprimují páteř a současně ji stabilizují. Cvičením se posiluje hluboký stabilizační systém, včetně břišních svalů, svalů pánevního dna a svalů kolem páteře. Tím se vytváří přirozená opora pro celé tělo, která pomáhá obnovit správné postavení páteře a kloubů.',
      'Pravidelným cvičením SM systému můžete efektivně předcházet bolestem zad a zlepšit celkové držení těla. Je to ideální prevence i účinná rehabilitace při problémech s páteří, jako jsou vyhřezlé ploténky, skolióza nebo kyfóza. Metoda také zvyšuje svalovou sílu a koordinaci, což se pozitivně projevuje ve všech denních aktivitách.',
      'Cvičení je založeno na jednoduchých a plynulých pohybech, které jsou snadno zapamatovatelné. Pro správné provádění je ale klíčové naučit se techniku od zkušeného terapeuta. S jeho pomocí se vyhnete chybám a zajistíte si maximální účinek. Poté již můžete cvičit samostatně v pohodlí domova, stačí vám k tomu pouze elastické lano.',
      'SM systém je vhodný pro každého – od dětí se skoliózou, přes sportovce, až po seniory. Je obzvláště prospěšný pro lidi se sedavým zaměstnáním, kteří tráví mnoho času u počítače, a pro ty, kteří se potýkají s chronickými bolestmi zad. Díky univerzálnosti a šetrnosti metody ji může praktikovat opravdu kdokoliv bez ohledu na věk či fyzickou kondici.',
      'Pokud hledáte cestu ke zdravější a rovnější páteři, jsme tu pro vás. Nabízíme individuální terapie SM systému, kde ke každému klientovi přistupujeme s maximální citlivostí a empatií. Sestavíme pro vás cvičební plán na míru, přesně podle vašich potřeb a zdravotního stavu. Pomůžeme vám objevit radost z pohybu bez bolesti a vrátit se k aktivnímu životu.',
    ],
  },
  {
    slug: 'uvolnujicimasaz',
    cardTitle: 'Proč potřebujete uvolňující masáž',
    title:
      'Proč potřebujete uvolňující masáž? Zbavte se stresu a napětí s hlubokou uvolňující masáží',
    excerpt:
      'Zbavte se stresu a napětí s hlubokou uvolňující masáží. Přečtěte si konkrétní benefity pro tělo i spánek.',
    category: 'Relaxace a regenerace',
    readMinutes: 5,
    author: 'Václav Kefurt',
    image: STUDIO_IMAGES.relaxation,
    imageAlt: 'Hluboká uvolňující masáž zad a ramen',
    relatedServiceId: 'uvolnujici-60',
    relatedServiceLabel: 'Rezervovat uvolňující masáž (od 450 Kč)',
    pullQuote:
      'Hluboká uvolňující masáž je mnohem víc než jen příjemné pohlazení — je to terapeutický proces aktivující parasympatický nervový systém.',
    paragraphs: [
      'V dnešní uspěchané době je snadné nechat se pohltit stresem a napětím, které se postupně hromadí v našem těle i mysli. Dlouhé hodiny u počítače, neustálý shon a nedostatek času na odpočinek si vybírají svou daň. Bolesti zad, krku a ramen se stávají běžným společníkem a naše mysl je neustále zaměstnána starostmi. V takových chvílích je důležité najít efektivní způsob, jak se těchto negativních vlivů zbavit a dopřát si tolik potřebnou úlevu. Jedním z nejúčinnějších a nejpříjemnějších řešení je hluboká uvolňující masáž, která nabízí komplexní benefity pro tělo i duši.',
      'Hluboká uvolňující masáž se zaměřuje na hlubší vrstvy svalů a pojivových tkání, kde se často usazuje chronické napětí a uzly. Masér využívá speciální techniky, jako je pomalý tlak, tření a hnětení, aby rozrušil svalové adheze a uvolnil ztuhlé oblasti. Tento proces nejenže přináší okamžitou úlevu od bolesti a ztuhlosti, ale také zlepšuje krevní oběh a lymfatickou drenáž. Díky zvýšenému průtoku krve se do svalů dostává více kyslíku a živin, což urychluje jejich regeneraci a pomáhá odplavovat metabolické odpady.',
      'Jedním z hlavních benefitů uvolňující masáže je její schopnost redukovat stres a úzkost. Během masáže dochází k aktivaci parasympatického nervového systému, který je zodpovědný za stav relaxace a odpočinku. Tělo začne produkovat endorfiny, což jsou přirozené látky tlumící bolest a navozující pocit pohody. Mnoho lidí popisuje, že se po masáži cítí klidnější, vyrovnanější a mají jasnější mysl. Tento efekt se přenáší i do běžného života, kdy se lépe vyrovnáváme se stresovými situacemi a máme celkově pozitivnější náhled na svět.',
      'Kromě psychologických benefitů má uvolňující masáž také významný vliv na fyzické zdraví. Pravidelné masáže mohou pomoci zlepšit držení těla, protože uvolňují svalové nerovnováhy, které často vedou k bolestem zad a krku. Dále mohou zvýšit flexibilitu a rozsah pohybu v kloubech, což je důležité pro prevenci zranění a udržení celkové pohyblivosti. Pro ty, kteří trpí nespavostí, může být masáž účinným nástrojem pro zlepšení kvality spánku, jelikož pomáhá uvolnit napětí, které často brání usínání.',
      'Uvolňující masáž není jen o úlevě od akutní bolesti, je to také skvělý nástroj pro prevenci. Pravidelné masáže pomáhají udržovat svaly v dobré kondici, zabraňují hromadění napětí a snižují riziko vzniku chronických bolestí. Může být prospěšná pro široké spektrum lidí, od kancelářských pracovníků se sedavým zaměstnáním, přes sportovce, kteří potřebují rychlejší regeneraci, až po kohokoli, kdo se cítí pod tlakem a potřebuje chvíli vypnout. Investice do sebe a svého zdraví se vždy vyplatí, a uvolňující masáž je jednou z nejlepších forem takové investice.',
      'Závěrem lze říci, že hluboká uvolňující masáž je mnohem víc než jen příjemné pohlazení. Je to terapeutický proces, který má prokazatelné účinky na naše fyzické i duševní zdraví. Pokud se cítíte pod tlakem, trpíte bolestmi nebo prostě jen potřebujete chvíli pro sebe, zvažte návštěvu maséra. Dopřejte svému tělu i mysli tu nejlepší péči, kterou si zaslouží. Uvidíte, že se nejen zbavíte nepříjemného napětí, ale získáte i novou energii a vitalitu do každodenního života.',
    ],
  },
  {
    slug: 'clanekprosportovce',
    cardTitle: 'Regenerace pro sportovce',
    title: 'Regenerace pro sportovce',
    excerpt:
      'Jak sportovní masáž pomáhá k rychlejší regeneraci svalů, odplavování kyseliny mléčné a prevenci zranění.',
    category: 'Sportovní výkon',
    readMinutes: 4,
    author: 'Václav Kefurt',
    image: STUDIO_IMAGES.sportsArticle,
    imageAlt: 'Sportovní masáž a regenerace zad a ramen pro sportovce',
    relatedServiceId: 'sportovni-60',
    relatedServiceLabel: 'Rezervovat sportovní masáž (od 600 Kč)',
    pullQuote:
      'Trénink je jen polovina úspěchu — pravidelná sportovní masáž odhalí přetěžované svaly dříve, než se z nich stane zranění.',
    paragraphs: [
      'Trénink je jen polovina úspěchu. Úspěšná regenerace je stejně důležitá, ne-li důležitější, pro dlouhodobý sportovní výkon a zdraví. Zatímco kvalitní strava a spánek tvoří základ, sportovní masáž představuje klíčový nástroj, který dokáže proces regenerace urychlit a posunout na vyšší úroveň. Pro každého sportovce, od amatéra po profesionála, je to nezbytná součást péče o tělo.',
      'Sportovní masáž se od klasické liší intenzitou a zaměřením. Jejím hlavním cílem je připravit svaly na výkon nebo je po něm zregenerovat. Působením na svalové tkáně dochází k prokrvení a urychlení odplavování metabolických zplodin, jako je kyselina mléčná. To vede k výraznému snížení svalové únavy a pocitu ztuhlosti po tréninku.',
      'Díky intenzivní stimulaci krevního oběhu se ke svalům rychleji dostávají živiny a kyslík, které jsou nezbytné pro jejich obnovu a růst. Tím se výrazně urychluje regenerace svalů a jejich připravenost na další zátěž. Masáž také pomáhá uvolňovat svalové uzly, což vede k lepšímu rozsahu pohybu a celkově efektivnějšímu fungování svalů.',
      'Jednou z největších výhod sportovní masáže je účinná prevence zranění. Pravidelná masáž odhalí a ošetří místa s přetěžovanými svaly dříve, než se z nich stane vážný problém. Pomáhá také eliminovat svalovou nerovnováhu, zlepšuje flexibilitu a elasticitu svalů, čímž snižuje riziko natržení nebo jiných poranění.',
      'Masáž se dělí na několik typů v závislosti na fázi tréninku. Před sportovním výkonem se provádí stimulační masáž, která připraví svaly na zátěž a zlepší jejich prokrvení. Naopak regenerační masáž, která se provádí po výkonu, má za cíl uvolnit napětí, odstranit únavu a urychlit proces hojení mikrotraumat.',
      'Sportovní masáž by měla být součástí komplexní péče o tělo, která zahrnuje také kvalitní stravu, dostatek spánku a správnou hydrataci. Najít profesionálního maséra, který rozumí sportovním potřebám, je klíčové pro maximální využití jejích benefitů. Investice do regenerace se vždy vrátí v podobě lepších výkonů a zdravého těla.',
    ],
  },
  {
    slug: 'clanekzivotnistyl',
    cardTitle: 'Tipy pro aktivní život',
    title: 'Klíč k harmonii: Tipy pro aktivní a zdravý život',
    excerpt:
      'Jednoduché kroky k aktivnějšímu životnímu stylu, pevnému duševnímu zdraví a každodenní psychické odolnosti.',
    category: 'Životní styl',
    readMinutes: 4,
    author: 'Václav Kefurt',
    imageAlt: 'Aktivní a zdravý životní styl — rovnováha těla a mysli',
    relatedServiceId: 'uvolnujici-60',
    relatedServiceLabel: 'Dopřát si regenerační masáž',
    pullQuote:
      'Péče o sebe není sobecká — je to základ pro to, abyste mohli být silní pro sebe i pro ostatní.',
    paragraphs: [
      'Aktivní životní styl není jen o fyzické kondici, ale především o budování pevného duševního zdraví. Klíčem je nalezení rovnováhy mezi tělem a myslí. Místo abychom byli obětí destruktivních návyků, jako je přejídání, alkohol nebo drogy, měli bychom se naučit jídlo a pohyb využívat jako nástroje k posílení naší psychiky. Dobře zvolené jídlo a pravidelná fyzická aktivita nás učí zodpovědnosti, disciplíně a dávají nám pocit kontroly nad vlastním životem.',
      'Vztah k jídlu by měl být postaven na respektu. Místo přejídání se ze stresu nebo smutku se zaměřte na kvalitní, výživné potraviny, které vám dodají energii a podpoří vaši mysl. Vyvážená strava bohatá na vitamíny a minerály má přímý vliv na vaši náladu a celkovou psychickou pohodu. Uvědomte si, že jídlo je palivo, které nám umožňuje žít a radovat se z pohybu, ne prostředek k řešení emocí.',
      'Pohyb je jedním z nejúčinnějších léků na duševní zdraví. Ať už jde o cvičení, tanec, nebo prostou procházku v přírodě, uvolňuje hormony štěstí, jako je endorfin, a snižuje hladinu stresového hormonu kortizolu. Pravidelný pohyb vám pomůže zbavit se úzkosti, zlepšit kvalitu spánku a získat sebevědomí. Důležité je najít si aktivitu, která vás baví, a vnímat ji jako radostnou součást dne, nikoli jako povinnost.',
      'Zdravé mezilidské vztahy a denní rutina jsou základem duševní pohody. Obklopte se lidmi, kteří vás podporují, a zároveň nezavírejte oči před problémy těch, kteří vás potřebují. Vaše práce, ačkoli se někdy může zdát náročná, vám dává strukturu, smysl a pocit, že jste užiteční. Je to přirozená součást vašeho života, která vám pomáhá udržet se v kondici jak mentálně, tak i finančně. Nebojte se přijmout zodpovědnost a budovat si vlastní smysluplný život.',
      'Nedostatečná hydratace má negativní vliv na vaši koncentraci a náladu. Pijte dostatek čisté vody po celý den, aby vaše tělo i mozek fungovaly optimálně. Zároveň nezapomínejte trávit čas venku. Výlety do přírody, procházky v lese nebo posezení v parku mají terapeutické účinky. Kontakt s přírodou snižuje stres, podporuje kreativitu a pomáhá vám udržet si jasnou mysl.',
      'Využijte pohyb, správnou výživu a zdravé návyky k budování psychické odolnosti. Naučte se poslouchat své tělo a poznat, co potřebuje. Nebojte se zpomalit, odpočinout si a dopřát si čas pro sebe. Péče o sebe není sobecká, je to základ pro to, abyste mohli být silní pro sebe i pro ostatní. Vytvořte si zdravé rituály, které vás podporují, a uvědomte si, že každý den je příležitostí k malé pozitivní změně.',
    ],
  },
  {
    slug: 'clanekchiropraxevsmasaz',
    cardTitle: 'Rozdíl mezi masáží a chiropraxí',
    title: 'Masáž vs. Chiropraxe: Porozumějte rozdílům a zjistěte, co je pro vás nejlepší',
    excerpt:
      'Porozumějte rozdílům mezi prací s měkkými tkáněmi a mobilizací páteře a zjistěte, kdy je nejlepší kombinace obojího.',
    category: 'Odborný pohled',
    readMinutes: 5,
    author: 'Václav Kefurt',
    image: STUDIO_IMAGES.manipulation,
    imageAlt: 'Chiropraktická manipulace a mobilizace páteře',
    relatedServiceId: 'odblokovani-bolesti',
    relatedServiceLabel: 'Rezervovat odblokování bolesti (1 500 Kč)',
    pullQuote:
      'V ideálním případě se masáž a prvky chiropraxe vzájemně doplňují — masáž připraví svaly na manipulaci a uvolní napětí po ní.',
    paragraphs: [
      'Když vás přepadne bolest zad, svalová ztuhlost nebo celkové napětí, často se zamýšlíte, jakou formu pomoci zvolit. Masáže a chiropraxe jsou dvě široce vyhledávané, ale přesto odlišné metody, které nabízejí úlevu od bolesti a podporují zlepšení pohybového aparátu. I když se v praxi mohou účinně doplňovat, je důležité pochopit jejich individuální cíle, unikátní techniky a filozofické základy. Správná volba závisí na přesné příčině vašich obtíží a na tom, jaký typ úlevy a péče vaše tělo nejvíce potřebuje. Proto je klíčové se s oběma disciplínami seznámit do hloubky.',
      'Masáž je terapie zaměřená primárně na měkké tkáně lidského těla. To zahrnuje svaly, šlachy, vazy a fasciální struktury, které obalují a propojují svaly. Jejím hlavním účelem je uvolnit nahromaděné napětí, účinně snížit bolest, výrazně zlepšit krevní oběh v ošetřovaných oblastech a podpořit celkovou hlubokou relaxaci. Maséři využívají širokou škálu technik, jako je intenzivní hnětení, cílené tření, jemné tepání, přímý tlak a pasivní či aktivní protahování, aby dosáhli manipulace s těmito tkáněmi a obnovili jejich přirozenou funkci. Masáž je ideální pro ty, kteří hledají fyzickou i psychickou úlevu.',
      'Chiropraxe je oproti masáži komplexní zdravotnická disciplína, která se soustředí na diagnostiku, léčbu a prevenci poruch nervového, svalového a kosterního systému, s důrazem na páteř a její klíčovou roli. Chiropraktici zastávají názor, že optimální fungování nervového systému, který je chráněn páteří, je naprosto nezbytné pro udržení celkového zdraví a vitality. Jejich hlavní léčebnou metodou je spinal adjustment, neboli chiropraktická manipulace. Jedná se o rychlý, precizní a kontrolovaný tlak aplikovaný na specifické klouby páteře nebo jiné klouby v těle, jehož cílem je obnovit jejich správnou mechanickou funkci a rozsah pohybu.',
      'Ačkoliv obě terapie usilují o úlevu od bolesti a zlepšení funkce pohybového aparátu, jejich cesty se liší. Masáž pracuje na povrchovější úrovni, soustředí se na svalové napětí a krevní oběh, což vede k relaxaci a zmírnění akutní ztuhlosti. Chiropraxe se naopak ponořuje hlouběji do struktury kosterního systému, řeší nesprávné postavení kloubů, zejména obratlů, a potenciální vliv na nervový systém. Zatímco masér ulevuje od svalové únavy, chiropraktik se snaží obnovit správnou mechaniku páteře, což může mít dlouhodobější dopad na držení těla a celkové zdraví nervového systému.',
      'Volba mezi masáží a chiropraxí by měla být pečlivě zvážena a závisí na vaší konkrétní diagnóze a typu bolesti. Pokud se potýkáte především se svalovým přetížením, stresem, potřebujete podpořit regeneraci po sportu, nebo toužíte po hluboké relaxaci, masáž je pro vás ideální. Na druhou stranu, pokud trpíte chronickou či akutní bolestí zad nebo krku, která souvisí s problémy páteře, máte omezenou pohyblivost kloubů, mravenčení v končetinách či specifické bolesti hlavy, chiropraktická péče by mohla být účinnějším řešením. V ideálním případě se tyto dvě metody mohou vzájemně doplňovat, kde masáž připraví svaly na manipulaci nebo uvolní napětí po ní.',
      'V našem studiu si plně uvědomujeme komplexnost pohybového aparátu a proto nabízíme celostní přístup k vašemu zdraví a pohodě. Kromě široké škály klasických masážních technik, které jsou zaměřeny na hloubkové uvolnění svalů a obnovu tkání, poskytujeme také služby, které zahrnují prvky chiropraxe. Při naší práci vždy bereme v úvahu celkové postavení vašeho těla, analyzujeme stav kloubů a páteře a s maximální opatrností aplikujeme jemné mobilizační techniky. Naším cílem není pouze poskytnout okamžitou úlevu od bolesti, ale především podpořit vaše tělo v nalezení optimální rovnováhy a funkčnosti pro dlouhodobé zdraví a vitalitu. Neváhejte se na nás obrátit.',
    ],
  },
];
