/** Bring an element to the top of the page area that scrolls it, honouring its
 * scroll-margin. `scrollIntoView` also moves outer frames that only clip, which
 * lifts the phone app and leaves a gap under its tab bar. */
export function scrollPageTo(element: HTMLElement) {
  const margin = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  let scroller = element.parentElement;
  while (scroller && scroller !== document.body && scroller !== document.documentElement) {
    if (
      /auto|scroll/.test(getComputedStyle(scroller).overflowY) &&
      scroller.scrollHeight > scroller.clientHeight
    ) {
      scroller.scrollTop +=
        element.getBoundingClientRect().top - scroller.getBoundingClientRect().top - margin;
      return;
    }
    scroller = scroller.parentElement;
  }
  window.scrollBy(0, element.getBoundingClientRect().top - margin);
}
