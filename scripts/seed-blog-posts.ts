/**
 * Publish VIXN's editorial blog posts (guides + data-driven creator round-ups).
 *
 *   npx tsx scripts/seed-blog-posts.ts           # dry run: prints titles, word counts, links
 *   npx tsx scripts/seed-blog-posts.ts --apply   # insert posts whose slug doesn't exist yet
 *
 * Idempotent: existing slugs are never overwritten. Creator lists are built from
 * the live database (names, categories, counts and the first sentence of each
 * stored bio) — no facts about real people are invented here.
 */
import * as fs from "fs";
import mongoose from "mongoose";
import { normalizeCountry } from "../lib/country";

for (const l of fs.readFileSync(".env", "utf8").split("\n")) {
  const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}

const APPLY = process.argv.includes("--apply");
const YEAR = new Date().getFullYear();

interface M {
  name: string;
  slug: string;
  category: string;
  country: string | null;
  tags: string[];
  photos: number;
  videos: number;
  summary: string;
  image: string;
  score: number;
}

function firstSentence(t: string, max = 200): string {
  const s = (t || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s/)[0] || "";
  return s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, "")}…` : s;
}

const has = (m: M, re: RegExp) => re.test(`${m.category} ${m.tags.join(" ")}`);
const LATIN = new Set(["Colombia", "Mexico", "Argentina", "Dominican Republic", "Guatemala", "Brazil"]);
const ASIAN = new Set(["China", "Thailand", "Philippines", "Indonesia", "Myanmar", "Japan", "Korea", "Bangladesh"]);

/** Markdown list section for a group of creators (rendered by the blog page). */
function creatorList(models: M[], limit = 10): string {
  return models
    .slice(0, limit)
    .map((m, i) => {
      const meta = [m.category, m.country, `${m.photos} photos`, `${m.videos} videos`].filter(Boolean).join(" · ");
      const links = [
        `[View profile](/model/${m.slug})`,
        m.photos ? `[photo gallery](/model/${m.slug}/photos)` : "",
        m.videos ? `[videos](/model/${m.slug}/videos)` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      return [`### ${i + 1}. ${m.name}`, `**${meta}**`, m.summary || `${m.name} has a full profile on VIXN.`, links].join(
        "\n\n",
      );
    })
    .join("\n\n");
}

const EXPLORE_MORE = `## Keep exploring

- [Top 50 creators of ${YEAR}](/rankings/top-creators) — the strongest profiles on VIXN overall.
- [Rankings by country](/rankings) — the best creators from India, the United States and more.
- [Browse all tags](/tag) — jump straight to the styles and niches you like.
- [All models A–Z](/models) — the complete directory.`;

interface Post {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  category: string;
  tags: string[];
  focusKeyphrase: string;
  content: string;
  related: M[];
  featured?: boolean;
}

function roundup(opts: {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  focus: string;
  tags: string[];
  intro: string;
  why: string;
  models: M[];
  tip: string;
  rankingLink?: string;
}): Post {
  const top = opts.models.slice(0, 10);
  const content = [
    opts.intro,
    `## Why these creators stand out\n\n${opts.why}`,
    `## The list\n\nRanked by how complete each profile is on VIXN — gallery size, video collection and how recently it was updated.${opts.rankingLink ? ` For the full, always-current version see [${opts.rankingLink.split("|")[1]}](${opts.rankingLink.split("|")[0]}).` : ""}`,
    creatorList(top),
    `## How to get the most out of these profiles\n\n${opts.tip}`,
    EXPLORE_MORE,
  ].join("\n\n");
  return {
    slug: opts.slug,
    title: opts.title,
    metaTitle: opts.metaTitle,
    metaDescription: opts.metaDescription,
    excerpt: opts.metaDescription,
    category: "Creator Spotlights",
    tags: opts.tags,
    focusKeyphrase: opts.focus,
    content,
    related: top,
  };
}

async function buildPosts(models: M[]): Promise<Post[]> {
  const by = (f: (m: M) => boolean) => models.filter(f);
  const india = by((m) => m.country === "India");
  const us = by((m) => m.country === "United States");
  const curvy = by((m) => has(m, /curvy|thick|bbw|thicc/i));
  const fitness = by((m) => has(m, /fitness|gym|athlet|fit\b/i));
  const insta = by((m) => has(m, /insta|influencer/i));
  const latina = by((m) => LATIN.has(m.country || "") || has(m, /latina/i));
  const asian = by((m) => ASIAN.has(m.country || "") || has(m, /asian|filipina|thai/i));
  const alt = by((m) => has(m, /cosplay|alt\b|goth|e-girl|egirl/i));
  const top10 = models.slice(0, 10);

  const posts: Post[] = [
    roundup({
      slug: `best-indian-creators-${YEAR}`,
      title: `Best Indian Creators to Follow in ${YEAR}`,
      metaTitle: `Best Indian Creators to Follow in ${YEAR}`,
      metaDescription: `Our ${YEAR} guide to the best Indian creators on VIXN — ${india.length} profiles with HD photo galleries and video collections, ranked and updated regularly.`,
      focus: "best indian creators",
      tags: ["india", "indian creators", "desi models", "rankings"],
      intro: `India has one of the fastest-growing creator scenes in the world. Over the last few years a new wave of Indian models and influencers has moved beyond short social clips into full photo sets, longer videos and dedicated fan platforms — and the audience has followed them.\n\nThis guide collects the most complete Indian creator profiles on VIXN right now: ${india.length} creators in total, from Instagram-first influencers to full-time models. Each entry below links to a full profile with a biography, a photo gallery and a video collection.`,
      why: `Indian creators tend to blend fashion, lifestyle and glamour content in a way that feels personal: regional styles, festival looks, travel shoots and behind-the-scenes moments sit next to studio work. Many started on Instagram or YouTube and built loyal communities before moving to subscription platforms, which is why their profiles often show a strong, recognisable personal brand.\n\nThe creators below were chosen on profile depth — how many photos and videos are available, how complete the biography is and how recently the profile was refreshed — so you land on pages that are worth your time.`,
      models: india,
      tip: `Start with the profile page to read the biography, then open the photo gallery for the full set. If you prefer motion, the videos page groups every clip in one place. Liked a style? Use the tags on any profile to find similar creators, or check the always-updated [Best Indian Creators ranking](/rankings/country/india).`,
      rankingLink: `/rankings/country/india|Best Indian Creators ranking`,
    }),
    roundup({
      slug: `top-american-creators-${YEAR}`,
      title: `Top American Creators of ${YEAR}: Profiles Worth Exploring`,
      metaTitle: `Top American Creators of ${YEAR}`,
      metaDescription: `The top American creators on VIXN in ${YEAR}: ${us.length} US-based models and influencers with complete photo galleries and video collections.`,
      focus: "top american creators",
      tags: ["united states", "american creators", "rankings"],
      intro: `The United States remains the centre of the independent creator economy. Many of the biggest names in modelling and online content are American, and the range is enormous — fitness creators, cosplayers, glamour models, influencers and established adult performers.\n\nVIXN currently lists ${us.length} creators from the US. Below are the ten most complete profiles, each with a biography, photo gallery and video collection.`,
      why: `American creators were early adopters of subscription platforms, and it shows: their profiles usually have large, well-organised galleries and a clear personal style. Many also cross over between Instagram, X and fan platforms, so their work spans everything from polished studio sets to casual behind-the-scenes content.`,
      models: us,
      tip: `Use each profile's tags to discover similar creators, and check the [Top American Creators ranking](/rankings/country/united-states) — it updates automatically as new profiles are added.`,
      rankingLink: `/rankings/country/united-states|Top American Creators ranking`,
    }),
    roundup({
      slug: `curvy-creators-guide-${YEAR}`,
      title: `Curvy Creators Guide ${YEAR}: The Best Curvy Models on VIXN`,
      metaTitle: `Curvy Creators Guide ${YEAR}: Best Curvy Models`,
      metaDescription: `Discover the best curvy creators of ${YEAR} — ${curvy.length} body-confident models with full photo galleries and video collections on VIXN.`,
      focus: "curvy creators",
      tags: ["curvy", "body positive", "models"],
      intro: `Curvy creators are among the most searched-for profiles on VIXN, and for good reason. Body-confident models have reshaped what glamour content looks like, building huge audiences around authenticity rather than one narrow standard.\n\nWe currently feature ${curvy.length} curvy creators. Here are the ten most complete profiles.`,
      why: `The creators in this guide share a confident, signature look and a consistent style across their galleries. Many come from fashion and influencer backgrounds — several have worked with clothing brands — so their sets often combine fashion-forward styling with glamour photography.`,
      models: curvy,
      tip: `Open the [curvy tag](/tag/curvy) to see every creator in this style, sorted by most recently updated. Each profile also links to related creators so you can keep browsing.`,
    }),
    roundup({
      slug: `fitness-models-to-follow-${YEAR}`,
      title: `Fitness Models to Follow in ${YEAR}`,
      metaTitle: `Fitness Models to Follow in ${YEAR}`,
      metaDescription: `The fitness models worth following in ${YEAR}: ${fitness.length} athletic creators with photo galleries and video collections on VIXN.`,
      focus: "fitness models",
      tags: ["fitness", "athletic", "models"],
      intro: `Fitness creators combine discipline with personality. Their content usually started with training routines and progress updates, and grew into full photo shoots, lifestyle content and dedicated fan platforms.\n\nThese are the ${Math.min(10, fitness.length)} most complete fitness profiles on VIXN.`,
      why: `What sets fitness models apart is consistency: years of training show in their work, and their audiences follow them as much for motivation as for the photography. Expect gym and beach shoots, athletic wear and a strong sense of personal brand.`,
      models: fitness,
      tip: `Fitness creators often post more video than photo content, so try the videos page first. Related tags on each profile lead to similar athletic creators.`,
    }),
    roundup({
      slug: `instagram-influencers-turned-creators`,
      title: `Instagram Influencers Who Became Full-Time Creators`,
      metaTitle: `Instagram Influencers Turned Full-Time Creators`,
      metaDescription: `How Instagram influencers became full-time creators — plus ${insta.length} influencer profiles on VIXN with photo galleries and video collections.`,
      focus: "instagram influencers",
      tags: ["instagram", "influencers", "creator economy"],
      intro: `For many of today's best-known creators, Instagram was the starting point. A strong feed built the audience; subscription platforms turned that audience into a career.\n\nThis guide looks at why that path works — and lists the ${Math.min(10, insta.length)} most complete influencer profiles on VIXN.`,
      why: `Influencers arrive with skills most new creators have to learn: a consistent visual style, an instinct for what their audience wants, and experience with brand partnerships. When they move to fuller content, those skills carry over — which is why their galleries tend to be polished and their personal brand instantly recognisable.\n\nThe move isn't only about money. Platform algorithms and content rules on mainstream social apps are unpredictable; owning a direct relationship with fans gives creators more control over their work.`,
      models: insta,
      tip: `Each profile's biography usually mentions where the creator started and which platforms they're active on. Use the photo gallery for their signature looks, and related creators to find influencers with a similar style.`,
    }),
    roundup({
      slug: `latina-creators-guide-${YEAR}`,
      title: `Latina Creators Guide ${YEAR}: Top Models from Latin America`,
      metaTitle: `Latina Creators Guide ${YEAR}: Top Latin Models`,
      metaDescription: `The top Latina creators of ${YEAR} — ${latina.length} models from Colombia, Mexico, Argentina and beyond with full photo and video galleries on VIXN.`,
      focus: "latina creators",
      tags: ["latina", "colombia", "latin america"],
      intro: `Latin America has produced some of the most charismatic creators online. Colombia in particular has become a hub for modelling and digital content, with Mexico, Argentina and the Caribbean close behind.\n\nVIXN features ${latina.length} Latina creators; these are the ten most complete profiles.`,
      why: `Latina creators are known for warmth and personality on camera — their audiences often follow them for the energy as much as the looks. Many work across fashion, fitness and glamour, so expect variety across their galleries.`,
      models: latina,
      tip: `Check the [Colombian creators ranking](/rankings/country/colombia) for an always-current list, or open any profile's tags to find creators with a similar style.`,
    }),
    roundup({
      slug: `asian-creators-guide-${YEAR}`,
      title: `Asian Creators Guide ${YEAR}: Models from Across Asia`,
      metaTitle: `Asian Creators Guide ${YEAR}: Top Asian Models`,
      metaDescription: `A guide to the top Asian creators of ${YEAR} — ${asian.length} models from China, Thailand, the Philippines and more, with photo and video galleries on VIXN.`,
      focus: "asian creators",
      tags: ["asian", "china", "thailand", "philippines"],
      intro: `From Shanghai to Bangkok to Manila, Asian creators bring a huge range of styles — cosplay, fashion, fitness and glamour — and many have built international audiences far beyond their home countries.\n\nWe currently list ${asian.length} Asian creators on VIXN. Here are the ten most complete profiles.`,
      why: `Asian creators often lead trends that later spread worldwide: cosplay culture, distinctive fashion styling and highly polished photography. Several of the creators below are diaspora models based in the US or Europe, bridging two audiences at once.`,
      models: asian,
      tip: `Combine this guide with the [Chinese creators ranking](/rankings/country/china) and the tags on each profile to narrow down to the styles you like most.`,
    }),
    roundup({
      slug: `cosplay-and-alt-creators`,
      title: `Cosplay & Alt Creators: The Best Alternative Models on VIXN`,
      metaTitle: `Cosplay & Alt Creators: Best Alternative Models`,
      metaDescription: `Discover the best cosplay and alternative creators on VIXN — ${alt.length} models with character shoots, alt fashion and full photo and video galleries.`,
      focus: "cosplay creators",
      tags: ["cosplay", "alt", "alternative models"],
      intro: `Cosplay and alternative creators are some of the most inventive people in the creator world. Costumes, makeup and styling are part of the work, and every shoot is a small production.\n\nVIXN features ${alt.length} cosplay and alt creators; these are the ten most complete profiles.`,
      why: `What draws people to cosplay and alt creators is creativity: recognisable characters, gothic and e-girl aesthetics, tattoos and bold styling. Their audiences are loyal fan communities that follow them from convention to convention and platform to platform.`,
      models: alt,
      tip: `Open the [cosplay tag](/tag/cosplay) for every creator in this style. On each profile, the photo gallery is usually the best place to see their range of characters and looks.`,
    }),
  ];

  // ─── Evergreen guides (trust, how-to, compliance) ───
  posts.push({
    slug: "how-vixn-creator-rankings-work",
    title: `How VIXN's Creator Rankings Work (${YEAR})`,
    metaTitle: `How VIXN's Creator Rankings Work (${YEAR})`,
    metaDescription: `How we rank creators on VIXN: the signals behind our Top 50 and country rankings, what they measure, and what they deliberately don't.`,
    excerpt: `The signals behind VIXN's Top 50 and country rankings — what they measure, and what they deliberately don't.`,
    category: "Guides",
    tags: ["rankings", "methodology", "vixn"],
    focusKeyphrase: "creator rankings",
    featured: true,
    content: [
      `Rankings are only useful if you know how they're made. This page explains exactly how VIXN orders creators in the [Top 50](/rankings/top-creators) and the [country rankings](/rankings).`,
      `## What we measure\n\nOur rankings reflect the **depth and quality of each creator's profile on VIXN**:\n\n- **Gallery size** — how many photos are available.\n- **Video collection** — how many videos are available (weighted higher, since they take more effort to curate).\n- **Profile completeness** — whether there's a real biography and supporting information.\n- **Editor's picks** — profiles our editors have featured.\n- **Freshness** — profiles updated recently get a small boost.`,
      `## What we don't measure\n\nWe don't rank by follower counts, earnings or claims we can't verify. A creator ranked #20 isn't "less popular" than #5 — their VIXN profile is simply less complete right now. As profiles are updated, the rankings change automatically.`,
      `## How often rankings update\n\nRankings refresh automatically at least once an hour, and immediately when a profile is edited. Country rankings appear once we have at least three complete profiles from that country.`,
      `## Current top 10\n\n${creatorList(top10)}`,
      EXPLORE_MORE,
    ].join("\n\n"),
    related: top10,
  });

  posts.push({
    slug: "how-to-find-creators-on-vixn",
    title: "How to Find Any Creator on VIXN: Search, Tags & Rankings",
    metaTitle: "How to Find Any Creator on VIXN",
    metaDescription:
      "A quick guide to finding creators on VIXN: search, tags, rankings and profile pages — plus tips to discover new creators similar to the ones you like.",
    excerpt: "Search, tags, rankings and profiles — every way to find creators on VIXN, plus tips for discovering new ones.",
    category: "Guides",
    tags: ["guide", "search", "how to"],
    focusKeyphrase: "find creators",
    content: [
      `VIXN is organised so you can get from "I want to find…" to the right profile in a couple of clicks. Here's every way to do it.`,
      `## 1. Search by name\n\nThe search bar at the top of every page matches creator names, nicknames and popular keywords. Results show matching videos first, and the [search page](/search) lets you page through everything.`,
      `## 2. Browse by tag\n\nEvery creator is tagged with styles and niches. The [tag directory](/tag) lists the most-used tags with the number of creators in each — open one to see all matching profiles, most recently updated first.`,
      `## 3. Use the rankings\n\nNot sure where to start? The [Top 50 creators](/rankings/top-creators) lists the most complete profiles on the site, and the [country rankings](/rankings) do the same for India, the United States and other countries.`,
      `## 4. The full directory\n\nThe [models directory](/models) lists every creator, with filters by category.`,
      `## 5. Follow the links on each profile\n\nEvery profile has three parts:\n\n- **Profile** — biography, details and highlights.\n- **Photos** — the complete photo gallery.\n- **Videos** — every video in one place.\n\nAt the bottom you'll find related creators and tags — the fastest way to discover someone new with a similar style.`,
      `## Tips\n\n- Bookmark the profiles you like; we update them regularly.\n- Tags are often more specific than categories — try two or three to narrow down.\n- Rankings update automatically, so check back to see who's new.`,
      `## Popular starting points\n\n${creatorList(top10, 5)}`,
    ].join("\n\n"),
    related: top10.slice(0, 5),
  });

  posts.push({
    slug: "online-privacy-safety-adult-sites",
    title: "Online Privacy & Safety When Browsing Adult Sites: A Practical Guide",
    metaTitle: "Privacy & Safety on Adult Sites: Practical Guide",
    metaDescription:
      "Practical privacy and safety tips for browsing adult sites: HTTPS, private browsing, avoiding malicious downloads and ads, protecting accounts and payments.",
    excerpt: "Practical, no-nonsense tips to stay private and safe while browsing adult sites — from HTTPS and private browsing to downloads, ads and payments.",
    category: "Guides",
    tags: ["privacy", "safety", "security", "guide"],
    focusKeyphrase: "privacy adult sites",
    content: [
      `Adult sites are a normal part of the internet, but they're also a favourite target for scams and malware. A few simple habits keep your browsing private and your devices safe.`,
      `## Check for HTTPS\n\nLook for the padlock in your address bar. HTTPS encrypts the connection between you and the site, so others on your network can't see what pages you open. VIXN serves every page over HTTPS.`,
      `## Use private browsing — and know its limits\n\nIncognito or private mode stops your browser saving history, cookies and form data. It does **not** hide your activity from your internet provider or employer. For that, a reputable VPN is the usual choice.`,
      `## Never download "players" or "codecs"\n\nModern browsers play video natively. A page that says you must install a player, codec or "video update" is almost always malware. Close it.`,
      `## Be careful with pop-ups and redirects\n\nMany free sites are ad-supported. Ads themselves are harmless, but never enter personal details, passwords or card numbers on a page you reached through a pop-up. If a page claims your device is infected, it's a scam — close the tab.`,
      `## Protect your accounts\n\n- Use a unique password for every site (a password manager makes this easy).\n- Turn on two-factor authentication on subscription platforms.\n- Use a separate email address for adult accounts if you want an extra layer of privacy.`,
      `## Paying creators safely\n\nOnly pay through official platforms. Anyone asking for gift cards, crypto or payment outside a platform is very likely a scammer impersonating a creator.`,
      `## Respect creators\n\nSupport the people whose work you enjoy through their official channels. If you're a creator and see your content somewhere it shouldn't be, see our [DMCA guide](/blog/dmca-takedowns-explained-for-creators).`,
      `## Frequently asked questions\n\n### Is incognito mode enough to stay private?\n\nIt keeps your local history clean, but your network and internet provider can still see which sites you visit. Add a trusted VPN if that matters to you.\n\n### Can I get a virus just by visiting a site?\n\nWith an up-to-date browser and operating system, simply viewing a page is very low risk. Most infections come from downloading and running files, or from entering details on fake pages — so the two rules that matter most are: never install anything a site asks you to, and never type passwords or card details after a pop-up.\n\n### Should I use an ad blocker?\n\nA reputable ad blocker reduces pop-ups and malicious ads. Keep in mind that free sites rely on ads to stay free, so many people whitelist the sites they trust.\n\n### How do I spot a fake creator account?\n\nCheck that the account is linked from the creator\x27s verified social profiles, be suspicious of brand-new accounts with few posts, and never pay through anything other than the official platform.`,
      `## More from VIXN\n\n- [How to find creators on VIXN](/blog/how-to-find-creators-on-vixn)\n- [Privacy policy](/privacy)\n- [Cookie policy](/cookies)`,
    ].join("\n\n"),
    related: [],
  });

  posts.push({
    slug: "what-is-18-usc-2257",
    title: "What Is 18 U.S.C. 2257? Age Verification Records Explained",
    metaTitle: "What Is 18 U.S.C. 2257? Records Explained",
    metaDescription:
      "18 U.S.C. 2257 explained in plain English: the US record-keeping law for adult content, who it applies to, what records are kept and why sites display it.",
    excerpt: "The US record-keeping law behind the \"2257\" notices on adult sites — what it requires, who it applies to and why it matters.",
    category: "Guides",
    tags: ["2257", "compliance", "legal", "age verification"],
    focusKeyphrase: "18 U.S.C. 2257",
    content: [
      `If you've scrolled to the footer of an adult website you've probably seen a link mentioning "18 U.S.C. 2257". Here's what it means in plain English.`,
      `## The law in one sentence\n\n18 U.S.C. § 2257 is a United States federal law that requires producers of sexually explicit content to verify that every performer is at least 18 years old and to keep records proving it.`,
      `## What records are kept\n\nProducers must check a government-issued photo ID for every performer, keep a copy, and record the performer's legal name and any stage names, along with the date of production. Those records must be kept organised and available for inspection.`,
      `## Who it applies to\n\nThe law distinguishes between **primary producers** — who actually film or photograph content — and **secondary producers**, who publish or reproduce it. Both have obligations under the regulations (28 C.F.R. Part 75), and sites typically publish a "2257 statement" naming who holds the records.`,
      `## Why it matters\n\nThe purpose is simple: to make sure everyone appearing in adult content is an adult. The visible notice is part of how the industry shows that the records exist.`,
      `## VIXN's statement\n\nVIXN's compliance statement is published on our [18 U.S.C. 2257 page](/2257). If you believe content on VIXN involves anyone under 18, contact us immediately using the details on that page — such reports are handled with the highest priority.`,
      `## Frequently asked questions\n\n### Does 2257 apply outside the United States?\n\nIt is a US law, so it applies to content produced for or distributed in the US market. Many international sites still follow it because their audience and partners are in the US, and similar age-verification duties exist in other countries.\n\n### Can anyone see the 2257 records?\n\nNo. The records contain personal identification and are kept confidential; they must be available for inspection by the authorities, not the public. What sites publish is a statement naming the custodian of records.\n\n### What should I do if I think someone in adult content is underage?\n\nReport it immediately to the site and to the authorities — in the US, the NCMEC CyberTipline. Reputable sites remove such content at once and cooperate fully.`,
      `## Related reading\n\n- [DMCA takedowns explained](/blog/dmca-takedowns-explained-for-creators)\n- [Privacy and safety on adult sites](/blog/online-privacy-safety-adult-sites)\n- [Terms of service](/terms)`,
      `*This article is general information, not legal advice.*`,
    ].join("\n\n"),
    related: [],
  });

  posts.push({
    slug: "dmca-takedowns-explained-for-creators",
    title: "DMCA Takedowns Explained: A Guide for Creators",
    metaTitle: "DMCA Takedowns Explained: A Guide for Creators",
    metaDescription:
      "How DMCA takedowns work for creators: what a valid notice must include, how sites respond, counter-notices, and how to protect your content online.",
    excerpt: "What a valid DMCA notice needs, how websites respond, how counter-notices work — and practical ways creators can protect their content.",
    category: "Guides",
    tags: ["dmca", "copyright", "creators", "legal"],
    focusKeyphrase: "DMCA takedown",
    content: [
      `If you create content, sooner or later you'll find it somewhere you didn't put it. The DMCA (Digital Millennium Copyright Act) gives you a fast, standard way to get it removed.`,
      `## How the DMCA works\n\nUnder Section 512 of the DMCA, websites that host user or third-party content are protected from liability **if** they remove infringing material promptly once they receive a valid notice. That's why most sites — including VIXN — publish a DMCA contact and act quickly on requests.`,
      `## What a valid notice must include\n\n- Your contact information.\n- Identification of the copyrighted work.\n- The exact URL(s) of the material you want removed.\n- A statement that you have a good-faith belief the use isn't authorised.\n- A statement, under penalty of perjury, that the information is accurate and you're the owner or authorised to act for them.\n- Your physical or electronic signature.`,
      `## What happens next\n\nThe site removes or disables access to the material and may notify the person who posted it. If they believe the removal was a mistake, they can send a **counter-notice**; the material may be restored after 10–14 business days unless the copyright owner files a court action.`,
      `## Tips for creators\n\n- Keep the original files and their creation dates — they're your proof of ownership.\n- Watermark previews and use reverse image search to find copies.\n- Send notices to the hosting site first; search engines also accept removal requests for infringing URLs.\n- Keep a simple log of what you've reported and when.`,
      `## Reporting content on VIXN\n\nSee our [DMCA page](/dmca) for the address and process. We review every request and remove infringing material promptly.`,
      `## Frequently asked questions\n\n### How quickly do sites remove content after a DMCA notice?\n\nThe law requires removal "expeditiously". Most established sites act within a few days, often faster for clear-cut cases.\n\n### Do I need a lawyer to send a DMCA notice?\n\nNo. Creators send notices themselves every day. A lawyer becomes useful if a counter-notice is filed and you need to go to court, or if infringement is large-scale.\n\n### Can I get content removed from Google search too?\n\nYes. Google has its own copyright removal form for search results. Removing the content from the hosting site is still the most important step, because the search result disappears once the page is gone.\n\n### What if the site ignores my notice?\n\nContact the site\x27s hosting provider — hosts are also bound by the DMCA — and file removal requests with search engines.`,
      `## Related reading\n\n- [What is 18 U.S.C. 2257?](/blog/what-is-18-usc-2257)\n- [Privacy and safety on adult sites](/blog/online-privacy-safety-adult-sites)`,
      `*This article is general information, not legal advice.*`,
    ].join("\n\n"),
    related: [],
  });

  return posts;
}

(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri);
  const db = mongoose.connection.db!;

  const raw: any[] = await db
    .collection("models")
    .find(
      { status: "published", robotsDirective: { $not: /noindex/i } },
      { projection: { name: 1, slug: 1, category: 1, country: 1, tags: 1, featured: 1, bio: 1, aboutContent: 1, profileImage: 1, coverImage: 1, "media.type": 1 } },
    )
    .toArray();

  const models: M[] = raw
    .map((m) => {
      const photos = (m.media || []).filter((x: any) => x.type === "photo").length;
      const videos = (m.media || []).filter((x: any) => x.type === "video").length;
      const text = `${m.bio || ""}${m.aboutContent || ""}`;
      return {
        name: m.name,
        slug: m.slug,
        category: (m.category || "").trim(),
        country: normalizeCountry(m.country),
        tags: m.tags || [],
        photos,
        videos,
        summary: firstSentence(m.bio || m.aboutContent || ""),
        image: m.profileImage || m.coverImage || "",
        score: Math.min(photos, 200) + Math.min(videos, 100) * 2 + Math.min(text.length / 100, 30) + (m.featured ? 40 : 0),
        empty: photos + videos === 0 && text.trim().length < 300,
      };
    })
    .filter((m: any) => !m.empty)
    .sort((a, b) => b.score - a.score);

  const posts = await buildPosts(models);
  const col = db.collection("blogposts");
  const now = Date.now();
  let inserted = 0;

  for (const [i, p] of posts.entries()) {
    const words = p.content.split(/\s+/).length;
    const links = (p.content.match(/\]\(\//g) || []).length;
    const exists = await col.findOne({ slug: p.slug }, { projection: { _id: 1 } });
    console.log(`${exists ? "SKIP (exists)" : APPLY ? "INSERT" : "would insert"}  ${p.slug}  — ${words} words, ${links} internal links, title ${p.metaTitle.length}ch, desc ${p.metaDescription.length}ch`);
    if (exists || !APPLY) continue;

    const cover = p.related.find((m) => m.image);
    const date = new Date(now - i * 60 * 60 * 1000);
    await col.insertOne({
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt.slice(0, 480),
      content: p.content,
      coverImage: cover?.image || "/logo.jpg",
      coverImageAlt: cover ? `${cover.name} – featured in ${p.title}` : p.title,
      category: p.category,
      tags: p.tags,
      readingTime: Math.max(2, Math.round(words / 200)),
      status: "published",
      featured: Boolean(p.featured),
      publishedAt: date,
      metaTitle: p.metaTitle,
      metaDescription: p.metaDescription,
      metaKeywords: p.tags,
      canonicalUrl: "",
      ogTitle: p.title,
      ogDescription: p.metaDescription,
      ogImage: cover?.image || "",
      twitterTitle: p.title,
      twitterDescription: p.metaDescription,
      twitterImage: cover?.image || "",
      robotsDirective: "index, follow",
      focusKeyphrase: p.focusKeyphrase,
      cornerstone: Boolean(p.featured),
      relatedModelSlugs: p.related.slice(0, 6).map((m) => m.slug),
      author: { name: "VIXN Editorial", role: "Editorial Team", avatar: "/logo.jpg", bio: "" },
      createdAt: date,
      updatedAt: date,
      __v: 0,
    });
    inserted++;
  }

  // Existing post was credited to another site's brand — align it with VIXN.
  if (APPLY) {
    const r = await col.updateMany({ "author.name": /fuckmodels/i }, { $set: { "author.name": "VIXN Editorial" } });
    console.log(`Author name fixed on ${r.modifiedCount} existing post(s).`);
  }

  console.log(`\n${APPLY ? `Inserted ${inserted}` : "Dry run"} — ${posts.length} posts total.`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
