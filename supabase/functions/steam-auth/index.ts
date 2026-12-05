// Supabase Edge Function: Steam OpenID 2.0 авторизация и регистрация
// Деплой (JWT проверку обязательно отключить!):
//   supabase functions deploy steam-auth --no-verify-jwt
// Опциональный секрет для автоматической подгрузки ника и аватарки из Steam:
//   supabase secrets set STEAM_API_KEY=ваш_ключ_с_steamcommunity_com_dev_apikey

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const DEFAULT_REDIRECT = 'https://britva390.github.io/MezhMir/';

function isAllowedRedirect(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') {
      if (parsed.hostname === 'britva390.github.io') return true;
      if (parsed.hostname.endsWith('.e2b.app')) return true;
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function sanitizeRedirect(rawUrl: string | null): string {
  if (rawUrl && isAllowedRedirect(rawUrl)) {
    return rawUrl.split('#')[0];
  }
  return DEFAULT_REDIRECT;
}

function redirectWithHash(baseUrl: string, hashParams: Record<string, string>): Response {
  const cleanBase = baseUrl.split('#')[0];
  const hash = new URLSearchParams(hashParams).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${cleanBase}#${hash}`,
      'Cache-Control': 'no-store',
    },
  });
}

async function verifySteamOpenId(params: URLSearchParams): Promise<string | null> {
  const mode = params.get('openid.mode');
  if (mode !== 'id_res') return null;

  const verifyBody = new URLSearchParams();
  for (const [k, v] of params.entries()) {
    if (k.startsWith('openid.')) {
      verifyBody.set(k, v);
    }
  }
  verifyBody.set('openid.mode', 'check_authentication');

  const resp = await fetch('https://steamcommunity.com/openid/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: verifyBody.toString(),
  });

  if (!resp.ok) return null;
  const text = await resp.text();
  if (!/is_valid\s*:\s*true/i.test(text)) {
    return null;
  }

  const claimedId = params.get('openid.claimed_id') ?? '';
  const match = claimedId.match(/^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})\/?$/);
  return match ? match[1] : null;
}

async function fetchSteamSummary(
  steamId: string,
  apiKey: string | undefined
): Promise<{ personaName: string | null; avatarUrl: string | null }> {
  if (!apiKey) return { personaName: null, avatarUrl: null };
  try {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${encodeURIComponent(
        apiKey
      )}&steamids=${encodeURIComponent(steamId)}`
    );
    if (!res.ok) return { personaName: null, avatarUrl: null };
    const json = await res.json();
    const player = json?.response?.players?.[0];
    return {
      personaName: typeof player?.personaname === 'string' ? player.personaname.trim() : null,
      avatarUrl:
        typeof player?.avatarfull === 'string'
          ? player.avatarfull
          : typeof player?.avatarmedium === 'string'
            ? player.avatarmedium
            : null,
    };
  } catch {
    return { personaName: null, avatarUrl: null };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': '*',
      },
    });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get('action') ?? 'login';
  const redirectTo = sanitizeRedirect(url.searchParams.get('redirect_to'));

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const steamApiKey = Deno.env.get('STEAM_API_KEY')?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return redirectWithHash(redirectTo, {
      steam_error: 'Edge Function не настроена: отсутствуют ключи Supabase.',
    });
  }

  // 1. Старт входа — редирект на страницу Steam OpenID
  if (action === 'login') {
    const callbackUrl = `${supabaseUrl}/functions/v1/steam-auth?action=callback&redirect_to=${encodeURIComponent(
      redirectTo
    )}`;
    const steamParams = new URLSearchParams({
      'openid.ns': 'http://specs.openid.net/auth/2.0',
      'openid.mode': 'checkid_setup',
      'openid.return_to': callbackUrl,
      'openid.realm': supabaseUrl,
      'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
      'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
    });

    return new Response(null, {
      status: 302,
      headers: {
        Location: `https://steamcommunity.com/openid/login?${steamParams.toString()}`,
        'Cache-Control': 'no-store',
      },
    });
  }

  // 2. Callback от Steam после подтверждения входа
  if (action === 'callback') {
    try {
      if (url.searchParams.get('openid.mode') === 'cancel') {
        return redirectWithHash(redirectTo, {
          steam_error: 'Авторизация через Steam отменена пользователем.',
        });
      }

      const steamId = await verifySteamOpenId(url.searchParams);
      if (!steamId) {
        return redirectWithHash(redirectTo, {
          steam_error: 'Подпись Steam OpenID не прошла проверку.',
        });
      }

      const { personaName, avatarUrl } = await fetchSteamSummary(steamId, steamApiKey);
      const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // Проверяем, есть ли уже профиль с этим SteamID
      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id, username, steam_avatar')
        .eq('steam_id', steamId)
        .maybeSingle();

      let targetEmail = `steam_${steamId}@steam.mezhmer.local`;

      if (existingProfile?.id) {
        const { data: authUserRes } = await supabaseAdmin.auth.admin.getUserById(
          existingProfile.id
        );
        if (authUserRes?.user?.email) {
          targetEmail = authUserRes.user.email;
        }
        if (avatarUrl && avatarUrl !== existingProfile.steam_avatar) {
          await supabaseAdmin
            .from('profiles')
            .update({ steam_avatar: avatarUrl })
            .eq('id', existingProfile.id);
        }
      } else {
        // Формируем безопасный уникальный никнейм
        const baseName = (personaName || `Steam_${steamId.slice(-6)}`)
          .replace(/[\r\n\t]+/g, ' ')
          .trim()
          .slice(0, 26);

        let finalUsername = baseName.length >= 2 ? baseName : `Steam_${steamId.slice(-6)}`;
        const { data: nameTaken } = await supabaseAdmin
          .from('profiles')
          .select('id')
          .ilike('username', finalUsername)
          .maybeSingle();

        if (nameTaken) {
          finalUsername = `${finalUsername.slice(0, 20)}_${steamId.slice(-4)}`;
        }

        // Проверяем, не остался ли auth.users с таким email без привязанного steam_id
        const linkProbe = await supabaseAdmin.auth.admin.generateLink({
          type: 'magiclink',
          email: targetEmail,
        });

        let userId = linkProbe.data?.user?.id ?? null;

        if (!userId) {
          const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
            email: targetEmail,
            email_confirm: true,
            user_metadata: {
              username: finalUsername,
              steam_id: steamId,
              steam_avatar: avatarUrl,
            },
          });

          if (createErr || !created?.user) {
            return redirectWithHash(redirectTo, {
              steam_error: `Не удалось создать аккаунт: ${createErr?.message ?? 'ошибка БД'}`,
            });
          }
          userId = created.user.id;
        }

        await supabaseAdmin
          .from('profiles')
          .update({
            steam_id: steamId,
            steam_avatar: avatarUrl,
          })
          .eq('id', userId);
      }

      // Выдаём одноразовый hashed_token для входа на фронте через verifyOtp
      const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
        type: 'magiclink',
        email: targetEmail,
      });

      const hashedToken = linkData?.properties?.hashed_token;
      if (linkErr || !hashedToken) {
        return redirectWithHash(redirectTo, {
          steam_error: `Не удалось выдать сессию: ${linkErr?.message ?? 'нет токена'}`,
        });
      }

      return redirectWithHash(redirectTo, {
        steam_token: hashedToken,
        steam_id: steamId,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Внутренняя ошибка Steam Auth';
      return redirectWithHash(redirectTo, {
        steam_error: message,
      });
    }
  }

  return redirectWithHash(redirectTo, {
    steam_error: 'Неизвестное действие авторизации.',
  });
});
