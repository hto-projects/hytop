const params = new Proxy(new URLSearchParams(window.location.search), {
  get: (searchParams, prop) => searchParams.get(prop),
});

let sessionName = params.sessionName && params.sessionName.toLowerCase().trim();
if (!sessionName) {
  sessionName = prompt("What is your session name?") || "default";
  sessionName = sessionName.toLowerCase().trim();
  window.location.search = `?sessionName=${sessionName}`;
}

window.sessionName = sessionName;

async function wakeLockCheck() {
  try {
    const wakeLock = await navigator.wakeLock.request("screen");
    console.log(wakeLock);
  } catch (err) {
    // The wake lock request fails - usually system-related, such as low battery.
    console.log(`wake lock failed`);
  }
}

wakeLockCheck();
