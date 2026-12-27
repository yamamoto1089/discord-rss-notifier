import axios from "axios";
import { Article, DiscordEmbed, DiscordPayload } from "../types";
import {
  DISCORD_EMBED_COLOR,
  EMBED_DESCRIPTION_MAX,
  EMBED_TITLE_MAX,
  FOOTER_TEXT,
} from "../utils/constants";

export class DiscordNotifier {
  /** 再送が必要な失敗のときだけ false を返す */
  async sendToDiscord(
    article: Article,
    feedName: string,
    webhook: string
  ): Promise<boolean> {
    const embed: DiscordEmbed = {
      title: article.title?.slice(0, EMBED_TITLE_MAX),
      url: article.link,
      description: (article.contentSnippet || article.summary || "").slice(
        0,
        EMBED_DESCRIPTION_MAX
      ),
      color: DISCORD_EMBED_COLOR,
      author: {
        name: feedName,
      },
      timestamp: article.isoDate || article.pubDate,
      footer: {
        text: FOOTER_TEXT,
      },
    };

    const payload: DiscordPayload = {
      embeds: [embed],
    };

    try {
      await axios.post(webhook, payload);
      console.log(`✅ Discord通知送信成功: ${article.title}`);
      return true;
    } catch (error) {
      console.error(`❌ Discord通知送信失敗: ${(error as Error).message}`);
      // 400は再送しても成功しないため、後続の記事を止めないようスキップする
      return axios.isAxiosError(error) && error.response?.status === 400;
    }
  }
}
