/** Opens Plaid's own sign-in window. Its script must come from Plaid, not our
 *  bundle, and loads only once someone chooses to connect a bank. */

const SCRIPT = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
const STORED_TOKEN = "sprout-bank-link";

interface PlaidLink {
  create(options: {
    token: string;
    receivedRedirectUri?: string;
    onSuccess(publicToken: string): void;
    onExit(error: { error_code?: string } | null, metadata: { link_session_id?: string }): void;
  }): { open(): void; destroy(): void };
}

declare global {
  interface Window {
    Plaid?: PlaidLink;
  }
}

let loading: Promise<PlaidLink> | null = null;

function loadPlaid(): Promise<PlaidLink> {
  if (window.Plaid) return Promise.resolve(window.Plaid);
  loading ??= new Promise<PlaidLink>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      // Forget the attempt, so trying again can work once the network does.
      loading = null;
      script.remove();
      reject(new Error("Plaid could not be loaded"));
    };
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.Plaid ? resolve(window.Plaid) : fail());
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}

/** Resolves with the one-time token for our server, or null if the person closed
 *  the window. Rejects when Plaid reports a problem. */
export async function openPlaidLink(
  token: string,
  receivedRedirectUri?: string,
  reconnectId?: string,
): Promise<string | null> {
  const plaid = await loadPlaid();
  // Kept for browsers that leave Sprout to sign in at the bank: Plaid needs the
  // same token on return, and we need to know which bank it was for. The token
  // expires by itself and opens nothing on its own.
  localStorage.setItem(STORED_TOKEN, JSON.stringify({ token, reconnectId }));
  return new Promise<string | null>((resolve, reject) => {
    const link = plaid.create({
      token,
      receivedRedirectUri,
      onSuccess: (publicToken) => {
        close();
        resolve(publicToken);
      },
      onExit: (error, metadata) => {
        close();
        // A window that never opened (a rejected token, say) reports no error, just
        // like someone closing it, but has no session. Silence would look broken.
        if (error || !metadata.link_session_id)
          reject(new Error(error?.error_code ?? "Plaid Link did not open"));
        else resolve(null);
      },
    });
    function close() {
      localStorage.removeItem(STORED_TOKEN);
      link.destroy();
    }
    link.open();
  });
}

export function isBankReturn(): boolean {
  return new URLSearchParams(window.location.search).has("oauth_state_id");
}

export interface BankReturn {
  token: string;
  receivedRedirectUri: string;
  /** Set when signing in to an existing connection again. */
  reconnectId?: string;
}

let held: BankReturn | null = null;

/** Keep what is needed to continue after returning from a bank's own site. Plaid
 *  allows only one fixed return address, Settings, and must be told the exact address
 *  used, so it is read there before the Banks section opens. This also clears it, so a
 *  reload does not try to continue twice. */
export function holdBankReturn(): void {
  held = readBankReturn();
}

/** The return kept by `holdBankReturn`, once. */
export function takeBankReturn(): BankReturn | null {
  const taken = held;
  held = null;
  return taken;
}

function readBankReturn(): BankReturn | null {
  const { origin, pathname, search, hash } = window.location;
  window.history.replaceState(window.history.state, "", `${pathname}${hash}`);
  try {
    const stored = JSON.parse(localStorage.getItem(STORED_TOKEN) ?? "null");
    return stored && { ...stored, receivedRedirectUri: `${origin}${pathname}${search}` };
  } catch {
    return null;
  }
}
