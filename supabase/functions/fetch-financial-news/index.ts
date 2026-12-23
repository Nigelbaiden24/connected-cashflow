import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { meteredFetch } from "../_shared/metered.ts";
import { identify } from "../_shared/guard.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface NewsArticle {
  title: string;
  description: string;
  url: string;
  image: string | null;
  publishedAt: string | null;
  source: {
    name: string;
    url: string;
  };
  category: string;
}

// Financial news sources to scrape
const NEWS_SOURCES = [
  { url: 'https://www.reuters.com/business/', name: 'Reuters', category: 'business' },
  { url: 'https://www.cnbc.com/world/?region=world', name: 'CNBC', category: 'markets' },
  { url: 'https://www.coindesk.com/', name: 'CoinDesk', category: 'crypto' },
];

async function scrapeNewsWithFirecrawl(apiKey: string): Promise<NewsArticle[]> {
  const articles: NewsArticle[] = [];
  
  const scrapePromises = NEWS_SOURCES.map(async (source) => {
    try {
      console.log(`Scraping ${source.name}...`);
      
      const response = await meteredFetch("fetch-financial-news", 'https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: source.url,
          formats: ['markdown'],
          onlyMainContent: true,
        }),
      }, { cacheHours: 2 });

      if (!response.ok) {
        console.error(`Failed to scrape ${source.name}:`, response.status);
        return [];
      }

      const data = await response.json();
      const markdown = data.data?.markdown || data.markdown || '';
      
      const headlines = extractHeadlines(markdown, source);
      return headlines;
    } catch (error) {
      console.error(`Error scraping ${source.name}:`, error);
      return [];
    }
  });

  const results = await Promise.all(scrapePromises);
  results.forEach(sourceArticles => articles.push(...sourceArticles));
  
  return articles;
}

function extractHeadlines(markdown: string, source: { name: string; url: string; category: string }): NewsArticle[] {
  const articles: NewsArticle[] = [];
  const lines = markdown.split('\n');
  const headlinePatterns = [
    /^(?:#+|[-*])?\s*\[([^\]]{20,150})\]\(/,
    /^#+\s*(.{20,150})$/,
    /^\*\*(.{20,150})\*\*$/,
    /^\[(.{20,150})\]\(([^)]+)\)/,
  ];

  let articleIndex = 0;
  for (const line of lines) {
    if (articleIndex >= 15) break;
    
    for (const pattern of headlinePatterns) {
      const match = line.match(pattern);
      if (match && match[1]) {
        const title = match[1].trim()
          .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          .replace(/\*\*/g, '')
          .replace(/\*/g, '');
        
        if (title.length > 25 && 
            !title.toLowerCase().includes('menu') && 
            !title.toLowerCase().includes('subscribe') &&
            !title.toLowerCase().includes('sign in') &&
            !title.toLowerCase().includes('newsletter')) {
          
          // The headline's own link, or the publisher's page if it has none.
          const own = line.match(/\]\((https?:\/\/[^)\s]+)/)?.[1];
          const relatedLink = own ?? source.url;

          articles.push({
            title,
            description: '',
            url: relatedLink,
            image: getStockImage(source.category, articleIndex),
            publishedAt: null,
            source: { name: source.name, url: source.url },
            category: source.category,
          });
          articleIndex++;
          break;
        }
      }
    }
  }
  
  return articles;
}

function getStockImage(category: string, index: number): string {
  const marketImages = [
    'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1642790106117-e829e14a795f?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1560221328-12fe60f83ab8?w=800&h=450&fit=crop',
  ];
  
  const cryptoImages = [
    'https://images.unsplash.com/photo-1518544801976-3e159e50e5bb?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1622630998477-20aa696ecb05?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1621761191319-c6fb62004040?w=800&h=450&fit=crop',
  ];
  
  const businessImages = [
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1444653614773-995cb1ef9efa?w=800&h=450&fit=crop',
  ];

  if (category === 'crypto') {
    return cryptoImages[index % cryptoImages.length];
  } else if (category === 'markets') {
    return marketImages[index % marketImages.length];
  }
  return businessImages[index % businessImages.length];
}

/** Headlines already collected for Market Pulse: real articles with real links, at no extra cost. */
async function pulseNews(): Promise<NewsArticle[]> {
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data } = await sb.from("market_pulse_items").select("title,summary,url,source,tags,published_at,image_url")
      .in("kind", ["news", "article"]).eq("hidden", false).not("url", "is", null).order("created_at", { ascending: false }).limit(40);
    return (data ?? []).map((x: any, i: number) => {
      const category = /crypto|bitcoin|ethereum|blockchain/i.test(`${x.title} ${(x.tags ?? []).join(" ")}`) ? "crypto" : "markets";
      return { title: x.title, description: x.summary ?? "", url: x.url, image: x.image_url ?? getStockImage(category, i), publishedAt: x.published_at ?? null,
        source: { name: x.source ?? new URL(x.url).hostname, url: new URL(x.url).origin }, category };
    });
  } catch { return []; }
}

async function generateAINewsRoundup(articles: NewsArticle[]): Promise<string | null> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey || articles.length === 0) return null;

  try {
    const headlines = articles.slice(0, 8).map((a) => `- ${a.title}`).join("\n");

    const response = await meteredFetch("fetch-financial-news", "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "You are a financial news analyst. Provide a brief 3-4 sentence summary of the key market themes. Be concise and professional.",
          },
          {
            role: "user",
            content: `Summarize the key themes from these financial headlines:\n${headlines}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error("AI roundup failed:", response.status, errorText);
      return null;
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || null;
  } catch (error) {
    console.error("Error generating AI roundup:", error);
    return null;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const firecrawlApiKey = Deno.env.get('FIRECRAWL_API_KEY');
    const { category = 'all', limit = 90, refresh = false } = await req.json().catch(() => ({}));

    let articles: NewsArticle[] = [];
    let sources: string[] = [];

    // Opening the page never spends Firecrawl credits: it shows the headlines already collected. Only an administrator who
    // asks for a refresh reads the news sites again.
    if (firecrawlApiKey && refresh === true && (await identify(req)).kind === 'admin') {
      console.log('Attempting to scrape live news with Firecrawl...');
      articles = await scrapeNewsWithFirecrawl(firecrawlApiKey);
      if (articles.length > 0) {
        sources.push('Live Web Scraping');
      }
    }

    // Every article is a real one with a link. Nothing is written by AI to fill the page.
    const pulse = await pulseNews();
    if (pulse.length) { articles.push(...pulse); sources.push('Market Pulse'); }

    console.log(`Final article count: ${articles.length}`);

    // Filter by category if specified
    let filteredArticles = articles;
    if (category !== 'all') {
      filteredArticles = articles.filter(a => 
        a.category === category || 
        (category === 'markets' && ['markets', 'business'].includes(a.category)) ||
        (category === 'crypto' && a.category === 'crypto')
      );
    }

    // Remove duplicates by title (use full normalized title to avoid false-collisions)
    const seenTitles = new Set<string>();
    filteredArticles = filteredArticles.filter((a) => {
      const key = a.title
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/[\u2018\u2019]/g, "'")
        .trim();
      if (seenTitles.has(key)) return false;
      seenTitles.add(key);
      return true;
    });

    // Sort by date
    filteredArticles.sort((a, b) => 
      (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
    );

    // Generate AI summary
    const aiSummary = await generateAINewsRoundup(filteredArticles);

    return new Response(
      JSON.stringify({
        articles: filteredArticles,
        aiSummary,
        lastUpdated: new Date().toISOString(),
        sources,
        totalCount: filteredArticles.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in fetch-financial-news:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
