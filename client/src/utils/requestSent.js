const KEY = 'tpa_last_request';

/** The request just sent, kept for this tab only, so a reload still shows the code. Nothing is fetched for it. */
export function saveSentRequest(sent) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(sent));
  } catch {
    // the page still gets it from the navigation
  }
}

export function lastSentRequest() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}
