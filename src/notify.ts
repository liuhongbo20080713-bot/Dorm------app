const APP_LIVE_URL = 'https://liuhongbo20080713-bot.github.io/Dorm------app/';

export function isWechatPushConfigured(settings: {
  pushplusToken?: string;
}): boolean {
  return Boolean(settings.pushplusToken?.trim());
}

export async function sendWechatPushNotification(params: {
  token?: string;
  topic?: string;
  title: string;
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  const token = params.token?.trim();
  if (!token) {
    return { ok: false, error: '尚未配置微信推送 Token' };
  }

  const htmlContent = `
    <div style="font-family: -apple-system, sans-serif; line-height: 1.7; color: #1e2433;">
      <p style="font-size: 15px; margin: 0 0 12px;">${params.message.replace(/\n/g, '<br/>')}</p>
      <p style="margin: 0;">
        <a href="${APP_LIVE_URL}" style="display:inline-block;padding:8px 14px;background:#ff7a59;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">
          点此打开「宿光小窝」查看
        </a>
      </p>
    </div>
  `;

  try {
    const body: Record<string, string> = {
      token,
      title: params.title,
      content: htmlContent,
      template: 'html',
    };
    if (params.topic?.trim()) {
      body.topic = params.topic.trim();
    }

    const res = await fetch('https://www.pushplus.plus/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const json = (await res.json()) as { code?: number; msg?: string };
    if (json.code === 200) {
      return { ok: true };
    }
    return { ok: false, error: json.msg || `返回码 ${json.code ?? res.status}` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '网络请求失败',
    };
  }
}
