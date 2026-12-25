// A pair of rolling digits of the home page's clock (home-time.ts).

/** One clock group (HH, MM or SS): two digit slots; a changed digit slides up. */
export function digitGroup(el: HTMLElement): (value: string, animate: boolean) => void {
  el.innerHTML = '<span class="digit"></span><span class="digit"></span>';
  const slots = [...el.children];
  return (value, animate) => {
    [...value].forEach((ch, i) => {
      const slot = slots[i];
      if (!slot) return;
      const current = slot.lastElementChild;
      if (current?.textContent === ch) return;
      const next = document.createElement('span');
      next.className = animate && current ? 'num in' : 'num';
      next.textContent = ch;
      if (current && animate) {
        current.className = 'num out';
        current.addEventListener('animationend', () => current.remove(), { once: true });
      } else current?.remove();
      slot.append(next);
    });
  };
}
