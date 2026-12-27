"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RSSParser = void 0;
const rss_parser_1 = __importDefault(require("rss-parser"));
const constants_1 = require("../utils/constants");
const helpers_1 = require("../utils/helpers");
function publishedAt(article) {
    return new Date(article.isoDate || article.pubDate || 0);
}
class RSSParser {
    constructor(cacheManager, discordNotifier) {
        this.cacheManager = cacheManager;
        this.discordNotifier = discordNotifier;
        this.parser = new rss_parser_1.default();
    }
    async checkRSSFeed(feed) {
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
            let newArticles = rssFeed.items
                .filter(item => publishedAt(item) > lastCheckTime)
                .sort((a, b) => publishedAt(a).getTime() - publishedAt(b).getTime());
            if (!lastCheckDate)
                newArticles = newArticles.slice(-1);
            if (newArticles.length === 0) {
                console.log("📝 新しい記事はありませんでした");
                return;
            }
            console.log(`📰 新しい記事が ${newArticles.length} 件見つかりました`);
            for (const article of newArticles) {
                const sent = await this.discordNotifier.sendToDiscord(article, feed.name, feed.webhook);
                if (!sent)
                    break;
                lastCheck[feed.url] = publishedAt(article).toISOString();
                this.cacheManager.saveLastCheck(lastCheck);
                await (0, helpers_1.sleep)(constants_1.RATE_LIMIT_DELAY);
            }
        }
        catch (error) {
            console.error(`❌ RSSフィードの取得に失敗: ${error.message}`);
        }
    }
}
exports.RSSParser = RSSParser;
//# sourceMappingURL=rssParser.js.map