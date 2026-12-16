'use strict';
function viewport(event) {
  const {width=1024,height=768} = event;
  if (![width,height].every(n=>Number.isInteger(n) && n>=160 && n<=1280) ||
      width*height>1100000) return null;
  return {width,height};
}
function publicURL(raw) {
  if (typeof raw !== 'string' || raw.length > 3000) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port &&
      /^[a-z0-9.-]+\.[a-z]{2,63}$/i.test(u.hostname) &&
      !/(^|\.)(local|localhost|internal|lan|home|onion|duckdns\.org)$/i.test(u.hostname);
  } catch { return false; }
}
module.exports = {viewport,publicURL};
