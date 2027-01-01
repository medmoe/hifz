// Talks to Supabase: signing in with a code sent by email, and the functions of
// supabase/migrations. Small enough to do without their library.
export const CLOUD = "https://gxiutaqfyffqsmvushzh.supabase.co";
// Meant to be public. What protects the data are the rules in the database.
const KEY = "sb_publishable_z0UXOaBJVBs2c94SqCsL_w_j-pp6ovK";

export interface Session {
  access: string;
  refresh: string;
  expiresAt: number;
}

/** The message is meant for the user. */
export class CloudError extends Error {
  constructor(
    readonly kind: "offline" | "denied" | "failed",
    message: string,
  ) {
    super(message);
  }
}

async function post(path: string, body: unknown, access?: string): Promise<unknown> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(CLOUD + path, {
      method: "POST",
      headers: {
        apikey: KEY,
        "content-type": "application/json",
        ...(access && { authorization: `Bearer ${access}` }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    text = await response.text();
  } catch {
    throw new CloudError("offline", "There is no connection. Please try again later.");
  }
  if (response.status === 429) {
    throw new CloudError("failed", "That was too often. Please wait a few minutes and try again.");
  }
  // The functions answer 400 or 403 to wrong data, which signing in does not mend.
  const denials = path.startsWith("/auth/") ? [400, 401, 403, 422] : [401];
  if (denials.includes(response.status)) {
    throw new CloudError("denied", "Please sign in again.");
  }
  if (!response.ok) throw new CloudError("failed", "That did not work. Please try again later.");
  return text ? JSON.parse(text) : null;
}

interface Answer {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: { id: string; email: string };
}

const session = (a: Answer): Session => ({
  access: a.access_token,
  refresh: a.refresh_token,
  expiresAt: Date.now() + a.expires_in * 1000,
});

export async function sendCode(email: string) {
  try {
    await post("/auth/v1/otp", { email, create_user: true });
  } catch (e) {
    if (e instanceof CloudError && e.kind === "denied") {
      throw new CloudError("failed", "The code could not be sent. Please check the address.");
    }
    throw e;
  }
}

export async function checkCode(email: string, token: string) {
  try {
    const answer = (await post("/auth/v1/verify", { type: "email", email, token })) as Answer;
    return { id: answer.user.id, session: session(answer) };
  } catch (e) {
    if (e instanceof CloudError && e.kind === "denied") {
      throw new CloudError("denied", "That code is not right, or it is too old.");
    }
    throw e;
  }
}

export const renew = async (refresh_token: string) =>
  session((await post("/auth/v1/token?grant_type=refresh_token", { refresh_token })) as Answer);

export const endSession = (access: string) => post("/auth/v1/logout?scope=local", {}, access);

export const call = (name: "sync" | "delete_account", body: unknown, access: string) =>
  post(`/rest/v1/rpc/${name}`, body, access);
