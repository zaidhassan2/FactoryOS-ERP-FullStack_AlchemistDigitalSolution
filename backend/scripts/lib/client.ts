export type Json = Record<string, unknown>;

export class ApiClient {
  private cookies = new Map<string, string>();
  private csrfToken: string | null = null;

  constructor(private readonly baseUrl: string) {}

  private cookieHeader(): string {
    return Array.from(this.cookies.entries())
      .map(([key, value]) => `${key}=${value}`)
      .join("; ");
  }

  private storeCookies(res: Response): void {
    const setCookies = res.headers.getSetCookie?.() ?? [];
    for (const cookie of setCookies) {
      const [pair] = cookie.split(";");
      const eq = pair.indexOf("=");
      if (eq > 0) this.cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  }

  async request(
    method: string,
    path: string,
    body?: unknown,
    opts: { csrf?: boolean } = {},
  ): Promise<{ status: number; body: Json | null }> {
    const headers: Record<string, string> = { Accept: "application/json" };
    const cookie = this.cookieHeader();
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const useCsrf = opts.csrf !== false && method !== "GET";
    if (useCsrf && this.csrfToken) headers["X-CSRF-Token"] = this.csrfToken;
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "manual",
    });
    this.storeCookies(res);
    let parsed: Json | null = null;
    const text = await res.text();
    if (text) {
      try {
        parsed = JSON.parse(text) as Json;
      } catch {
        parsed = null;
      }
    }
    return { status: res.status, body: parsed };
  }

  get(path: string) {
    return this.request("GET", path);
  }
  post(path: string, body?: unknown, opts?: { csrf?: boolean }) {
    return this.request("POST", path, body, opts);
  }
  patch(path: string, body?: unknown) {
    return this.request("PATCH", path, body);
  }

  async refreshCsrf(): Promise<void> {
    const res = await this.get("/auth/csrf");
    this.csrfToken = (res.body?.csrf_token as string) ?? null;
  }

  async login(email: string, password: string) {
    await this.refreshCsrf();
    const res = await this.post("/auth/login", { email, password });
    if (res.status === 200) await this.refreshCsrf();
    return res;
  }
}

export function items(body: Json | null): Json[] {
  const data = body?.items ?? body?.data;
  return Array.isArray(data) ? (data as Json[]) : [];
}

export function errorCode(body: Json | null): string {
  const error = body?.error as Json | undefined;
  return (error?.code as string) ?? "";
}
