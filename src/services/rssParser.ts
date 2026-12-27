import Parser from "rss-parser";
import { Article, RSSFeed } from "../types";
import { CacheManager } from "./cacheManager";
import { DiscordNotifier } from "./discordNotifier";
import { RATE_LIMIT_DELAY } from "../utils/constants";
import { sleep } from "../utils/helpers";

function publishedAt(article: Article): Date {
  return new Date(article.isoDate || article.pubDate || 0);
}

export class RSSParser {
  private parser = new Parser();

  constructor(
    private cacheManager: CacheManager,
    private discordNotifier: DiscordNotifier
  ) {}

  async checkRSSFeed(feed: RSSFeed): Promise<void> {
    if (!feed.webhook) {
      console.error(`❌ ${feed.name}のWebhook URLが設定されていません`);
      return;
    }
    console.log(`🔍 RSSフィードをチェック中: ${feed.name}`);

    try {
      const rssFeed = await this.parser.parseURL(feed.url);
      const lastCheck = this.cacheManager.loadLastCheck();
      const lastCheckDate = lastCheck[feed.url];
      const lastCheckTime = new Date(lastCheckDate ?? 0);

      let newArticles: Article[] = rssFeed.items
        .filter(item => publishedAt(item) > lastCheckTime)
        .sort((a, b) => publishedAt(a).getTime() - publishedAt(b).getTime());

      // 初回は過去記事を大量送信しないよう最新1件のみ
      if (!lastCheckDate) newArticles = newArticles.slice(-1);

      if (newArticles.length === 0) {
        console.log("📝 新しい記事はありませんでした");
        return;
      }
      console.log(`📰 新しい記事が ${newArticles.length} 件見つかりました`);

      for (const article of newArticles) {
        const sent = await this.discordNotifier.sendToDiscord(
          article,
          feed.name,
          feed.webhook
        );
        // 未送信の記事は次回の実行で再送する
        if (!sent) break;

        // 現在時刻だと、フィードへの反映が遅れた記事を取りこぼす
        lastCheck[feed.url] = publishedAt(article).toISOString();
        this.cacheManager.saveLastCheck(lastCheck);
        await sleep(RATE_LIMIT_DELAY);
      }
    } catch (error) {
      console.error(`❌ RSSフィードの取得に失敗: ${(error as Error).message}`);
    }
  }
}
