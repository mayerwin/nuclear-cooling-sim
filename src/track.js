// What visitors do, for the owner's own analytics (Tidesight). The tag is put into the page when it is
// deployed, never in the source: a copy of this page sends nothing.
export function track(name, props = {}) {
  try {
    if (typeof window.tidesight !== 'function') {
      if (!document.querySelector('script[data-site]')) return;
      // the tag comes when it comes, and takes what waited for it
      window.tidesight = function () {
        (window.tidesight.q = window.tidesight.q || []).push(arguments);
      };
    }
    window.tidesight('track', name, props);
  } catch {
    /* never in the way */
  }
}
