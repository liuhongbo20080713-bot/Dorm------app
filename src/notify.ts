const APP_LIVE_URL = 'https://liuhongbo20080713-bot.github.io/Dorm------app/';

export function generateRandomTopic(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `dorm-suguang-${rand}`;
}

export async function sendDormPushNotification(params: {
  topic?: string;
  title: string;
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  const topic = params.topic?.trim();
  if (!topic) {
    return { ok: false, error: '尚未设置通知频道名' };
  }

  try {
    const res = await fetch('https://ntfy.sh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        topic,
        title: params.title,
        message: params.message,
        click: APP_LIVE_URL,
        priority: 4,
      }),
    });

    if (!res.ok) {
      return { ok: false, error: `推送服务返回 ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '网络请求失败',
    };
  }
}
