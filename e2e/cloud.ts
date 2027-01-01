// Stands in for Supabase in the tests: sign-in by code, and the function
// `sync` of supabase/migrations/001_sync.sql, which has tests of its own.
type Row = Record<string, unknown> & { change: number; updated_at: number };
interface Family {
  id: string;
  people: Map<string, Row>;
  records: Map<string, Row>;
}

export const CODE = "123456";

export class FakeCloud {
  families = new Map<string, Family>(); // by email
  online = true;
  calls: string[] = [];
  private change = 0;
  private tokens = new Map<string, string>(); // token -> email
  private tokenCount = 0;

  handle(url: string, body: any, token: string | null): { status: number; body: unknown } {
    const path = url.slice(url.indexOf("/", 8));
    this.calls.push(path);
    const email = this.tokens.get(token ?? "");
    if (path === "/auth/v1/otp") return { status: 200, body: {} };
    if (path === "/auth/v1/verify") {
      if (body.token !== CODE) return { status: 403, body: { error_code: "otp_expired" } };
      if (!this.families.has(body.email)) {
        const id = `family-${this.families.size + 1}`;
        this.families.set(body.email, { id, people: new Map(), records: new Map() });
      }
      return this.session(body.email);
    }
    if (path.startsWith("/auth/v1/token")) {
      const owner = this.tokens.get(body.refresh_token);
      return owner ? this.session(owner) : { status: 400, body: { error_code: "refresh_token_not_found" } };
    }
    if (path.startsWith("/auth/v1/logout")) {
      if (token) this.tokens.delete(token);
      return { status: 204, body: null };
    }
    const family = email && this.families.get(email);
    if (!family) return { status: 401, body: { code: "PGRST301" } };
    if (path === "/rest/v1/rpc/sync") return { status: 200, body: this.sync(family, body) };
    if (path === "/rest/v1/rpc/delete_account") {
      this.families.delete(email);
      this.endSessions();
      return { status: 204, body: null };
    }
    return { status: 404, body: {} };
  }

  /** All devices have to sign in again. */
  endSessions() {
    this.tokens.clear();
  }

  private session(email: string) {
    const n = ++this.tokenCount;
    this.tokens.set(`access-${n}`, email).set(`refresh-${n}`, email);
    const user = { id: this.families.get(email)!.id, email };
    return {
      status: 200,
      body: { access_token: `access-${n}`, refresh_token: `refresh-${n}`, expires_in: 3600, user },
    };
  }

  private sync({ people, records }: Family, { changed_people, changed_records, since }: any) {
    for (const p of changed_people) {
      const old = people.get(p.id);
      if (old?.deleted || (old && !p.deleted && old.updated_at >= p.updated_at)) continue;
      people.set(p.id, { ...p, name: p.deleted ? "" : p.name, change: ++this.change });
      if (p.deleted) for (const [key, r] of records) if (r.person === p.id) records.delete(key);
    }
    for (const r of changed_records) {
      const key = `${r.person}/${r.surah}:${r.ayah}`;
      const owner = people.get(r.person);
      if (!owner || owner.deleted || (records.get(key)?.updated_at ?? -1) >= r.updated_at) continue;
      const updated_at = Math.min(r.updated_at, Date.now());
      records.set(key, { ...r, updated_at, change: ++this.change });
    }
    const news = (rows: Map<string, Row>) =>
      [...rows.values()].filter((r) => r.change > since).map(({ change, ...row }) => row);
    return { people: news(people), records: news(records), since: Math.max(since, this.change) };
  }
}
